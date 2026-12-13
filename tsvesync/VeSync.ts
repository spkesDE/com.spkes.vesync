import * as crypto from "crypto";
import ApiHelper from "./lib/ApiHelper";
import { ApiCalls } from "./enum/ApiCalls";
import { BodyTypes } from "./enum/BodyTypes";
import { IDevice } from "./models/IDevice";
import DeviceTypeManager from "./DeviceTypeManager";
import BasicDevice from "./lib/BasicDevice";
import { AuthByPWDOrOTMModel } from "./models/AuthByPWDOrOTMModel";
import { getErrorMessage } from "../lib/utils/error";

export interface IUnsupportedDeviceInfo {
    deviceType: string;
    type: string;
    configModule: string;
    connectionType: string;
    connectionStatus: string | null;
    deviceStatus: string | null;
    deviceRegion: string;
}

/** VeSync rejected the credentials (as opposed to a network or server problem). */
export class VeSyncLoginError extends Error { }

/** VeSync accepted the password and asks for a code; finish with loginWithTwoFactorCode. */
export class VeSyncTwoFactorRequiredError extends VeSyncLoginError { }

/** A login that waits for the two-factor code. */
interface ITwoFactorLogin {
    username: string;
    hashedPassword: string;
    bizToken: string;
}

/** Everything needed to keep using a login after a restart. */
export interface IVeSyncSession {
    token: string;
    accountID: number;
    region: string;
    countryCode: string;
}

export default class VeSync {

    private static readonly ACCOUNT_LOCKED_CODE = -11247129;
    private static readonly ACCOUNT_LOCK_BUFFER_IN_SEC = 60;
    private static readonly TWO_FACTOR_REQUIRED_CODE = -11257129;
    private static readonly TWO_FACTOR_CODE_PATTERN = /^\d{6,8}$/;
    private static readonly REAUTHENTICATION_COOLDOWN_MS = 1000 * 60 * 5;

    static debugMode: boolean = false;
    private static ignoredDeviceTypes = ['CAF-R901-AEU/AUK'];
    username: string = "";
    region = 'US';
    password: string = "";
    time_zone: string = 'America/New_York';
    private loginTries: number = 0;
    private token: string = "";
    private account_id: number = 0;
    private countryCode: string = 'US';
    private devices: BasicDevice[] = [];
    private unsupportedDevices: Map<string, IUnsupportedDeviceInfo> = new Map();
    private loggedUnsupportedDeviceTypes: Set<string> = new Set();
    private loggedIn: boolean = false;
    private typeManager!: DeviceTypeManager;
    private loginLockedUntil = 0;
    private loginLockedUsername = "";
    private lastDeviceRefresh = 0;
    private deviceRefresh: Promise<BasicDevice[]> | null = null;
    private lastReauthentication = 0;
    private reauthenticating = false;
    private twoFactorLogin: ITwoFactorLogin | null = null;
    // A running code check, so a repeated request with the same code waits for it
    private twoFactorAttempt: { code: string; result: Promise<boolean> } | null = null;
    /** Called with the new session after a login and with null once VeSync rejected the credentials. */
    onSessionChanged: ((session: IVeSyncSession | null) => void) | null = null;

    /**
     * Continues a stored session without logging in. The token stays in use
     * until VeSync rejects it; then the stored credentials are used to log in again.
     */
    public async restoreSession(username: string, hashedPassword: string, session: IVeSyncSession): Promise<void> {
        this.username = username;
        this.password = hashedPassword;
        this.token = session.token;
        this.account_id = session.accountID;
        this.region = session.region;
        this.countryCode = session.countryCode;
        this.loggedIn = true;
        console.log(`Continuing the stored VeSync session (region: ${this.region})`);
        await this.loadDevicesAfterLogin();
    }

    public getSession(): IVeSyncSession {
        return {
            token: this.token,
            accountID: this.account_id,
            region: this.region,
            countryCode: this.countryCode,
        };
    }

    public async login(username: string, password: string, isHashedPassword = false): Promise<boolean> {
        if (!username || !password) {
            throw new Error("Username and password must be specified");
        }

        this.throwIfLoginIsTemporarilyLocked(username);
        this.twoFactorLogin = null;

        const hashedPassword = isHashedPassword ? password : this.hashPassword(password);
        return this.loginAs(username, hashedPassword, () => this.authenticate(username));
    }

