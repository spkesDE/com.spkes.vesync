import AutoProHumidifierDevice from "../../lib/AutoProHumidifierDevice";

class Superior6000SDevice extends AutoProHumidifierDevice {
    protected readonly levelCapability = "fanSpeed0to9";
}

module.exports = Superior6000SDevice;
