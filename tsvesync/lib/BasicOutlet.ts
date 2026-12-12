import BasicDevice from "./BasicDevice";

export interface IOutletStatus {
    enabled: boolean;
    power?: number; // W
    voltage?: number; // V
    energy?: number; // kWh
    nightLight?: string;
}

export interface IOutletResponse {
    code?: number;
    msg?: string;
    result?: { code?: number };
}

export default abstract class BasicOutlet extends BasicDevice {
    static hasEnergy = false;
    static hasNightLight = false;

    status: IOutletStatus | null = null;

    abstract getStatus(): Promise<IOutletStatus>;

    abstract setSwitch(enabled: boolean): Promise<IOutletResponse>;

    async setNightLight(enabled: boolean): Promise<IOutletResponse> {
        throw new Error("Night light is not supported");
    }

    /** Throws the VeSync message when the request, the bypass result or the message is not a success. */
    protected assertSucceeded<T extends IOutletResponse>(response: T): T {
        const message = response?.msg ?? "request success";
        // The plain VeSync message lets the Homey device recognise "device offline"
        if (message !== "request success") throw new Error(message);
        const code = response?.code || response?.result?.code || 0;
        if (code !== 0) throw new Error(`VeSync request failed: ${code}`);
        return response;
    }
}
