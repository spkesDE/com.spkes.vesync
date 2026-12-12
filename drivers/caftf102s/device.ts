import AirFryerDeviceBase from "../../lib/AirFryerDeviceBase";

class CAFTF102SDevice extends AirFryerDeviceBase {
    private capabilitiesAddition: string[] = [
        "onoff",
        "airfryerProgram",
        "measure_airfryer_remaining_time",
        "airfryerCookStatus",
        "measure_airfryer_hold_time",
        "measure_airfryer_cook_set_time",
        "target_temperature",
        "measure_temperature",
        "measure_airfryer_current_remaining_time"
    ]

    async onInit() {
        for (const capability of this.capabilitiesAddition) {
            await this.checkForCapability(capability);
        }
        await super.onInit();
        this.log('CAFTF102S Dual Blaze TwinFry has been initialized');
    }

    async onAdded() {
        this.log('CAFTF102S Dual Blaze TwinFry has been added');
    }

    async onSettings({oldSettings: {}, newSettings: {}, changedKeys: []}): Promise<string | void> {
        this.log('CAFTF102S Dual Blaze TwinFry settings where changed');
    }

    async onRenamed(name: string) {
        this.log('CAFTF102S Dual Blaze TwinFry was renamed');
    }

    async onDeleted() {
        await super.onDeleted();
        this.log('CAFTF102S Dual Blaze TwinFry has been deleted');
    }
}

module.exports = CAFTF102SDevice;
