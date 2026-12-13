import IApiResponse from "../../models/IApiResponse";
import {IAirFryerPreset} from "../../models/airfryer/IAirFryerPreset";
import {IAirFryerRecipeMeta} from "../../models/airfryer/IAirFryerRecipeMeta";
import IGetAirFryerMultiStatus, {IAirFryerStatusItem} from "../../models/airfryer/IGetAirFryerMultiStatus";
import IStartMultiCookPayload from "../../models/airfryer/IStartMultiCookPayload";
import BasicAirFryer from "../../lib/BasicAirFryer";

// Chamber values the fryer uses besides the left (1) and right (2) basket
const WHOLE_CHAMBER = 3;
const SYNC_CHAMBER = 4;
const SYNC_TYPE_SYNCED = 2;

type TwinFryPreset = {
    mode: string;
    cookTempC: number;
    cookSetTime: number;
};

export default class CAFTF102S extends BasicAirFryer {
    static deviceModels = ['CAF-TF101S', 'CAF-TF101S-AEU', 'CAF-TF101S-AEUR', 'CAF-TF101S-AUKR', 'CAF-TF102S', 'CAF-TF102S-AIT'];
    static methods = ['getAirfryerMultiStatus', 'getPresetRecipe', 'startMultiCook', 'endCook'];
    static recipeMeta = {
        AirFry: {recipeId: 14, recipeName: 'Air Fry', recipeType: 3},
        Bake: {recipeId: 9, recipeName: 'Bake', recipeType: 3},
        Roast: {recipeId: 13, recipeName: 'Roast', recipeType: 3},
        Grill: {recipeId: 20, recipeName: 'Grill', recipeType: 3},
        Reheat: {recipeId: 16, recipeName: 'Reheat', recipeType: 3},
        Dry: {recipeId: 21, recipeName: 'Dry', recipeType: 3},
    };

    private static readonly presets: TwinFryPreset[] = [
        {mode: 'AirFry', cookTempC: 200, cookSetTime: 20 * 60},
        {mode: 'Bake', cookTempC: 160, cookSetTime: 25 * 60},
        {mode: 'Roast', cookTempC: 190, cookSetTime: 30 * 60},
        {mode: 'Grill', cookTempC: 240, cookSetTime: 10 * 60},
        {mode: 'Reheat', cookTempC: 165, cookSetTime: 15 * 60},
        {mode: 'Dry', cookTempC: 55, cookSetTime: 360 * 60},
    ];

    // Each program has its own temperature range on the fryer panel (°C)
    private static readonly tempRangesC: Record<string, { min: number; max: number }> = {
        airfry: {min: 120, max: 205},
        roast: {min: 120, max: 205},
        bake: {min: 80, max: 205},
        grill: {min: 205, max: 240},
        reheat: {min: 40, max: 205},
    };

    public getCookTempRange(mode: string): { min: number; max: number } | undefined {
        const range = CAFTF102S.tempRangesC[this.normalizeModeKey(mode)];
        if (!range || this.status?.tempUnit !== 'f') return range;
        const toFahrenheit = (celsius: number) => Math.round(celsius * 9 / 5 + 32);
        return {min: toFahrenheit(range.min), max: toFahrenheit(range.max)};
    }

    public async getPresetRecipe(): Promise<IApiResponse<{ menu: IAirFryerPreset[] }>> {
        // The fryer's own menu wins where it answers, the table covers the rest
        const response = await super.getPresetRecipe().catch(() => null);
        const menu = this.presetRecipes;
        const tempUnit = this.status?.tempUnit === 'f' ? 'f' : 'c';

        this.presetRecipes = CAFTF102S.presets.map((preset) => {
            const fromDevice = menu.find((item) => this.normalizeModeKey(item.mode) === this.normalizeModeKey(preset.mode));
            return fromDevice ?? {
                cookSetTime: preset.cookSetTime,
                cookTemp: tempUnit === 'f' ? Math.round(preset.cookTempC * 9 / 5 + 32) : preset.cookTempC,
                mode: preset.mode,
                shakeTime: 0,
                tempUnit,
                allowModified: true,
            };
        });

        return {
            traceId: response?.traceId ?? '',
            code: 0,
            msg: 'request success',
            result: {
                traceId: response?.result?.traceId ?? '',
                code: 0,
                result: {
                    menu: this.presetRecipes
                }
            }
        };
    }

    public async startMultiCook(payload: IStartMultiCookPayload): Promise<IApiResponse<any>> {
        return this.post('startMultiCook', {
            ...payload,
            cookConfigs: payload.cookConfigs.map(({shakeTime, ...config}) => config),
        });
    }

    public findChamberStatus(statusList: IAirFryerStatusItem[], chamber: number): IAirFryerStatusItem | undefined {
        // With the divider removed the single cook is reported as chamber 3
        return statusList.find((item) => item.chamber === WHOLE_CHAMBER && item.cookStatus !== 'standby')
            ?? super.findChamberStatus(statusList, chamber);
    }

    public getEndCookChamber(chamber: number): number {
        if (this.status?.workChamber === WHOLE_CHAMBER) return WHOLE_CHAMBER;
        if (this.status?.syncType === SYNC_TYPE_SYNCED) return SYNC_CHAMBER;
        return chamber;
    }

    public getEndCookFallbackChamber(): number | null {
        // Chamber 4 ends both baskets, so it must not be used to stop just one
        return null;
    }

    protected getRecipeMeta(mode: string): IAirFryerRecipeMeta | undefined {
        // Only the TF101S has a Dry program
        if (this.device.deviceType.startsWith('CAF-TF102S') && this.normalizeModeKey(mode) === 'dry') return undefined;
        return super.getRecipeMeta(mode);
    }

    protected getPayloadExtras(): Record<string, unknown> {
        return {subDeviceNo: 0, subDeviceType: ''};
    }

    protected normalizeAirFryerStatus(rawStatus: any): IGetAirFryerMultiStatus {
        const status = super.normalizeAirFryerStatus(rawStatus);
        return {
            ...status,
            tempUnit: String(status.tempUnit).toLowerCase().startsWith('f') ? 'f' : 'c',
        };
    }
}
