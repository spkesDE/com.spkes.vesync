import HomeyDriverBase from "../../lib/HomeyDriverBase";
import VitalPet from "../../tsvesync/devices/purifier/VitalPet";

class VitalPetDriver extends HomeyDriverBase {
    protected readonly deviceClasses = [VitalPet];
}

module.exports = VitalPetDriver;
