import BasicHumidifier from "../../lib/BasicHumidifier";
import DeviceModes from "../../enum/DeviceModes";
import IApiResponse from "../../models/IApiResponse";
import IGetHumidifierStatus from "../../models/humidifier/IGetHumidifierStatus";

const dryingStates = ["off", "running", "paused"] as const;

interface SproutHumidifierStatus extends IGetHumidifierStatus {
    manualFanLevel?: number;
    dryingState?: typeof dryingStates[number];
    dryingRemaining?: number;
    dryingLevel?: number;
    automaticDrying?: boolean;
    wickFilterLife?: number;
    hepaFilterLife?: number;
}

export default class SproutHumidifier extends BasicHumidifier {
    static deviceModels = ['LEH-B381S-WUS', 'LEH-B381S-WEU'];
    static methods = ['getHumidifierStatus', 'setSwitch', 'setVirtualLevel', 'setTargetHumidity', 'setHumidityMode', 'setDisplay', 'setLightStatus', 'setDryingMode'];
    static features = ['nightlight'];
    static levels = [1, 2];
    static modes = [DeviceModes.Auto, DeviceModes.Sleep, DeviceModes.Manual];

    declare status: SproutHumidifierStatus | null;
    private lastNightLightBrightness = 50;

    public async getHumidifierStatus(): Promise<IApiResponse<SproutHumidifierStatus>> {
        const status = await this.post<any>('getHumidifierStatus', {});
        if (!status) throw new Error('Failed to get humidifier status');
        if (status.msg !== 'request success') return status;

        const rawStatus = status.result?.result ?? {};
        const normalized = this.normalizeHumidifierStatus({
            ...rawStatus,
            workMode: rawStatus.workMode === 'autoPro' ? DeviceModes.Auto : rawStatus.workMode
        });
        const drying = rawStatus.dryingMode;
        const dryingState = this.readInteger(drying?.dryingState, 2);
        const nightLightSwitch = this.readSwitch(rawStatus.nightLight?.nightLightSwitch);
        const manualFanLevel = this.hasLevel(normalized.virtual_mist_level) ? normalized.virtual_mist_level : undefined;

        this.lastNightLightBrightness = normalized.night_light_brightness || this.lastNightLightBrightness;

        this.status = {
            ...normalized,
            virtual_mist_level: normalized.enabled ? manualFanLevel ?? 0 : 0,
            night_light_brightness: nightLightSwitch === false ? 0 : normalized.night_light_brightness,
            manualFanLevel,
            dryingState: dryingState === undefined ? undefined : dryingStates[dryingState],
            dryingRemaining: this.readInteger(drying?.dryingRemain),
            dryingLevel: this.readInteger(drying?.dryingLevel, 3),
            automaticDrying: this.readSwitch(drying?.autoDryingSwitch),
            wickFilterLife: this.readInteger(rawStatus.filterLifePercent, 100),
            hepaFilterLife: this.readInteger(rawStatus.hepaFilterLifePercent, 100),
        };

        return {
            ...status,
            result: {
                ...status.result,
                result: this.status
            }
        };
    }

    public async setSwitch(payload: boolean): Promise<IApiResponse<any>> {
        return await this.post('setSwitch', {
            powerSwitch: Number(payload),
            switchIdx: 0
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

    public async setDrying(payload: boolean): Promise<IApiResponse<any>> {
        if (typeof payload !== "boolean") throw new Error("Invalid drying switch");
        if (!payload) return this.post("setDryingMode", {dryingLevel: 0});

        return this.post("setDryingMode", {
            dryingLevel: this.status?.dryingLevel || 1,
            afterDryState: 0,
        });
    }

    public async setAutomaticDrying(payload: boolean): Promise<IApiResponse<any>> {
        if (typeof payload !== "boolean") throw new Error("Invalid automatic drying switch");
        return this.post("setDryingMode", {autoDryingSwitch: Number(payload)});
    }

    public async setHumidityMode(payload: DeviceModes): Promise<IApiResponse<any>> {
        return await this.post('setHumidityMode', {
            workMode: payload === DeviceModes.Auto ? 'autoPro' : payload.toLowerCase()
        });
    }

    public async setTargetHumidity(payload: number): Promise<IApiResponse<any>> {
        if (payload < 0 || payload > 100) return Promise.reject(new Error('Humidity must be between 0 and 100'));
        return await this.post('setTargetHumidity', {
            targetHumidity: payload
        });
    }

    public async setDisplay(payload: boolean): Promise<IApiResponse<any>> {
        return await this.post('setDisplay', {
            screenSwitch: Number(payload)
        });
    }

    public async setNightLightBrightness(payload: number): Promise<IApiResponse<any>> {
        if (payload < 0 || payload > 100) return Promise.reject(new Error('Brightness must be between 0 and 100'));
        return await this.post('setLightStatus', {
            // The device rejects brightness 0, only the switch turns the light off.
            brightness: payload || this.lastNightLightBrightness,
            colorTemperature: 3500,
            nightLightSwitch: payload > 0 ? 1 : 0
        });
    }

    private readInteger(value: unknown, max = Number.MAX_SAFE_INTEGER): number | undefined {
        if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > max) {
            return undefined;
        }
        return value;
    }

    private readSwitch(value: unknown): boolean | undefined {
        if (typeof value === "boolean") return value;
        if (value === 0 || value === 1) return value === 1;
        return undefined;
    }
}
