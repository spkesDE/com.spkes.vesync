import PurifierDeviceBase from "../../lib/PurifierDeviceBase";

class LV131SDevice extends PurifierDeviceBase {
    private capabilitiesAddition: string[] = [
        "lv131sCapability",
        "onoff",
        "fanSpeed0to3",
        "sensor_air_quality",
        "measure_filter_life",
        "alarm_filter_life",
        "display_toggle"
    ]

    async onInit() {
        await Promise.all(this.capabilitiesAddition.map((capability) => this.checkForCapability(capability)));
        await super.onInit();
        this.registerModeListeners("lv131sCapability", "fanSpeed0to3");

        this.log('LV131S has been initialized');
    }

    async setMode(value: string) {
        if (!this.device.status) {
            this.error("LV131S is not connected");
            return;
        }
        await super.setMode(value);
    }

    async onAdded() {
        this.log('LV131S has been added');
    }

    async onSettings({oldSettings: {}, newSettings: {}, changedKeys: []}): Promise<string | void> {
        this.log('LV131S settings where changed');
    }

    async onRenamed(name: string) {
        this.log('LV131S was renamed');
    }

    async onDeleted() {
        await super.onDeleted();
        this.log('LV131S has been deleted');
    }

    async updateDevice(): Promise<void> {
        await super.updateDevice();
        if (this.device.status && this.getAvailable()) {
            await this.setCapabilityIfPresent('onoff', this.device.status.mode != "off");
            await this.updateModeCapability("lv131sCapability");
            if(this.hasCapability("sensor_air_quality")){
                this.setCapabilityValue("sensor_air_quality", this.device.status.air_quality).catch(this.error);
            }
        }
        this.log("Updating device status!");
    }


}

module.exports = LV131SDevice;
