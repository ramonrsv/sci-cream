use std::hint::black_box;

use criterion::{Criterion, criterion_group};

use sci_cream::fpd::{FpdMethod, PacToFpdMethod, compute_fpd_curves};

use crate::assets::REF_RECIPE;

pub(crate) fn bench_recipe_calculate(c: &mut Criterion) {
    use FpdMethod::{GoffHartel, SciCream};
    use PacToFpdMethod::{Interpolation, Polynomial};

    let composition = REF_RECIPE.calculate_composition().unwrap();

    let _ = c.bench_function("compute_fpd_curves(Interpolation, Goff & Hartel)", |b| {
        b.iter(|| black_box(compute_fpd_curves(composition, Interpolation, GoffHartel).unwrap()));
    });

    let _ = c.bench_function("compute_fpd_curves(Polynomial, Goff & Hartel)", |b| {
        b.iter(|| black_box(compute_fpd_curves(composition, Polynomial, GoffHartel).unwrap()));
    });

    let _ = c.bench_function("compute_fpd_curves(Interpolation, Sci-Cream)", |b| {
        b.iter(|| black_box(compute_fpd_curves(composition, Interpolation, SciCream).unwrap()));
    });

    let _ = c.bench_function("compute_fpd_curves(Polynomial, Sci-Cream)", |b| {
        b.iter(|| black_box(compute_fpd_curves(composition, Polynomial, SciCream).unwrap()));
    });
}

criterion_group!(benches, bench_recipe_calculate);
