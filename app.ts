import Homey from 'homey';
import * as crypto from "crypto";
import VeSync, {IVeSyncSession} from './tsvesync/VeSync';
import axiosRetry from "axios-retry";
import axios from "axios";
import BasicPurifier from "./tsvesync/lib/BasicPurifier";
import BasicHumidifier from "./tsvesync/lib/BasicHumidifier";
import ApiHelper from "./tsvesync/lib/ApiHelper";
import {getErrorMessage} from "./lib/utils/error";
import {ApiCalls} from "./tsvesync/enum/ApiCalls";

export default class VeSyncApp extends Homey.App {
    veSync: VeSync = new VeSync();
    username: string = "";
    password: string = "";

    /**
     * onInit is called when the app is initialized.
     */
    async onInit() {
        //Debug reset password and username
        this.username = await this.homey.settings.get('username');
        this.password = await this.homey.settings.get('password');
        await this.initializeTerminalId();
        await this._initializeFlows();
        axiosRetry(axios, {
            retries: 3,
            retryDelay: (retryCount) => {
                this.error(`Failed to make API call. Retry attempt #${retryCount}`);
                if (retryCount == 1) return 1000;
                if (retryCount == 2) return 1000 * 5;
                if (retryCount == 3) return 1000 * 10;
                return retryCount * 1000;
            },
            retryCondition: (error) => {
                // Never retry login calls: repeated failed attempts can get the VeSync account locked
                const url = error.config?.url ?? "";
                if (url.includes(ApiCalls.LOGIN_authByPWDOrOTM) || url.includes(ApiCalls.LOGIN_TWO_FACTOR) || url.includes(ApiCalls.LOGIN_TOKEN_EXCHANGE) || url.includes(ApiCalls.LOGIN_LEGACY)) return false;
                // Retry network errors/timeouts, rate limiting and server errors, but not other client errors
                const status = error.response?.status;
                return status === undefined || status === 429 || status >= 500;
            }
        });
        await this.startVeSync();
    }

    private async initializeTerminalId() {
        let terminalId = await this.homey.settings.get('terminalId');
        if (!terminalId || typeof terminalId !== 'string' || terminalId.length !== 33 || !terminalId.startsWith('2')) {
            terminalId = '2' + crypto.randomBytes(16).toString('hex');
            await this.homey.settings.set('terminalId', terminalId);
        }

        ApiHelper.setTerminalId(terminalId);
    }

    private async startVeSync() {
        if (this.username === null || (this.password === '' || this.password === null)) {
            this.log('No username or password set');
            return;
        }
        this.veSync.onSessionChanged = (session) => {
            if (session) this.homey.settings.set('session', session);
            else this.homey.settings.unset('session');
        };

        // Keep using the stored token, a new login only happens once VeSync rejects it
        const session: IVeSyncSession | null = this.homey.settings.get('session');
        if (session?.token && session.accountID) {
            await this.veSync.restoreSession(this.username, this.password, session);
            this.log('VeSync has been initialized with the stored session');
            return;
        }

        await this.veSync.login(this.username, this.password, true).catch(
            (error: unknown) => {
                this.error(`Could not login - Reason: ${getErrorMessage(error)}`);
            }
        );
        this.log('VeSync has been initialized');
    }

