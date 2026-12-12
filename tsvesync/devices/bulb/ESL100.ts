import BasicBulb, {BulbStatus} from "../../lib/BasicBulb";
import IApiResponse from "../../models/IApiResponse";

type DetailResult = { brightNess?: string | number; deviceStatus?: string };

export default class ESL100 extends BasicBulb {
    static deviceModels = ['ESL100'];
    static methods = ['smartBulbPowerSwitchCtl', 'smartBulbBrightnessCtl', 'deviceDetail'];

    public async getStatus(): Promise<IApiResponse<BulbStatus>> {
        const response = await this.postV1<any>('deviceDetail', {});
        if (response.msg !== 'request success') return response;

        // This endpoint returns the details directly in result
        const detail = response.result as unknown as DetailResult;
        const status: BulbStatus = {
            enabled: this.booleanValue(detail.deviceStatus),
            brightness: this.numberValue(detail.brightNess),
        };
        this.status = status;
        return {...response, result: {traceId: response.traceId, code: response.code, result: status}};
    }

    public async setSwitch(enabled: boolean): Promise<IApiResponse<unknown>> {
        return this.postV1('smartBulbPowerSwitchCtl', {status: enabled ? 'on' : 'off'});
    }

    public async setBrightness(brightness: number): Promise<IApiResponse<unknown>> {
        this.assertInRange(brightness, 1, 100, 'Brightness');
        return this.postV1('smartBulbBrightnessCtl', {brightNess: Math.round(brightness), status: 'on'});
    }
}
