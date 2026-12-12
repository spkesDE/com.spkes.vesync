import PurifierDeviceBase from "./PurifierDeviceBase";
import DeviceModes from "../tsvesync/enum/DeviceModes";

/** Homey device for the purifiers that share the Vital Pet and Eleva API. */
export default abstract class ModePurifierDevice extends PurifierDeviceBase {
    protected abstract readonly levelCapability: string;

    async onInit() {
        this.registerCapabilityListener("onoff", (value) => this.setMode(value ? "on" : "off"));
        this.registerCapabilityListener("purifierMode", (mode) => this.setMode(mode));
        this.registerCapabilityListener(this.levelCapability, (level) =>
            this.setMode(level === 0 ? "off" : `fan_speed_${level}`));
        await super.onInit();
        this.log(`${this.driver.id} has been initialized`);
    }

    async setMode(value: string) {
        if (!this.device) throw new Error("Air purifier is not connected");

        await super.setMode(value);
        // "on" keeps the last mode of the device, the next poll reads it
        if (value === "on") return;
        const mode = value.startsWith("fan_speed_") ? DeviceModes.Manual : value;
        await this.setCapabilityOptimistically("purifierMode", mode);
    }

    async updateDevice(): Promise<void> {
        await super.updateDevice();
        const status = this.device?.status;
        if (!status || !this.getAvailable()) return;

        await this.setCapabilityIfPresent("purifierMode", status.enabled ? status.mode : "off");
    }
}
