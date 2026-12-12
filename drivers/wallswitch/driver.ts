import HomeyDriverBase from "../../lib/HomeyDriverBase";
import WallSwitch from "../../tsvesync/devices/wallswitch/WallSwitch";
import DimmerSwitch from "../../tsvesync/devices/wallswitch/DimmerSwitch";

class WallSwitchDriver extends HomeyDriverBase {
    protected readonly deviceClasses = [WallSwitch, DimmerSwitch];
}

module.exports = WallSwitchDriver;
