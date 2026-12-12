import AutoProHumidifierDevice from "../../lib/AutoProHumidifierDevice";

class SuperiorStudio450SDevice extends AutoProHumidifierDevice {
    protected readonly levelCapability = "fanSpeed0to34";
}

module.exports = SuperiorStudio450SDevice;
