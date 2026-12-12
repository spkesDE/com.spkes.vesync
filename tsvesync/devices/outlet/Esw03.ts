import BasicOutlet, {IOutletStatus} from "../../lib/BasicOutlet";

/** Detail fields of a bypass V1 outlet. VeSync puts them in `result`, next to code and msg. */
export interface IDeviceDetail {
    deviceStatus: string;
    power?: string | number;
    voltage?: string | number;
    energy?: number;
    nightLightStatus?: string;
    subDevices?: { subDeviceNo: number; subDeviceStatus: string }[];
}

/** 10A outlets on the bypass V1 API (ESW01 and ESW03). */
export default class Esw03 extends BasicOutlet {
    static deviceModels = ["ESW01-EU", "ESW01-USA", "ESW03-USA", "ESW03-EU"];
    static methods = ["deviceDetail", "deviceStatus"];
    static hasEnergy = true;

    async getStatus(): Promise<IOutletStatus> {
        const status = this.toStatus(await this.getDetail());
        this.status = status;
        return status;
    }

    async setSwitch(enabled: boolean) {
        return this.postV1("deviceStatus", {status: enabled ? "on" : "off"});
    }

    protected toStatus(detail: IDeviceDetail): IOutletStatus {
        return {
            enabled: this.booleanValue(detail.deviceStatus),
            power: this.numberValue(detail.power),
            voltage: this.numberValue(detail.voltage),
            energy: this.numberValue(detail.energy),
        };
    }

    protected async getDetail(): Promise<IDeviceDetail> {
        const response = this.assertSucceeded(await this.postV1("deviceDetail"));
        return response.result as unknown as IDeviceDetail;
    }
}
