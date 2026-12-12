import DeviceModes from "../../enum/DeviceModes";
import IApiResponse from "../../models/IApiResponse";
import BasicPurifier from "../../lib/BasicPurifier";
import IGetPurifierStatus from "../../models/purifier/IGetPurifierStatus";

export interface IVitalPetPurifierStatus extends IGetPurifierStatus {
    manual_level: number;
    display_on_type?: number;
    display_start_time?: number;
    display_end_time?: number;
    child_lock_auto_switch?: number;
    child_lock_auto_time?: number;
}

// Auto is three work modes on this device, not one. Auto sends the last one that was seen.
const AUTO_WORK_MODES = ['odorShieldQuiet', 'odorShieldBalanced', 'odorShieldPerformance'];
const DEFAULT_AUTO_WORK_MODE = 'odorShieldBalanced';
const DISPLAY_SCHEDULED = 2;

export default class VitalPet extends BasicPurifier {
    static deviceModels = ['LAP-P201S-WUS'];
    static methods = ['getPurifierStatus', 'setSwitch', 'setLevel', 'setPurifierMode', 'setDisplay', 'setChildLock'];
    static modes = [DeviceModes.Auto, DeviceModes.Manual, DeviceModes.Sleep];
    static levels = [1, 2, 3];

    declare status: IVitalPetPurifierStatus | null;
    private lastAutoWorkMode = DEFAULT_AUTO_WORK_MODE;

    public async setSwitch(payload: boolean): Promise<IApiResponse<any>> {
        return await this.post('setSwitch', {
            powerSwitch: Number(payload),
            switchIdx: 0
        });
    }

    public async setLevel(payload: number): Promise<IApiResponse<any>> {
        if (!VitalPet.levels.includes(payload)) throw new Error(`Invalid level: ${payload}`);
        return await this.post('setLevel', {
            levelIdx: 0,
            manualSpeedLevel: payload,
            levelType: 'wind'
        });
    }

    public async setPurifierMode(mode: string): Promise<IApiResponse<any>> {
        if (mode === DeviceModes.Auto) return await this.setAutoWorkMode(this.lastAutoWorkMode);
        if (AUTO_WORK_MODES.includes(mode)) return await this.setAutoWorkMode(mode);
        if (mode === DeviceModes.Sleep) return await this.post('setPurifierMode', {workMode: mode});
        if (mode === DeviceModes.Manual) {
            const level = this.status?.manual_level ?? 1;
            return await this.setLevel(VitalPet.levels.includes(level) ? level : 1);
        }
        throw new Error(`Invalid mode: ${mode}`);
    }

    public async setDisplay(payload: boolean): Promise<IApiResponse<any>> {
        if (!payload) return await this.post('setDisplay', {screenSwitch: 0});
        const status = this.status;
        if (!status || status.display_on_type === undefined) {
            throw new Error('Display settings unknown, update the device first');
        }
        // A scheduled display keeps its daily window
        const schedule = status.display_on_type === DISPLAY_SCHEDULED
            ? {screenStartTime: status.display_start_time, screenEndTime: status.display_end_time}
            : {};
        return await this.post('setDisplay', {
            screenOnType: status.display_on_type,
            screenSwitch: 1,
            ...schedule
        });
    }

    public async setChildLock(payload: boolean): Promise<IApiResponse<any>> {
        const status = this.status;
        if (!status || status.child_lock_auto_switch === undefined || status.child_lock_auto_time === undefined) {
            throw new Error('Child lock settings unknown, update the device first');
        }
        return await this.post('setChildLock', {
            childLockAutoSwitch: status.child_lock_auto_switch,
            childLockAutoSwitchTime: status.child_lock_auto_time,
            childLockSwitch: Number(payload)
        });
    }

    protected normalizePurifierStatus(rawStatus: any): IVitalPetPurifierStatus {
        const status = super.normalizePurifierStatus(rawStatus);
        const isAutoWorkMode = AUTO_WORK_MODES.includes(rawStatus.workMode);
        if (isAutoWorkMode) this.lastAutoWorkMode = rawStatus.workMode;
        return {
            ...status,
            mode: isAutoWorkMode ? DeviceModes.Auto : status.mode,
            // 255 means the fan is off, or in auto or sleep
            level: rawStatus.fanSpeedLevel === 255 ? 0 : status.level,
            manual_level: this.numberValue(rawStatus.manualSpeedLevel),
            display_on_type: rawStatus.screenPreference?.screenOnType,
            display_start_time: rawStatus.screenPreference?.screenStartTime,
            display_end_time: rawStatus.screenPreference?.screenEndTime,
            child_lock_auto_switch: rawStatus.childLockPreference?.childLockAutoSwitch,
            child_lock_auto_time: rawStatus.childLockPreference?.childLockAutoSwitchTime,
        };
    }

    private async setAutoWorkMode(workMode: string): Promise<IApiResponse<any>> {
        const response = await this.post('setPurifierMode', {workMode});
        if (response.msg === 'request success') this.lastAutoWorkMode = workMode;
        return response;
    }
}
