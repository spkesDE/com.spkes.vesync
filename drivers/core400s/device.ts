import PurifierDeviceBase from "../../lib/PurifierDeviceBase";

class Core400s extends PurifierDeviceBase {
    private capabilitiesAddition: string[] = [
        "core400sCapability",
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

        this.registerModeListeners("core400sCapability", "fanSpeed0to4");

        this.log('Core400s has been initialized');
    }

    async setMode(value: string) {
        if (!this.device.status) {
            this.error("Core400s is not connected");
            return;
        }
        await super.setMode(value);
    }

    async onAdded() {
        this.log('Core400s has been added');
    }


    async onSettings({oldSettings: {}, newSettings: {}, changedKeys: []}): Promise<string | void> {
        this.log('Core400s settings where changed');
    }

    async onRenamed(name: string) {
        this.log('Core400s was renamed');
    }

    async onDeleted() {
        await super.onDeleted();
        this.log('Core400s has been deleted');
    }

    async updateDevice(): Promise<void> {
        await super.updateDevice();
        if (this.device.status && this.getAvailable()) {
            await this.setCapabilityIfPresent('onoff', this.device.status.enabled);
            await this.updateModeCapability("core400sCapability");
        }
        this.log("Updating device status!");
    }

}

module.exports = Core400s;
