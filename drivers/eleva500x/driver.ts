import HomeyDriverBase from "../../lib/HomeyDriverBase";
import Eleva500X from "../../tsvesync/devices/purifier/Eleva500X";

class Eleva500XDriver extends HomeyDriverBase {
    protected readonly deviceClasses = [Eleva500X];
}

module.exports = Eleva500XDriver;
