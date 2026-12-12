import Homey from "homey";
import type VeSyncApp from "../app";
import type BasicHumidifier from "../tsvesync/lib/BasicHumidifier";
import {Utils} from "../utils";

/** Homey driver for the humidifiers that share the Superior 6000S API. */
export default abstract class AutoProHumidifierDriver extends Homey.Driver {
    protected abstract readonly deviceClass: typeof BasicHumidifier;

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
                .filter((device) => device instanceof this.deviceClass)
                .map(({device}) => ({
                    name: device.deviceName,
                    data: {
                        id: device.uuid,
                        cid: device.cid,
                        macID: device.macID,
                    },
                }));
        });
    }

    async onRepair(session: any, device: any) {
        session.setHandler("login", async (data: any) => {
            const result = await Utils.handleRepairLogin(this, data);
            if (result) await device.getDevice();
            return result;
        });
    }
}
