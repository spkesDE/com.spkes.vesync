import HomeyDriverBase from "../../lib/HomeyDriverBase";
import SuperiorStudio450S from "../../tsvesync/devices/humidifier/SuperiorStudio450S";

class SuperiorStudio450SDriver extends HomeyDriverBase {
    protected readonly deviceClasses = [SuperiorStudio450S];
}

module.exports = SuperiorStudio450SDriver;
