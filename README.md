# VeSync Smart Home Devices
### This project is heavly inspired by the work of [pyvesync](https://github.com/webdjoe/pyvesync/)! Check out their project for more information on the VeSync API.

[![wakapi](https://wakapi.spkes.dev/api/badge/spkes/interval:any/project:com.spkes.vesync)]()

Adds support for VeSync devices to Homey: Levoit, Cosori and Etekcity.

Experimental devices are new and not yet confirmed on real devices. If you own one, feedback and a diagnostic report ID help a lot. Missing a device? Open an issue with the model code from the VeSync app.

## Supported devices

### Air purifiers

| Device | Status | Models |
|---|---|---|
| Core 200S | stable | Core200S, LAP-C201S-AUSR, LAP-C202S-WUSR |
| Core 300S | stable | Core300S, LAP-C301S-WAAA, LAP-C301S-WJP, LAP-C302S-WGC, LAP-C302S-WUSB |
| Core 300S MaxAQ | experimental | LAP-C341S-WEU, LAP-C341S-WUSZ |
| Core 400S | stable | Core400S, LAP-C401S-WAAA, LAP-C401S-WAEA, LAP-C401S-WJP, LAP-C401S-WUSR, LAP-C402S-WAU |
| Core 600S | stable | Core600S, LAP-C601S-WEU, LAP-C601S-WUS, LAP-C601S-WUSR |
| Eleva 500X | experimental | LAP-C511S-WUS |
| Everest Air | stable | LAP-EL551S-AEUR, LAP-EL551S-AUS, LAP-EL551S-WEU, LAP-EL551S-WUS |
| LV131S | stable | LV-PUR131S, LV-RH131S, LV-RH131S-WM |
| Sprout Air | experimental | LAP-B851S-AEUR, LAP-B851S-AUS, LAP-B851S-WEU, LAP-B851S-WNA, LAP-B851S-WUS, LAP-BAY-MAX01S |
| Vital 100S | stable | LAP-V102S-AASR, LAP-V102S-AEUR, LAP-V102S-AJPR, LAP-V102S-AUSR, LAP-V102S-WEU, LAP-V102S-WJP, LAP-V102S-WUS |
| Vital 200S | stable | LAP-V201-AUSR, LAP-V201S-AASR, LAP-V201S-AEUR, LAP-V201S-AUSR, LAP-V201S-WEU, LAP-V201S-WJP, LAP-V201S-WUS |
| Vital Pet | experimental | LAP-P201S-WUS |
| Vital Pet Pro | experimental | LAP-P501S-AASR, LAP-P501S-AJPR, LAP-P501S-AUKR, LAP-P501S-AUSR, LAP-P501S-WUSR |

### Humidifiers

| Device | Status | Models |
|---|---|---|
| Classic 200S | stable | Classic200S |
| Classic 300S | stable | Classic300S, LUH-A601S-AUSW, LUH-A601S-WUSB |
| Dual 200S | stable | Dual200S, LUH-D301S-WEU, LUH-D301S-WJP, LUH-D301S-WUSR |
| Dual 200S Pro | stable | LUH-D301S-KEUR |
| LV600S | stable | LUH-A602S-WEU, LUH-A602S-WEUR, LUH-A602S-WJP, LUH-A602S-WUS, LUH-A602S-WUSC, LUH-A602S-WUSR, LUH-A603S-WEU, LUH-A603S-WUS |
| NeoClassic 450S / 650S / Max | experimental | LUH-N451S-WEU, LUH-N451S-WUS, LUH-N611S-WUSR, LUH-N651S-WEU, LUH-N651S-WUS |
| Oasis 1000S | stable | LUH-M101S-WEUR, LUH-M101S-WUS, LUH-M101S-WUSR |
| Oasis 450S | stable | LUH-O451S-WEU, LUH-O451S-WUS, LUH-O451S-WUSR, LUH-O601S-KUS, LUH-O601S-WUS |
| Sprout Humidifier | stable | LEH-B381S-WEU, LEH-B381S-WUS |
| Superior 6000S | experimental | LEH-S601S-WEUR, LEH-S601S-WUS, LEH-S601S-WUSR, LEH-S602S-WUS |
| Superior Studio 450S | experimental | LEH-S451S-WEU, LEH-S451S-WUS |

### Fans

| Device | Status | Models |
|---|---|---|
| CoreBreeze 382S Pedestal Fan | experimental | LPF-R382S-AEU, LPF-R382S-AUS |
| F422S | stable | LTF-F422S-KEU, LTF-F422S-WJP, LTF-F422S-WUS, LTF-F422S-WUSR |
| Pedestal Fan 432S | stable | LPF-R432S-AEU, LPF-R432S-AUS |

### Air fryers

| Device | Status | Models |
|---|---|---|
| Cosori Dual Blaze Air Fryer | experimental | CAF-P583S-KEU, CAF-P583S-KUS |
| Cosori Dual Blaze TwinFry Air Fryer | experimental | CAF-TF101S, CAF-TF101S-AEU, CAF-TF101S-AEUR, CAF-TF101S-AUKR, CAF-TF102S, CAF-TF102S-AIT |
| Cosori Smart Air Fryer CS158 | experimental | CS137-AF, CS137-AF/CS158-AF, CS158-AF |
| Cosori Smart Air Fryer CS358 | experimental | CS358-AF |
| Cosori Turbo Tower Air Fryer | stable | CAF-DC111S-AEU |
| Cosori TurboBlaze Air Fryer | experimental | CAF-DC601S-WUS, CAF-DC601S-WUSR |

On the Dual Blaze TwinFry, Homey sends the program, time and temperature, but the cook starts only after you press start on the fryer panel. Cosori does not allow a remote start for this model.

### Smart plugs

| Device | Status | Models |
|---|---|---|
| Smart Plug | experimental | ESO15-TB, ESW01-EU, ESW01-USA, ESW03-EU, ESW03-USA, ESW10-EU, ESW10-USA, ESW15-USA, F3s202-USVC, WHOGPLUG, WYZYOG-HWPLUG16A, WYZYOGMINIPLUG, wifi-switch-1.3 |

### Lights and switches

| Device | Status | Models |
|---|---|---|
| Light Bulb | experimental | ESL100, ESL100CW, ESL100MC, XYD0001 |
| Light Switch | experimental | ESWD16, ESWL01, ESWL03 |

### Thermostats

| Device | Status | Models |
|---|---|---|
| Aura Thermostat | experimental | LTM-A401S-WUS |