    /** True while a login waits for the code from loginWithTwoFactorCode. */
    public isTwoFactorPending(): boolean {
        return this.twoFactorLogin !== null;
    }

    /** Finishes a login that ended with VeSyncTwoFactorRequiredError, with the code of an authenticator app. */
    public async loginWithTwoFactorCode(code: string): Promise<boolean> {
        // VeSync accepts a code only once. The login also loads the devices and
        // can take a while, so a repeated request must not send the code again.
        if (this.twoFactorAttempt?.code === code) {
            console.log("The two-factor code is already being checked");
            return this.twoFactorAttempt.result;
        }

        const pending = this.twoFactorLogin;
        if (!pending) {
            throw new VeSyncLoginError("Login failed: no login waits for a code. Please log in again.");
        }
        if (!VeSync.TWO_FACTOR_CODE_PATTERN.test(code)) {
            throw new VeSyncLoginError("Login failed: the code must have 6 to 8 digits");
        }
        this.throwIfLoginIsTemporarilyLocked(pending.username);

        const result = this.loginAs(pending.username, pending.hashedPassword,
            () => this.authenticateWithTwoFactorCode(pending, code))
            .finally(() => {
                if (this.twoFactorAttempt?.result === result) this.twoFactorAttempt = null;
            });
        this.twoFactorAttempt = {code, result};
        return result;
    }

    /**
     * Uses the given credentials for the login. If the login fails, the
     * previous credentials come back, so an active session and later
     * re-logins keep working.
     */
    private async loginAs(username: string, hashedPassword: string, authenticate: () => Promise<boolean>): Promise<boolean> {
        const previousUsername = this.username;
        const previousPassword = this.password;
        this.username = username;
        this.password = hashedPassword;
        this.loginTries = 0; // Reset login attempts on new login

        const restoreCredentials = () => {
            this.username = previousUsername;
            this.password = previousPassword;
        };
        try {
            const success = await authenticate();
            if (!success) restoreCredentials();
            return success;
        } catch (error) {
            restoreCredentials();
            throw error;
        }
    }

    /**
     * Logs in again with the stored credentials after VeSync rejected the
     * token. Attempts are limited to one per few minutes so a persistent
     * error cannot lock the account. If VeSync rejects the credentials, the
     * session is marked as logged out so the devices ask for a repair.
     */
    public async reauthenticate(): Promise<boolean> {
        if (!this.loggedIn || this.reauthenticating) return false;
        if (Date.now() - this.lastReauthentication < VeSync.REAUTHENTICATION_COOLDOWN_MS) return false;

        this.reauthenticating = true;
        this.lastReauthentication = Date.now();
        console.warn("VeSync rejected the session token. Logging in again...");
        try {
            const success = await this.login(this.username, this.password, true);
            if (!success) console.error("Logging in again failed");
            return success;
        } catch (error) {
            console.error("Logging in again failed: " + getErrorMessage(error));
            if (error instanceof VeSyncLoginError) {
                this.loggedIn = false;
                this.onSessionChanged?.(null);
            }
            return false;
        } finally {
            this.reauthenticating = false;
        }
    }

    private async authenticate(username: string): Promise<boolean> {
        // Step 1: request auth code
        const authBody = ApiHelper.requestBody(this, BodyTypes.LOGIN);
        let response = await ApiHelper.callApi<AuthByPWDOrOTMModel>(
            this,
            ApiCalls.LOGIN_authByPWDOrOTM,
            'post',
            authBody,
            {}
        ).catch((error: unknown) => {
            console.error("Login request failed: " + getErrorMessage(error));
        });

        if (!response) {
            throw new Error("Login failed: no response from server");
        }
        if (response.code === VeSync.TWO_FACTOR_REQUIRED_CODE) {
            this.startTwoFactorLogin(username, response.result);
        }
        if (response.code !== 0) {
            this.rememberAccountLock(username, response);
            throw new VeSyncLoginError(`Login failed: ${this.describeLoginFailure(response)}`);
        }

        try {
            const result = response.result as AuthByPWDOrOTMModel;
            if (result.authorizeCode) {
                return await this._exchangeAuthCode(result.authorizeCode);
            }
            console.error("Login failed: authorizeCode not found in response");
        } catch (e) {
            console.error("Login failed: " + getErrorMessage(e));
        }
        // The credentials were accepted, but the token exchange failed
        return this.legacyLogin().catch((e: unknown) => {
            console.error("Legacy login failed: " + getErrorMessage(e));
            return false;
        });
    }

