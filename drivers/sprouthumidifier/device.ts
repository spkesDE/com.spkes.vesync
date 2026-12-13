import HumidifierDeviceBase from "../../lib/HumidifierDeviceBase";
import DeviceModes from "../../tsvesync/enum/DeviceModes";
import SproutHumidifierApi from "../../tsvesync/devices/humidifier/SproutHumidifier";

class SproutHumidifier extends HumidifierDeviceBase {
    declare device: SproutHumidifierApi;
    private previousDryingState?: string;
    private previousManualLevel?: number | null;
    private pendingCommand = Promise.resolve();

    /**
     * onInit is called when the device is initialized.
     */
    async onInit() {
        const capabilities: string[] = this.driver.manifest.capabilities;
        await Promise.all(capabilities.map((capability) => this.checkForCapability(capability)));
        await super.onInit();
        await this.setCapabilityOptions("measure_filter_life", {
            title: {en: "Wick filter", de: "Dochtfilter"},
        }).catch(this.error);
        await this.setCapabilityOptions("measure_hepa_filter_life", {
            title: {en: "HEPA filter", de: "HEPA-Filter"},
        }).catch(this.error);
        this.registerCapabilityListener("onoff", async (value) => {
            await this.setMode(value ? "on" : "off");
            await this.updateDevice();
        });
        this.registerCapabilityListener("sproutHumidifierCapability", (mode) => this.setMode(mode));
        this.registerCapabilityListener("fanSpeed0to2", (level) =>
            level === 0 ? this.setMode("off") : this.runCommand(() => this.setManualFanLevel(level)));
        this.registerCapabilityListener("sprout_drying", async (enabled) => {
            await this.runCommand(async () => {
                this.assertCommandSucceeded(await this.device.setDrying(enabled));
                await this.setCapabilityOptimistically("sprout_drying", enabled);
            });
            await this.updateDevice();
        });
        this.registerCapabilityListener("sprout_automatic_drying", (enabled) =>
            this.runCommand(async () => {
                this.assertCommandSucceeded(await this.device.setAutomaticDrying(enabled));
                await this.setCapabilityOptimistically("sprout_automatic_drying", enabled);
            }));
        this.log('SproutHumidifier has been initialized');
    }

    async setMode(value: string) {
        await this.runCommand(async () => {
            if (value === DeviceModes.Manual) {
                await this.setManualFanLevel(this.device.status?.manualFanLevel ?? 1);
                return;
            }
            if (value !== "on" && value !== "off" && !SproutHumidifierApi.hasMode(value)) {
                throw new Error("Invalid humidifier mode");
            }
            await super.setMode(value);
            if (value !== "on") await this.setCapabilityOptimistically("sproutHumidifierCapability", value);
            if (value === "off") await this.setCapabilityOptimistically("fanSpeed0to2", 0);
        });
    }

    private runCommand(command: () => Promise<void>): Promise<void> {
        const result = this.pendingCommand.then(() => {
            if (!this.device) throw new Error("Sprout Humidifier is not connected");
            return command();
        });
        this.pendingCommand = result.catch(() => {});
        return result;
    }

    private async setManualFanLevel(level: number): Promise<void> {
        if (!SproutHumidifierApi.hasLevel(level)) throw new Error("Invalid manual fan level");
        const poweredOn = this.getCapabilityValue("onoff") === true;
        const isManual = this.getCapabilityValue("sproutHumidifierCapability") === DeviceModes.Manual;
        await this.runCommandWithOptimisticCapabilities([
            {capability: "onoff", value: true},
            {capability: "sproutHumidifierCapability", value: DeviceModes.Manual},
            ...this.getOptimisticFanSpeedUpdates(level),
        ], async () => {
            if (!poweredOn) this.assertCommandSucceeded(await this.device.setSwitch(true));
            if (!isManual) this.assertCommandSucceeded(await this.device.setHumidityMode(DeviceModes.Manual));
            return this.device.setLevel(level);
        });
    }

    getManualFanLevel(): number | null {
        const status = this.device?.status;
        if (!this.getAvailable() || !status?.enabled || status.mode !== DeviceModes.Manual
            || status.dryingState === "running" || status.dryingState === "paused") {
            return null;
        }
        return status.manualFanLevel ?? null;
    }

    isDrying(): boolean {
        return this.getAvailable() && this.device?.status?.dryingState === "running";
    }

    async updateDevice(): Promise<void> {
        await super.updateDevice();
        const status = this.device?.status;
        if (!status || !this.getAvailable()) return;

        const mode = status.enabled ? status.mode : "off";
        const {dryingState, dryingRemaining, automaticDrying, wickFilterLife, hepaFilterLife} = status;
        await this.setCapabilityIfPresent("onoff", status.enabled);
        if (mode === "off" || SproutHumidifierApi.hasMode(mode)) {
            await this.setCapabilityIfPresent("sproutHumidifierCapability", mode);
        }
        if (automaticDrying !== undefined) await this.setCapabilityIfPresent("sprout_automatic_drying", automaticDrying);
        if (wickFilterLife !== undefined) await this.setCapabilityIfPresent("measure_filter_life", wickFilterLife);
        if (hepaFilterLife !== undefined) await this.setCapabilityIfPresent("measure_hepa_filter_life", hepaFilterLife);
        // While paused the device only waits to dry later, so it does not count as drying.
        if (dryingState !== undefined && dryingState !== "running") {
            await this.setCapabilityIfPresent("measure_drying_remaining", 0);
        } else if (dryingRemaining !== undefined) {
            await this.setCapabilityIfPresent("measure_drying_remaining", Math.ceil(dryingRemaining / 60));
        }
        if (dryingState !== undefined) {
            await this.setCapabilityIfPresent("sprout_drying", dryingState === "running");
            await this.setCapabilityIfPresent("sprout_drying_status", dryingState);
            const previousState = this.previousDryingState;
            this.previousDryingState = dryingState;
            if (previousState !== undefined && previousState !== dryingState) {
                await this.homey.flow.getDeviceTriggerCard("sprout_drying_status_changed").trigger(this, {
                    status: dryingState,
                }).catch(this.error);
            }
        }

        const manualLevel = this.getManualFanLevel();
        const previousLevel = this.previousManualLevel;
        this.previousManualLevel = manualLevel;
        if (manualLevel !== null && previousLevel !== undefined && previousLevel !== manualLevel) {
            await this.homey.flow.getDeviceTriggerCard("sprout_manual_fan_level_changed").trigger(this, {
                level: manualLevel,
            }).catch(this.error);
        }
    }

    async onAdded() {
        this.log('SproutHumidifier has been added');
    }

    async onSettings(settings: { oldSettings: any, newSettings: any, changedKeys: string[] }): Promise<string | void> {
        await super.onSettings(settings);
        this.log('SproutHumidifier settings where changed');
    }

    async onRenamed(name: string) {
        this.log('SproutHumidifier was renamed');
    }

    async onDeleted() {
        await super.onDeleted();
        this.log('SproutHumidifier has been deleted');
    }

}

module.exports = SproutHumidifier;
