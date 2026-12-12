import HomeyDeviceBase from "../../lib/HomeyDeviceBase";
import type VeSyncApp from "../../app";
import type VeSync from "../../tsvesync/VeSync";
import BasicBulb from "../../tsvesync/lib/BasicBulb";
import {getErrorMessage} from "../../lib/utils/error";

// One user action on the colour sliders sends one command
const COMMAND_DEBOUNCE_MS = 500;
const COLOR_CAPABILITIES = ["light_temperature", "light_hue", "light_saturation", "light_mode"];

type CapabilityValues = Record<string, unknown>;

class BulbDevice extends HomeyDeviceBase {
    device!: BasicBulb;

    async onInit() {
        this.registerCapabilityListener("onoff", (value: boolean) => this.setPower(value));
        this.registerCapabilityListener("dim", (value: number) => this.setDim(value));
        await this.startDevicePolling(
            () => this.initialize(),
            () => this.updateDevice(),
        );
    }

    /** The colour capabilities depend on the model, so they are added once the device is known. */
    private async initialize(): Promise<void> {
        await this.getDevice(false);
        await this.addColorCapabilities();
    }

    private async addColorCapabilities(): Promise<void> {
        const bulbClass = this.device.constructor as typeof BasicBulb;
        if (bulbClass.hasColorTemp) await this.checkForCapability("light_temperature");
        if (bulbClass.hasColor) {
            await this.checkForCapability("light_hue");
            await this.checkForCapability("light_saturation");
            await this.checkForCapability("light_mode");
        }

        const capabilities = COLOR_CAPABILITIES.filter((capability) => this.hasCapability(capability));
        if (capabilities.length === 0) return;
        this.registerMultipleCapabilityListener(
            capabilities,
            (values: CapabilityValues) => this.setColorValues(values),
            COMMAND_DEBOUNCE_MS,
        );
    }

    private async setPower(on: boolean): Promise<void> {
        const bulb = this.requireDevice();
        await this.runCommandWithOptimisticCapability("onoff", on, () => bulb.setSwitch(on));
    }

    private async setDim(dim: number): Promise<void> {
        const bulb = this.requireDevice();
        if (dim === 0) {
            await this.runCommandWithOptimisticCapabilities([
                {capability: "onoff", value: false},
                {capability: "dim", value: 0},
            ], () => bulb.setSwitch(false));
            return;
        }
        await this.runCommandWithOptimisticCapabilities([
            {capability: "onoff", value: true},
            {capability: "dim", value: dim},
        ], () => {
            const percent = this.dimPercent(dim);
            const keepColor = (bulb.constructor as typeof BasicBulb).brightnessResetsColor
                && this.getCapabilityValue("light_mode") === "color";
            return keepColor
                ? bulb.setColor(this.getCapabilityValue("light_hue") * 360, this.getCapabilityValue("light_saturation") * 100, percent)
                : bulb.setBrightness(percent);
        });
    }

    private async setColorValues(values: CapabilityValues): Promise<void> {
        const bulb = this.requireDevice();
        if (values.light_temperature !== undefined || values.light_mode === "temperature") {
            await this.setWhiteLight(bulb, values.light_temperature ?? this.getCapabilityValue("light_temperature"));
            return;
        }
        await this.setColor(bulb, values);
    }

    /** Homey light_temperature 0 is cold and 1 is warm, the API is the reverse. */
    private async setWhiteLight(bulb: BasicBulb, temperature: unknown): Promise<void> {
        const bulbClass = bulb.constructor as typeof BasicBulb;
        if (bulbClass.hasColorTemp && typeof temperature === "number") {
            const colorTemp = Math.round((1 - temperature) * 100);
            await this.runCommandWithOptimisticCapabilities([
                {capability: "light_mode", value: "temperature"},
                {capability: "light_temperature", value: temperature},
            ], () => bulb.setColorTemp(colorTemp));
            return;
        }
        // Models without a colour temperature switch to white by brightness
        await this.runCommandWithOptimisticCapability("light_mode", "temperature", () => bulb.setBrightness(this.dimPercent()));
    }

    private async setColor(bulb: BasicBulb, values: CapabilityValues): Promise<void> {
        const hue = Number(values.light_hue ?? this.getCapabilityValue("light_hue"));
        const saturation = Number(values.light_saturation ?? this.getCapabilityValue("light_saturation"));
        await this.runCommandWithOptimisticCapabilities([
            {capability: "light_hue", value: hue},
            {capability: "light_saturation", value: saturation},
            {capability: "light_mode", value: "color"},
        ], () => bulb.setColor(hue * 360, saturation * 100, this.dimPercent()));
    }

    /** dim 0 means off, so a colour command that turns the bulb on uses full brightness. */
    private dimPercent(dim = Number(this.getCapabilityValue("dim"))): number {
        return dim > 0 ? Math.max(1, Math.round(dim * 100)) : 100;
    }

    private requireDevice(): BasicBulb {
        if (!this.device) throw new Error("Light is not connected");
        return this.device;
    }

    public async getDevice(setAvailableOnSuccess = true): Promise<void> {
        const veSync: VeSync = (this.homey.app as VeSyncApp).veSync;
        if (veSync === null || !veSync.isLoggedIn()) {
            await this.setUnavailable(this.homey.__("devices.failed_login"));
            throw new Error("Failed to login. Please use the repair function.");
        }

        const device = await this.findVeSyncDevice(veSync);
        if (!(device instanceof BasicBulb)) {
            this.error("Device is undefined or is not a VeSync bulb");
            await this.setUnavailable(this.homey.__("devices.not_found"));
            throw new Error("Device is undefined or is not a VeSync bulb");
        }

        this.device = device;
        const status = await this.device.getStatus().catch(async (reason: unknown) => {
            await this.handleDeviceStatusFailure(getErrorMessage(reason));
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
            this.log("Device is undefined");
            return;
        }

        const status = await this.device.getStatus().catch(async (reason: unknown) => {
            await this.handleDeviceStatusFailure(getErrorMessage(reason), true);
            return null;
        });
        if (!status) return;
        if (status.msg !== "request success") {
            await this.handleDeviceStatusFailure(status.msg, true);
            return;
        }

        await this.markDeviceOnline();
        const bulb = this.device.status;
        if (!bulb) return;

        await this.setCapabilityIfPresent("onoff", bulb.enabled);
        await this.setCapabilityIfPresent("dim", bulb.brightness / 100);
        if (bulb.colorTemp !== undefined) {
            await this.setCapabilityIfPresent("light_temperature", 1 - bulb.colorTemp / 100);
        }
        if (bulb.hue !== undefined) {
            await this.setCapabilityIfPresent("light_hue", bulb.hue / 360);
        }
        if (bulb.saturation !== undefined) {
            await this.setCapabilityIfPresent("light_saturation", bulb.saturation / 100);
        }
        if (bulb.colorMode !== undefined) {
            await this.setCapabilityIfPresent("light_mode", bulb.colorMode === "color" ? "color" : "temperature");
        }
    }
}

module.exports = BulbDevice;
