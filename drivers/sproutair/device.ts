import PurifierDeviceBase from "../../lib/PurifierDeviceBase";

class SproutAir extends PurifierDeviceBase {
    private capabilitiesAddition: string[] = [
        "sproutAirCapability",
        "fanSpeed0to3",
        "onoff",
        "measure_pm25",
        "alarm_pm25",
        "display_toggle",
        "nightlight_toggle"
    ]

    async onInit() {
        await Promise.all(this.capabilitiesAddition.map((capability) => this.checkForCapability(capability)));
        await super.onInit();

        this.registerModeListeners("sproutAirCapability", "fanSpeed0to3");

        this.log('SproutAir has been initialized');
    }

    async setMode(value: string) {
        await super.setMode(value);
    }

    async onAdded() {
        this.log('SproutAir has been added');
    }


    async onSettings({oldSettings: {}, newSettings: {}, changedKeys: []}): Promise<string | void> {
        this.log('SproutAir settings where changed');
    }

    async onRenamed(name: string) {
        this.log('SproutAir was renamed');
    }

    async onDeleted() {
        await super.onDeleted();
        this.log('SproutAir has been deleted');
    }

    async updateDevice(): Promise<void> {
        await super.updateDevice();
        if (this.device.status) {
            await this.updateModeCapability("sproutAirCapability");
        }
        this.log("Updating device status!");
    }

}

module.exports = SproutAir;
