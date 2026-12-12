import HomeyDeviceBase from "../../lib/HomeyDeviceBase";
import type VeSyncApp from "../../app";
import type VeSync from "../../tsvesync/VeSync";
import AuraThermostat, {AuraThermostatStatus, ThermostatWorkMode} from "../../tsvesync/devices/thermostat/AuraThermostat";
import {getErrorMessage} from "../../lib/utils/error";

type TempUnit = "f" | "c";

// Emergency heat shows as heat. It cannot be set from Homey.
const HOMEY_MODE_BY_WORK_MODE: Record<number, string> = {
    [ThermostatWorkMode.OFF]: "off",
    [ThermostatWorkMode.HEAT]: "heat",
    [ThermostatWorkMode.EM_HEAT]: "heat",
    [ThermostatWorkMode.COOL]: "cool",
    [ThermostatWorkMode.AUTO]: "auto",
    [ThermostatWorkMode.SMART_AUTO]: "auto",
};

class AuraThermostatDevice extends HomeyDeviceBase {
    device!: AuraThermostat;

    async onInit() {
        this.registerCapabilityListener("thermostat_mode", (value: string) => this.setMode(value));
        this.registerCapabilityListener("target_temperature", (value: number) => this.setTargetTemperature(value));
        await this.startDevicePolling(
            () => this.getDevice(false),
            () => this.updateDevice(),
        );
    }

    public async getDevice(setAvailableOnSuccess = true): Promise<void> {
        const veSync: VeSync = (this.homey.app as VeSyncApp).veSync;
        if (veSync === null || !veSync.isLoggedIn()) {
            await this.setUnavailable(this.homey.__("devices.failed_login"));
            throw new Error("Failed to login. Please use the repair function.");
        }

        const device = await this.findVeSyncDevice(veSync);
        if (!(device instanceof AuraThermostat)) {
            this.error("Device is undefined or is not an AuraThermostat");
            await this.setUnavailable(this.homey.__("devices.not_found"));
            throw new Error("Device is undefined or is not an AuraThermostat");
        }

        this.device = device;
        try {
            await this.device.getTsStatus();
        } catch (reason) {
            await this.handleDeviceStatusFailure(getErrorMessage(reason));
            throw this.handledDeviceStatusError("Cannot get device status. Device status request failed");
        }

        if (setAvailableOnSuccess) {
            await this.setAvailable();
        }
    }

    async updateDevice(): Promise<void> {
        if (!this.device) {
            this.log("Device is undefined");
            return;
        }

        try {
            await this.device.getTsStatus();
        } catch (reason) {
            await this.handleDeviceStatusFailure(getErrorMessage(reason), true);
            return;
        }

        await this.markDeviceOnline();
        if (this.device.status) {
            await this.updateCapabilities(this.device.status);
        }
    }

    private async updateCapabilities(status: AuraThermostatStatus): Promise<void> {
        const unit = getTempUnit(status);
        await this.setCapabilityIfPresent("measure_temperature", toCelsius(status.temperature, unit));
        await this.setCapabilityIfPresent("measure_humidity", status.humidity);

        const mode = HOMEY_MODE_BY_WORK_MODE[status.workMode];
        if (mode !== undefined) {
            await this.setCapabilityIfPresent("thermostat_mode", mode);
        }

        const setpoint = getSetpoint(status);
        if (setpoint !== undefined) {
            await this.setCapabilityIfPresent("target_temperature", toCelsius(setpoint, unit));
        }
    }

    private async setMode(value: string): Promise<void> {
        if (!this.device) throw new Error("Thermostat is not connected");
        const mode = toWorkMode(value);
        await this.runCommandWithOptimisticCapability("thermostat_mode", value, () => this.device.setTsMode(mode));
    }

    private async setTargetTemperature(celsius: number): Promise<void> {
        if (!this.device) throw new Error("Thermostat is not connected");
        const status = this.device.status;
        if (!status) throw new Error("Thermostat status is not known yet");

        // Auto and off have two setpoints or none, so only heat and cool take a target
        const unit = getTempUnit(status);
        const deviceValue = toDeviceUnit(celsius, unit);
        const shownValue = toCelsius(deviceValue, unit);
        const mode = this.getCapabilityValue("thermostat_mode");
        if (mode === "heat") {
            await this.runCommandWithOptimisticCapability("target_temperature", shownValue, () => this.device.setHeatToTemp(deviceValue));
        } else if (mode === "cool") {
            await this.runCommandWithOptimisticCapability("target_temperature", shownValue, () => this.device.setCoolToTemp(deviceValue));
        } else {
            throw new Error("Set the mode to heat or cool to change the target temperature");
        }
    }
}

function toWorkMode(value: string): number {
    switch (value) {
        case "off":
            return ThermostatWorkMode.OFF;
        case "heat":
            return ThermostatWorkMode.HEAT;
        case "cool":
            return ThermostatWorkMode.COOL;
        case "auto":
            return ThermostatWorkMode.AUTO;
        default:
            throw new Error(`Unknown mode: ${value}`);
    }
}

function getTempUnit(status: AuraThermostatStatus): TempUnit {
    if (status.tempUnit === "f" || status.tempUnit === "c") return status.tempUnit;
    throw new Error("Unknown temperature unit");
}

// Heat and emergency heat use the heat setpoint, cool uses the cool setpoint
function getSetpoint(status: AuraThermostatStatus): number | undefined {
    switch (status.workMode) {
        case ThermostatWorkMode.HEAT:
        case ThermostatWorkMode.EM_HEAT:
            return status.heatToTemp;
        case ThermostatWorkMode.COOL:
            return status.coolToTemp;
        default:
            return undefined;
    }
}

function toDeviceUnit(celsius: number, unit: TempUnit): number {
    return Math.round(unit === "f" ? celsius * 9 / 5 + 32 : celsius);
}

function toCelsius(value: number, unit: TempUnit): number {
    const celsius = unit === "f" ? (value - 32) * 5 / 9 : value;
    return Math.round(celsius * 10) / 10;
}

module.exports = AuraThermostatDevice;
