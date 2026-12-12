import HomeyDriverBase from "../../lib/HomeyDriverBase";
import AuraThermostat from "../../tsvesync/devices/thermostat/AuraThermostat";

class AuraThermostatDriver extends HomeyDriverBase {
    protected readonly deviceClasses = [AuraThermostat];
}

module.exports = AuraThermostatDriver;
