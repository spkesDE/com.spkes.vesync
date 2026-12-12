import HumidifierDeviceBase from "../../lib/HumidifierDeviceBase";

class Dual200s extends HumidifierDeviceBase {
    private capabilitiesAddition: string[] = [
        "dual200sCapability",
        "fanSpeed0to3",
        "onoff",
        "measure_humidity",
        "alarm_water_lacks",
        "display_toggle"
    ]

    async onInit() {
        await Promise.all(this.capabilitiesAddition.map((capability) => this.checkForCapability(capability)));
        await super.onInit();
        this.registerModeListeners("dual200sCapability", "fanSpeed0to3");

        this.log('Dual200s has been initialized');
    }

    async setMode(value: string) {
        if (!this.device.status) {
            this.error("Dual200S is not connected");
            return;
        }
        await super.setMode(value);
    }

    async updateDevice(): Promise<void> {
        await super.updateDevice();
        if (this.device.status && this.getAvailable()) {
            await this.setCapabilityIfPresent('onoff', this.device.status.enabled);
            await this.updateModeCapability("dual200sCapability");
        }
        this.log("Updating device status!");
    }

    async onAdded() {
        this.log('Dual200s has been added');
    }

    async onSettings(settings: { oldSettings: any, newSettings: any, changedKeys: string[] }): Promise<string | void> {
        await super.onSettings(settings);
        this.log('Dual200s settings where changed');
    }

    async onRenamed(name: string) {
        this.log('Dual200s was renamed');
    }

    async onDeleted() {
        await super.onDeleted();
        this.log('Dual200s has been deleted');
    }

}

module.exports = Dual200s;
