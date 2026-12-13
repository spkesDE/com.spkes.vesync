import {Driver} from "homey";
import VeSyncApp from "./app";
import {getErrorMessage} from "./lib/utils/error";
import {VeSyncTwoFactorRequiredError} from "./tsvesync/VeSync";

/** "two_factor": the login view goes on with the code step. */
export type LoginResult = "done" | "two_factor";

export class Utils {
    /** Pair handlers for the "login" view: password step, then the code step if VeSync asks for one. */
    static registerPairLogin(driver: Driver, session: any): void {
        const {veSync} = driver.homey.app as VeSyncApp;
        session.setHandler("showView", async (view: string) => {
            if (view === "login" && veSync.isLoggedIn()) await session.nextView();
        });
        session.setHandler("login", (data: any) => Utils.handleLogin(driver, data));
        session.setHandler("two_factor", (code: unknown) => Utils.handleTwoFactorLogin(driver, code));
    }

    /**
     * Repair handlers for the "login" view. The device reloads once the login is done.
     * With a valid login the view first offers to keep it, so no password or code is needed.
     */
    static registerRepairLogin(driver: Driver, session: any, device: any): void {
        const {veSync} = driver.homey.app as VeSyncApp;
        session.setHandler("login_status", async () => veSync.isLoggedIn() ? veSync.username : null);
        session.setHandler("keep_login", async () => {
            await device.getDevice();
            return "done";
        });
        session.setHandler("login", async (data: any) => {
            const result = await Utils.handleRepairLogin(driver, data);
            if (result === "done") await device.getDevice();
            return result;
        });
        session.setHandler("two_factor", async (code: unknown) => {
            const result = await Utils.handleTwoFactorLogin(driver, code);
            await device.getDevice();
            return result;
        });
    }

    static async handleLogin(driver: Driver, data: any): Promise<LoginResult> {
        let app = driver.homey.app as VeSyncApp;
        if (app.veSync.isLoggedIn()) return "done";
        return Utils.login(driver, data);
    }

    /**
     * Repair always logs in with the entered credentials, also while a session
     * is active, so a changed password or account takes effect. If they are
     * rejected, the current session stays untouched.
     */
    static async handleRepairLogin(driver: Driver, data: any): Promise<LoginResult> {
        return Utils.login(driver, data);
    }

    /**
     * Logs in and saves the credentials. If VeSync asks for a two-factor code,
     * nothing is saved yet and the result is "two_factor".
     */
    private static async login(driver: Driver, data: any): Promise<LoginResult> {
        let app = driver.homey.app as VeSyncApp;
        const username = typeof data?.username === "string" ? data.username.trim() : "";
        const password = typeof data?.password === "string" ? data.password : "";

        let result: boolean;
        try {
            result = await app.veSync.login(username, password, false);
        } catch (error) {
            if (error instanceof VeSyncTwoFactorRequiredError) return "two_factor";
            throw new Error(getErrorMessage(error));
        }
        if (!result) throw new Error("Login failed");
        Utils.saveCredentials(driver, username, app.veSync.password);
        return "done";
    }

    private static async handleTwoFactorLogin(driver: Driver, code: unknown): Promise<LoginResult> {
        let app = driver.homey.app as VeSyncApp;
        // Authenticator apps show the code in groups, e.g. "123 456"
        const digits = typeof code === "string" ? code.replace(/\s/g, "") : "";

        let result: boolean;
        try {
            result = await app.veSync.loginWithTwoFactorCode(digits);
        } catch (error) {
            throw new Error(getErrorMessage(error));
        }
        if (!result) throw new Error("Login failed");
        Utils.saveCredentials(driver, app.veSync.username, app.veSync.password);
        return "done";
    }

    private static saveCredentials(driver: Driver, username: string, hashedPassword: string): void {
        driver.homey.settings.set('username', username);
        driver.homey.settings.set('password', hashedPassword); //Save Hashed password
    }
}
