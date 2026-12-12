import Homey from "homey";
import type BasicDevice from "../tsvesync/lib/BasicDevice";
import type VeSync from "../tsvesync/VeSync";
import {getErrorMessage} from "./utils/error";

const DEVICE_IS_OFF_CODE = 11005000;

type CapabilityValue = string | number | boolean;
type ApiCommandResponse = {
    code?: number;
    msg?: string;
    result?: {
        code?: number;
    };
};
type OptimisticCapabilityUpdate = {
    capability: string;
    value: CapabilityValue;
};

type StoredVeSyncDeviceData = {
    id?: string;
    uuid?: string;
    cid?: string;
    macID?: string;
    macId?: string;
    subDeviceNo?: number;
};

class HandledDeviceStatusError extends Error {}

export default class HomeyDeviceBase extends Homey.Device {
    private deviceUpdateInterval?: NodeJS.Timer;
    private deviceInitializationComplete = false;
    private deviceUpdateInProgress = false;

    /**
     * Tracks capabilities that were just changed locally while VeSync catches up.
     * Some VeSync command responses only confirm acceptance and do not contain the
     * new device state, so the next status poll can still return the old value.
     */
    private optimisticCapabilities = new Map<string, { value: CapabilityValue, expiresAt: number }>();
    private readonly fanSpeedCapabilities = [
        'fanSpeed0to2',
        'fanSpeed0to3',
        'fanSpeed0to4',
        'fanSpeed0to5',
        'fanSpeed0to9',
        'fanSpeed0to12',
        'fanSpeed0to34',
    ];

    /**
     * Starts status polling and retries initialization until it succeeds. This
     * lets devices that are offline during app startup recover without an app
     * restart. Subsequent ticks only run the regular status update.
     */
    protected async startDevicePolling(
        initialize: () => Promise<void>,
        update: () => Promise<void>,
        intervalMs = 1000 * 60,
    ): Promise<void> {
        await this.runDeviceUpdate(initialize, update).catch((error) => this.logUnhandledDeviceUpdateError(error));
        this.deviceUpdateInterval = this.homey.setInterval(
            async () => this.runDeviceUpdate(initialize, update).catch((error) => this.logUnhandledDeviceUpdateError(error)),
            intervalMs,
        );
    }

    async onDeleted(): Promise<void> {
        if (this.deviceUpdateInterval) {
            this.homey.clearInterval(this.deviceUpdateInterval);
            this.deviceUpdateInterval = undefined;
        }
    }

    /**
     * Looks the device up in the known device list and reloads the list from
     * VeSync when it is missing, e.g. because it was re-added in the VeSync app
     * after the last login.
     */
    protected async findVeSyncDevice(veSync: VeSync): Promise<BasicDevice | undefined> {
        const device = this.findStoredVeSyncDevice(veSync.getStoredDevice());
        if (device) return device;

        const devices = await veSync.refreshDevices().catch((error: unknown) => {
            this.error(`Could not reload VeSync devices: ${getErrorMessage(error)}`);
            return veSync.getStoredDevice();
        });
        return this.findStoredVeSyncDevice(devices);
    }