    /**
     * The password is correct, but the account uses two-factor authentication.
     * Keeps the bizToken for loginWithTwoFactorCode. Only codes of an
     * authenticator app ("otp") are supported.
     */
    private startTwoFactorLogin(username: string, result?: Partial<AuthByPWDOrOTMModel>): never {
        const bizToken = result?.bizToken;
        if (!bizToken) {
            throw new VeSyncLoginError("Login failed: VeSync asks for a two-factor code, but sent no login token");
        }
        const methods = result?.mfaMethodList;
        if (Array.isArray(methods) && methods.length > 0 && !methods.includes("otp")) {
            throw new VeSyncLoginError("Login failed: VeSync asks for a two-factor code. Only codes of an authenticator app are supported.");
        }

        this.twoFactorLogin = {username, hashedPassword: this.password, bizToken};
        console.log("VeSync asks for a two-factor code");
        throw new VeSyncTwoFactorRequiredError("Login failed: VeSync asks for a two-factor code. Please use the repair function and enter the code.");
    }

    private async authenticateWithTwoFactorCode(pending: ITwoFactorLogin, code: string): Promise<boolean> {
        const body = {
            ...ApiHelper.requestBody(this, BodyTypes.LOGIN_TWO_FACTOR),
            bizToken: pending.bizToken,
            mfaMethod: 'otp',
            otpCode: code,
        };
        const response = await ApiHelper.callApi<{ authorizeCode?: string }>(
            this,
            ApiCalls.LOGIN_TWO_FACTOR,
            'post',
            body,
            {}
        ).catch((error: unknown) => {
            console.error("Two-factor login request failed: " + getErrorMessage(error));
        });

        if (!response) {
            throw new Error("Login failed: no response from server");
        }
        if (response.code !== 0) {
            this.rememberAccountLock(pending.username, response);
            throw new VeSyncLoginError(`Login failed: ${this.describeLoginFailure(response)}`);
        }

        const authorizeCode = response.result?.authorizeCode;
        if (!authorizeCode) {
            throw new Error("Login failed: authorizeCode not found in response");
        }
        // No legacy login fallback here: it cannot answer the two-factor check
        return this._exchangeAuthCode(authorizeCode);
    }

    /** Login of the old VeSync app versions, used when the auth code exchange fails. */
    private async legacyLogin(): Promise<boolean> {
        console.warn("Token exchange failed. Trying the legacy login...");
        const resp = await ApiHelper.callApi<any>(
            this,
            ApiCalls.LOGIN_LEGACY,
            'post',
            ApiHelper.requestBody(this, BodyTypes.LOGIN_LEGACY),
            {}
        );
        if (resp?.code !== 0 || !resp.result?.token || !resp.result?.accountID) {
            throw new Error(resp?.msg || "Invalid response from server");
        }
        await this.completeLogin("legacy login", resp.result.token, resp.result.accountID, this.region, resp.result.countryCode ?? this.countryCode);
        return true;
    }

    private async completeLogin(method: string, token: string, accountID: number, region: string, countryCode: string): Promise<void> {
        console.log(`Logged in to VeSync via ${method} (region: ${region})`);
        this.token = token;
        this.account_id = accountID;
        this.region = region;
        this.countryCode = countryCode;
        this.loggedIn = true;
        this.loginLockedUntil = 0;
        this.loginLockedUsername = "";
        this.twoFactorLogin = null;
        this.onSessionChanged?.(this.getSession());

        await this.loadDevicesAfterLogin();
    }

    public getRegion(): string {
        return this.region;
    }

