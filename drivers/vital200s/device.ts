import PurifierDeviceBase from "../../lib/PurifierDeviceBase";

class Vital200s extends PurifierDeviceBase {
    private capabilitiesAddition: string[] = [
        "vital200sCapability",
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

        this.registerModeListeners("vital200sCapability", "fanSpeed0to4");

        this.log('Vital200s has been initialized');
    }

    async setMode(value: string) {
        await super.setMode(value);
    }

    async onAdded() {
        this.log('Vital200s has been added');
    }


    async onSettings({oldSettings: {}, newSettings: {}, changedKeys: []}): Promise<string | void> {
        this.log('Vital200s settings where changed');
    }

    async onRenamed(name: string) {
        this.log('Vital200s was renamed');
    }

    async onDeleted() {
        await super.onDeleted();
        this.log('Vital200s has been deleted');
    }

    async updateDevice(): Promise<void> {
        await super.updateDevice();
        if (this.device.status) {
            await this.updateModeCapability("vital200sCapability");
        }
        this.log("Updating device status!");
    }

}

module.exports = Vital200s;
