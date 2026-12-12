import Homey from 'homey';
import {Utils} from "../../utils";
import VeSync from "../../tsvesync/VeSync";
import SproutHumidifier from "../../tsvesync/devices/humidifier/SproutHumidifier";

class SproutHumidifierDriver extends Homey.Driver {

    /**
     * onInit is called when the driver is initialized.
     */
    async onInit() {
        this.log('SproutHumidifier Driver has been initialized');

        this.homey.flow.getActionCard("setModeSproutHumidifier").registerRunListener(async (args) =>
            args.device.triggerCapabilityListener("sproutHumidifierCapability", args.mode));
        this.homey.flow.getActionCard("sprout_set_drying").registerRunListener((args) =>
            args.device.triggerCapabilityListener("sprout_drying", args.enabled));
        this.homey.flow.getActionCard("sprout_set_manual_fan_level").registerRunListener((args) => {
            const level = Number(args.level);
            if (!SproutHumidifier.hasLevel(level)) throw new Error("Invalid manual fan level");
            return args.device.triggerCapabilityListener("fanSpeed0to2", level);
        });
        this.homey.flow.getConditionCard("sprout_is_drying").registerRunListener((args) =>
            args.device.isDrying());
        this.homey.flow.getConditionCard("sprout_manual_fan_level_is").registerRunListener((args) =>
            args.device.getManualFanLevel() === Number(args.level));
    }

    /**
     * This method is called when a pair session starts.
     * Params: session – Bi-directional socket for communication with the front-end
     */
    async onPair(session: any) {
        //Skip login if there is valid session
        session.setHandler('showView', async (data :any) => {
            if (data === 'login') {
                // @ts-ignore
                if (this.homey.app.veSync.isLoggedIn()) await session.nextView();
            }
        });

        //Handle Login
        session.setHandler("login", async (data:any) => {
            return await Utils.handleLogin(this, data);
        });

        //Get devices
        session.setHandler("list_devices", async () => {
            // @ts-ignore
            let veSync: VeSync = this.homey.app.veSync;
            let devices = await veSync.getDevices();
            let devicesList: any = [];
            devices.filter(d => {
                return d instanceof SproutHumidifier
            }).forEach((d) => {
                if (d instanceof SproutHumidifier) {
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
        session.setHandler("login", async (data:any) => {
            let result = await Utils.handleRepairLogin(this, data);
            if(result) await device.getDevice();
            return result;
        });

    }

}

module.exports = SproutHumidifierDriver;
