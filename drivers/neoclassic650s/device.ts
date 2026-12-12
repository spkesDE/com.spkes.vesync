import AutoProHumidifierDevice from "../../lib/AutoProHumidifierDevice";

class NeoClassic650SDevice extends AutoProHumidifierDevice {
    protected readonly levelCapability = "fanSpeed0to5";
}

module.exports = NeoClassic650SDevice;
