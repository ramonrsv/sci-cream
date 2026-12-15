import Benchmark from "benchmark";

import {
  CompKey,
  comp_key_as_med_str,
  getPropKeys,
  prop_key_as_med_str,
  getWasmEnums,
  compKeyAsMedStr,
  propKeyAsMedStr,
} from "../../dist/index";

import { logCycle, logFastest } from "./util";

const suite = new Benchmark.Suite("CompKey and PropKey to String");

suite
  .add("comp_key_as_med_str", () => {
    getWasmEnums(CompKey).forEach((key) => comp_key_as_med_str(key));
  })
  .add("compKeyAsMedStr", () => {
    getWasmEnums(CompKey).forEach((key) => compKeyAsMedStr(key));
  })
  .add("prop_key_as_med_str", () => {
    getPropKeys().forEach((key) => prop_key_as_med_str(key));
  })
  .add("propKeyAsMedStr", () => {
    getPropKeys().forEach((key) => propKeyAsMedStr(key));
  })
  .on("cycle", logCycle)
  .on("complete", logFastest);

export default new Promise<void>((resolve) => {
  suite.on("complete", () => resolve());
  suite.run({ async: false });
});