    /**
     * Finds the VeSync device that belongs to this Homey device. The identifiers
     * stored at pairing time are not always stable: VeSync omits macID for some
     * offline devices, and removing and re-adding a device in the VeSync app
     * assigns a new uuid and cid while the MAC stays the same. Homey device data
     * cannot be updated after pairing, so fall back to single identifiers when no
     * device matches all of them, as long as that fallback is unambiguous.
     */
    protected findStoredVeSyncDevice(devices: BasicDevice[]): BasicDevice | undefined {
        const data = this.getData() as StoredVeSyncDeviceData;
        const physicalUuid = data.uuid ?? data.id;
        const macID = data.macID ?? data.macId;
        const candidates = devices.filter((storedDevice) => Boolean(storedDevice?.device)
            && (!data.subDeviceNo || storedDevice.device.subDeviceNo === data.subDeviceNo));

        const exactMatch = candidates.find(({device}) => {
            if (physicalUuid && device.uuid && device.uuid !== physicalUuid) return false;
            if (data.cid && device.cid && device.cid !== data.cid) return false;
            if (macID && device.macID && device.macID !== macID) return false;
            return Boolean(
                (physicalUuid && device.uuid === physicalUuid)
                || (data.cid && device.cid === data.cid)
                || (macID && device.macID === macID)
            );
        });
        if (exactMatch) return exactMatch;

        const fallbacks: Array<[string | undefined, (device: BasicDevice["device"]) => string | undefined]> = [
            [physicalUuid, (device) => device.uuid],
            [data.cid, (device) => device.cid],
            [macID, (device) => device.macID],
        ];
        for (const [storedValue, getValue] of fallbacks) {
            if (!storedValue) continue;
            const matches = candidates.filter(({device}) => getValue(device) === storedValue);
            if (matches.length === 1) {
                this.log("Matched VeSync device by a single identifier; other identifiers changed since pairing");
                return matches[0];
            }
        }
        return undefined;
    }

    protected async checkForCapability(capability: string): Promise<void> {
        if (!this.hasCapability(capability)) {
            await this.addCapability(capability).catch(this.error);
        }
    }

    protected async setCapabilityIfPresent(capability: string, value: CapabilityValue): Promise<void> {
        if (this.hasCapability(capability)) {
            const optimisticCapability = this.optimisticCapabilities.get(capability);
            if (optimisticCapability) {
                if (Date.now() > optimisticCapability.expiresAt) {
                    this.optimisticCapabilities.delete(capability);
                } else if (optimisticCapability.value !== value) {
                    return;
                } else {
                    this.optimisticCapabilities.delete(capability);
                }
            }
            await this.setCapabilityValue(capability, value).catch(this.error);
        }
    }

    /**
     * Sets a capability immediately and temporarily protects it from stale status
     * polls. The protection is cleared once the cloud reports the same value or
     * when the TTL expires.
     */
    protected async setCapabilityOptimistically(
        capability: string,
        value: CapabilityValue,
        ttlMs = 15000
    ): Promise<void> {
        if (!this.hasCapability(capability)) {
            return;
        }

        this.optimisticCapabilities.set(capability, {
            value,
            expiresAt: Date.now() + ttlMs,
        });
        await this.setCapabilityValue(capability, value).catch(this.error);
    }

    /**
     * Runs a device command while reflecting the expected capability value in
     * Homey immediately. The command response is treated as an acknowledgement
     * only; live state still comes from the next status poll. If the command is
     * rejected, the previous Homey capability value is restored.
     */
    protected async runCommandWithOptimisticCapability(
        capability: string,
        value: CapabilityValue,
        command: () => Promise<ApiCommandResponse | void>,
        ttlMs = 15000
    ): Promise<void> {
        await this.runCommandWithOptimisticCapabilities([{capability, value}], command, ttlMs);
    }

    /**
     * Same as runCommandWithOptimisticCapability, but protects multiple related
     * capabilities from the same stale status poll. Fan speed commands use this
     * to keep both onoff and fanSpeed0toX stable while VeSync catches up.
     */
    protected async runCommandWithOptimisticCapabilities(
        capabilityUpdates: OptimisticCapabilityUpdate[],
        command: () => Promise<ApiCommandResponse | void>,
        ttlMs = 15000
    ): Promise<void> {
        const presentUpdates = capabilityUpdates.filter(({capability}) => this.hasCapability(capability));
        const previousValues = presentUpdates.map(({capability}) => ({
            capability,
            value: this.getCapabilityValue(capability),
        }));

        for (const {capability, value} of presentUpdates) {
            await this.setCapabilityOptimistically(capability, value, ttlMs);
        }

        try {
            const response = await command();
            this.assertCommandSucceeded(response);
        } catch (error) {
            for (const {capability, value} of previousValues) {
                this.optimisticCapabilities.delete(capability);
                if (this.isCapabilityValue(value)) {
                    await this.setCapabilityValue(capability, value).catch(this.error);
                }
            }
            throw error;
        }
    }

