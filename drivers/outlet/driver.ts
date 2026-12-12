import HomeyDriverBase from "../../lib/HomeyDriverBase";
import WifiSwitch13 from "../../tsvesync/devices/outlet/WifiSwitch13";
import Esw03 from "../../tsvesync/devices/outlet/Esw03";
import Esw10 from "../../tsvesync/devices/outlet/Esw10";
import Esw15 from "../../tsvesync/devices/outlet/Esw15";
import Eso15 from "../../tsvesync/devices/outlet/Eso15";
import BypassV2Plug from "../../tsvesync/devices/outlet/BypassV2Plug";

class OutletDriver extends HomeyDriverBase {
    protected readonly deviceClasses = [WifiSwitch13, Esw03, Esw10, Esw15, Eso15, BypassV2Plug];
}

module.exports = OutletDriver;
