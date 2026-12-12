import ModePurifierDevice from "../../lib/ModePurifierDevice";

class VitalPetDevice extends ModePurifierDevice {
    protected readonly levelCapability = "fanSpeed0to3";
}

module.exports = VitalPetDevice;
