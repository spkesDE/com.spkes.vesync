import BasicDevice from "./lib/BasicDevice";
import fs from "node:fs";
import path from "node:path";
import {pathToFileURL} from "node:url";

export default class DeviceTypeManager {

    private devices: typeof BasicDevice[] = [];

    public async loadDevices() {
        const directory = path.join(__dirname, 'devices');
        const deviceFiles = fs.readdirSync(directory, {recursive: true, encoding: 'utf8'})
            .filter((file) => /\.(ts|js)$/.test(file))
            .map((file) => path.join(directory, file));
        for (const file of deviceFiles) {
            try {
                const deviceModule = await import(pathToFileURL(file).href);
                const DeviceClass = this.resolveDeviceClass(deviceModule);
                if (!DeviceClass || typeof DeviceClass.hasModel !== 'function') {
                    console.error(`Invalid device module loaded from ${file}`);
                    continue;
                }
                this.devices.push(DeviceClass);
            } catch (error) {
                console.error(`Error loading device module ${file}:`, error);
            }
        }
        console.log(`Total devices loaded: ${this.devices.length}`);
    }
    public getDevices(): typeof BasicDevice[] {
        return this.devices;
    }

    public getDevice(deviceType: string): typeof BasicDevice | undefined {
        return this.devices.find(device => typeof device.hasModel === 'function' && device.hasModel(deviceType));
    }

    private resolveDeviceClass(deviceModule: any): typeof BasicDevice | undefined {
        if (typeof deviceModule?.default?.hasModel === 'function') {
            return deviceModule.default;
        }

        if (typeof deviceModule?.default?.default?.hasModel === 'function') {
            return deviceModule.default.default;
        }

        return undefined;
    }

}
