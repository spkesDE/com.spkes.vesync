import HomeyDeviceBase from "./HomeyDeviceBase";
import DeviceModes from "../tsvesync/enum/DeviceModes";

/** Homey device with a power switch, a mode picker and a level slider that depend on each other. */
export default abstract class ModeDeviceBase extends HomeyDeviceBase {
    abstract device: { status: { enabled?: boolean, mode?: string } | null };

    abstract setMode(value: string): Promise<void>;

    abstract updateDevice(): Promise<void>;

    /** The shown mode is protected like the power state, the status right after a command is often old. */
    protected registerModeListeners(modeCapability: string, levelCapability: string): void {
        const setMode = (value: string, shownMode: string) =>
            this.runCommandWithOptimisticCapability(modeCapability, shownMode, () => this.setMode(value));
        const setPower = async (on: boolean) => {
            const lastMode = this.getLastMode();
            if (!on) await setMode("off", "off");
            // Some devices report the mode off while they are off, the next status has the real mode
            else if (lastMode === null || lastMode === DeviceModes.Off) await this.setMode("on");
            else await setMode("on", lastMode);
            await this.updateDevice();
        };

        this.registerCapabilityListener("onoff", setPower);
        this.registerCapabilityListener(modeCapability, (mode) => setMode(mode, mode));
        this.registerCapabilityListener(levelCapability, (level) =>
            level === 0 ? setPower(false) : setMode(`fan_speed_${level}`, DeviceModes.Manual));
    }

    protected async updateModeCapability(modeCapability: string): Promise<void> {
        const mode = this.getFlowMode();
        if (mode !== null) await this.setCapabilityIfPresent(modeCapability, mode);
    }

    protected getFlowMode(): string | null {
        if (!this.device?.status) return null;
        return this.device.status.enabled ? this.getLastMode() : "off";
    }

    /** The mode of the last status, also while the device is off. */
    private getLastMode(): string | null {
        const mode = this.device?.status?.mode;
        if (typeof mode !== "string") return null;
        // Some humidifiers name the automatic mode humidity
        return mode === DeviceModes.Humidity ? DeviceModes.Auto : mode;
    }
}
