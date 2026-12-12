import BasicDevice from "./BasicDevice";
import IApiResponse from "../models/IApiResponse";

export interface ISwitchStatus {
    enabled: boolean;
    brightness?: number;
    indicatorLight?: boolean;
}

/** The fields of a deviceDetail response that the switches use. */
export interface ISwitchDetails {
    deviceStatus?: string;
    brightness?: number | string;
    indicatorlightStatus?: string;
}

export default abstract class BasicWallSwitch extends BasicDevice {
    status: ISwitchStatus | null = null;

    public async getStatus(): Promise<IApiResponse<unknown>> {
        const response = await this.postV1<unknown>('deviceDetail');
        if (response.code !== 0) {
            this.status = null;
            return response;
        }
        // V1 responses put the details directly in result, not in result.result
        this.status = this.parseStatus((response.result ?? {}) as unknown as ISwitchDetails);
        return response;
    }

    public abstract setSwitch(enabled: boolean): Promise<IApiResponse<unknown>>;

    protected parseStatus(details: ISwitchDetails): ISwitchStatus {
        return {enabled: this.booleanValue(details.deviceStatus)};
    }
}
