export const enum ApiCalls {
    DEVICES = '/cloud/v1/deviceManaged/devices',
    LOGIN_authByPWDOrOTM = '/globalPlatform/api/accountAuth/v1/authByPWDOrOTM',
    LOGIN_TWO_FACTOR = '/globalPlatform/api/accountAuth/v1/authBy2fa',
    BYPASS = '/cloud/v1/deviceManaged/bypass',
    BYPASS_V2 = '/cloud/v2/deviceManaged/bypassV2',
    CONFIGURATIONS = '/cloud/v1/deviceManaged/configurations',
    LOGIN_TOKEN_EXCHANGE = '/user/api/accountManage/v1/loginByAuthorizeCode4Vesync',
    LOGIN_LEGACY = '/cloud/v1/user/login',
}
