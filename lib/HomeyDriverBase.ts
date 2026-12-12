import Homey from "homey";
import type VeSyncApp from "../app";
import type BasicDevice from "../tsvesync/lib/BasicDevice";
import type {IDevice} from "../tsvesync/models/IDevice";
import {Utils} from "../utils";

/** Homey driver with the login, pairing and repair that all VeSync devices share. */
export default abstract class HomeyDriverBase extends Homey.Driver {
    protected abstract readonly deviceClasses: (typeof BasicDevice)[];

    async onInit() {
        this.log(`${this.id} Driver has been initialized`);
    }

    async onPair(session: any) {
        const {veSync} = this.homey.app as VeSyncApp;

        session.setHandler("showView", async (view: string) => {
            if (view === "login" && veSync.isLoggedIn()) await session.nextView();
        });

        session.setHandler("login", (data: any) => Utils.handleLogin(this, data));

        session.setHandler("list_devices", async () => {
            const devices = await veSync.getDevices();
            return devices
                .filter(({device}) => this.deviceClasses.some((deviceClass) => deviceClass.hasModel(device.deviceType)))
                .map(({device}) => ({
                    name: device.deviceName,
                    data: {
                        ...this.getDeviceId(device),
                        cid: device.cid,
                        macID: device.macID,
                    },
                }));
        });
    }

    /** Outlets with several sockets share one uuid, the socket number makes the id unique. */
    private getDeviceId({uuid, subDeviceNo}: IDevice) {
        return subDeviceNo ? {id: `${uuid}:${subDeviceNo}`, uuid, subDeviceNo} : {id: uuid};
    }

    async onRepair(session: any, device: any) {
        session.setHandler("login", async (data: any) => {
            const result = await Utils.handleRepairLogin(this, data);
            if (result) await device.getDevice();
            return result;
        });
    }
}
