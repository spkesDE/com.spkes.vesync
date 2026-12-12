import BasicWallSwitch from '../../lib/BasicWallSwitch';
import IApiResponse from '../../models/IApiResponse';

export default class WallSwitch extends BasicWallSwitch {
    static deviceModels = ['ESWL01', 'ESWL03'];
    static methods = ['deviceDetail', 'deviceStatus'];

    public async setSwitch(enabled: boolean): Promise<IApiResponse<unknown>> {
        return await this.postV1<unknown>('deviceStatus', {
            status: enabled ? 'on' : 'off',
            switchNo: 0
        });
    }
}
