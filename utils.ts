import {Driver} from "homey";
import VeSyncApp from "./app";
import {getErrorMessage} from "./lib/utils/error";
import {VeSyncTwoFactorRequiredError} from "./tsvesync/VeSync";

export class Utils {
    /**
     * Pair handlers for the "login" view and the "two_factor" view after it.
     * The code view only stays open while VeSync waits for a code.
     */
    static registerPairLogin(driver: Driver, session: any): void {
        const {veSync} = driver.homey.app as VeSyncApp;
        session.setHandler("showView", async (view: string) => {
            if (view === "login" && veSync.isLoggedIn()) await session.nextView();
            if (view === "two_factor" && !veSync.isTwoFactorPending()) await session.nextView();
        });
        session.setHandler("login", (data: any) => Utils.handleLogin(driver, data));
        session.setHandler("two_factor", (code: unknown) => Utils.handleTwoFactorLogin(driver, code));
    }

    /** Repair handlers for the "login" view and the "two_factor" view after it. */
    static registerRepairLogin(driver: Driver, session: any, device: any): void {
        const {veSync} = driver.homey.app as VeSyncApp;
        session.setHandler("showView", async (view: string) => {
            if (view === "two_factor" && !veSync.isTwoFactorPending()) await session.done();
        });
        session.setHandler("login", async (data: any) => {
            const result = await Utils.handleRepairLogin(driver, data);
            if (result && !veSync.isTwoFactorPending()) await device.getDevice();
            return result;
        });
        session.setHandler("two_factor", async (code: unknown) => {
            const result = await Utils.handleTwoFactorLogin(driver, code);
            if (result) await device.getDevice();
            return result;
        });
    }

    static async handleLogin(driver: Driver, data: any): Promise<boolean> {
        let app = driver.homey.app as VeSyncApp;
        if (app.veSync.isLoggedIn()) return true;
        return Utils.login(driver, data);
    }

    /**
     * Repair always logs in with the entered credentials, also while a session
     * is active, so a changed password or account takes effect. If they are
     * rejected, the current session stays untouched.
     */
    static async handleRepairLogin(driver: Driver, data: any): Promise<boolean> {
        return Utils.login(driver, data);
    }

    /**
     * Logs in and saves the credentials. If VeSync asks for a two-factor code,
     * it returns true without saving, and the "two_factor" view asks for the code.
     */
    private static async login(driver: Driver, data: any): Promise<boolean> {
        let app = driver.homey.app as VeSyncApp;
        const result = await app.veSync.login(data.username, data.password, false).catch(
            (error: unknown) => {
                if (error instanceof VeSyncTwoFactorRequiredError) return true;
                throw new Error(`Could not login - Reason: ${getErrorMessage(error)}`);
            }
        );
        if (!result) throw new Error(`Could not login`);
        if (!app.veSync.isTwoFactorPending()) Utils.saveCredentials(driver, data.username, app.veSync.password);
        return result;
    }

    private static async handleTwoFactorLogin(driver: Driver, code: unknown): Promise<boolean> {
        let app = driver.homey.app as VeSyncApp;
        // Authenticator apps show the code in groups, e.g. "123 456"
        const digits = typeof code === "string" ? code.replace(/\s/g, "") : "";
        const result = await app.veSync.loginWithTwoFactorCode(digits).catch(
            (error: unknown) => {
                throw new Error(`Could not login - Reason: ${getErrorMessage(error)}`);
            }
        );
        if (!result) throw new Error(`Could not login`);
        Utils.saveCredentials(driver, app.veSync.username, app.veSync.password);
        return result;
    }

    private static saveCredentials(driver: Driver, username: string, hashedPassword: string): void {
        driver.homey.settings.set('username', username);
        driver.homey.settings.set('password', hashedPassword); //Save Hashed password
    }
}
