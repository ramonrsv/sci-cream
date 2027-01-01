import Benchmark from "benchmark";

import { REFERENCE_BENCHMARKS } from "@/__benches__/reference";
import { logCycle } from "@/__benches__/unit/util";

const suite = new Benchmark.Suite("Reference");

/** Keeps each result, so that V8 can't leave out the work behind it */
const kept: { result?: unknown } = {};

for (const [name, prepare] of Object.entries(REFERENCE_BENCHMARKS)) {
  const run = prepare();
  suite.add(name, () => {
    kept.result = run();
  });
}

suite.on("cycle", logCycle);

const completed = new Promise<void>((resolve) => {
  suite.on("complete", () => resolve());
  suite.run({ async: false });
});

export default completed;
