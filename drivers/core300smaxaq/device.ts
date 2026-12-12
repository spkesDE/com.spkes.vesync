import ModePurifierDevice from "../../lib/ModePurifierDevice";

class Core300SMaxAQDevice extends ModePurifierDevice {
    protected readonly levelCapability = "fanSpeed0to4";
}

module.exports = Core300SMaxAQDevice;