    public async getDevices(): Promise<BasicDevice[]> {
        if (this.token === "") return [];
        const response = await ApiHelper.callApi<any>(this, ApiCalls.DEVICES, 'post', ApiHelper.requestBody(this, BodyTypes.DEVICE_LIST));
        // An account without devices gets no list
        if (response?.code === 0 && response.result?.list == null) response.result = {...response.result, list: []};
        if (!Array.isArray(response?.result?.list)) {
            throw new Error(`Could not load device list: ${response?.msg || "Invalid response from server"}`);
        }
        this.devices = this.processDevices(response.result.list);
        this.lastDeviceRefresh = Date.now();
        return this.devices;
    }

    /**
     * Reloads the device list unless it was loaded within maxAgeMs. Concurrent
     * callers share one request, so many Homey devices looking for a missing
     * VeSync device only cause a single API call.
     */
    public async refreshDevices(maxAgeMs = 1000 * 60): Promise<BasicDevice[]> {
        if (Date.now() - this.lastDeviceRefresh < maxAgeMs) return this.devices;
        if (!this.deviceRefresh) {
            this.deviceRefresh = this.getDevices().finally(() => {
                this.deviceRefresh = null;
            });
        }
        return this.deviceRefresh;
    }

    public isLoggedIn(): boolean {
        return this.loggedIn;
    }

    public getAccountID(): number {
        return this.account_id;
    }

    public getToken(): string {
        return this.token;
    }

    public getTimeZone(): string {
        return this.time_zone;
    }

    getUserCountryCode() {
        return this.countryCode;
    }

    public getStoredDevice() {
        return this.devices
    }

    public getUnsupportedDevices(): IUnsupportedDeviceInfo[] {
        return Array.from(this.unsupportedDevices.values());
    }

    public getDiagnosticReport(): string {
        const storedDevices = this.devices.map(device => ({
            deviceType: device.device.deviceType,
            type: device.device.type,
            configModule: device.device.configModule,
            connectionType: device.device.connectionType,
            connectionStatus: device.device.connectionStatus,
            deviceStatus: device.device.deviceStatus,
            deviceRegion: device.device.deviceRegion,
            adapter: device.constructor.name,
        }));

        return JSON.stringify({
            region: this.region,
            countryCode: this.countryCode,
            loggedIn: this.loggedIn,
            supportedDevices: storedDevices,
            unsupportedDevices: this.getUnsupportedDevices(),
            ignoredDeviceTypes: VeSync.ignoredDeviceTypes,
        }, null, 2);
    }

    public getTypeManager() {
        return this.typeManager;
    }

    private hashPassword(password: string) {
        return crypto.createHash('md5').update(password).digest('hex');
    }

    private processDevices(list: any[]): BasicDevice[] {
        this.unsupportedDevices.clear();
        const devices: BasicDevice[] = [];
        for (let deviceRaw of list) {
            let device = this.getDeviceObject(deviceRaw as IDevice);
            if (device === undefined) continue;
            devices.push(device);
        }
        if (VeSync.debugMode) console.debug("Total Devices processed: " + devices.length)
        return devices;
    }

    private getDeviceObject(deviceRaw: IDevice): BasicDevice | undefined {
        if (VeSync.ignoredDeviceTypes.includes(deviceRaw.deviceType)) {
            if (VeSync.debugMode) console.debug("Ignoring unsupported virtual device type: " + deviceRaw.deviceType);
            return undefined;
        }

        let deviceType = this.typeManager.getDevice(deviceRaw.deviceType)
        if (deviceType === undefined) {
            this.registerUnsupportedDevice(deviceRaw);
            return undefined;
        }
        return new deviceType(this, deviceRaw);
    }

    private registerUnsupportedDevice(deviceRaw: IDevice) {
        const unsupportedDevice = {
            deviceType: deviceRaw.deviceType,
            type: deviceRaw.type,
            configModule: deviceRaw.configModule,
            connectionType: deviceRaw.connectionType,
            connectionStatus: deviceRaw.connectionStatus,
            deviceStatus: deviceRaw.deviceStatus,
            deviceRegion: deviceRaw.deviceRegion,
        };

        this.unsupportedDevices.set(deviceRaw.deviceType, unsupportedDevice);
        if (this.loggedUnsupportedDeviceTypes.has(deviceRaw.deviceType)) return;

        this.loggedUnsupportedDeviceTypes.add(deviceRaw.deviceType);
        console.warn("Unsupported VeSync device discovered: " + JSON.stringify(unsupportedDevice));
    }

