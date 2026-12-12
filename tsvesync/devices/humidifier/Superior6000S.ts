import BasicHumidifier from "../../lib/BasicHumidifier";
import DeviceModes from "../../enum/DeviceModes";
import IApiResponse from "../../models/IApiResponse";
import IGetHumidifierStatus from "../../models/humidifier/IGetHumidifierStatus";

const DEVICE_LIST_MAX_AGE_MS = 1000 * 10;

export default class Superior6000S extends BasicHumidifier {
    static deviceModels = ['LEH-S601S-WUS', 'LEH-S601S-WUSR', 'LEH-S601S-WEUR', 'LEH-S602S-WUS'];
    static methods = ['getHumidifierStatus', 'setAutoStopSwitch', 'setSwitch', 'setVirtualLevel', 'setTargetHumidity', 'setHumidityMode', 'setDisplay', 'setNightLightBrightness'];
    static features = [];
    static levels = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    static modes = [DeviceModes.Auto, DeviceModes.Sleep, DeviceModes.Manual, DeviceModes.Humidity];
    // Modes that have a different name in the VeSync API
    static workModes: Record<string, string> = {[DeviceModes.Auto]: 'autoPro'};
    // getHumidifierStatus lags behind on some models, the device list is newer there
    static usesDeviceListStatus = false;

    public async getHumidifierStatus(): Promise<IApiResponse<any>> {
        const status = await this.post<any>('getHumidifierStatus', {});
        if (status.msg !== 'request success') {
            return status;
        }

        const rawStatus = {
            ...status.result?.result,
            ...(this.getClass().usesDeviceListStatus ? await this.getDeviceListStatus() : {})
        };
        const mode = Object.entries(this.getWorkModes()).find(([, workMode]) => workMode === rawStatus.workMode)?.[0];
        this.status = this.normalizeHumidifierStatus({...rawStatus, workMode: mode ?? rawStatus.workMode});

        return {
            ...status,
            result: {
                traceId: status.result.traceId,
                code: status.result.code,
                result: this.status
            }
        };
    }

    public async setDisplay(payload: boolean): Promise<IApiResponse<any>> {
        return await this.post('setDisplay', {
            screenSwitch: Number(payload)
        });
    }

    public async setHumidityMode(payload: string): Promise<IApiResponse<any>> {
        return await this.post('setHumidityMode', {
            workMode: this.getWorkModes()[payload] ?? payload
        });
    }

    public async setLevel(payload: number): Promise<IApiResponse<any>> {
        if (!this.hasLevel(payload)) return Promise.reject(new Error('Invalid level'));
        return await this.post('setVirtualLevel', {
            levelIdx: 0,
            virtualLevel: payload,
            levelType: 'mist'
        });
    }

    public async setSwitch(payload: boolean): Promise<IApiResponse<any>> {
        return await this.post('setSwitch', {
            powerSwitch: Number(payload),
            switchIdx: 0
        });
    }

    public async setTargetHumidity(payload: number): Promise<IApiResponse<any>> {
        if (payload < 0 || payload > 100) return Promise.reject(new Error('Humidity must be between 0 and 100'));
        return await this.post('setTargetHumidity', {
            targetHumidity: payload
        });
    }

    public async setAutoStopSwitch(payload: boolean): Promise<IApiResponse<any>> {
        return await this.post('setAutoStopSwitch', {
            autoStopSwitch: Number(payload)
        });
    }

    public async setNightLightBrightness(payload: number): Promise<IApiResponse<any>> {
        if (payload < 0 || payload > 100) return Promise.reject(new Error('Brightness must be between 0 and 100'));
        return await this.post('setNightLightBrightness', {
            nightLightBrightness: payload
        });
    }

    protected normalizeHumidifierStatus(rawStatus: any): IGetHumidifierStatus {
        const status = super.normalizeHumidifierStatus(rawStatus);
        const level = status.virtual_mist_level;
        return {
            ...status,
            // mistLevel is only a coarse band on these models, virtualLevel is the level that can be set
            mist_level: this.hasLevel(level) ? level : 1,
            virtual_mist_level: status.enabled ? level : 0,
        };
    }

    /**
     * getHumidifierStatus can lag behind by minutes on newer models, while
     * deviceProp in the device list is updated within seconds.
     */
    private async getDeviceListStatus(): Promise<Record<string, unknown>> {
        const devices = await this.api.refreshDevices(DEVICE_LIST_MAX_AGE_MS).catch(() => []);
        const deviceProp = devices.find(({device}) => device.cid === this.device.cid)?.device.deviceProp;
        if (typeof deviceProp !== 'object' || deviceProp === null) return {};
        return Object.fromEntries(Object.entries(deviceProp).filter(([, value]) => value != null));
    }

    private getWorkModes(): Record<string, string> {
        return this.getClass().workModes;
    }

    private getClass(): typeof Superior6000S {
        return this.constructor as typeof Superior6000S;
    }
}
