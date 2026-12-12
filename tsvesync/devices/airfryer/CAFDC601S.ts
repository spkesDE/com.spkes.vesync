import IApiResponse from "../../models/IApiResponse";
import IGetAirFryerMultiStatus, {IAirFryerStatusItem} from "../../models/airfryer/IGetAirFryerMultiStatus";
import {IAirFryerPreset} from "../../models/airfryer/IAirFryerPreset";
import {IAirFryerRecipeMeta} from "../../models/airfryer/IAirFryerRecipeMeta";
import IStartMultiCookPayload from "../../models/airfryer/IStartMultiCookPayload";
import BasicAirFryer from "../../lib/BasicAirFryer";

type TempUnit = 'c' | 'f';

type TempRange = {
    min: number;
    max: number;
    step: number;
    default: number;
};

type CookPreset = {
    mode: string;
    apiMode: string;
    recipeId: number;
    recipeName: string;
    cookTime: number;
    tempC: TempRange;
    tempF: TempRange;
};

type TurboBlazeStep = {
    cookSetTime?: number;
    cookLastTime?: number;
    cookTemp?: number;
    mode?: string;
    recipeId?: number;
    recipeName?: string;
    recipeType?: number;
};

type TurboBlazeStatus = {
    cookStatus?: string;
    tempUnit?: string;
    stepArray?: TurboBlazeStep[];
    stepIndex?: number;
    totalTimeRemaining?: number;
};

function toCelsius(value: number, unit: TempUnit): number {
    return unit === 'f' ? Math.round((value - 32) * 5 / 9) : value;
}

export default class CAFDC601S extends BasicAirFryer {
    static deviceModels = ['CAF-DC601S-WUSR', 'CAF-DC601S-WUS'];
    static defaultMode = 'AirFry';
    static methods = ['getAirfryerStatus', 'startCook', 'endCook'];
    static presets: CookPreset[] = [
        {
            mode: 'AirFry', apiMode: 'AirFry', recipeId: 14, recipeName: 'Air Fry', cookTime: 600,
            tempC: {min: 150, max: 230, step: 5, default: 195}, tempF: {min: 300, max: 450, step: 5, default: 385},
        },
        {
            mode: 'Roast', apiMode: 'Roast', recipeId: 13, recipeName: 'Roast', cookTime: 720,
            tempC: {min: 175, max: 230, step: 5, default: 220}, tempF: {min: 350, max: 450, step: 5, default: 425},
        },
        {
            mode: 'Broil', apiMode: 'Broil', recipeId: 17, recipeName: 'Broil', cookTime: 300,
            tempC: {min: 220, max: 230, step: 5, default: 230}, tempF: {min: 425, max: 450, step: 5, default: 450},
        },
        {
            mode: 'Frozen', apiMode: 'Frozen', recipeId: 5, recipeName: 'Frozen', cookTime: 840,
            tempC: {min: 150, max: 230, step: 5, default: 200}, tempF: {min: 300, max: 450, step: 5, default: 390},
        },
        {
            mode: 'Reheat', apiMode: 'Reheat', recipeId: 16, recipeName: 'Reheat', cookTime: 300,
            tempC: {min: 150, max: 220, step: 5, default: 200}, tempF: {min: 300, max: 425, step: 5, default: 390},
        },
        {
            mode: 'Bake', apiMode: 'Bake', recipeId: 9, recipeName: 'Bake', cookTime: 1200,
            tempC: {min: 125, max: 205, step: 5, default: 165}, tempF: {min: 260, max: 400, step: 5, default: 330},
        },
        {
            mode: 'Dry', apiMode: 'Dry', recipeId: 21, recipeName: 'Dry', cookTime: 21600,
            tempC: {min: 35, max: 95, step: 5, default: 55}, tempF: {min: 100, max: 200, step: 5, default: 135},
        },
        {
            mode: 'Proof', apiMode: 'Proof', recipeId: 27, recipeName: 'Proof', cookTime: 3600,
            tempC: {min: 30, max: 45, step: 1, default: 30}, tempF: {min: 90, max: 110, step: 1, default: 90},
        },
    ];
    static recipeMeta: Record<string, IAirFryerRecipeMeta> = Object.fromEntries(
        CAFDC601S.presets.map((preset): [string, IAirFryerRecipeMeta] => [
            preset.mode,
            {recipeId: preset.recipeId, recipeName: preset.recipeName, recipeType: 3},
        ])
    );

