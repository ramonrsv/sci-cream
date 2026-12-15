import Benchmark from "benchmark";

import {
  Bridge,
  CurveKey,
  CurvePoint,
  new_ingredient_database_seeded_from_embedded_data,
} from "../../dist/index";

import { LIGHT_RECIPE, logCycle, logFastest } from "./util";

const bridge = new Bridge(new_ingredient_database_seeded_from_embedded_data());
const mix = bridge.calculate_recipe_mix_properties(LIGHT_RECIPE);

/** A temperature as the FPD graph plots it, one at or above 0°C as NaN */
const plotted = (temp: number) => (temp >= 0 ? NaN : temp);

/** Both curves, as the FPD graph reads them for each recipe it shows */
const KEYS = [CurveKey.Hardness, CurveKey.FrozenWater];

// Each case reads both curves' temperatures; all but the bare read map them as the graph plots.
const suite = new Benchmark.Suite("FPD curve reads");

suite
  .add("fpd.curves getters, freed", () => {
    // The deprecated getter is this case's subject, the path `get_fpd_curve` replaces
    const fpd = mix.fpd; // eslint-disable-line @typescript-eslint/no-deprecated
    const curves = fpd.curves;
    const read = (curve: CurvePoint[]) =>
      curve.map((point) => {
        const temp = plotted(point.temp);
        point.free();
        return temp;
      });
    [curves.hardness, curves.frozen_water].map(read);
    curves.free();
    fpd.free();
  })
  .add("get_fpd_curve", () => {
    KEYS.map((key) => mix.get_fpd_curve(key));
  })
  .add("get_fpd_curve, Float64Array.map", () => {
    KEYS.map((key) => mix.get_fpd_curve(key).map(plotted));
  })
  .add("get_fpd_curve, Array.from", () => {
    KEYS.map((key) => Array.from(mix.get_fpd_curve(key), plotted));
  })
  .on("cycle", logCycle)
  .on("complete", logFastest);

export default new Promise<void>((resolve) => {
  suite.on("complete", () => resolve());
  suite.run({ async: false });
});
