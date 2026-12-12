import HumidifierDeviceBase from "../../lib/HumidifierDeviceBase";
import LV600S from "../../tsvesync/devices/humidifier/LV600S";
import DeviceModes from "../../tsvesync/enum/DeviceModes";

class LV600SDevice extends HumidifierDeviceBase {
    private capabilitiesAddition: string[] = [
        "lv600sCapability",
        "onoff",
        "measure_humidity",
        "alarm_water_lacks",
        "fanSpeed0to9",
        "warmFanSpeed0to3",
        "display_toggle"
    ]

    //TODO: Flow for: Fan Speed, Warm Mist Speed, Display, Night light
    //TODO: Device Settings target Humidity
    device!: LV600S


    async onInit() {
        await Promise.all(this.capabilitiesAddition.map((capability) => this.checkForCapability(capability)));
        await super.onInit();

        this.registerModeListeners("lv600sCapability", "fanSpeed0to9");

        this.registerCapabilityListener("warmFanSpeed0to3", async (value) => {
            await this.runCommandWithOptimisticCapability("warmFanSpeed0to3", value, () => this.setMode("warm_fan_speed_" + value));
        })

        this.log('LV600S has been initialized');
    }

    async onAdded() {
        this.log('LV600S has been added');
    }

    async onSettings(settings: { oldSettings: any, newSettings: any, changedKeys: string[] }): Promise<string | void> {
        await super.onSettings(settings);
        this.log('LV600S settings where changed');
    }

    async onRenamed(name: string) {
        this.log('LV600S was renamed');
    }

    async onDeleted() {
        await super.onDeleted();
        this.log('LV600S has been deleted');
    }

    async setMode(value: string) {
        if (!this.device.status) {
            this.error("LV600S is not connected");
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
                    this.assertCommandSucceeded(await this.device.setHumidityMode(DeviceModes.Humidity));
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
        if (value === "auto") {
            this.log("Mode: " + value);
            await this.runCommandWithOptimisticCapability('onoff', true, async () => {
                if (!status.enabled) {
                    this.assertCommandSucceeded(await this.device.setSwitch(true));
                }
                return this.device.setHumidityMode(DeviceModes.Humidity);
            });
            return;
        }
        await super.setMode(value);
    }

    async updateDevice(): Promise<void> {
        await super.updateDevice();
        if (this.device.status && this.getAvailable()) {
            await this.setCapabilityIfPresent('onoff', this.device.status.enabled);
            await this.updateModeCapability("lv600sCapability");
            if (this.device.status.enabled) {
                await this.setCapabilityIfPresent('warmFanSpeed0to3', this.device.status.warm_mist_level);
            }
            this.log("Device has been updated!");
        }
    }


}

module.exports = LV600SDevice;
