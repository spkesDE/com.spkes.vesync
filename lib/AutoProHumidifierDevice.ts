import HumidifierDeviceBase from "./HumidifierDeviceBase";
import DeviceModes from "../tsvesync/enum/DeviceModes";

/** Homey device for the humidifiers that share the Superior 6000S API. */
export default abstract class AutoProHumidifierDevice extends HumidifierDeviceBase {
    protected abstract readonly levelCapability: string;

    async onInit() {
        await super.onInit();
        this.registerCapabilityListener("onoff", (value) => this.setMode(value ? "on" : "off"));
        this.registerCapabilityListener("humidifierMode", (mode) => this.setMode(mode));
        this.registerCapabilityListener(this.levelCapability, (level) =>
            level === 0 ? this.setMode("off") : this.setManualLevel(level));
        this.log(`${this.driver.id} has been initialized`);
    }

    async setMode(value: string) {
        if (!this.device) throw new Error("Humidifier is not connected");

        if (value === DeviceModes.Manual) {
            await this.setManualLevel(this.device.status?.mist_level ?? 1);
        } else if (value === DeviceModes.Auto || value === DeviceModes.Sleep) {
            const poweredOn = this.getCapabilityValue("onoff") === true;
            await this.runCommandWithOptimisticCapabilities([
                {capability: "onoff", value: true},
                {capability: "humidifierMode", value},
            ], async () => {
                if (!poweredOn) this.assertCommandSucceeded(await this.device.setSwitch(true));
                return this.device.setHumidityMode(value);
            });
        } else {
            await super.setMode(value);
            if (value === "off") await this.setCapabilityOptimistically("humidifierMode", "off");
        }
    }

    private async setManualLevel(level: number): Promise<void> {
        if (!this.device) throw new Error("Humidifier is not connected");

        const poweredOn = this.getCapabilityValue("onoff") === true;
        const isManual = this.getCapabilityValue("humidifierMode") === DeviceModes.Manual;
        await this.runCommandWithOptimisticCapabilities([
            {capability: "onoff", value: true},
            {capability: "humidifierMode", value: DeviceModes.Manual},
            {capability: this.levelCapability, value: level},
        ], async () => {
            if (!poweredOn) this.assertCommandSucceeded(await this.device.setSwitch(true));
            // The level is refused in the other modes
            if (!isManual) this.assertCommandSucceeded(await this.device.setHumidityMode(DeviceModes.Manual));
            return this.device.setLevel(level);
        });
    }

    async updateDevice(): Promise<void> {
        await super.updateDevice();
        const status = this.device?.status;
        if (!status || !this.getAvailable()) return;

        await this.setCapabilityIfPresent("onoff", status.enabled);
        // The Superior 6000S has a second automatic mode named humidity
        const mode = status.mode === DeviceModes.Humidity ? DeviceModes.Auto : status.mode;
        await this.setCapabilityIfPresent("humidifierMode", status.enabled ? mode : "off");
        await this.setCapabilityIfPresent("display_toggle", status.indicator_light_switch);
    }
}
