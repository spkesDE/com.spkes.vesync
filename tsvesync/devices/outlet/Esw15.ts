import {IOutletStatus} from "../../lib/BasicOutlet";
import Esw03, {IDeviceDetail} from "./Esw03";

/** 15A outlet with a night light, on the same bypass V1 API as the 10A outlets. */
export default class Esw15 extends Esw03 {
    static deviceModels = ["ESW15-USA"];
    static methods = ["deviceDetail", "deviceStatus", "outletNightLightCtl"];
    static hasNightLight = true;

    async setNightLight(enabled: boolean) {
        return this.postV1("outletNightLightCtl", {mode: enabled ? "on" : "off"});
    }

    protected toStatus(detail: IDeviceDetail): IOutletStatus {
        return {...super.toStatus(detail), nightLight: detail.nightLightStatus};
    }
}
