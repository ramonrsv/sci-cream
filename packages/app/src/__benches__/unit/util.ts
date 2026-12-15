import Benchmark from "benchmark";

/** Logs a benchmark's result line, for a suite's `cycle` event */
export function logCycle(event: Benchmark.Event) {
  // The event's target is the benchmark that ran, which @types/benchmark types as a `Target`
  const benchmark = event.target as unknown as Benchmark;
  console.log(String(benchmark));
}

/** Logs a suite's fastest benchmarks, for its `complete` event */
export function logFastest(this: Benchmark.Suite) {
  console.log(`Fastest is '${this.filter("fastest").map("name").join(", ")}'`);
}
