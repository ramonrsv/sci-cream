import Benchmark from "benchmark";

import { logCycle } from "./util";

/**
 * Benchmarks of code that uses none of the package's and must never change, so that their timings
 * tell how fast a CI runner is. The benchmark page can scale the others by them, and finds them by
 * the `reference/` in their names. If one has to change, give it a new name.
 *
 * Each of them uses the CPU differently, as no CPU is faster by the same factor at everything.
 */
const suite = new Benchmark.Suite("Reference");

const KEYS = Array.from({ length: 20 }, (_, i) => `key${i}`);

/** Floating-point math: the sum of a polynomial of each number */
function floatMath(numbers: number[]): number {
  const coeffs = [0.5, -0.25, 0.125, -0.0625, 0.03125, -0.015625];
  let sum = 0;
  for (const x of numbers) {
    let value = 0;
    for (const c of coeffs) value = value * x + c;
    sum += value;
  }
  return sum;
}

/** Copies of objects: their sum, each step a new object */
function structCopies(items: Record<string, number>[]): Record<string, number> {
  let sum = { ...items[0] };
  for (const item of items) {
    const next = { ...sum };
    for (const key of KEYS) next[key] += item[key] * 0.5;
    sum = next;
  }
  return sum;
}

/** Allocations and hashing: a map of strings, filled and read */
function allocations(count: number): number {
  const map = new Map<string, number>();
  for (let i = 0; i < count; i++) map.set(`key ${i}`, i);
  let sum = 0;
  for (let i = 0; i < count; i++) sum += map.get(`key ${i}`)!;
  return sum;
}

/** Branches that are hard to predict: a quicksort, from `first` to `last` */
function sort(numbers: number[], first: number, last: number): void {
  if (first >= last) return;
  const pivot = numbers[(first + last + 1) >> 1];
  let low = first;
  let high = last;
  for (;;) {
    while (numbers[low] < pivot) low++;
    while (numbers[high] > pivot) high--;
    if (low >= high) break;
    const swapped = numbers[low];
    numbers[low++] = numbers[high];
    numbers[high--] = swapped;
  }
  sort(numbers, first, low - 1);
  sort(numbers, low, last);
}

/** Numbers in no order, the same each time */
function shuffledNumbers(count: number): number[] {
  let n = 1;
  return Array.from({ length: count }, () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n >>> 8;
  });
}

const floats = Array.from({ length: 2000 }, (_, i) => (i + 0.5) / 2000);
const structs = Array.from({ length: 50 }, (_, i) =>
  Object.fromEntries(KEYS.map((key) => [key, i + 0.5])),
);
// With fewer, CPUs learn the branches from one iteration to the next
const numbers = shuffledNumbers(10_000);

/** Keeps each result, so that V8 can't leave out the work behind it */
const kept: { result?: unknown } = {};

suite
  .add("reference/float-math", () => {
    kept.result = floatMath(floats);
  })
  .add("reference/struct-copies", () => {
    kept.result = structCopies(structs);
  })
  .add("reference/allocations", () => {
    kept.result = allocations(200);
  })
  .add("reference/sort", () => {
    const sorted = numbers.slice();
    sort(sorted, 0, sorted.length - 1);
    kept.result = sorted;
  })
  .on("cycle", logCycle);

export default new Promise<void>((resolve) => {
  suite.on("complete", () => resolve());
  suite.run({ async: false });
});
