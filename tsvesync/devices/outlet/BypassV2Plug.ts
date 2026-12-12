import {ApiCalls} from "../../enum/ApiCalls";
import ApiHelper from "../../lib/ApiHelper";
import BasicOutlet, {IOutletStatus} from "../../lib/BasicOutlet";
import IApiResponse from "../../models/IApiResponse";

/** Plugs that read state with getProperty and switch with setProperty. The others use getOutletStatus and setSwitch. */
const PROPERTY_MODELS = [
    "BSDOG01", "BSDOG02", "WYSMTOD16A", "WM-PLUG", "JXUK13APLUG", "HWPLUG16A", "FY-PLUG", "HWPLUG16",
    "WYLDR16A1081", "WYLDR16A1080",
];
const PROPERTIES = [
    "powerSwitch_1", "realTimeVoltage", "realTimePower", "electricalEnergy",
    "protectionStatus", "voltageUpperThreshold", "currentUpperThreshold", "scheduleNum",
];

interface IOutletStatusResult {
    enabled?: boolean;
    voltage?: number;
    power?: number;
    energy?: number;
}

interface IPropertyStatusResult {
    powerSwitch_1?: number;
    realTimeVoltage?: number;
    realTimePower?: number;
    electricalEnergy?: number;
}

/** Smart plugs on the bypass V2 API. The protocol depends on the config module for two of them. */
export default class BypassV2Plug extends BasicOutlet {
    static deviceModels = [
        "WHOGPLUG", "F3s202-USVC", "WYZYOGMINIPLUG", "WYZYOG-HWPLUG16A",
        ...PROPERTY_MODELS,
    ];
    static hasEnergy = true;

    async getStatus(): Promise<IOutletStatus> {
        const status = this.usesProperties() ? await this.getPropertyStatus() : await this.getOutletStatus();
        this.status = status;
        return status;
    }

    async setSwitch(enabled: boolean): Promise<IApiResponse<unknown>> {
        if (this.usesProperties()) {
            return this.bypassV2("setProperty", {powerSwitch_1: enabled ? 1 : 0}, {subDeviceNo: 0});
        }
        return this.bypassV2("setSwitch", {id: 0, enabled});
    }

    private async getOutletStatus(): Promise<IOutletStatus> {
        const response = this.assertSucceeded(await this.bypassV2<IOutletStatusResult>("getOutletStatus", {}));
        const result = response.result.result;
        return {
            enabled: this.booleanValue(result.enabled),
            power: this.numberValue(result.power),
            voltage: this.numberValue(result.voltage),
            energy: this.numberValue(result.energy),
        };
    }

    private async getPropertyStatus(): Promise<IOutletStatus> {
        const response = this.assertSucceeded(
            await this.bypassV2<IPropertyStatusResult>("getProperty", {properties: PROPERTIES}),
        );
        const result = response.result.result;
        return {
            enabled: this.booleanValue(result.powerSwitch_1),
            power: this.numberValue(result.realTimePower),
            voltage: this.numberValue(result.realTimeVoltage),
            energy: this.numberValue(result.electricalEnergy),
        };
    }

    /** The config module overrides the device type for two plugs. */
    private usesProperties(): boolean {
        if (this.device.configModule === "WH_WFBO_OTL_S_WHOGPLUG_UN") return true;
        if (this.device.configModule === "BS_WFBO_OTL_BSDOG02_UN") return false;
        return PROPERTY_MODELS.includes(this.device.deviceType);
    }

    private bypassV2<T>(method: string, data: object, payloadExtras: object = {}): Promise<IApiResponse<T>> {
        return ApiHelper.callApi<T>(this.api, ApiCalls.BYPASS_V2, "post", {
            ...ApiHelper.bypassBodyV2(this.api),
            deviceRegion: this.device.deviceRegion || this.api.getRegion(),
            cid: this.device.cid,
            configModule: this.device.configModule,
            payload: {method, source: "APP", data, ...payloadExtras},
        });
    }
}
