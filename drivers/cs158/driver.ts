import HomeyDriverBase from "../../lib/HomeyDriverBase";
import CS158 from "../../tsvesync/devices/airfryer/CS158";

class CS158Driver extends HomeyDriverBase {
    protected readonly deviceClasses = [CS158];

    async onInit() {
        await super.onInit();
        this.homey.flow.getActionCard("startPresetCS158").registerRunListener(async (args) => {
            // Selecting the program first loads its default temperature and time
            await args.device.triggerCapabilityListener("airfryerProgram", args.preset);
            await args.device.startPreset(args.preset);
        });
        this.homey.flow.getActionCard("stopCookCS158").registerRunListener(async (args) =>
            args.device.stopCooking());
    }
}

module.exports = CS158Driver;
