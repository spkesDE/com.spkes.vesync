import DeviceModes from "../../enum/DeviceModes";
import IApiResponse from "../../models/IApiResponse";
import BasicPurifier from "../../lib/BasicPurifier";
import IGetPurifierStatus from "../../models/purifier/IGetPurifierStatus";

export default class Core300SMaxAQ extends BasicPurifier {
    static deviceModels = ['LAP-C341S-WUSZ', 'LAP-C341S-WEU'];
    static methods = ['getPurifierStatus', 'setSwitch', 'setLevel', 'setPurifierMode', 'setDisplay', 'setChildLock'];
    static modes = [DeviceModes.Auto, DeviceModes.Manual, DeviceModes.Sleep];
    static levels = [1, 2, 3, 4];

    public async setSwitch(payload: boolean): Promise<IApiResponse<any>> {
        return await this.post('setSwitch', {
            powerSwitch: Number(payload),
            switchIdx: 0
        });
    }

    public async setLevel(payload: number): Promise<IApiResponse<any>> {
        if (!Core300SMaxAQ.levels.includes(payload)) throw new Error(`Invalid level: ${payload}`);
        return await this.post('setLevel', {
            levelIdx: 0,
            manualSpeedLevel: payload,
            levelType: 'wind'
        });
    }

    public async setPurifierMode(mode: DeviceModes): Promise<IApiResponse<any>> {
        if (!Core300SMaxAQ.modes.includes(mode)) throw new Error(`Invalid mode: ${mode}`);
        return await this.post('setPurifierMode', {
            workMode: mode
        });
    }

    public async setDisplay(payload: boolean): Promise<IApiResponse<any>> {
        return await this.post('setDisplay', {
            screenSwitch: Number(payload)
        });
    }

    public async setChildLock(payload: boolean): Promise<IApiResponse<any>> {
        return await this.post('setChildLock', {
            childLockSwitch: Number(payload)
        });
    }

    protected normalizePurifierStatus(rawStatus: any): IGetPurifierStatus {
        const status = super.normalizePurifierStatus(rawStatus);
        // 255 means the fan is off, or in auto or sleep
        return {...status, level: rawStatus.fanSpeedLevel === 255 ? 0 : status.level};
    }
}
