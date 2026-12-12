
import TowerFanDeviceBase from "../../lib/TowerFanDeviceBase";

class F422S extends TowerFanDeviceBase {
    protected readonly modeCapability = "f422sCapability";

    private capabilitiesAddition: string[] = [
        "onoff",
        "display_toggle",
        "oscillation_toggle",
        "f422sCapability",
        'measure_temperature',
        'fanSpeed0to12',
        "mute_toggle",
    ]

    async onInit() {
        await Promise.all(this.capabilitiesAddition.map((capability) => this.checkForCapability(capability)));
        await super.onInit();

        this.registerCapabilityListener("fanSpeed0to12", (value) => this.setMode("fan_speed_" + value));

        this.log('F422S has been initialized');
    }

    async onAdded() {
        this.log('F422S has been added');
    }

    async onSettings({oldSettings: {}, newSettings: {}, changedKeys: []}): Promise<string | void> {
        this.log('F422S settings where changed');
    }

    async onRenamed(name: string) {
        this.log('F422S was renamed');
    }

    async onDeleted() {
        await super.onDeleted();
        this.log('F422S has been deleted');
    }

    async updateDevice(){
        await super.updateDevice();

        this.log("Updating device status!");
    }


}

module.exports = F422S;
