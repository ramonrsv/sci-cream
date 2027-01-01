//! Benchmarks of code that uses none of the crate's and must never change, so that their timings
//! tell how fast a CI runner is. The benchmark page can scale the others by them, and finds them by
//! the `reference/` in their names. If one has to change, give it a new name.
//!
//! Each of them uses the CPU differently, as no CPU is faster by the same factor at everything.

use std::{
    collections::{HashMap, hash_map::DefaultHasher},
    hash::BuildHasherDefault,
    hint::black_box,
};

use criterion::{Criterion, criterion_group};

/// A struct about as large as a `Composition`, passed and returned by value
#[derive(Clone, Copy)]
struct Floats([f64; 216]);

impl Floats {
    #[inline(never)]
    fn add_scaled(self, other: Self, by: f64) -> Self {
        let mut sum = self;
        for (a, b) in sum.0.iter_mut().zip(other.0) {
            *a += b * by;
        }
        sum
    }
}

/// Floating-point math: a polynomial of each number
#[inline(never)]
fn float_math(numbers: &[f64]) -> f64 {
    let coeffs = [0.5, -0.25, 0.125, -0.0625, 0.03125, -0.015_625];
    numbers
        .iter()
        .map(|x| coeffs.iter().fold(0.0, |acc, c| acc * x + c))
        .sum()
}

/// Copies of large structs: their sum, by value
#[inline(never)]
fn struct_copies(items: &[Floats]) -> Floats {
    items
        .iter()
        .fold(Floats([0.0; 216]), |sum, item| sum.add_scaled(*item, 0.5))
}

/// Allocations and hashing: a map of strings, filled and read. Its hasher has no random keys,
/// unlike the default, so each run does the same work.
#[inline(never)]
fn allocations(keys: &[String]) -> usize {
    let mut map = HashMap::<_, _, BuildHasherDefault<DefaultHasher>>::default();
    for (i, key) in keys.iter().enumerate() {
        let _ = map.insert(key.clone(), i);
    }
    keys.iter().map(|key| map[key]).sum()
}

/// Branches that are hard to predict: a quicksort, as a search would compile to code without any
#[inline(never)]
fn sort(numbers: &mut [u32]) {
    if numbers.len() < 2 {
        return;
    }
    let pivot = numbers[numbers.len() / 2];
    let (mut low, mut high) = (0, numbers.len() - 1);
    loop {
        while numbers[low] < pivot {
            low += 1;
        }
        while numbers[high] > pivot {
            high -= 1;
        }
        if low >= high {
            break;
        }
        numbers.swap(low, high);
        low += 1;
        high -= 1;
    }
    let (left, right) = numbers.split_at_mut(low);
    sort(left);
    sort(right);
}

/// Numbers in no order, the same each time
fn shuffled_numbers(count: usize) -> Vec<u32> {
    let next = |n: &u32| Some(n.wrapping_mul(1_664_525).wrapping_add(1_013_904_223));
    std::iter::successors(Some(1), next)
        .map(|n| n >> 8)
        .take(count)
        .collect()
}

pub(crate) fn bench_reference(c: &mut Criterion) {
    let floats = (0..2000_u32).map(|i| f64::from(i) / 2000.0).collect::<Vec<_>>();
    let structs = (0..50_u32).map(|i| Floats([f64::from(i); 216])).collect::<Vec<_>>();
    let keys = (0..200).map(|i| format!("key {i}")).collect::<Vec<_>>();
    // With fewer, CPUs learn the branches from one iteration to the next
    let numbers = shuffled_numbers(10_000);

    let _ = c.bench_function("reference/float-math", |b| b.iter(|| float_math(black_box(&floats))));
    let _ = c.bench_function("reference/struct-copies", |b| b.iter(|| struct_copies(black_box(&structs))));
    let _ = c.bench_function("reference/allocations", |b| b.iter(|| allocations(black_box(&keys))));
    let _ = c.bench_function("reference/sort", |b| {
        b.iter(|| {
            let mut numbers = black_box(&numbers).clone();
            sort(&mut numbers);
            numbers
        });
    });
}

criterion_group!(benches, bench_reference);
