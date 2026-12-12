import AutoProHumidifierDriver from "../../lib/AutoProHumidifierDriver";
import NeoClassic650S from "../../tsvesync/devices/humidifier/NeoClassic650S";

class NeoClassic650SDriver extends AutoProHumidifierDriver {
    protected readonly deviceClass = NeoClassic650S;
}

module.exports = NeoClassic650SDriver;
