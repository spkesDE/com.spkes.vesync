import Homey from 'homey';
import {Utils} from "../../utils";
import VeSync from "../../tsvesync/VeSync";
import Classic200S from "../../tsvesync/devices/humidifier/Classic200S";

class Classic200sDriver extends Homey.Driver {

    /**
     * onInit is called when the driver is initialized.
     */
    async onInit() {
        this.log('Classic200s Driver has been initialized');

        this.homey.flow.getActionCard("setModeClassic200s").registerRunListener(async (args) =>
            args.device.triggerCapabilityListener("classic200sCapability", args.mode));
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
                return d instanceof Classic200S
            })
                .forEach((d) => {
                    if (d instanceof Classic200S) {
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

module.exports = Classic200sDriver;
