import DeviceModes from "../../enum/DeviceModes";
import BasicHumidifier from "../../lib/BasicHumidifier";
import IApiResponse from "../../models/IApiResponse";

export default class Classic200S extends BasicHumidifier {
    static deviceModels = ['Classic200S'];
    static methods = ['getHumidifierStatus', 'setAutomaticStop', 'setSwitch', 'setNightLightBrightness', 'setVirtualLevel', 'setTargetHumidity', 'setHumidityMode', 'setIndicatorLightSwitch', 'setLevel'];
    static features = ['nightlight'];
    static levels = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    static modes = [DeviceModes.Auto, DeviceModes.Sleep, DeviceModes.Manual];

    public async setDisplay(payload: boolean): Promise<IApiResponse<any>> {
        return await this.post('setIndicatorLightSwitch', {
            enabled: payload,
            id: 0
        });
    }
}
