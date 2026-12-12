import HomeyDriverBase from "../../lib/HomeyDriverBase";
import CS358 from "../../tsvesync/devices/airfryer/CS358";

class CS358Driver extends HomeyDriverBase {
    protected readonly deviceClasses = [CS358];

    async onInit() {
        await super.onInit();
        this.homey.flow.getActionCard("startPresetCS358").registerRunListener(async (args) => {
            // Selecting the program first loads its default temperature and time
            await args.device.triggerCapabilityListener("airfryerProgram", args.preset);
            await args.device.startPreset(args.preset);
        });
        this.homey.flow.getActionCard("stopCookCS358").registerRunListener(async (args) =>
            args.device.stopCooking());
    }
}

module.exports = CS358Driver;
