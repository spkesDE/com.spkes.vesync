import type VeSyncApp from "../../app";
import type VeSync from "../../tsvesync/VeSync";
import BasicOutlet from "../../tsvesync/lib/BasicOutlet";
import HomeyDeviceBase from "../../lib/HomeyDeviceBase";
import {getErrorMessage} from "../../lib/utils/error";

/** Homey device for every VeSync outlet. The API class is known after login, so the optional capabilities are added then. */
class OutletDevice extends HomeyDeviceBase {
    device!: BasicOutlet;

    async onInit() {
        this.registerCapabilityListener("onoff", (value) => this.setPower(value));
        if (this.hasCapability("nightlight_toggle")) this.registerNightLightListener();
        await this.startDevicePolling(
            () => this.getDevice(false),
            () => this.updateDevice(),
        );
    }

    private async setPower(value: boolean): Promise<void> {
        if (!this.device) throw new Error("Outlet is not connected");
        await this.runCommandWithOptimisticCapability("onoff", value, () => this.device.setSwitch(value));
    }

    private registerNightLightListener(): void {
        this.registerCapabilityListener("nightlight_toggle", (value) => {
            if (!this.device) throw new Error("Outlet is not connected");
            return this.runCommandWithOptimisticCapability("nightlight_toggle", value, () => this.device.setNightLight(value));
        });
    }

    public async getDevice(setAvailableOnSuccess = true): Promise<void> {
        const veSync: VeSync = (this.homey.app as VeSyncApp).veSync;
        if (veSync === null || !veSync.isLoggedIn()) {
            await this.setUnavailable(this.homey.__("devices.failed_login"));
            throw new Error("Failed to login. Please use the repair function.");
        }

        const device = await this.findVeSyncDevice(veSync);
        if (!(device instanceof BasicOutlet)) {
            this.error("Device is undefined or is not a VeSyncOutlet");
            await this.setUnavailable(this.homey.__("devices.not_found"));
            throw new Error("Device is undefined or is not a VeSyncOutlet");
        }

        this.device = device;
        await this.addOutletCapabilities();

        const status = await this.device.getStatus().catch(async (reason: unknown) => {
            await this.handleDeviceStatusFailure(getErrorMessage(reason));
            return null;
        });
        if (!status) {
            throw this.handledDeviceStatusError("Cannot get device status. Device status request failed");
        }

        if (setAvailableOnSuccess) {
            await this.setAvailable();
        }
    }

    private async addOutletCapabilities(): Promise<void> {
        const outlet = this.device.constructor as typeof BasicOutlet;
        if (outlet.hasEnergy) {
            await this.checkForCapability("measure_power");
            await this.checkForCapability("measure_voltage");
        }
        if (outlet.hasNightLight && !this.hasCapability("nightlight_toggle")) {
            await this.checkForCapability("nightlight_toggle");
            this.registerNightLightListener();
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
        if (!status) {
            return;
        }

        await this.markDeviceOnline();
        await this.setCapabilityIfPresent("onoff", status.enabled);
        await this.setCapabilityIfPresent("measure_power", status.power ?? 0);
        await this.setCapabilityIfPresent("measure_voltage", status.voltage ?? 0);
        await this.setCapabilityIfPresent("nightlight_toggle", status.nightLight === "on");
    }
}

module.exports = OutletDevice;
