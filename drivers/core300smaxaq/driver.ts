import HomeyDriverBase from "../../lib/HomeyDriverBase";
import Core300SMaxAQ from "../../tsvesync/devices/purifier/Core300SMaxAQ";

class Core300SMaxAQDriver extends HomeyDriverBase {
    protected readonly deviceClasses = [Core300SMaxAQ];
}

module.exports = Core300SMaxAQDriver;
