import HomeyDriverBase from "../../lib/HomeyDriverBase";
import CAFDC601S from "../../tsvesync/devices/airfryer/CAFDC601S";

class TurboBlazeDriver extends HomeyDriverBase {
    protected readonly deviceClasses = [CAFDC601S];

    async onInit() {
        await super.onInit();
        this.homey.flow.getActionCard("startPresetCAFDC601S").registerRunListener(async (args) => {
            // Selecting the program first loads its default temperature and time
            await args.device.triggerCapabilityListener("airfryerProgram", args.preset);
            await args.device.startPreset(args.preset);
        });
        this.homey.flow.getActionCard("stopCookCAFDC601S").registerRunListener(async (args) =>
            args.device.stopCooking());
    }
}

module.exports = TurboBlazeDriver;
