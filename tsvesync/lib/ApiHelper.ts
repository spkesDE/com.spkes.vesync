import VeSync from "../VeSync";
import axios, {AxiosError} from "axios";
import {BodyTypes} from "../enum/BodyTypes";
import IApiResponse from "../models/IApiResponse";

export default class ApiHelper {
    static API_BASE_PORT = 443;
    static API_RATE_LIMIT = 30
    static API_TIMEOUT = 15

    static DEFAULT_TZ = 'America/New_York'
    static DEFAULT_REGION = 'US'

    static APP_VERSION = '5.6.60'
    // VeSync rejects the auth code exchange for unknown app IDs since 2026-10-26, so this must stay fixed
    static APP_ID = 'eldodkfj'
    static PHONE_BRAND = 'SM N9005'
    static PHONE_OS = 'Android'
    static CLIENT_TYPE = 'vesyncApp'
    static USER_TYPE = '1'
    static BYPASS_APP_V = "VeSync " + this.APP_VERSION;
    static TERMINAL_ID = "";
    static TOKEN_ERROR_CODE = -11001000;
    static SENSITIVE_KEYS = [
        "password",
        "email",
        "verifyEmail",
        "token",
        "bizToken",
        "authorizeCode",
        "authCode",
        "otpCode",
        "accountID",
        "accountId",
        "macID",
        "wifiMac",
        "BTMac",
        "terminalId",
        "tk",
        "cid",
        "mobileID",
        "mobileId",
        "uuid",
        "nickName",
        "avatarIcon",
        "deviceName",
    ];

    static requestBody(api: VeSync, type: BodyTypes): {} {
        switch (type) {
            case BodyTypes.LOGIN:
                return {
                    email: api.username,
                    method: 'authByPWDOrOTM',
                    password: api.password,
                    ...this.loginClientInfo(api),
                }
            case BodyTypes.LOGIN_TWO_FACTOR:
                // The caller adds bizToken, mfaMethod and the code
                return {
                    method: 'authBy2fa',
                    ...this.loginClientInfo(api),
                }
            case BodyTypes.LOGIN_LEGACY:
                return {
                    ...this.bodyBase(api),
                    ...this.bodyDetails(),
                    email: api.username,
                    password: api.password,
                    devToken: '',
                    userType: this.USER_TYPE,
                    method: 'login',
                }
            case BodyTypes.LOGIN_TOKEN_EXCHANGE:
                return {
                    method: 'loginByAuthorizeCode4Vesync',
                    userCountryCode: api.getUserCountryCode(),
                    acceptLanguage: 'en',
                    clientInfo: this.PHONE_BRAND,
                    clientType: this.CLIENT_TYPE,
                    clientVersion: this.BYPASS_APP_V,
                    debugMode: false,
                    emailSubscriptions: false,
                    osInfo: this.PHONE_OS,
                    terminalId: this.getTerminalId(),
                    timeZone: this.DEFAULT_TZ,
                    // Never send the old session token, it may be the one VeSync just rejected
                    token: '',
                    traceId: this.getTraceId(),
                }
            case BodyTypes.ENERGY_YEAR:
                return {
                    ...this.bodyBase(api),
                    ...this.bodyAuth(api),
                    ...this.bodyDetails(),
                    method: 'energyyear',
                    mobileId: this.getRandomToken(16)
                }
            case BodyTypes.ENERGY_MONTH:
                return {
                    ...this.bodyBase(api),
                    ...this.bodyAuth(api),
                    ...this.bodyDetails(),
                    method: 'energymonth',
                    mobileId: this.getRandomToken(16)
                }
            case BodyTypes.ENERGY_WEEK:
                return {
                    ...this.bodyBase(api),
                    ...this.bodyAuth(api),
                    ...this.bodyDetails(),
                    method: 'energyweek',
                    mobileId: this.getRandomToken(16)
                }
            case BodyTypes.DEVICE_DETAIL:
                return {
                    ...this.bodyBase(api),
                    ...this.bodyAuth(api),
                    ...this.bodyDetails(),
                    method: 'devicedetail',
                    mobileId: this.getRandomToken(16)
                }
            case BodyTypes.DEVICE_STATUS:
                return {
                    ...this.bodyBase(api),
                    ...this.bodyAuth(api)
                }
            case BodyTypes.DEVICE_LIST:
                return {
                    ...this.bodyBase(api),
                    ...this.bodyAuth(api),
                    ...this.bodyDetails(),
                    method: 'devices',
                    pageNo: '1',
                    pageSize: '100',
                }
            case BodyTypes.BYPASS:
                return {
                    ...this.bodyBase(api),
                    ...this.bodyAuth(api),
                    ...this.bodyDetails(),
                    method: 'bypass',
                }
            case BodyTypes.BYPASS_V2:
                return {
                    ...this.bodyBase(api),
                    ...this.bodyAuth(api),
                    ...this.bodyDetails(),
                    deviceRegion: this.DEFAULT_REGION,
                    method: 'bypassV2',
                }
            case BodyTypes.BYPASS_CONFIG:
                return {
                    ...this.bodyBase(api),
                    ...this.bodyAuth(api),
                    ...this.bodyDetails(),
                    method: 'firmwareUpdateInfo',
                }
        }
    }

