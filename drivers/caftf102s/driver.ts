import Homey from 'homey';
import VeSync from '../../tsvesync/VeSync';
import {Utils} from "../../utils";
import CAFTF102S from "../../tsvesync/devices/airfryer/CAFTF102S";

class CAFTF102SDriver extends Homey.Driver {

    async onInit() {
        this.log('CAFTF102S Dual Blaze TwinFry Driver has been initialized');

        this.homey.flow.getActionCard("startPresetCAFTF102S").registerRunListener(async (args) =>
            args.device.startPreset(args.preset));
        this.homey.flow.getActionCard("stopCookCAFTF102S").registerRunListener(async (args) =>
            args.device.stopCooking());
    }

    async onPair(session: any) {
        Utils.registerPairLogin(this, session);

        session.setHandler("list_devices", async () => {
            // @ts-ignore
            const veSync: VeSync = this.homey.app.veSync;
            const devices = await veSync.getDevices();
            const devicesList: any[] = [];

            devices.filter(d => d instanceof CAFTF102S)
                .forEach((d) => {
                    if (d instanceof CAFTF102S) {
                        [1, 2].forEach((chamber) => {
                            devicesList.push({
                                name: `${d.device.deviceName} Basket ${chamber} (Experimental)`,
                                data: {
                                    id: `${d.device.uuid}:${chamber}`,
                                    uuid: d.device.uuid,
                                    chamber,
                                    cid: d.device.cid,
                                    macID: d.device.macID
                                }
                            });
                        });
                    }
                });

            return devicesList;
        });
    }

    async onRepair(session: any, device: any) {
        Utils.registerRepairLogin(this, session, device);
    }
}

module.exports = CAFTF102SDriver;
