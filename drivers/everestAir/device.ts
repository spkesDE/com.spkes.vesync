import PurifierDeviceBase from "../../lib/PurifierDeviceBase";

class EverestAir extends PurifierDeviceBase {
    private capabilitiesAddition: string[] = [
        "everestAirCapability",
        "fanSpeed0to4",
        "onoff",
        "measure_pm25",
        "alarm_pm25",
        "measure_filter_life",
        "alarm_filter_life",
        "display_toggle"
    ]

    async onInit() {
        await Promise.all(this.capabilitiesAddition.map((capability) => this.checkForCapability(capability)));
        await super.onInit();

        this.registerModeListeners("everestAirCapability", "fanSpeed0to4");

        this.log('Vital100s has been initialized');
    }

    async setMode(value: string) {
        if (!this.device.status) {
            this.error("Vital100s is not connected");
            return;
        }
        await super.setMode(value);
    }

    async onAdded() {
        this.log('Vital100s has been added');
    }


    async onSettings({oldSettings: {}, newSettings: {}, changedKeys: []}): Promise<string | void> {
        this.log('Vital100s settings where changed');
    }

    async onRenamed(name: string) {
        this.log('Vital100s was renamed');
    }

    async onDeleted() {
        await super.onDeleted();
        this.log('Vital100s has been deleted');
    }

    async updateDevice(): Promise<void> {
        await super.updateDevice();
        if (this.device.status && this.getAvailable()) {
            await this.setCapabilityIfPresent('onoff', this.device.status.enabled);
            await this.updateModeCapability("everestAirCapability");
        }
        this.log("Updating device status!");
    }

}

module.exports = EverestAir;
