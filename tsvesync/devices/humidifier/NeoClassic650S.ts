import DeviceModes from "../../enum/DeviceModes";
import IApiResponse from "../../models/IApiResponse";
import IGetHumidifierStatus from "../../models/humidifier/IGetHumidifierStatus";
import Superior6000S from "./Superior6000S";

/** NeoClassic 650S, 450S (N451S) and Max (N611S), they share one protocol. */
export default class NeoClassic650S extends Superior6000S {
    static deviceModels = ['LUH-N651S-WUS', 'LUH-N651S-WEU', 'LUH-N451S-WUS', 'LUH-N451S-WEU', 'LUH-N611S-WUSR'];
    static usesDeviceListStatus = true;
    static methods = ['getHumidifierStatus', 'setSwitch', 'setVirtualLevel', 'setTargetHumidity', 'setHumidityMode', 'setDisplay', 'setLightStatus'];
    static levels = [1, 2, 3, 4, 5];
    static modes = [DeviceModes.Auto, DeviceModes.Sleep, DeviceModes.Manual];

    public async setNightLightBrightness(payload: number): Promise<IApiResponse<any>> {
        if (payload < 0 || payload > 100) return Promise.reject(new Error('Brightness must be between 0 and 100'));
        return await this.post('setLightStatus', {
            brightness: payload,
            nightLightSwitch: payload > 0 ? 1 : 0
        });
    }

    protected normalizeHumidifierStatus(rawStatus: any): IGetHumidifierStatus {
        const {nightLight} = rawStatus;
        // The device list has the night light fields at the top level
        const isOn = this.booleanValue(rawStatus.nightLightSwitch, nightLight?.nightLightSwitch);
        return {
            ...super.normalizeHumidifierStatus(rawStatus),
            night_light_brightness: isOn ? this.numberValue(rawStatus.brightness, nightLight?.brightness) : 0,
        };
    }
}
