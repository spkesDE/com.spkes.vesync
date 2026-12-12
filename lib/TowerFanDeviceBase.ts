import VeSync from "../tsvesync/VeSync";
import VeSyncApp from "../app";
import BasicTowerFan from "../tsvesync/lib/BasicTowerFan";
import DeviceModes from "../tsvesync/enum/DeviceModes";
import IApiResponse from "../tsvesync/models/IApiResponse";
import { getErrorMessage } from "./utils/error";
import HomeyDeviceBase from "./HomeyDeviceBase";


export default abstract class TowerFanDeviceBase extends HomeyDeviceBase {
    protected abstract readonly modeCapability: string;
    device!: BasicTowerFan;

    async onInit() {
        this.registerCapabilityListeners();
        await this.startDevicePolling(
            () => this.getDevice(false),
            () => this.updateDevice(),
        );
    }

    private registerCapabilityListeners(): void {
        this.registerCapabilityListener(this.modeCapability, (mode) => this.setMode(mode));

        if (this.hasCapability("onoff")) this.registerCapabilityListener("onoff", async (value) => {
            await this.setMode(value ? "on" : "off");
        });

        if (this.hasCapability("oscillation_toggle")) this.registerCapabilityListener("oscillation_toggle", async (value) => {
            await this.runCommandWithOptimisticCapability('oscillation_toggle', value, () => this.device.setOscillationSwitch(value));
        });

        if (this.hasCapability("display_toggle")) this.registerCapabilityListener("display_toggle", async (value) => {
            await this.runCommandWithOptimisticCapability('display_toggle', value, () => this.device.setDisplay(value));
        });

        if (this.hasCapability("mute_toggle")) this.registerCapabilityListener("mute_toggle", async (value) => {
            await this.runCommandWithOptimisticCapability('mute_toggle', value, () => this.device.setMuteSwitch(value));
        });
    }

    async setMode(value: string) {
        if (value.startsWith("fan_speed_")) {
            const level = Number(value.replace("fan_speed_", ""));
            if (level > 0) await this.runModeCommand(DeviceModes.Normal, () => this.device.setLevel(level), level);
            else await this.setMode("off");
            void this.updateDevice();
            return;
        }
        switch (value) {
            case "on":
                await this.runModeCommand(this.device.status?.workMode ?? DeviceModes.Normal, () => this.device.setSwitch(true));
                break;
            case "off":
                await this.runModeCommand(DeviceModes.Off, () => this.device.setSwitch(false));
                break;
            case DeviceModes.Turbo:
            case DeviceModes.Normal:
            case DeviceModes.Auto:
            case DeviceModes.Eco:
            case DeviceModes.AdvancedSleep:
                await this.runModeCommand(value, () => this.device.setTowerFanMode(value));
                break;
            default:
                this.error("Unknown mode: " + value);
                break;
        }
        void this.updateDevice();
    }

    /** Protects the power state, the mode and the level from the stale status right after the command. */
    private async runModeCommand(mode: string, command: () => Promise<IApiResponse<any>>, level?: number): Promise<void> {
        await this.runCommandWithOptimisticCapabilities([
            {capability: "onoff", value: mode !== DeviceModes.Off},
            {capability: this.modeCapability, value: mode},
            ...(level === undefined ? [] : this.getOptimisticFanSpeedUpdates(level)),
        ], command);
    }

    public async getDevice(setAvailableOnSuccess = true): Promise<void> {
        const veSync: VeSync = (this.homey.app as VeSyncApp).veSync;
        if (veSync === null || !veSync.isLoggedIn()) {
            await this.setUnavailable(this.homey.__("devices.failed_login"));
            throw new Error("Failed to login. Please use the repair function.");
        }

        const device = await this.findVeSyncDevice(veSync);

        if (!(device instanceof BasicTowerFan)) {
            this.error("Device is undefined or is not a VeSyncTowerFan");
            await this.setUnavailable(this.homey.__("devices.not_found"));
            throw new Error("Device is undefined or is not a VeSyncTowerFan");
        }

        this.device = device;
        const status = await this.device.getTowerFanStatus().catch(async (reason: unknown) => {
            const message = getErrorMessage(reason);
            await this.handleDeviceStatusFailure(message);
            return null;
        });

        if (!status) {
            throw this.handledDeviceStatusError("Cannot get device status. Device status request failed");
        }

        if (status.msg !== "request success") {
            await this.handleDeviceStatusFailure(status.msg);
            throw this.handledDeviceStatusError("Cannot get device status. Device is " + status.msg);
        }

        if (setAvailableOnSuccess) {
            await this.setAvailable();
        }
    }

    async updateDevice(): Promise<void> {
        if (!this.device) {
            this.log("Device is undefined", this.device);
            return;
        }

        // Get the latest device status
        const status = await this.device.getTowerFanStatus().catch(async (reason: unknown) => {
            const message = getErrorMessage(reason);
            await this.handleDeviceStatusFailure(message, true);
            return null;
        });

        // If status fetch failed, exit early
        if (!status) {
            return;
        }

        if (status.msg !== "request success") {
            await this.handleDeviceStatusFailure(status.msg, true);
            return;
        }

        // Set the device as available
        await this.markDeviceOnline();

        // Fan speed updates
        const fanSpeedLevel = status.result.result.fanSpeedLevel ?? 0;
        await this.setCapabilityIfPresent('fanSpeed0to3', fanSpeedLevel);
        await this.setCapabilityIfPresent('fanSpeed0to4', fanSpeedLevel);
        await this.setCapabilityIfPresent('fanSpeed0to5', fanSpeedLevel);
        await this.setCapabilityIfPresent('fanSpeed0to9', fanSpeedLevel);
        await this.setCapabilityIfPresent('fanSpeed0to12', fanSpeedLevel);

        // Other status updates
        await this.setCapabilityIfPresent('measure_temperature', status.result.result.temperature);
        await this.setCapabilityIfPresent('onoff', Boolean(status.result.result.powerSwitch));
        await this.setCapabilityIfPresent(this.modeCapability, status.result.result.powerSwitch ? status.result.result.workMode : DeviceModes.Off);
        await this.setCapabilityIfPresent('oscillation_toggle', Boolean(status.result.result.oscillationSwitch));
        await this.setCapabilityIfPresent('display_toggle', Boolean(status.result.result.screenSwitch));
        await this.setCapabilityIfPresent('mute_toggle', Boolean(status.result.result.muteSwitch));
    }
}
