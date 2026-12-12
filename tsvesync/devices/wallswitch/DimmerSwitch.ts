import BasicWallSwitch, {ISwitchDetails, ISwitchStatus} from '../../lib/BasicWallSwitch';
import IApiResponse from '../../models/IApiResponse';

export default class DimmerSwitch extends BasicWallSwitch {
    static deviceModels = ['ESWD16'];
    static methods = ['deviceDetail', 'dimmerPowerSwitchCtl', 'dimmerBrightnessCtl', 'dimmerIndicatorLightCtl'];

    public async setSwitch(enabled: boolean): Promise<IApiResponse<unknown>> {
        return await this.postV1<unknown>('dimmerPowerSwitchCtl', {
            status: enabled ? 'on' : 'off'
        });
    }

    public async setBrightness(brightness: number): Promise<IApiResponse<unknown>> {
        if (!Number.isInteger(brightness) || brightness < 1 || brightness > 100) {
            throw new Error('Brightness must be a whole number between 1 and 100');
        }
        return await this.postV1<unknown>('dimmerBrightnessCtl', {
            brightness: String(brightness)
        });
    }

    public async setIndicatorLight(enabled: boolean): Promise<IApiResponse<unknown>> {
        return await this.postV1<unknown>('dimmerIndicatorLightCtl', {
            status: enabled ? 'on' : 'off'
        });
    }

    protected parseStatus(details: ISwitchDetails): ISwitchStatus {
        return {
            enabled: this.booleanValue(details.deviceStatus),
            brightness: this.numberValue(details.brightness),
            indicatorLight: this.booleanValue(details.indicatorlightStatus)
        };
    }
}
