import Homey from 'homey';
import VeSync from '../../tsvesync/VeSync';
import {Utils} from "../../utils";
import Core400S from "../../tsvesync/devices/purifier/Core400S";

class Core400SDriver extends Homey.Driver {

    /**
     * onInit is called when the driver is initialized.
     */
    async onInit() {
        this.log('Core400S Driver has been initialized');

        this.homey.flow.getActionCard("setModeCore400s").registerRunListener(async (args) =>
            args.device.triggerCapabilityListener("core400sCapability", args.mode));
    }

    /**
     * This method is called when a pair session starts.
     * Params: session – Bi-directional socket for communication with the front-end
     */
    async onPair(session: any) {
        Utils.registerPairLogin(this, session);

        //Get devices
        session.setHandler("list_devices", async () => {
            // @ts-ignore
            let veSync: VeSync = this.homey.app.veSync;
            let devices = await veSync.getDevices();
            let devicesList: any = [];
            devices.filter(d => {
                return d instanceof Core400S
            }).forEach((d) => {
                if (d instanceof Core400S) {
                    devicesList.push({
                        name: d.device.deviceName,
                        data: {
                            id: d.device.uuid,
                            cid: d.device.cid,
                            macID: d.device.macID
                        }
                    });
                }
            })
            return devicesList;
        });
    }

    async onRepair(session: any, device: any) {
        Utils.registerRepairLogin(this, session, device);
    }

}

module.exports = Core400SDriver;
