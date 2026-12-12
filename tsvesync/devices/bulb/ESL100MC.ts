import BasicBulb, {BulbStatus} from "../../lib/BasicBulb";
import IApiResponse from "../../models/IApiResponse";
import {hsvToRgb, rgbToHsv} from "../../lib/colors";

export default class ESL100MC extends BasicBulb {
    static deviceModels = ['ESL100MC'];
    static methods = ['setSwitch', 'setLightStatus', 'getLightStatus'];
    static hasColor = true;
    static brightnessResetsColor = true;

    public async getStatus(): Promise<IApiResponse<BulbStatus>> {
        const response = await this.post<any>('getLightStatus', {});
        if (response.msg !== 'request success') return response;

        const raw = response.result.result;
        const {hue, saturation, value} = rgbToHsv(this.numberValue(raw.red), this.numberValue(raw.green), this.numberValue(raw.blue));
        const colorMode = this.parseColorMode(raw.colorMode);
        const status: BulbStatus = {
            enabled: this.booleanValue(raw.action),
            brightness: colorMode === 'color' ? Math.round(value) : this.numberValue(raw.brightness),
            hue,
            saturation,
            colorMode,
        };
        this.status = status;
        return {...response, result: {traceId: response.result.traceId, code: response.result.code, result: status}};
    }

    public async setSwitch(enabled: boolean): Promise<IApiResponse<unknown>> {
        return this.post('setSwitch', {id: 0, enabled});
    }

    public async setBrightness(brightness: number): Promise<IApiResponse<unknown>> {
        this.assertInRange(brightness, 1, 100, 'Brightness');
        return this.post('setLightStatus', {
            action: 'on', speed: 0, brightness: Math.round(brightness),
            red: 0, green: 0, blue: 0, colorMode: 'white',
        });
    }

    public async setColor(hue: number, saturation: number, value: number): Promise<IApiResponse<unknown>> {
        this.assertInRange(hue, 0, 360, 'Hue');
        this.assertInRange(saturation, 0, 100, 'Saturation');
        this.assertInRange(value, 1, 100, 'Value');
        // The RGB values already carry the value, so brightness stays at 100
        const {red, green, blue} = hsvToRgb(Math.trunc(hue), Math.trunc(saturation), Math.trunc(value));
        return this.post('setLightStatus', {
            action: 'on', speed: 0, brightness: 100, red, green, blue, colorMode: 'color',
        });
    }
}
