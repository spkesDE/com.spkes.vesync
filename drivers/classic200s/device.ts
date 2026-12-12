import HumidifierDeviceBase from "../../lib/HumidifierDeviceBase";


class Classic200s extends HumidifierDeviceBase {

    private capabilitiesAddition: string[] = [
        "classic200sCapability",
        "onoff",
        "measure_humidity",
        "alarm_water_lacks",
        "fanSpeed0to9",
        "display_toggle",
    ]

    /**
     * onInit is called when the device is initialized.
     */
    async onInit() {
        await Promise.all(this.capabilitiesAddition.map((capability) => this.checkForCapability(capability)));
        await super.onInit();
        this.registerModeListeners("classic200sCapability", "fanSpeed0to9");
        this.log('Classic200s has been initialized');
    }

    async setMode(value: string) {
        if (!this.device.status) {
            this.error("Classic200s is not connected");
            return;
        }
        await super.setMode(value);
    }

    async updateDevice(): Promise<void> {
        await super.updateDevice();
        if (this.device.status && this.getAvailable()) {
            await this.setCapabilityIfPresent('onoff', this.device.status.enabled);
            await this.updateModeCapability("classic200sCapability");
        }
        this.log("Updating device status!");
    }

    async onAdded() {
        this.log('Classic200s has been added');
    }

    async onSettings(settings: { oldSettings: any, newSettings: any, changedKeys: string[] }): Promise<string | void> {
        await super.onSettings(settings);
        this.log('Classic200s settings where changed');
    }

    async onRenamed(name: string) {
        this.log('Classic200s was renamed');
    }

    async onDeleted() {
        await super.onDeleted();
        this.log('Classic200s has been deleted');
    }

}

module.exports = Classic200s;