    public async getAirFryerStatus(): Promise<IApiResponse<IGetAirFryerMultiStatus>> {
        const response = await this.post<TurboBlazeStatus>('getAirfryerStatus', {});
        if (response.msg !== 'request success') {
            throw new Error(response.msg ?? 'Air fryer status request failed');
        }

        this.status = this.normalizeStatus(response.result.result);
        return {...response, result: {...response.result, result: this.status}};
    }

    public async getPresetRecipe(): Promise<IApiResponse<{ menu: IAirFryerPreset[] }>> {
        const unit: TempUnit = this.status?.tempUnit === 'c' ? 'c' : 'f';
        this.presetRecipes = this.getPresets().map((preset) => ({
            cookSetTime: preset.cookTime,
            cookTemp: unit === 'f' ? toCelsius(preset.tempF.default, 'f') : preset.tempC.default,
            mode: preset.mode,
            shakeTime: 0,
            tempUnit: 'c',
            allowModified: true,
        }));

        return {
            traceId: '',
            code: 0,
            msg: 'request success',
            result: {traceId: '', code: 0, result: {menu: this.presetRecipes}},
        };
    }

    public async startMultiCook(payload: IStartMultiCookPayload): Promise<IApiResponse<any>> {
        const config = payload.cookConfigs[0];
        if (!config) {
            throw new Error('Missing cook configuration');
        }

        const preset = this.findPreset(config.mode);
        const tempUnit: TempUnit = payload.tempUnit === 'c' ? 'c' : 'f';
        // Start at once: readyStart false, as the CAF-P583S does.
        return this.post('startCook', {
            accountId: String(payload.accountId),
            hasWarm: false,
            mode: preset.apiMode,
            readyStart: false,
            recipeId: preset.recipeId,
            recipeName: preset.recipeName,
            recipeType: 3,
            tempUnit,
            startAct: {
                cookSetTime: config.cookSetTime,
                cookTemp: this.toDeviceTemp(config.cookTemp, preset, tempUnit),
                preheatTemp: 0,
                shakeTime: 0,
            },
            hasPreheat: 0,
            hasLinkage: false,
        });
    }

    public async endCook(): Promise<IApiResponse<any>> {
        return this.post('endCook', {});
    }

    /** One chamber, so a second end command for another chamber makes no sense. */
    public getEndCookFallbackChamber(): null {
        return null;
    }

    protected getPresets(): CookPreset[] {
        return (this.constructor as typeof CAFDC601S).presets;
    }

    protected modeFromApi(apiMode: string): string {
        return this.getPresets().find((preset) => preset.apiMode === apiMode)?.mode ?? apiMode;
    }

    private normalizeStatus(raw: TurboBlazeStatus): IGetAirFryerMultiStatus {
        const unit: TempUnit = raw.tempUnit?.toLowerCase().startsWith('c') ? 'c' : 'f';
        const step = raw.stepArray?.[this.numberValue(raw.stepIndex)];
        const cookTemp = this.numberValue(step?.cookTemp);
        const totalTimeRemaining = this.numberValue(raw.totalTimeRemaining);
        const cookLastTime = this.numberValue(step?.cookLastTime);
        const remaining = totalTimeRemaining > 0 ? totalTimeRemaining : cookLastTime;

        const statusItem: IAirFryerStatusItem = {
            cookStatus: raw.cookStatus ?? 'standby',
            startTime: 0,
            recipeType: this.numberValue(step?.recipeType),
            recipeId: this.numberValue(step?.recipeId),
            recipeName: step?.recipeName ?? '',
            upc: '',
            holdTime: 0,
            cookSetTime: this.numberValue(step?.cookSetTime),
            cookTemp: cookTemp > 0 ? toCelsius(cookTemp, unit) : 0,
            mode: this.modeFromApi(step?.mode ?? ''),
            currentRemainingTime: remaining,
            totalTimeRemaining: remaining,
            chamber: 1,
        };

        return {statusList: [statusItem], tempUnit: unit, syncType: 0, workChamber: 1};
    }

    private findPreset(mode: string): CookPreset {
        const preset = this.getPresets().find((item) => item.mode === mode);
        if (!preset) {
            throw new Error(`Unsupported cook mode: ${mode}`);
        }
        return preset;
    }

    /** Converts a Celsius target to the fryer unit, on the mode's step, and checks its range. */
    private toDeviceTemp(celsius: number, preset: CookPreset, unit: TempUnit): number {
        const range = unit === 'f' ? preset.tempF : preset.tempC;
        const value = unit === 'f' ? celsius * 9 / 5 + 32 : celsius;
        const temp = Math.round(value / range.step) * range.step;
        if (temp < range.min || temp > range.max) {
            throw new Error(`Temperature ${temp} is outside the range of ${preset.mode}`);
        }
        return temp;
    }
}
