import BasicBulb, {BulbStatus} from "../../lib/BasicBulb";
import IApiResponse from "../../models/IApiResponse";

type LightFields = Partial<Record<'brightness' | 'colorMode' | 'colorTemp' | 'hue' | 'saturation' | 'value', string | number>>;

export default class XYD0001 extends BasicBulb {
    static deviceModels = ['XYD0001'];
    static methods = ['setSwitch', 'setLightStatusV2', 'getLightStatusV2'];
    static hasColorTemp = true;
    static hasColor = true;

    public async getStatus(): Promise<IApiResponse<BulbStatus>> {
        const response = await this.post<any>('getLightStatusV2', {});
        if (response.msg !== 'request success') return response;

        const raw = response.result.result;
        const status: BulbStatus = {
            enabled: this.booleanValue(raw.enabled),
            brightness: this.numberValue(raw.brightness),
            colorTemp: this.numberValue(raw.colorTemp),
            // The API sends hue as 0-10000 and saturation as 0-10000
            hue: this.numberValue(raw.hue) * 9 / 250,
            saturation: this.numberValue(raw.saturation) / 100,
            colorMode: this.parseColorMode(raw.colorMode),
        };
        this.status = status;
        return {...response, result: {traceId: response.result.traceId, code: response.result.code, result: status}};
    }

    public async setSwitch(enabled: boolean): Promise<IApiResponse<unknown>> {
        return this.post('setSwitch', {id: 0, enabled});
    }

    public async setBrightness(brightness: number): Promise<IApiResponse<unknown>> {
        this.assertInRange(brightness, 1, 100, 'Brightness');
        return this.setLightStatus({brightness: Math.round(brightness)});
    }

    public async setColorTemp(colorTemp: number): Promise<IApiResponse<unknown>> {
        this.assertInRange(colorTemp, 0, 100, 'Color temperature');
        return this.setLightStatus({colorMode: 'white', colorTemp: Math.round(colorTemp)});
    }

    public async setColor(hue: number, saturation: number, value: number): Promise<IApiResponse<unknown>> {
        this.assertInRange(hue, 0, 360, 'Hue');
        this.assertInRange(saturation, 0, 100, 'Saturation');
        this.assertInRange(value, 1, 100, 'Value');
        const degrees = Math.trunc(hue);
        return this.setLightStatus({
            colorMode: 'hsv',
            hue: Math.trunc(degrees * 250 / 9),
            saturation: Math.trunc(saturation) * 100,
            value: Math.trunc(value),
        });
    }

    /** Unused fields are sent as empty strings. The device needs force 1 for colour changes. */
    private setLightStatus(fields: LightFields): Promise<IApiResponse<unknown>> {
        const data = {brightness: '', colorMode: '', colorTemp: '', hue: '', saturation: '', value: '', ...fields};
        const colorChanged = [data.colorMode, data.colorTemp, data.hue, data.saturation, data.value].some((field) => field !== '');
        return this.post('setLightStatusV2', {...data, force: colorChanged ? 1 : 0});
    }
}
