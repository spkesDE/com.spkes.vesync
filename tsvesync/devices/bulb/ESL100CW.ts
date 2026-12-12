import BasicBulb, {BulbStatus} from "../../lib/BasicBulb";
import IApiResponse from "../../models/IApiResponse";

type LightResult = { light: { action?: string; brightness?: string | number; colorTempe?: string | number } };

export default class ESL100CW extends BasicBulb {
    static deviceModels = ['ESL100CW'];
    static methods = ['bypass'];
    static hasColorTemp = true;

    public async getStatus(): Promise<IApiResponse<BulbStatus>> {
        const response = await this.postV1<any>('bypass', {jsonCmd: {getLightStatus: 'get'}});
        if (response.msg !== 'request success') return response;

        const light = (response.result as unknown as LightResult).light;
        const status: BulbStatus = {
            enabled: this.booleanValue(light.action),
            brightness: this.numberValue(light.brightness),
            colorTemp: this.numberValue(light.colorTempe),
        };
        this.status = status;
        return {...response, result: {traceId: response.traceId, code: response.code, result: status}};
    }

    public async setSwitch(enabled: boolean): Promise<IApiResponse<unknown>> {
        return this.postV1('bypass', {jsonCmd: {light: {action: enabled ? 'on' : 'off'}}});
    }

    public async setBrightness(brightness: number): Promise<IApiResponse<unknown>> {
        this.assertInRange(brightness, 1, 100, 'Brightness');
        return this.sendLight({brightness: Math.round(brightness), colorTempe: this.status?.colorTemp ?? 100});
    }

    public async setColorTemp(colorTemp: number): Promise<IApiResponse<unknown>> {
        this.assertInRange(colorTemp, 0, 100, 'Color temperature');
        return this.sendLight({brightness: this.status?.brightness ?? 100, colorTempe: Math.round(colorTemp)});
    }

    private sendLight(light: { brightness: number; colorTempe: number }): Promise<IApiResponse<unknown>> {
        return this.postV1('bypass', {jsonCmd: {light: {action: 'on', ...light}}});
    }
}
