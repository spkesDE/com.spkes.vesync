import HumidifierDeviceBase from "../../lib/HumidifierDeviceBase";
import Oasis450SDevice from "../../tsvesync/devices/humidifier/Oasis450S";
import DeviceModes from "../../tsvesync/enum/DeviceModes";

class Oasis450S extends HumidifierDeviceBase {
    private capabilitiesAddition: string[] = [
        "oasis450sCapability",
        "onoff",
        "measure_humidity",
        "alarm_water_lacks",
        "fanSpeed0to9",
        "warmFanSpeed0to3",
        "display_toggle"
    ]

    device!: Oasis450SDevice

    async onInit() {
        await Promise.all(this.capabilitiesAddition.map((capability) => this.checkForCapability(capability)));
        await super.onInit();

        this.registerModeListeners("oasis450sCapability", "fanSpeed0to9");

        this.registerCapabilityListener("warmFanSpeed0to3", async (value) => {
            await this.runCommandWithOptimisticCapability("warmFanSpeed0to3", value, () => this.setMode("warm_fan_speed_" + value));
        })

        this.log('Oasis450S has been initialized');
    }

    async onAdded() {
        this.log('Oasis450S has been added');
    }

    async onSettings(settings: { oldSettings: any, newSettings: any, changedKeys: string[] }): Promise<string | void> {
        await super.onSettings(settings);
        this.log('Oasis450S settings where changed');
    }

    async onRenamed(name: string) {
        this.log('Oasis450S was renamed');
    }

    async onDeleted() {
        await super.onDeleted();
        this.log('Oasis450S has been deleted');
    }

    async setMode(value: string) {
        if (!this.device.status) {
            this.error("Oasis450S is not connected");
            return;
        }
        const status = this.device.status;
        if (value.startsWith("fan_speed_")) {
            this.log("Mode: " + value);
            let level = Number(value.replace("fan_speed_", ""));
            await this.runCommandWithOptimisticCapabilities([
                {capability: 'onoff', value: level > 0},
                ...this.getOptimisticFanSpeedUpdates(level),
            ], async () => {
                if (status.mode === "sleep") {
                    this.assertCommandSucceeded(await this.device.setHumidityMode(DeviceModes.Manual));
                }
                return this.device.setLevel(level);
            });
            return;
        }
        if (value.startsWith("warm_fan_speed_")) {
            let level = Number(value.replace("warm_fan_speed_", ""));
            this.assertCommandSucceeded(await this.device.setWarmLevel(level));
            return;
        }
        await super.setMode(value);
    }

    async updateDevice(): Promise<void> {
        await super.updateDevice();
        if (this.device.status && this.getAvailable()) {
            await this.setCapabilityIfPresent('onoff', this.device.status.enabled);
            await this.updateModeCapability("oasis450sCapability");
            if (this.device.status.enabled) {
                await this.setCapabilityIfPresent('warmFanSpeed0to3', this.device.status.warm_mist_level);
            }
            this.log("Device has been updated!");
        }
    }


}

module.exports = Oasis450S;
