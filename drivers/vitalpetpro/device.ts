import ModePurifierDevice from "../../lib/ModePurifierDevice";

class VitalPetProDevice extends ModePurifierDevice {
    protected readonly levelCapability = "fanSpeed0to3";
}

module.exports = VitalPetProDevice;
