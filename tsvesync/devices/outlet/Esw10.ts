import BasicOutlet, {IOutletStatus} from "../../lib/BasicOutlet";

/** Outlet on the bypass V2 API. It has no energy monitoring. */
export default class Esw10 extends BasicOutlet {
    static deviceModels = ["ESW10-USA", "ESW10-EU"];
    static methods = ["getSwitch", "setSwitch"];

    async getStatus(): Promise<IOutletStatus> {
        const response = this.assertSucceeded(await this.post<{ enabled?: boolean }>("getSwitch", {id: 0}));
        const status: IOutletStatus = {enabled: this.booleanValue(response.result.result.enabled)};
        this.status = status;
        return status;
    }

    async setSwitch(enabled: boolean) {
        return this.post("setSwitch", {id: 0, enabled});
    }
}
