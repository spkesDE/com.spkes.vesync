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

// Times in the v1 status and cook command are whole minutes.
type Cs158ReturnStatus = {
    cookStatus?: string;
    cookSetTime?: number;
    cookLastTime?: number;
    cookSetTemp?: number;
    targetTemp?: number;
    mode?: string;
    customRecipe?: string;
    tempUnit?: string;
};

type Cs158Response = {
    msg?: string;
    result?: { returnStatus?: Cs158ReturnStatus };
};

const PIDS: Record<string, string> = {
    'WiFi_SKA_AirFryer137_US': 'wnxwqs76gknqyzjn',
    'WiFi_SKA_AirFryer158_US': '2cl8hmafsthl65bd',
    'WiFi_AirFryer_CS158-AF_EU': '8t8op7pcvzlsbosm',
};
const PREHEAT_STATES = ['heating', 'preheatStop', 'preheatEnd'];
const COOK_STATES = ['cooking', 'cookStop', 'cookEnd', 'pullOut'];
const TEMP_C = {min: 75, max: 205, step: 5};
const TEMP_F = {min: 170, max: 400, step: 10};

function toCelsius(value: number, unit: TempUnit): number {
    return unit === 'f' ? Math.round((value - 32) * 5 / 9) : value;
}

export default class CS158 extends BasicAirFryer {
    static deviceModels = ['CS137-AF/CS158-AF', 'CS158-AF', 'CS137-AF'];
    static defaultMode = 'Steak';
    static methods = ['bypass'];
    static presets: CookPreset[] = [
        {
            mode: 'Steak', apiMode: 'steak', recipeId: 2, recipeName: 'Steak', cookTime: 360,
            tempC: {...TEMP_C, default: 205}, tempF: {...TEMP_F, default: 400},
        },
        {
            mode: 'Chicken', apiMode: 'poultry', recipeId: 3, recipeName: 'Chicken', cookTime: 1500,
            tempC: {...TEMP_C, default: 195}, tempF: {...TEMP_F, default: 380},
        },
        {
            mode: 'Seafood', apiMode: 'fish', recipeId: 4, recipeName: 'Seafood', cookTime: 480,
            tempC: {...TEMP_C, default: 175}, tempF: {...TEMP_F, default: 350},
        },
        {
            mode: 'Veggies', apiMode: 'vegetables', recipeId: 6, recipeName: 'Vegetables', cookTime: 600,
            tempC: {...TEMP_C, default: 150}, tempF: {...TEMP_F, default: 300},
        },
        {
            mode: 'Frozen', apiMode: 'frozenFood', recipeId: 8, recipeName: 'Frozen Food', cookTime: 600,
            tempC: {...TEMP_C, default: 175}, tempF: {...TEMP_F, default: 300},
        },
        {
            mode: 'FrenchFries', apiMode: 'frenchFries', recipeId: 12, recipeName: 'French Fries', cookTime: 1500,
            tempC: {...TEMP_C, default: 195}, tempF: {...TEMP_F, default: 380},
        },
    ];
    static recipeMeta: Record<string, IAirFryerRecipeMeta> = Object.fromEntries(
        CS158.presets.map((preset): [string, IAirFryerRecipeMeta] => [
            preset.mode,
            {recipeId: preset.recipeId, recipeName: preset.recipeName, recipeType: 3},
        ])
    );

    public async getAirFryerStatus(): Promise<IApiResponse<IGetAirFryerMultiStatus>> {
        const response = await this.postV1('bypass', {
            jsonCmd: {getStatus: 'status'},
            pid: this.getPid(),
        }) as unknown as Cs158Response;
        const returnStatus = response.result?.returnStatus;
        if (response.msg !== 'request success') {
            throw new Error(response.msg ?? 'Air fryer status request failed');
        }
        if (!returnStatus) throw new Error('Air fryer status is missing');

        this.status = this.normalizeStatus(returnStatus);
        return {traceId: '', code: 0, msg: 'request success', result: {traceId: '', code: 0, result: this.status}};
    }

    public async getPresetRecipe(): Promise<IApiResponse<{ menu: IAirFryerPreset[] }>> {
        const unit: TempUnit = this.status?.tempUnit === 'c' ? 'c' : 'f';
        this.presetRecipes = CS158.presets.map((preset) => ({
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
        const minutes = Math.trunc(config.cookSetTime / 60);
        if (minutes < 1) {
            throw new Error('Cook time must be at least one minute');
        }

        // Start at once: readyStart false, as the CAF-P583S does.
        return this.sendCommand({
            cookMode: {
                accountId: String(payload.accountId),
                appointmentTs: 0,
                cookSetTemp: this.toDeviceTemp(config.cookTemp, preset, tempUnit),
                cookSetTime: minutes,
                cookStatus: 'cooking',
                customRecipe: preset.recipeName,
                mode: preset.apiMode,
                readyStart: false,
                recipeId: preset.recipeId,
                recipeType: 3,
                tempUnit: tempUnit === 'f' ? 'fahrenheit' : 'celsius',
            },
        });
    }

    public async endCook(): Promise<IApiResponse<any>> {
        const cookStatus = this.status?.statusList[0]?.cookStatus ?? 'standby';
        if (PREHEAT_STATES.includes(cookStatus)) {
            return this.sendCommand({preheat: {preheatStatus: 'end'}});
        }
        if (COOK_STATES.includes(cookStatus)) {
            return this.sendCommand({cookMode: {cookStatus: 'end'}});
        }
        // Nothing is cooking, so there is nothing to end.
        return {traceId: '', code: 0, msg: 'request success', result: {traceId: '', code: 0, result: {}}};
    }

    /** One chamber, so a second end command for another chamber makes no sense. */
    public getEndCookFallbackChamber(): null {
        return null;
    }

    private sendCommand(jsonCmd: Record<string, unknown>): Promise<IApiResponse<unknown>> {
        return this.postV1('bypass', {jsonCmd, pid: this.getPid()});
    }

    private getPid(): string {
        const pid = PIDS[this.device.configModule];
        if (!pid) {
            throw new Error(`Unsupported CS158 config module: ${this.device.configModule}`);
        }
        return pid;
    }

    private normalizeStatus(raw: Cs158ReturnStatus): IGetAirFryerMultiStatus {
        const unit: TempUnit = raw.tempUnit?.toLowerCase().startsWith('c') ? 'c' : 'f';
        const mode = this.modeFromApi(raw.mode ?? '');
        const preset = CS158.presets.find((item) => item.mode === mode);
        const cookTemp = this.numberValue(raw.cookSetTemp, raw.targetTemp);
        const remaining = this.numberValue(raw.cookLastTime) * 60;

        const statusItem: IAirFryerStatusItem = {
            cookStatus: raw.cookStatus ?? 'standby',
            startTime: 0,
            recipeType: 3,
            recipeId: preset?.recipeId ?? 0,
            recipeName: raw.customRecipe ?? '',
            upc: '',
            holdTime: 0,
            cookSetTime: this.numberValue(raw.cookSetTime) * 60,
            cookTemp: cookTemp > 0 ? toCelsius(cookTemp, unit) : 0,
            mode,
            currentRemainingTime: remaining,
            totalTimeRemaining: remaining,
            chamber: 1,
        };

        return {statusList: [statusItem], tempUnit: unit, syncType: 0, workChamber: 1};
    }

    private modeFromApi(apiMode: string): string {
        return CS158.presets.find((preset) => preset.apiMode === apiMode)?.mode ?? apiMode;
    }

    private findPreset(mode: string): CookPreset {
        const preset = CS158.presets.find((item) => item.mode === mode);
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
