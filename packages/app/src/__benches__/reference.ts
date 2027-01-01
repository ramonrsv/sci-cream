/**
 * Code that uses none of the app's and must never change, so that its timings tell how fast a CI
 * runner is. The benchmark page can scale the rest of a suite by them, and finds them by the
 * `reference/` in their names. If one has to change, give it a new name.
 *
 * Each uses the CPU differently, as no CPU is faster by the same factor at everything. It prepares
 * its input, and returns the function to time. It refers to nothing outside itself, as the browser
 * suites send its source to a page.
 */
export const REFERENCE_BENCHMARKS = {
  // Floating-point math: the sum of a polynomial of each number
  "reference/float-math": () => {
    const numbers = Array.from({ length: 2000 }, (_, i) => (i + 0.5) / 2000);
    const coeffs = [0.5, -0.25, 0.125, -0.0625, 0.03125, -0.015625];
    return () => {
      let sum = 0;
      for (const x of numbers) {
        let value = 0;
        for (const c of coeffs) value = value * x + c;
        sum += value;
      }
      return sum;
    };
  },

  // Copies of objects: their sum, each step a new object
  "reference/struct-copies": () => {
    const keys = Array.from({ length: 20 }, (_, i) => `key${i}`);
    const items = Array.from(
      { length: 50 },
      (_, i) => Object.fromEntries(keys.map((key) => [key, i + 0.5])) as Record<string, number>,
    );
    return () => {
      let sum = items[0];
      for (const item of items) {
        const next = { ...sum };
        for (const key of keys) next[key] += item[key] * 0.5;
        sum = next;
      }
      return sum;
    };
  },

  // Allocations and hashing: a map of strings, filled and read
  "reference/allocations": () => () => {
    const map = new Map<string, number>();
    for (let i = 0; i < 200; i++) map.set(`key ${i}`, i);
    let sum = 0;
    for (let i = 0; i < 200; i++) sum += map.get(`key ${i}`)!;
    return sum;
  },

  // Branches that are hard to predict: a quicksort
  "reference/sort": () => {
    let n = 1;
    // With fewer, CPUs learn the branches from one iteration to the next
    const shuffled = Array.from({ length: 10_000 }, () => {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      return n >>> 8;
    });
    const sort = (numbers: number[], first: number, last: number) => {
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
    };
    return () => {
      const numbers = shuffled.slice();
      sort(numbers, 0, numbers.length - 1);
      return numbers;
    };
  },
} satisfies Record<string, () => () => unknown>;
