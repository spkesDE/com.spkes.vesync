import HomeyDriverBase from "../../lib/HomeyDriverBase";
import VitalPetPro from "../../tsvesync/devices/purifier/VitalPetPro";

class VitalPetProDriver extends HomeyDriverBase {
    protected readonly deviceClasses = [VitalPetPro];
}

module.exports = VitalPetProDriver;
