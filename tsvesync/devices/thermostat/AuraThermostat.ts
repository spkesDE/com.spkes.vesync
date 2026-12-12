import BasicDevice from "../../lib/BasicDevice";
import IApiResponse from "../../models/IApiResponse";

export const ThermostatWorkMode = {
    OFF: 0,
    HEAT: 1,
    COOL: 2,
    AUTO: 3,
    EM_HEAT: 4,
    SMART_AUTO: 5,
} as const;

// Sent with a setpoint so the device holds it
const HOLD_STATUS_SET = 1;

export interface AuraThermostatStatus {
    supportMode: number[];
    workMode: number;
    tempUnit: string;
    temperature: number;
    humidity: number;
    heatToTemp: number;
    coolToTemp: number;
}

export default class AuraThermostat extends BasicDevice {
    static deviceModels = ["LTM-A401S-WUS"];
    static methods = ["getTsStatus", "setTsMode", "setHoldStatus"];
    // Used until a status reports supportMode
    static workModes: number[] = [
        ThermostatWorkMode.HEAT,
        ThermostatWorkMode.COOL,
        ThermostatWorkMode.AUTO,
        ThermostatWorkMode.OFF,
        ThermostatWorkMode.SMART_AUTO,
        ThermostatWorkMode.EM_HEAT,
    ];

    status: AuraThermostatStatus | null = null;

    public async getTsStatus(): Promise<IApiResponse<any>> {
        const response = this.assertSucceeded(await this.post<any>("getTsStatus", {}));
        this.status = this.normalizeStatus(response.result?.result ?? {});
        return response;
    }

    public async setTsMode(mode: number): Promise<IApiResponse<any>> {
        const modes = this.status?.supportMode ?? this.getClass().workModes;
        if (!modes.includes(mode)) throw new Error("Invalid thermostat mode");
        return this.assertSucceeded(await this.post("setTsMode", {tsMode: mode}));
    }

    public async setHeatToTemp(temperature: number): Promise<IApiResponse<any>> {
        return this.setHoldTemperature("heatToTemp", temperature);
    }

    public async setCoolToTemp(temperature: number): Promise<IApiResponse<any>> {
        return this.setHoldTemperature("coolToTemp", temperature);
    }

    private async setHoldTemperature(key: "heatToTemp" | "coolToTemp", temperature: number): Promise<IApiResponse<any>> {
        // The device reports setpoints as whole numbers
        if (!Number.isInteger(temperature)) throw new Error("Temperature must be a whole number");
        return this.assertSucceeded(await this.post("setHoldStatus", {[key]: temperature, holdStatus: HOLD_STATUS_SET}));
    }

    // The request and the inner result must both be 0
    private assertSucceeded(response: IApiResponse<any>): IApiResponse<any> {
        if (response.code !== 0 || response.result?.code !== 0) {
            const message = response.msg && response.msg !== "request success" ? response.msg : undefined;
            throw new Error(message ?? `Thermostat request failed: ${response.code || response.result?.code}`);
        }
        return response;
    }

    private normalizeStatus(raw: Record<string, unknown>): AuraThermostatStatus {
        return {
            supportMode: Array.isArray(raw.supportMode)
                ? raw.supportMode.map((mode) => this.numberValue(mode))
                : this.getClass().workModes,
            workMode: this.numberValue(raw.workMode),
            tempUnit: String(raw.tempUnit ?? "").toLowerCase(),
            temperature: this.numberValue(raw.temperature),
            humidity: this.numberValue(raw.humidity),
            heatToTemp: this.numberValue(raw.heatToTemp),
            coolToTemp: this.numberValue(raw.coolToTemp),
        };
    }

    private getClass(): typeof AuraThermostat {
        return this.constructor as typeof AuraThermostat;
    }
}