    protected getOptimisticFanSpeedUpdates(level: number): OptimisticCapabilityUpdate[] {
        return this.fanSpeedCapabilities
            .filter((capability) => this.hasCapability(capability))
            .map((capability) => ({capability, value: level}));
    }

    /**
     * VeSync bypass commands often return only request/result codes. They are
     * successful when every present code is 0 and the message is request success.
     */
    public assertCommandSucceeded(response: ApiCommandResponse | void): void {
        if (!response) {
            return;
        }

        if (response.result?.code === DEVICE_IS_OFF_CODE) {
            throw new Error(this.homey.__("devices.is_off"));
        }

        const requestFailed = response.code !== undefined && response.code !== 0;
        const messageFailed = response.msg !== undefined && response.msg !== "request success";
        const resultFailed = response.result?.code !== undefined && response.result.code !== 0;

        if (requestFailed || messageFailed || resultFailed) {
            const reason = requestFailed || messageFailed ? response.msg ?? response.code : `code ${response.result?.code}`;
            throw new Error(`Device command failed: ${reason}`);
        }
    }

    private isCapabilityValue(value: unknown): value is CapabilityValue {
        return typeof value === "string" || typeof value === "number" || typeof value === "boolean";
    }

    protected async markDeviceOffline(reason = this.homey.__("devices.offline")): Promise<void> {
        const wasAvailable = this.getAvailable();
        await this.setUnavailable(reason);
        if (wasAvailable) {
            await this.homey.flow.getDeviceTriggerCard("device_offline").trigger(this).catch(this.error);
        }
    }

    protected async markDeviceOnline(): Promise<void> {
        if (this.getAvailable()) {
            return;
        }

        await this.setAvailable();
        await this.homey.flow.getDeviceTriggerCard("device_online").trigger(this).catch(this.error);
    }

    protected async handleDeviceStatusFailure(message: string, triggerOfflineFlow = false): Promise<void> {
        const normalizedMessage = message.trim() || "Unknown device status error";
        const offlineMessage = this.homey.__("devices.offline");
        // Logging in again with the stored credentials failed, only a repair helps now
        const loggedOut = (this.homey.app as { veSync?: VeSync }).veSync?.isLoggedIn() === false;
        const unavailableReason = loggedOut
            ? this.homey.__("devices.failed_login")
            : this.isDeviceOfflineStatus(normalizedMessage)
                ? offlineMessage
                : `${this.homey.__("devices.offline_reason")} (${normalizedMessage}).`;

        this.error(`Device status failed: ${normalizedMessage}`);

        if (triggerOfflineFlow) {
            await this.markDeviceOffline(unavailableReason);
        } else {
            await this.setUnavailable(unavailableReason);
        }
    }

    protected handledDeviceStatusError(message: string): Error {
        return new HandledDeviceStatusError(message);
    }

    private isDeviceOfflineStatus(message: string): boolean {
        return message.trim().toLowerCase() === "device offline";
    }

    private logUnhandledDeviceUpdateError(error: unknown): void {
        if (!(error instanceof HandledDeviceStatusError)) {
            this.error(error);
        }
    }

    private async runDeviceUpdate(
        initialize: () => Promise<void>,
        update: () => Promise<void>,
    ): Promise<void> {
        if (this.deviceUpdateInProgress) {
            return;
        }

        this.deviceUpdateInProgress = true;
        try {
            if (!this.deviceInitializationComplete) {
                await initialize();
                this.deviceInitializationComplete = true;
            }

            await update();
        } finally {
            this.deviceUpdateInProgress = false;
        }
    }
}
