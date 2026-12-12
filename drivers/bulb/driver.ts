import HomeyDriverBase from "../../lib/HomeyDriverBase";
import ESL100 from "../../tsvesync/devices/bulb/ESL100";
import ESL100CW from "../../tsvesync/devices/bulb/ESL100CW";
import ESL100MC from "../../tsvesync/devices/bulb/ESL100MC";
import XYD0001 from "../../tsvesync/devices/bulb/XYD0001";

class BulbDriver extends HomeyDriverBase {
    protected readonly deviceClasses = [ESL100, ESL100CW, ESL100MC, XYD0001];
}

module.exports = BulbDriver;
