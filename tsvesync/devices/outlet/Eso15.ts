import {IOutletStatus} from "../../lib/BasicOutlet";
import Esw03, {IDeviceDetail} from "./Esw03";

/** Outdoor plug with two sockets. Each socket is its own Homey device, subDeviceNo is the socket. */
export default class Eso15 extends Esw03 {
    static deviceModels = ["ESO15-TB"];
    // The power value covers both sockets, so Homey would count it twice
    static hasEnergy = false;

    async setSwitch(enabled: boolean) {
        return this.postV1("deviceStatus", {status: enabled ? "on" : "off", switchNo: String(this.socketNo())});
    }

    protected toStatus(detail: IDeviceDetail): IOutletStatus {
        const socket = detail.subDevices?.find((item) => Number(item.subDeviceNo) === this.socketNo());
        return {...super.toStatus(detail), enabled: this.booleanValue(socket?.subDeviceStatus)};
    }

    private socketNo(): number {
        const socket = Number(this.device.subDeviceNo);
        if (!Number.isInteger(socket) || socket < 1) throw new Error("Socket number is missing");
        return socket;
    }
}
