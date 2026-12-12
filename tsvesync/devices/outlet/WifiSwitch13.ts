import ApiHelper from "../../lib/ApiHelper";
import BasicOutlet, {IOutletStatus} from "../../lib/BasicOutlet";

interface IWifiSwitchDetail {
    deviceStatus: string;
    power: string | number;
    voltage: string | number;
    energy?: number;
}

/** Outlet on the legacy REST API. The response has no code and msg wrapper. */
export default class WifiSwitch13 extends BasicOutlet {
    static deviceModels = ["wifi-switch-1.3"];
    static hasEnergy = true;

    async getStatus(): Promise<IOutletStatus> {
        const detail = await ApiHelper.callApi<IWifiSwitchDetail>(
            this.api,
            `/v1/device/${this.device.cid}/detail`,
            "get",
            {},
            {
                ...ApiHelper.bypassHeader(),
                tz: this.api.getTimeZone(),
                tk: this.api.getToken(),
                accountid: this.api.getAccountID(),
            },
        );
        // Failed requests answer with an error object without a deviceStatus
        if (typeof detail?.deviceStatus !== "string") throw new Error(detail?.msg ?? "VeSync request failed");

        const status: IOutletStatus = {
            enabled: this.booleanValue(detail.deviceStatus),
            power: this.parseHexPair(detail.power),
            voltage: this.parseHexPair(detail.voltage),
            energy: this.numberValue(detail.energy),
        };
        this.status = status;
        return status;
    }

    async setSwitch(enabled: boolean) {
        return ApiHelper.callApi(
            this.api,
            `/v1/wifi-switch-1.3/${this.device.cid}/status/${enabled ? "on" : "off"}`,
            "put",
            {},
        );
    }

    /** Power and voltage arrive as "high:low" hex pairs on this API, scaled by 8192. */
    private parseHexPair(value: string | number): number {
        if (typeof value !== "string" || !value.includes(":")) return this.numberValue(value);
        const parts = value.split(":").map((part) => parseInt(part, 16));
        const total = parts.reduce((sum, part) => sum + part, 0);
        if (parts.length !== 2 || Number.isNaN(total)) return 0;
        return Math.round((total / 8192) * 100) / 100;
    }
}