    static getAppID(length: number = 8): string {
        const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
        let result = "";
        for (let i = 0; i < length; i++) {
            const idx = Math.floor(Math.random() * chars.length);
            result += chars[idx];
        }
        return result;
    }

    static getTraceId(): string {
        return new Date().getTime().toString();
    }

    static getTerminalId(): string {
        return this.TERMINAL_ID || ('2' + ApiHelper.getAppID(32));
    }

    static setTerminalId(terminalId: string) {
        this.TERMINAL_ID = terminalId;
    }

    static getRandomToken(len: number): string {
        return Math.random().toString(36).substring(2, len);
    }

    static getAPIBaseUrl(region: string): string {
        switch (region) {
            case 'US':
                return 'https://smartapi.vesync.com';
            case 'EU':
            default:
                return 'https://smartapi.vesync.eu';
        }
    }

    static bypassHeader() {
        return {
            'Content-Type': 'application/json; charset=UTF-8',
            'User-Agent': 'okhttp/3.12.1',
        }
    }

    static bypassBodyV2(api: VeSync) {
        return {
            ...this.requestBody(api, BodyTypes.BYPASS_V2),
            'debugMode': true,
        }
    }


    //HTTP Client for requests
    private static async makeRequest(url: string, requestOptions: {method: string, headers: {} }, requestBody: {}): Promise<any> {
        return new Promise((resolve, reject) => {
            axios.request({
                method: requestOptions.method,
                url: url,
                headers: requestOptions.headers,
                data: requestBody,
                timeout: this.API_TIMEOUT * 1000,
            }).then((response) => {
                resolve(response.data)
            }).catch((error) => {
                reject(this.toSafeError(error));
            });
        });
    }

    //Axios errors carry the request config (body with credentials, auth headers), so never pass them on
    private static toSafeError(error: any): Error {
        if (!(error instanceof AxiosError || error?.isAxiosError)) return error;

        const status = error.response?.status;
        const reason = status ? `HTTP ${status}` : (error.code ?? error.cause?.code ?? error.message ?? 'Unknown error');
        const safeError: Error & { code?: string, status?: number } = new Error(`VeSync API request failed: ${reason}`);
        safeError.code = error.code;
        safeError.status = status;
        return safeError;
    }

    //Header for the API with accountId
    private static buildHeaders(api: VeSync): {} {
        return {
            'accept-language': 'en',
            'accountId': api.getAccountID(),
            'appVersion': this.APP_VERSION,
            'content-type': 'application/json',
            'tk': api.getToken(),
            'tz': api.getTimeZone(),
        }
    }

    //App and phone details of the account login requests
    private static loginClientInfo(api: VeSync): {} {
        return {
            acceptLanguage: 'en',
            accountID: '',
            authProtocolType: 'generic',
            clientInfo: this.PHONE_BRAND,
            clientType: this.CLIENT_TYPE,
            clientVersion: this.BYPASS_APP_V,
            debugMode: false,
            osInfo: this.PHONE_OS,
            terminalId: this.getTerminalId(),
            timeZone: this.DEFAULT_TZ,
            token: '',
            userCountryCode: api.getUserCountryCode(),
            appID: this.APP_ID,
            sourceAppID: this.APP_ID,
            traceId: this.getTraceId(),
        }
    }

