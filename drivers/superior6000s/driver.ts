import HomeyDriverBase from "../../lib/HomeyDriverBase";
import Superior6000S from "../../tsvesync/devices/humidifier/Superior6000S";

class Superior6000SDriver extends HomeyDriverBase {
    protected readonly deviceClasses = [Superior6000S];
}

module.exports = Superior6000SDriver;