    private async _initializeFlows() {
        const numberValue = (value: unknown): number | null => {
            const parsed = Number(value);
            return Number.isFinite(parsed) ? parsed : null;
        };

        /**************/
        /* Fan Speeds */
        /**************/
        this.homey.flow.getActionCard("fan_speed_0_3").registerRunListener((args) =>
            args.device.triggerCapabilityListener("fanSpeed0to3", Number(args.level) ?? 1));
        this.homey.flow.getActionCard("fan_speed_0_4").registerRunListener((args) =>
            args.device.triggerCapabilityListener("fanSpeed0to4", Number(args.level) ?? 1));
        this.homey.flow.getActionCard("fan_speed_0_5").registerRunListener((args) =>
            args.device.triggerCapabilityListener("fanSpeed0to5", Number(args.level) ?? 1));
        this.homey.flow.getActionCard("fan_speed_0_9").registerRunListener((args) =>
            args.device.triggerCapabilityListener("fanSpeed0to9", Number(args.level) ?? 1));
        this.homey.flow.getActionCard("fan_speed_0_12").registerRunListener((args) =>
            args.device.triggerCapabilityListener("fanSpeed0to12", Number(args.level) ?? 1));
        this.homey.flow.getActionCard("fan_speed_0_34").registerRunListener((args) =>
            args.device.triggerCapabilityListener("fanSpeed0to34", args.level));
        this.homey.flow.getActionCard("warm_fan_speed_0_3").registerRunListener((args) =>
            args.device.triggerCapabilityListener("warmFanSpeed0to3", Number(args.level) ?? 0));

        /**************/
        /* Diagnostic */
        /**************/
        this.homey.flow.getActionCard("create_diagnostic_report").registerRunListener(async () => {
            if (this.veSync.isLoggedIn()) {
                await this.veSync.getDevices().catch((error: unknown) => this.error(getErrorMessage(error)));
            }
            this.log("VeSync diagnostic report:\n" + this.veSync.getDiagnosticReport());
            return true;
        });
        this.homey.flow.getDeviceTriggerCard("pm25_above_threshold").registerRunListener(async (args, state) => {
            const threshold = numberValue(args.threshold);
            const currentPm25 = numberValue(state?.pm25);
            const previousPm25 = numberValue(state?.previous_pm25);
            if (threshold === null || currentPm25 === null || previousPm25 === null) {
                return false;
            }
            return previousPm25 < threshold && currentPm25 >= threshold;
        });
        this.homey.flow.getDeviceTriggerCard("filter_life_below_threshold").registerRunListener(async (args, state) => {
            const threshold = numberValue(args.threshold);
            const currentFilterLife = numberValue(state?.filter_life);
            const previousFilterLife = numberValue(state?.previous_filter_life);
            if (threshold === null || currentFilterLife === null || previousFilterLife === null) {
                return false;
            }
            return previousFilterLife > threshold && currentFilterLife <= threshold;
        });
        this.homey.flow.getActionCard("refresh_device_status").registerRunListener(async (args) => {
            await (args.device as any).updateDevice();
            return true;
        });
        this.homey.flow.getActionCard("set_target_humidity").registerRunListener(async (args) => {
            const targetHumidity = Number(args.humidity);
            if (!Number.isFinite(targetHumidity)) {
                throw new Error("Humidity must be a valid number.");
            }

            const device = (args.device as any).device as BasicHumidifier;
            (args.device as any).assertCommandSucceeded(await device.setTargetHumidity(targetHumidity));
            await (args.device as any).updateDevice();
            return true;
        });

        this.homey.flow.getActionCard("set_humidifier_mode").registerRunListener((args) =>
            args.device.triggerCapabilityListener("humidifierMode", args.mode));
        this.homey.flow.getActionCard("set_purifier_mode").registerRunListener((args) =>
            args.device.triggerCapabilityListener("purifierMode", args.mode));

        /***********/
        /* Display */
        /***********/
        this.homey.flow.getActionCard("display_toggle").registerRunListener((args) =>
            args.device.triggerCapabilityListener("display_toggle", args.checkbox));

        /**************/
        /* Nightlight */
        /**************/
        this.homey.flow.getActionCard("nightlight").registerRunListener(async (args) => {
            const device = args.device.device as BasicPurifier;
            args.device.assertCommandSucceeded(await device.setNightLight(args.level));
            await args.device.setCapabilityValue("nightlight_toggle", args.level !== "off");
            return true;
        });
        this.homey.flow.getActionCard("nightlight_slider").registerRunListener(async (args) => {
            const device = args.device.device as BasicHumidifier;
            args.device.assertCommandSucceeded(await device.setNightLightBrightness(args.brightness));
            await args.device.setCapabilityValue("nightlight_toggle", args.brightness > 0);
            return true;
        });
    }
}

module.exports = VeSyncApp;
