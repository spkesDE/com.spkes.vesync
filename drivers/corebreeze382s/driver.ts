import HomeyDriverBase from "../../lib/HomeyDriverBase";
import CoreBreeze382S from "../../tsvesync/devices/towerfan/CoreBreeze382S";

class CoreBreeze382SDriver extends HomeyDriverBase {
    protected readonly deviceClasses = [CoreBreeze382S];

    async onInit() {
        await super.onInit();
        this.homey.flow.getActionCard("setModeCoreBreeze382S").registerRunListener((args) =>
            args.device.triggerCapabilityListener("pedestalFanCapability", args.mode));
    }
}

module.exports = CoreBreeze382SDriver;
