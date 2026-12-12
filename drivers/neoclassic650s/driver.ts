import HomeyDriverBase from "../../lib/HomeyDriverBase";
import NeoClassic650S from "../../tsvesync/devices/humidifier/NeoClassic650S";

class NeoClassic650SDriver extends HomeyDriverBase {
    protected readonly deviceClasses = [NeoClassic650S];
}

module.exports = NeoClassic650SDriver;
