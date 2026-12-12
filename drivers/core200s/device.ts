import PurifierDeviceBase from "../../lib/PurifierDeviceBase";

class Core200S extends PurifierDeviceBase {
    private capabilitiesAddition: string[] = [
        "core200sCapability",
        "fanSpeed0to3",
        "onoff",
        "measure_filter_life",
        "alarm_filter_life",
        "display_toggle",
        "nightlight_toggle",
    ]

    async onInit() {
        await Promise.all(this.capabilitiesAddition.map((capability) => this.checkForCapability(capability)));
        await super.onInit();
        this.registerModeListeners("core200sCapability", "fanSpeed0to3");
        this.log('Core200S has been initialized');
    }

    async setMode(mode: string) {
        if (!this.device.status) {
            this.error("Core200S is not connected");
            return;
        }
        await super.setMode(mode);
    }

    async updateDevice(): Promise<void> {
        await super.updateDevice().catch(this.error);
        if (this.device.status && this.getAvailable()) {
            await this.setCapabilityIfPresent('onoff', this.device.status.enabled);
            await this.updateModeCapability("core200sCapability");
        }
        this.log("Updating device status!");
    }

    async onAdded() {
        this.log('Core200S has been added');
    }

    async onSettings({oldSettings: {}, newSettings: {}, changedKeys: []}): Promise<string | void> {
        this.log('Core200S settings where changed');
    }

    async onRenamed(name: string) {
        this.log('Core200S was renamed');
    }

}

module.exports = Core200S;