    //Base of nearly every request
    private static bodyBase(api: VeSync): {} {
        return {'timeZone': api.getTimeZone(), 'acceptLanguage': 'en'}
    }

    //Header with Login data
    private static bodyAuth(api: VeSync): {} {
        return {'accountID': api.getAccountID(), 'token': api.getToken()}
    }

    //Header Details to fake a phone
    private static bodyDetails(): {} {
        return {
            'appVersion': this.APP_VERSION,
            'phoneBrand': this.PHONE_BRAND,
            'phoneOS': this.PHONE_OS,
            'traceId': new Date().getTime().toString(),
        }
    }

    static async callApi<T>(api: VeSync, path: string, method: string, requestBody: {}, header: {} = this.buildHeaders(api)): Promise<IApiResponse<T> | any> {
        const tokenUsed = api.getToken();
        const usesAuthHeader = 'tk' in header;
        const usesAuthBody = 'token' in requestBody;
        const resp = await this.request<T>(api, path, method, requestBody, header);
        if (!tokenUsed || !(usesAuthHeader || usesAuthBody) || !this.isTokenRejected(resp)) return resp;

        // Another request may already have logged in again while this one was running
        const reauthenticated = api.getToken() !== tokenUsed || await api.reauthenticate();
        if (!reauthenticated) return resp;

        return this.request<T>(
            api,
            path,
            method,
            usesAuthBody ? {...requestBody, ...this.bodyAuth(api)} : requestBody,
            usesAuthHeader ? this.buildHeaders(api) : header,
        );
    }

    //VeSync answers requests with an expired or invalid token with HTTP 200 and an error code
    private static isTokenRejected(resp: any): boolean {
        // Only the explicit token error, so a valid token is never replaced by a new login
        return resp?.code === this.TOKEN_ERROR_CODE;
    }

    private static async request<T>(api: VeSync, path: string, method: string, requestBody: {}, header: {}): Promise<IApiResponse<T> | any> {
        let options = {
            method: method.toUpperCase(),
            headers: header
        };
        const resp = ApiHelper.makeRequest(this.getAPIBaseUrl(api.getRegion()) + path, options, requestBody);
        if (VeSync.debugMode) {
            const baseUrl = this.getAPIBaseUrl(api.getRegion());

            const logOutput = [
                "\n✨ ************** API CALL ************** ✨",
                "📩 Headers:",
                JSON.stringify(this.redactSensitive(header), null, 2),
                `📤 Request: ${method.toUpperCase()} ${baseUrl}${path}`,
                JSON.stringify(this.redactSensitive(requestBody), null, 2),
                "📥 Response:",
                JSON.stringify(this.redactSensitive(await resp), null, 2),
                "******************************************\n"
            ].join("\n");

            console.debug(logOutput);
        }
        return resp;
    }

    private static redactSensitive(obj: any): any {
        if (obj === null || obj === undefined) return obj;
        if (typeof obj !== "object") return obj;
        if (Array.isArray(obj)) return obj.map(ApiHelper.redactSensitive);

        const redacted: any = {};
        for (const [key, value] of Object.entries(obj)) {
            if (ApiHelper.SENSITIVE_KEYS.includes(key)) {
                if (typeof value === 'string') {
                    if (value.includes('@')) {
                        redacted[key] = value.replace(/(.{2}).+(@.+\..+)/, '$1**$2');
                    } else {
                        redacted[key] = value.replace(/./g, '*');
                    }
                } else if (typeof value === 'number') {
                    redacted[key] = '0'.repeat(value.toString().length);
                } else {
                    redacted[key] = '*'; // For other types, just use a single asterisk
                }
            } else {
                redacted[key] = ApiHelper.redactSensitive(value);
            }
        }
        return redacted;
    }
}
