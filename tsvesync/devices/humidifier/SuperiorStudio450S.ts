import DeviceModes from "../../enum/DeviceModes";
import Superior6000S from "./Superior6000S";

export default class SuperiorStudio450S extends Superior6000S {
    static deviceModels = ['LEH-S451S-WUS', 'LEH-S451S-WEU'];
    static usesDeviceListStatus = true;
    static levels = Array.from({length: 34}, (_, index) => index + 1);
    static modes = [DeviceModes.Auto, DeviceModes.Sleep, DeviceModes.Manual];
    static workModes = {[DeviceModes.Auto]: 'autoPro', [DeviceModes.Manual]: 'fan'};
}
