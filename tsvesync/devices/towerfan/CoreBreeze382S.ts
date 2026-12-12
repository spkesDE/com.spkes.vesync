import PedestalFan from "./PedestalFan";

/** Like the Pedestal Fan, but with 5 fan levels and without motorized vertical oscillation. */
export default class CoreBreeze382S extends PedestalFan {
    static deviceModels = ['LPF-R382S-AEU', 'LPF-R382S-AUS'];
    static levels = [1, 2, 3, 4, 5];
}
