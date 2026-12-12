import AutoProHumidifierDriver from "../../lib/AutoProHumidifierDriver";
import SuperiorStudio450S from "../../tsvesync/devices/humidifier/SuperiorStudio450S";

class SuperiorStudio450SDriver extends AutoProHumidifierDriver {
    protected readonly deviceClass = SuperiorStudio450S;
}

module.exports = SuperiorStudio450SDriver;
