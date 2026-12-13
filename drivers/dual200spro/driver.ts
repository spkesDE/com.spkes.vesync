import Homey from 'homey';
import {Utils} from "../../utils";
import VeSync from '../../tsvesync/VeSync';
import Dual200SPro from "../../tsvesync/devices/humidifier/Dual200SPro";

class Dual200SProDriver extends Homey.Driver {

    /**
     * onInit is called when the driver is initialized.
     */
    async onInit() {
        this.log('Dual200SPro Driver has been initialized');

        this.homey.flow.getActionCard("setModeDual200sPro").registerRunListener(async (args) =>
            args.device.triggerCapabilityListener("dual200sProCapability", args.mode));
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
                return d instanceof Dual200SPro
            }).forEach((d) => {
                if (d instanceof Dual200SPro) {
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

    // noinspection JSUnusedGlobalSymbols
    async onRepair(session: any, device: any) {
        Utils.registerRepairLogin(this, session, device);
    }

}

module.exports = Dual200SProDriver;
