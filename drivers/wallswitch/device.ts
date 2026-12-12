import VeSync from "../../tsvesync/VeSync";
import VeSyncApp from "../../app";
import BasicWallSwitch from "../../tsvesync/lib/BasicWallSwitch";
import DimmerSwitch from "../../tsvesync/devices/wallswitch/DimmerSwitch";
import HomeyDeviceBase from "../../lib/HomeyDeviceBase";
import {getErrorMessage} from "../../lib/utils/error";

/** Homey device for the Etekcity wall switches and the dimmer. */
class WallSwitchDevice extends HomeyDeviceBase {
    device!: BasicWallSwitch;

    async onInit() {
        this.registerCapabilityListener("onoff", (value) =>
            this.runCommandWithOptimisticCapability("onoff", value, () => this.getSwitch().setSwitch(value)));
        await this.startDevicePolling(
            () => this.getDevice(),
            () => this.updateDevice(),
        );
    }

    private getSwitch(): BasicWallSwitch {
        if (!this.device) throw new Error("Switch is not connected");
        return this.device;
    }

    private getDimmer(): DimmerSwitch {
        const device = this.getSwitch();
        if (!(device instanceof DimmerSwitch)) throw new Error("Device is not a dimmer");
        return device;
    }

    private async getDevice(): Promise<void> {
        const veSync: VeSync = (this.homey.app as VeSyncApp).veSync;
        if (veSync === null || !veSync.isLoggedIn()) {
            await this.setUnavailable(this.homey.__("devices.failed_login"));
            throw new Error("Failed to login. Please use the repair function.");
        }

        const device = await this.findVeSyncDevice(veSync);
        if (!(device instanceof BasicWallSwitch)) {
            this.error("Device is undefined or is not a VeSync wall switch");
            await this.setUnavailable(this.homey.__("devices.not_found"));
            throw new Error("Device is undefined or is not a VeSync wall switch");
        }

        this.device = device;
        if (device instanceof DimmerSwitch) await this.addDimmerCapabilities();
    }

    private async addDimmerCapabilities(): Promise<void> {
        await this.checkForCapability("dim");
        await this.checkForCapability("display_toggle");
        this.registerCapabilityListener("dim", (value: number) => this.setDim(value));
        this.registerCapabilityListener("display_toggle", (value: boolean) =>
            this.runCommandWithOptimisticCapability("display_toggle", value, () => this.getDimmer().setIndicatorLight(value)));
    }

    /** Dim 0 turns the dimmer off, any other value sets the brightness and turns it on. */
    private async setDim(value: number): Promise<void> {
        if (value === 0) {
            await this.runCommandWithOptimisticCapabilities([
                {capability: "onoff", value: false},
                {capability: "dim", value: 0},
            ], () => this.getSwitch().setSwitch(false));
            return;
        }

        const brightness = Math.max(1, Math.round(value * 100));
        await this.runCommandWithOptimisticCapabilities([
            {capability: "onoff", value: true},
            {capability: "dim", value},
        ], () => this.getDimmer().setBrightness(brightness));
    }

    private async updateDevice(): Promise<void> {
        const response = await this.device.getStatus().catch(async (reason: unknown) => {
            await this.handleDeviceStatusFailure(getErrorMessage(reason), true);
            return null;
        });
        if (!response) return;

        const status = this.device.status;
        if (!status) {
            await this.handleDeviceStatusFailure(response.msg ?? "", true);
            return;
        }

        await this.markDeviceOnline();
        await this.setCapabilityIfPresent("onoff", status.enabled);
        await this.setCapabilityIfPresent("dim", status.enabled ? (status.brightness ?? 0) / 100 : 0);
        await this.setCapabilityIfPresent("display_toggle", status.indicatorLight ?? false);
    }
}

module.exports = WallSwitchDevice;
