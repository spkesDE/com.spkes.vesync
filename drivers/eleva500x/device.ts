import ModePurifierDevice from "../../lib/ModePurifierDevice";

class Eleva500XDevice extends ModePurifierDevice {
    protected readonly levelCapability = "fanSpeed0to4";
}

module.exports = Eleva500XDevice;
