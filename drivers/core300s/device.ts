import PurifierDeviceBase from "../../lib/PurifierDeviceBase";

class Core300S extends PurifierDeviceBase {
    private capabilitiesAddition: string[] = [
        "core300sCapability",
        "onoff",
        "fanSpeed0to5",
        "measure_pm25",
        "alarm_pm25",
        "measure_filter_life",
        "alarm_filter_life",
        "display_toggle"
    ]

    async onInit() {
        await Promise.all(this.capabilitiesAddition.map((capability) => this.checkForCapability(capability)));
        await super.onInit();
        this.registerModeListeners("core300sCapability", "fanSpeed0to5");

        this.log('Core300S has been initialized');
    }

    async setMode(value: string) {
        if (!this.device.status) {
            this.error("Core300S is not connected");
            return;
        }
        await super.setMode(value);
    }

    async onAdded() {
        this.log('Core300S has been added');
    }

    async onSettings({oldSettings: {}, newSettings: {}, changedKeys: []}): Promise<string | void> {
        this.log('Core300S settings where changed');
    }

    async onRenamed(name: string) {
        this.log('Core300S was renamed');
    }

    async onDeleted() {
        await super.onDeleted();
        this.log('Core300S has been deleted');
    }

    async updateDevice(): Promise<void> {
        await super.updateDevice();
        if (this.device.status && this.getAvailable()) {
            await this.setCapabilityIfPresent('onoff', this.device.status.enabled);
            await this.updateModeCapability("core300sCapability");
        }
        this.log("Updating device status!");
    }


}

module.exports = Core300S;