    private async _exchangeAuthCode(authCode: string, regionChangeToken?: string): Promise<boolean> {
        let loginBody = ApiHelper.requestBody(this, BodyTypes.LOGIN_TOKEN_EXCHANGE);

        loginBody = {
            ...loginBody,
            authorizeCode: authCode,
            bizToken: regionChangeToken ?? null,
            regionChange: regionChangeToken ? "lastRegion" : null,
        }

        const resp = await ApiHelper.callApi<any>(
            this,
            ApiCalls.LOGIN_TOKEN_EXCHANGE,
            'post',
            loginBody,
            {}
        ).catch((error: unknown) => {
            console.error("Token exchange request failed: " + getErrorMessage(error));
        });

        if (!resp) throw new Error("Error receiving response to login request");

        // If we got a token and account ID, we are logged in
        if (resp.code === 0 && resp.result?.token && resp.result?.accountID) {
            await this.completeLogin("auth code exchange", resp.result.token, resp.result.accountID, resp.result.currentRegion, resp.result.countryCode);
            return true;
        }

        const errorCode = resp.code;
        const msg = resp.msg || "Unknown error";

        // handle cross-region
        // The retry with the bizToken has to go to the server of the account's region
        if (resp.result?.bizToken && this.loginTries < 3) {
            this.region = resp.result.currentRegion;
            this.countryCode = resp.result.countryCode;
            console.warn(`Cross-region login detected. Switching to region: ${this.region}. Retrying login... (Attempt ${this.loginTries + 1}/3)`);
            // Retry login with the new region token
            this.loginTries++;
            return this._exchangeAuthCode(authCode, resp.result.bizToken);
        }

        throw new Error(`Login failed: ${msg}`);
    }

    private async loadDevicesAfterLogin(): Promise<void> {
        if (!this.typeManager) {
            this.typeManager = new DeviceTypeManager();
            await this.typeManager.loadDevices();
        }
        await this.getDevices().catch((error: unknown) => {
            console.error("Logged in, but loading devices failed: " + getErrorMessage(error));
        });
    }

    private describeLoginFailure(response: { code?: number; msg?: string; result?: Partial<AuthByPWDOrOTMModel> }): string {
        const msg = response.msg || "Unknown error";

        if (response.code !== VeSync.ACCOUNT_LOCKED_CODE) {
            return msg;
        }

        const lockTimeInSec = this.getBufferedAccountLockTimeInSec(response);
        if (lockTimeInSec === null) {
            return `${msg}. Please wait before trying again.`;
        }

        const lockTimeInMin = Math.ceil(lockTimeInSec / 60);
        return `${msg}. Please wait about ${lockTimeInMin} minute${lockTimeInMin === 1 ? "" : "s"} before trying again.`;
    }

    private rememberAccountLock(username: string, response: { code?: number; result?: Partial<AuthByPWDOrOTMModel> }): void {
        if (response.code !== VeSync.ACCOUNT_LOCKED_CODE) {
            return;
        }

        const lockTimeInSec = this.getBufferedAccountLockTimeInSec(response);
        if (lockTimeInSec === null) {
            return;
        }

        this.loginLockedUsername = username;
        this.loginLockedUntil = Date.now() + lockTimeInSec * 1000;
    }

    private throwIfLoginIsTemporarilyLocked(username: string): void {
        if (this.loginLockedUsername !== username || Date.now() >= this.loginLockedUntil) {
            return;
        }

        const remainingSeconds = Math.ceil((this.loginLockedUntil - Date.now()) / 1000);
        const remainingMinutes = Math.ceil(remainingSeconds / 60);
        throw new Error(`Login failed: the account has been locked. Please wait about ${remainingMinutes} minute${remainingMinutes === 1 ? "" : "s"} before trying again.`);
    }

    private getBufferedAccountLockTimeInSec(response: { result?: Partial<AuthByPWDOrOTMModel> }): number | null {
        const lockTimeInSec = response.result?.accountLockTimeInSec;
        if (typeof lockTimeInSec !== "number" || !Number.isFinite(lockTimeInSec) || lockTimeInSec <= 0) {
            return null;
        }

        return lockTimeInSec + VeSync.ACCOUNT_LOCK_BUFFER_IN_SEC;
    }
}
