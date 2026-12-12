import BasicDevice from "./BasicDevice";
import IApiResponse from "../models/IApiResponse";

/** colorTemp is the API value: 0 is warm (2700 K), 100 is cold (6500 K). */
export type BulbStatus = {
    enabled: boolean;
    brightness: number;
    colorTemp?: number;
    hue?: number;
    saturation?: number;
    colorMode?: "white" | "color";
};

export default abstract class BasicBulb extends BasicDevice {
    static hasColorTemp = false;
    static hasColor = false;
    /** setBrightness switches the bulb to white, so a colour must be sent again with the new value. */
    static brightnessResetsColor = false;

    status: BulbStatus | null = null;

    abstract getStatus(): Promise<IApiResponse<BulbStatus>>;
    abstract setSwitch(enabled: boolean): Promise<IApiResponse<unknown>>;
    abstract setBrightness(brightness: number): Promise<IApiResponse<unknown>>;

    setColorTemp(_colorTemp: number): Promise<IApiResponse<unknown>> {
        return Promise.reject(new Error("Color temperature is not supported by this bulb"));
    }

    setColor(_hue: number, _saturation: number, _value: number): Promise<IApiResponse<unknown>> {
        return Promise.reject(new Error("Color is not supported by this bulb"));
    }

    protected assertInRange(value: number, min: number, max: number, name: string): void {
        if (!Number.isFinite(value) || value < min || value > max) {
            throw new Error(`${name} must be between ${min} and ${max}`);
        }
    }

    protected parseColorMode(value: unknown): "white" | "color" | undefined {
        if (value === "white") return "white";
        if (value === "color" || value === "hsv" || value === "rgb") return "color";
        return undefined;
    }
}
