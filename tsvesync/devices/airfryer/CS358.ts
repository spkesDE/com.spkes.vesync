import IApiResponse from "../../models/IApiResponse";
import IGetAirFryerMultiStatus from "../../models/airfryer/IGetAirFryerMultiStatus";
import {IAirFryerRecipeMeta} from "../../models/airfryer/IAirFryerRecipeMeta";
import CAFDC601S from "./CAFDC601S";

const US_CONFIG_MODULE = 'WiFiBTOnboarding_AirFryer_CS358-AF_US';
const TEMP_C = {min: 75, max: 205, step: 5};
const TEMP_F = {min: 170, max: 400, step: 10};

export default class CS358 extends CAFDC601S {
    static deviceModels = ['CS358-AF'];
    static defaultMode = 'Steak';
    static methods = ['getAirfryerStatus', 'startCook', 'endCook'];
    static presets = [
        {
            mode: 'Steak', apiMode: 'Steak', recipeId: 1, recipeName: 'Steak', cookTime: 360,
            tempC: {...TEMP_C, default: 204}, tempF: {...TEMP_F, default: 400},
        },
        {
            mode: 'Chicken', apiMode: 'Chicken', recipeId: 2, recipeName: 'Chicken', cookTime: 1380,
            tempC: {...TEMP_C, default: 193}, tempF: {...TEMP_F, default: 380},
        },
        {
            mode: 'Seafood', apiMode: 'Seafood', recipeId: 3, recipeName: 'Seafood', cookTime: 480,
            tempC: {...TEMP_C, default: 177}, tempF: {...TEMP_F, default: 350},
        },
        {
            mode: 'Frozen', apiMode: 'Frozen', recipeId: 5, recipeName: 'Frozen', cookTime: 480,
            tempC: {...TEMP_C, default: 193}, tempF: {...TEMP_F, default: 380},
        },
        {
            mode: 'FrenchFries', apiMode: 'French fries', recipeId: 6, recipeName: 'French Fries', cookTime: 1500,
            tempC: {...TEMP_C, default: 193}, tempF: {...TEMP_F, default: 380},
        },
        {
            mode: 'Veggies', apiMode: 'Vegetables', recipeId: 7, recipeName: 'Vegetables', cookTime: 480,
            tempC: {...TEMP_C, default: 160}, tempF: {...TEMP_F, default: 320},
        },
        {
            mode: 'Bake', apiMode: 'Bake', recipeId: 9, recipeName: 'Bake', cookTime: 2100,
            tempC: {...TEMP_C, default: 149}, tempF: {...TEMP_F, default: 300},
        },
    ];
    static recipeMeta: Record<string, IAirFryerRecipeMeta> = Object.fromEntries(
        CS358.presets.map((preset): [string, IAirFryerRecipeMeta] => [
            preset.mode,
            {recipeId: preset.recipeId, recipeName: preset.recipeName, recipeType: 3},
        ])
    );

    public async getAirFryerStatus(): Promise<IApiResponse<IGetAirFryerMultiStatus>> {
        if (this.device.configModule !== US_CONFIG_MODULE) {
            throw new Error(`Unsupported CS358-AF config module: ${this.device.configModule}`);
        }
        return super.getAirFryerStatus();
    }
}
