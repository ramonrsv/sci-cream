# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this
repository.

## Overview

Monorepo with two packages managed by `pnpm` (JS) and `cargo` (Rust):

- **`packages/sci-cream`** — `sci-cream` Rust crate for mathematical analysis of ice cream mixes.
  Compiles to native (`rlib`) and to WebAssembly via `wasm-pack`, the latter published as the
  `@workspace/sci-cream` npm package with TypeScript bindings.
- **`packages/app`** — Next.js 16 app (`@workspace/sci-cream-app`) that consumes the WASM package to
  power a drag-and-drop ice cream calculator UI.

The crate's WASM build is a hard prerequisite for the app — `pnpm build` runs `build:package` then
`build:app`. Always rebuild WASM after changes to Rust code that crosses the WASM boundary.

## Commands

### Workspace root

```bash
pnpm install             # Install all JS dependencies
pnpm build               # Build crate (WASM) then app
pnpm test                # Run all tests across both packages
pnpm lint                # Lint everything (cargo clippy + ESLint)
pnpm dev                 # Start Next.js dev server (Turbopack)
```

### `sci-cream` crate (`packages/sci-cream`)

Most scripts have `:rust` and `:js` variants; the unqualified form runs both in sequence.

```bash
pnpm build:package       # Build site docs, WASM + TS bindings (required before the app)
pnpm build:wasm          # WASM only (toggles crate-type; see below)
pnpm build:rust          # Native cargo build, --all-features --all-targets
pnpm test                # cargo test (Rust) then vitest run (TS)
pnpm test:rust           # cargo test --all-features
pnpm test:js             # vitest run
pnpm lint                # cargo clippy then ESLint (zero warnings on both)
pnpm lint:rust           # cargo clippy --all-features --all-targets
pnpm lint:js             # eslint src benches scripts docs/generated; needs the package built
pnpm typecheck           # tsc over src/ts, scripts, and benches; needs the package built
pnpm fmt:check           # cargo fmt --check then prettier --check
pnpm coverage            # cargo-llvm-cov (Rust) + vitest --coverage (JS)
pnpm bench               # cargo criterion, the TS suite, and artifact sizes
pnpm doc                 # cargo doc --all-features
pnpm doc:site            # Clean public docs under the site's icon, for the app's /rustdoc/
pnpm gen:all             # Every codegen step, in dependency order — the one to reach for
pnpm gen:constants       # Write src/constants/ as the TypeScript of the ./constants entry
pnpm gen:spec-fields     # Write the specs' labels, units, and defaults as the ./spec-fields entry
pnpm gen:figures         # Draw the Reference's charts of the crate's constants
pnpm gen:data            # Resolve data/**/*.md into generated/{full,min}/*.json, via the site docs
pnpm gen:reference       # Cut the site docs into the app's Reference chapters, after gen:data

# Cargo directly (only when pnpm can't express it):
cargo test --all-features <test_name>        # Run a single Rust test
```

### App (`packages/app`)

```bash
pnpm dev:turbopack       # Default; pnpm dev aliases here
pnpm dev:webpack         # Fallback if Turbopack issues arise
pnpm test:unit           # Vitest run
pnpm test:e2e            # Playwright e2e (all browsers)
pnpm test:e2e:chromium   # Playwright chromium only (faster iteration)
pnpm test:visual         # Visual regression tests
pnpm test:visual:update  # Update visual snapshots
pnpm test:guide          # Check the user guide's screenshots are current
pnpm test:guide:update   # Recapture the user guide's screenshots
pnpm test:guide:new      # Capture only the guide shots not yet captured, then build
pnpm lint                # ESLint over src/ and scripts/, --max-warnings=0
pnpm lint:sql            # Squawk migration linter; config + rationale in .squawk.toml
pnpm typecheck           # tsc --noEmit; CI has no step for it, since next build type-checks
pnpm seed-db             # db:migrate + run scripts/seed.ts
pnpm db:generate         # Write a migration from the current schema.ts
pnpm db:migrate          # Apply pending migrations
pnpm db:baseline         # Record migrations as applied without executing their SQL
```

The app requires a running PostgreSQL and `.env` with `POSTGRES_URL`, `AUTH_SECRET`, GitHub + Google
OAuth credentials. See `DEVELOPMENT.md` for full DB and OAuth setup.

The user guide's screenshots, `public/images/guide/` in Git LFS, are generated: the `guide`
Playwright project captures each shot `src/__tests__/guide/*.spec.ts` defines, with its lettered
callouts, once per theme. A UI change can leave them stale, and `test:guide` fails, in CI too, until
`test:guide:update` recaptures them. A page names a shot as `x.png` and is served `x.light.png` or
`x.dark.png` by theme. The build reads each shot's size from its PNG and fails on one not yet
captured, and CI fetches them from LFS before every build. A new shot is captured against a build of
the page that names it, so `test:guide:new` builds with `build:guide`, which shows an uncaptured
shot at a stand-in size (`GUIDE_ALLOW_UNCAPTURED=1`), captures only the missing shots, and builds
again, which fails if any is still missing. An existing shot that changed fails the capture step and
is left as it was, for `test:guide:update` to accept. A shot and its legend list, wrapped in
`<div class="guide-figure">`, sit side by side where the page has room.

An article's other PNG, JPEG, and WebP images render as Next `Image`s (`MarkdownArticle`), sized at
build from their files, so CI fetches all of `public/images/` from LFS before every build.

`drizzle-kit push` is retired — `packages/app/drizzle/` is the schema source of truth. Generated SQL
routinely needs hand-editing, since drizzle-kit diffs the schema rather than the database and cannot
see constraint dependencies. Destructive migrations deploy _after_ the code that stops using the
dropped columns; additive ones go before. See `DEVELOPMENT.md` § "Database migrations".

### Local CI

`act` runs the GitHub Actions workflows locally from the repo root. CI uses non-default ports (not
5432 for Postgres, not 3000 for web) to avoid conflicts with local services. If conflicts arise,
either stop the local service, change the local port, or edit `job.<id>.services.postgres.ports` in
the workflow. See `DEVELOPMENT.md` § "Running CI workflows locally".

## Architecture

### Critical build quirk: dynamic crate-type switching

`wasm-pack` does not support a `--crate-type` flag, so `scripts/set-crate-type.sh` mutates
`packages/sci-cream/Cargo.toml`'s `[lib] crate-type` between `rlib` (native) and `cdylib` (WASM)
during the build. `pnpm build:wasm` flips to `cdylib`, runs `wasm-pack build`, then reverts to
`rlib`.

**Never commit `Cargo.toml` with `crate-type = ["cdylib"]`.** If a build is interrupted, run
`./packages/sci-cream/scripts/set-crate-type.sh ./packages/sci-cream/Cargo.toml rlib` (or `pnpm
--filter sci-cream set-crate-type:rlib`) before committing.

Tracking issue: <https://github.com/drager/wasm-pack/issues/1297>.

### Rust crate (`packages/sci-cream/src/`)

Core data flow: Specs → Composition → Ingredient → Recipe → MixProperties.

- **`specs/`** — User-friendly ingredient definitions (e.g. `DairySimpleSpec { fat: 2.0 }`),
  deserializable from JSON, converted to `Composition` via the `ToComposition` trait. `AliasSpec`
  and `CompositeSpec` are "dependent" specs that reference other ingredients and require an
  `IngredientGetter` (implemented by `IngredientDatabase`) and `ResolveComposition` to resolve.
- **`composition/`** — Detailed breakdown (`SolidsBreakdown`, `Fats`, `Carbohydrates`, `Sugars`,
  micronutrients, etc.). Values are grams per 100g of total mix unless documented otherwise; POD and
  PAC are sucrose-equivalent values, energy is kcal/100g, AbsPAC is a ratio. `CompKey` is the enum
  used to read fields by key.
- **`ingredient.rs`** / **`database.rs`** — `Ingredient` wraps name + category + `Composition`.
  `IngredientDatabase` is an in-memory store seeded from specs or embedded data
  (`new_seeded_from_embedded_data`).
- **`recipe.rs`** — `Recipe` is `(Ingredient, grams)` pairs and exposes `calculate_composition()` /
  `calculate_mix_properties()`.
- **`properties.rs`** — `MixProperties` = composition + `FPD` (freezing point depression), including
  `Curves` (frozen-water and hardness vs. temperature) and serving temperature. Read via
  `MixProperties::get(PropKey)` where `PropKey` unions `CompKey` and `FpdKey`.
- **`constants/`** — Research-derived constants for composition standards, FPD/PAC/POD, density,
  etc. `PAC_TO_FPD_TABLE` (raw data) and `PAC_TO_FPD_POLY_COEFFS` (derived) feed `fpd.rs`.
- **`profiles/`** — Acceptable property ranges by mix profile. A `Profile` (style, tier, base,
  flavors) names one entry per facet (`entries.rs`); `compose_ranges` folds their `RangeRule`s
  into one range per key and reports `ProfileIssue`s. `detect_profile` reads a mix's profile for a
  style, its base and flavors from `detect_base` and `detect_flavors`, with no tier.
- **`wasm/`** — `wasm-bindgen` newtype wrappers exposing a deliberately narrow API.
  **`wasm::Bridge`** is the primary JS-facing interface: it owns an `IngredientDatabase` and
  provides `calculate_recipe_mix_properties(light_recipe)` to minimize expensive JS↔WASM boundary
  crossings. Prefer adding methods to `Bridge` over exposing more individual types.

A `mod.rs` holds only its module doc, submodule declarations, and re-exports, with any
`#[cfg(doc)]` imports its doc links need. Code goes in a sibling file, such as a `util.rs` for the
helpers its submodules share.

#### Imports

`use` statements form blank-line-separated groups: `std`, then third-party, then `crate`. rustfmt
sorts within a group but never across a blank line, so the blank lines carry the order. Within a
group, each root gets one nested import, naming each module once:
`crate::{composition::{CompKey, Fats}, fpd::FPD}`, not a `use crate::` per module, nor
`composition::CompKey, composition::Fats`.

- Spelling decides the group: `super::`, `self::`, and a root-less `use {child::…}` join `crate`.
- Each `#[cfg(…)]` import is a group of its own, after the group of its kind; `#[cfg(doc)]` imports
  come last.
- A `pub use` re-export is a group of its own after the imports; re-export modules (`mod.rs`,
  `tests/asserts.rs`) are exempt.
- Function-local imports follow the same rules.
- Benches order third-party, then `sci_cream`, then `crate`.

```rust
use std::collections::HashMap;

use serde::{Deserialize, Serialize};

#[cfg(feature = "wasm")]
use wasm_bindgen::prelude::*;

use crate::{composition::CompKey, error::Result};

#[cfg(feature = "database")]
use crate::database::IngredientDatabase;

#[cfg(doc)]
use crate::recipe::Recipe;
```

Test code — `mod tests` and all of `src/tests/` — adds two groups before `crate`: the asserts pair,
then other test-only imports, from `crate::tests` or any module's `tests`.

```rust
use crate::tests::asserts::shadow_asserts::{assert_eq, assert_ne};
use crate::tests::asserts::*;

use crate::tests::{assets::EMBEDDED_DB, util::AssertKeys};

use super::*;
use crate::{composition::CompKey, error::Error};
```

Two statements share a root by design: the asserts pair, so an `#[expect(unused_imports)]` covers
only its half, and a doctest's hidden `# use sci_cream::asserts::…` beside its visible import.
rustfmt's `group_imports` can't express the test groups, so this is kept by hand.

#### Crate features

- `data` (default) — embeds `data/{ingredients,recipes}/generated/min/*.json` at compile time
  via `include_str!` in `src/data/`. Adds `serde_json` dep.
- `database` (default) — `IngredientDatabase` and seeding APIs.
- `wasm` — `wasm-bindgen` + `serde-wasm-bindgen`; needed for the npm package.
- `diesel` — optional Postgres ORM support for `IngredientSpec`. Requires `libpq-dev`.
- `schema` — `spec_entry_schema`, the JSON schema of the specs, via `schemars`.

WASM-only code is gated with `#[cfg(feature = "wasm")]` / `#[cfg_attr(feature = "wasm",
wasm_bindgen)]`. The same crate must compile cleanly for native and WASM targets.

#### Adding ingredient definitions

`packages/sci-cream/data/{ingredients,recipes}/<name>.md` are the source of truth for embedded
data: one entry per `##` section, its JSON spec in the first code fence and its notes after.
`pnpm gen:data` resolves them into the tracked `generated/min/*.json` the crate embeds, and the
gitignored `generated/full/*.json` the app reads, notes and file intros included. An intro's
`<!-- app-only: <img …> -->` shows on its author's page in the app, and is hidden elsewhere. After
editing, rebuild WASM (`pnpm build:package`, which runs `gen:data` first) and re-run `pnpm seed-db`
in the app to refresh the copies it seeds for the test users. A note that names another entry links
it, see "Intra-doc links outside rustdoc".

#### Float assertions

Tests and doc tests compare floats with `sci_cream::asserts`, which tests get through
`tests::asserts::*`, and whose tolerances live in `constants::tolerances`. Raw `approx` asserts
are for testing `AbsDiffEq` impls themselves.

- `assert_eq_flt!(a, b)` for a value expected exactly, up to floating-point noise (4 ULPs).
- `assert_eq_6dp!(a, b)`, the default for tests, for a value correctly rounded to six decimals:
  within half a unit, plus noise at a tie. A value that misses gets more digits, not a looser check.
- `assert_eq_8dp!(a, b)` for a computed value far more precise than six decimals, like a solver's.
- `assert_eq_4dp!(a, b)` for doc examples, with values correctly rounded to four decimals.
- Any other bound is stated, `assert_eq_flt!(a, b, epsilon = E)`, for a bound with a meaning of
  its own, such as agreement with a source. Never take a tolerance from how a literal is written.

#### Reference bibliography style

`docs/references/{literature,ingredients}.md` hold the shared `[^N]` footnote definitions cited by
`data/**/*.md` comments and by `#[doc]` attributes. One entry per line — `split-ref-footnotes.sh`
matches line-by-line.

APA, with Wikipedia's link convention: the title carries the link and the URL is not displayed.

```text
[^N]: <Author>. (<date>). [_<Title>_](<url>). <Container>.
```

- **Author** — `Last, F. M.`, multiple joined `A, B, & C`; or the organization. Omit where there is
  none and lead with the title.
- **Date** — `(YYYY, Month)` or `(YYYY)`, months spelled out; `(n.d.)` when undated.
- **Title** — italic for every work type, and the entry's only link. One ending in `?` or `!` takes
  no extra period.
- **Container** — journal, site, or publisher; plain, never italic. Omit where it would only repeat
  the author, and never a bare domain. `In Wikipedia` is the one "In", per APA's wiki form.
- Entries with no URL take the same shape, unlinked.

Edit the source `.md`, never a generated copy. Three render targets: rustdoc via
`docs/references/index/<N>.md` (`pnpm gen:footnotes`), GitHub, and the app via the `comments` and
file intros resolved into `data/**/generated/full/*.json` (`pnpm gen:data`), and its own docs and
blog pages, which cite the bibliography through the package's `./bibliography`. Run
`pnpm gen:all` after editing; the app's print stylesheet appends each `href`.

A numbered footnote, `[^34]`, is always the bibliography's; a named one, `[^my-batch]`, is local
to the page or note that defines it (`citeBibliography`, `src/ts/citations.ts`). A number the
bibliography lacks, a named footnote left undefined, or a page defining a number itself is a hard
error.

A citation in the prose is `(Author, year, locator)[^N]`, its parenthetical against the footnote,
which is how the app's `lib/citations.ts` finds it, on its pages and in its copy of rustdoc, to
show it smaller and muted.

#### Derived constants

A constant in `constants/composition/` tied to others, derived from them or sourced and
corroborated by them, is a literal, checked by a doctest that asserts the relation. So are the PAC
values in `constants/pac.rs`, derived from the molar masses, by one doctest in the module's docs:

- The check goes on the derived term, or the one the others are calculated from, like an isolate's
  protein; independent ones, like whey and casein, each carry it. Its doctest follows the sentence
  that states the relation, which a derived constant opens with: "Calculated as N%, …".
- Exact relations use `assert_eq!`. Putting a partition's derived term last keeps its sum exact;
  where floating-point noise still breaks one, `assert_eq_flt!(a, b)` allows it.
- Otherwise the tolerance carries meaning: `assert_eq_6dp!` for a literal rounded to six decimals,
  or the agreement bound when corroborating, `assert_eq_flt!(a, b, epsilon = E)`.

#### Intra-doc links outside rustdoc

`docs/*.md` and `data/**/*.md` cite crate items the way rustdoc resolves them — ``[`Fibers`]``,
``[`field@Sugars::sucrose`]``, `[pac](crate::constants::pac)`, `[POD](crate::docs#pod)`, or a bare
`[STD_LACTOSE_IN_MSNF]` inside a `<code>` group. Outside rustdoc those are dead links, so
`gen-data.ts` rewrites the ones in entry comments and file intros as it resolves them into
`generated/full/`. A data file's intro, between its `#` title and first entry, holds notes on all
its entries; the app shows it above each built-in entry's own, as a collapsed `About <title>`.

Each script directly in the crate's `scripts/` is something `pnpm` runs; `scripts/lib/` holds the
modules they import, such as the link pairing.

The targets are rustdoc's own. It renders each data file on the `docs::ingredients` or
`docs::recipes` page, resolving every citation in that page's scope, and `rustdoc::all` is `warn`
with CI's `RUSTDOCFLAGS: -D warnings`, so each one resolves. `lib/doc-links.ts` gives the n-th
citation in an entry's comments, or a file's intro, the URL of the n-th intra-doc link rustdoc
rendered in the same section, under the app's hosted `/rustdoc/`. The two must agree in number and
text, and each fragment must name an id on its target page, which rustdoc doesn't check; anything
else is a hard error. A link to an anchor on the `docs` page, such as `crate::docs#pod`, goes to
the Reference chapter that owns it instead, and an anchor no chapter owns is an error too.

A note names another entry as a link to its section, in place of quotes around the name:
`[Whole Milk](crate::docs::ingredients#whole-milk)`, or under `crate::docs::recipes` for a recipe.
A citation's title, as in `(Cree, 2017, "Vanilla Ice Cream", p. 120)`, and an entry's own name in
its notes aren't links. Nor is a name quoted from a source for the source's own ingredient; the link
goes on the words naming the entry: `"Glucose Syrup" is mapped to the [ingredient of the same
name](…)`. The id is rustdoc's slug of the heading: lowercase, spaces as `-`, and anything but
letters, digits, `-`, and `_` dropped, so `Goff & Hartel Dry Whey` is `goff--hartel-dry-whey`.
Rustdoc resolves the link to that section, but the app has a page of its own for each entry, so
`lib/entry-links.ts` sends it there, in notes, intros, and Reference chapters alike: to
`/ingredients/<name>` or `/recipes/<author>/<name>`, by their `entrySlug`, the paths the app's
`lib/entry-paths.ts` gives. An id that no entry's heading has is a hard error.

An equation with a linked constant is a `<code>` group, `<code>x * [CONST]</code>`, since clippy's
`doc_link_code` rejects a code span joined to a code link. The app's `Markdown` prints raw HTML as
text, as it also shows users' comments, so `lib/raw-html.ts` rewrites each group as joined code
spans and code links, and the entry parser drops HTML comments, such as lint directives. Any other
raw HTML left in an entry's comments is a hard error.

`gen:data` builds the docs it reads: `gen:data:min` first, since the crate only compiles once
`generated/min/` holds a file for every source `src/data/` embeds, then `doc:site`, then the full
pass. CI's `gen_check` runs `gen:data:check`, which validates the pairing and the tracked `min/`.

`gen:reference` cuts the rendered `docs` page into the app's Reference, a chapter at each heading
`docs/_chapters.json` lists, with its route, author, last revision, and description
(`lib/reference.ts`). Links between chapters go to the route of the chapter owning their anchor,
links to an entry's section to the app's page for it, API links to `/rustdoc/`, and footnotes are
renumbered per chapter. An `h2` the manifest neither lists nor omits, or a link to an anchor no
chapter owns, from the docs page or an API item's, as `crate::docs#pod` in a doc comment, is a hard
error, so a new `docs/*.md` file needs an entry. It reads the docs `gen:data` builds, so `gen:all`,
`build:package`, and `gen_check` run it after that.

An image in `docs/*.md` uses its full site URL, `https://www.sci-cream.ca/images/reference/x.svg`,
for docs.rs to load, and its file goes in the app's `public/images/reference/`. Never rename or
delete one: released docs.rs pages keep their URLs. A figure for the Reference alone goes in
`<!-- app-only: <img …> -->`, whose content is HTML, not markdown, but for `[^N]`, which cites the
bibliography as in the prose, so a `<figcaption>` can. `<img data-inline …>` inlines an SVG there to
follow the app's theme; give its theme tokens fallbacks that read on light and dark. Keep SVGs there
out of LFS, since the build reads them. A chart of the crate's constants is drawn by `gen:figures`,
from those `gen:constants` writes, and tracked; CI's `gen_check` fails when one is stale.

#### Default vs. reference dairy ingredients

The brand- and country-neutral `DairySimpleSpec` milk/cream entries (`0% Milk`, `3.25% Milk`,
`35% Cream`, …) are the canonical **defaults**, surfaced through the friendly aliases (`Whole Milk`,
`Half and Half`, `Whipping Cream`, …). They are preferred as defaults because they span the full fat
ladder (only the Simple set covers every rung), model milk salts as a distinct MSNF component, and
stay consistent with the crate's own composition model. The Simple whey entries (`Whey Powder`,
`Whey Protein Concentrate 34%` and `80%`, `Whey Protein Isolate`) span the protein ladder likewise,
as do the milk protein ones (`Milk Protein Concentrate 42%`, `56%`, `70%`, `80%`, and `85%`, and
`Milk Protein Isolate`) and the micellar casein ones (`Micellar Casein Concentrate 42%`, `70%`, and
`80%`, and `Micellar Casein Isolate`), beside `Sodium Caseinate`.

The named-source entries, `USDA …` and `USDEC …` (`DairySheetSpec`) and `Sealtest …`, `Lactantia …`,
`Carnation …`, `Eagle Brand …` (`DairyLabelSpec`), are real-world **reference data**, not defaults.
They back the cross-source `compare_specs_*` tests in `src/tests/embedded/compare_specs/` — which
treat the Simple specs as the baseline, and also compare test-only `USDA … (Label)` variants of the
sheets — and are selectable alternatives. Label values can be coarsely rounded and should not be
taken as canonical.

### TypeScript package (`packages/sci-cream/src/ts/`)

Thin wrappers around the generated WASM bindings; built output lands in `packages/sci-cream/wasm/`
and `dist/`. Notable helpers:

- **`util.ts`** — utilities for `wasm-bindgen`-generated TS enums: `getTsEnumNumbers()`,
  `getTsEnumStrings()`, `tsEnumToStr()`, `getWasmEnums()`. Used throughout the app to render
  enum-keyed dropdowns and tables.
- **`optimizations.ts`** — performance helpers for hot paths.
- **`prop-key.ts`** — `compToPropKey` / `fpdToPropKey` / `getMixProperty` for unified property
  access by key.
- **`reference.ts`** — the Reference's chapters, a separate vite entry
  (`@workspace/sci-cream/reference`) so their HTML stays out of the main entry's client bundles,
  which link into them through `referenceAnchorUrl` (`reference-anchors.ts`).
- **`bibliography.ts`** — the bibliography `gen:data` writes, with `citeBibliography`
  (`citations.ts`), a separate vite entry (`@workspace/sci-cream/bibliography`) like the Reference,
  for the app's pages to cite by number.
- **`enums.ts`** — the name objects of the enums that cross by name, a separate vite entry
  (`@workspace/sci-cream/enums`) that loads no WASM; see below.
- **`constants.ts`** — the crate's `constants`, an object per module, `pac.GLUCOSE`, a separate vite
  entry (`@workspace/sci-cream/constants`) that loads no WASM; see below.
- **`spec-fields.ts`** — `specTypes`, how to show each field of a spec, a separate vite entry
  (`@workspace/sci-cream/spec-fields`) that loads no WASM; see below.

#### Constants in TypeScript

TS reads a crate constant from `@workspace/sci-cream/constants`, never through a `wasm_bindgen`
getter, as `wasm_bindgen` can't export a `const`, nor by copying its value.

`gen:constants` writes that entry from the text of `src/constants/`, without compiling it
(`lib/rust-constants.ts`), so a `pub const` there is a literal, or a product, range, or array of
them; any other is a hard error. A new constant or module is exported without being listed. The
script omits `balancing` and `tolerances`, internal to the crate, and `DEFAULT_FPD_METHOD`, an enum
with data. `build:package` runs it, and CI's `gen_check` runs `gen:constants:check`.

#### Spec fields in TypeScript

TS takes a spec field's label, unit, basis, and default from `@workspace/sci-cream/spec-fields`,
never from a copy of its own. They are annotations on the crate's spec types, which its JSON schema
carries; `specs/schema.rs` documents them.

`gen:spec-fields` writes that entry from the schema's tracked snapshot in `src/specs/snapshots/`,
without compiling the crate (`lib/spec-fields.ts`), so after changing a spec type, accept the new
snapshot (`INSTA_UPDATE=always cargo test --all-features schema`) before generating it. It drops
what only validates or documents a spec, most of the schema. `build:package` runs it, and CI's
`gen_check` runs `gen:spec-fields:check`.

#### Enums across the WASM boundary

TS names an enum's members `Enum.Variant`, never by a literal, and copies no enum by hand: each
C-like enum it uses is a `wasm_bindgen` export, the source of its names and numbers.

- **By number**: an enum TS passes only straight to `wasm_bindgen` functions, like the keys on the
  hot path, `composition.get(CompKey.MilkFat)`. TS uses the numeric enum wasm-bindgen generates.
- **By name**: an enum serde reads or writes, or that's saved, since serde-wasm-bindgen reads an
  enum only by name. Rust exports its numeric enum as `wasm_bindgen(js_name = "TsPriority")`, and
  `enums.ts` derives the name object and its type,
  `export const Priority = makeStrEnumFromTsEnum(generated.TsPriority)`. Rust sends the enum
  itself, never a label mapped from it; where a `wasm_bindgen` function takes one directly, the
  wrapper converts, `TsStyle[style]`.
- `enums.ts` reads the numeric enums from wasm-bindgen's glue, `wasm/index_bg.js`, which defines
  them without loading the WASM, so its entry serves code that can't load it. The main entry
  re-exports it.
- `PropKey` is by name: `enums.ts` joins the names of `CompKey`, `RatioKey`, and `FpdKey`, whose
  numbers overlap, so a key is `PropKey.MilkFat`; `prop-key.ts` converts a number held at runtime.
- An enum with data crosses in serde's shape, mirrored as a TS union type: `Lock`, `StyleProfile`.

A name object's type is a union of literals, so a literal type-checks too: the convention, not the
compiler, keeps code to members, since a brand refusing literals would also stop TS narrowing on
them, in a `switch` or a union's discriminant.

### Next.js app (`packages/app/src/`)

#### Directory organization

Each kind of file has a consistent home:

- **`src/lib/`** — JSX-free `.ts` only: pure logic, types, data helpers, and React hooks/contexts
  with no JSX (e.g. the `hooks/use-*.ts`, and the `group-by` / `resources/session`
  context + hooks). No `.tsx` files belong here. Related modules are grouped into subdirs —
  `hooks/`, `batch/`, `recipe/`, `resources/`, plus `data/`, `database/`, `deprecated/`,
  `sci-cream/`, `styles/` — with generic helpers (`local-storage`, `url-payload`, `util`, …) at the
  top level.
- **`src/app/`** — `.tsx` components and pages, plus route-special files.
- **`src/app/_components/`** — major/composite components a page renders: the client view or form
  a route's `page.tsx` renders (`calculator-view`, `recipes-view`, `ingredients-view`,
  `make-recipe-view`, `recipe-share-viewer`, `ingredient-share-viewer`, `signin-form`,
  `signup-form`), calculator panels, the `*-search` composites, and `detail-panel`.
- **`src/app/_elements/`** — smaller reusable JSX widgets and helpers, grouped in `charts/`,
  `tables/`, `selects/`, and `balancing/`, with cross-cutting misc (`popup`, `version-badge`,
  `web-vitals`, `text`, …) at the top level.
- **`src/app/_providers/`** — app-wide React context providers mounted in the root layout
  (`GroupByProvider`, `RetainedStateProvider`, `SessionResourcesProvider`); their context + hooks
  stay JSX-free in `src/lib/`. `useRetainedState` keeps a value in memory across client-side
  navigation but not a reload (search queries and selections, selected recipe slots), where
  `usePersistedState` uses `localStorage`. A route can set a value for another to read when it
  mounts, with `useRetainedStateSetter`: loading a recipe opens the calculator on its slot this way
  (`useOpenCalculator`), not through a URL param, which Back and Forward would keep re-applying.
- **Route directories** (`calculator/`, `recipes/`, `make-recipe/`, `share/`, …) hold only
  `page.tsx` and route-special files (`layout.tsx`, `route.ts`) — no ad-hoc component files. The
  `layout.tsx`, `navbar.tsx`, `globals.css`, and `favicon.ico` at the `src/app` root are the app
  shell, the one allowed exception.
- **`page.tsx` is a server component** that exports the route's `metadata` and renders the route,
  its client part a view from `_components/`. A `layout.tsx` is for UI its pages share (the root,
  `docs/`), never for metadata alone, which every nested route would inherit.

Pure logic is split out of a `.tsx` when it can stand alone: e.g. `batch-builder`'s reducers live
in `lib/batch/builder.ts` while its widget lives in `_elements/tables/batch-builder.tsx`.

#### Filename redundancy

A filename should not repeat its directory's category word — the directory already gives that
context, and the exported symbol carries the role (`tables/recipe.tsx` exports `RecipeTable`). Drop
the category word by default; keep it only when it earns its place:

1. **Base/eponymous module** — a directory's namesake or base abstraction: `selects/select.tsx`,
   `balancing/balancing.tsx`, `sci-cream/sci-cream.ts`, `batch/batch.ts`, `recipe/recipe.ts`.
2. **Inseparable from the kind** — the token names a control/wrapper whose kind is essential and a
   bare noun would underdescribe it: `selects/*-select`, `_providers/*-provider`, the `use-` hook
   prefix. (Contrast `tables/` / `charts/`, which display data named for its subject.)
3. **Too generic alone** — dropping leaves a bare common word: the balancing issues in
   `balancing/` would be `balancing-issues.tsx`, not `issues.tsx`.

Cross-directory bare-name repeats are fine (the path disambiguates), so avoiding them is not a reason
to keep the word. Each file drops only its own directory's word: the batch-builder reducers are
`lib/batch/builder.ts` (batch/ drops "batch"), its widget `_elements/tables/batch-builder.tsx`
(tables/ drops "table").

- **`app/_components/calculator-view.tsx`** — the calculator, which `calculator/page.tsx` renders
  at `/calculator`. A responsive drag-and-drop grid (`react-grid-layout`) of seven `*Panel`
  composites: `RecipeEditorPanel`, `BalancingPanel`, `PropertiesPanel`, `CompositionBreakdownPanel`,
  `PropertiesChartPanel`, `FpdGraphPanel`, `PropertiesOverviewPanel`.
- **`app/_components/`** — major/composite components a page renders. The calculator's `*Panel`
  composites each add grid-layout chrome (drag handle, `grid-component` wrapper, slot filter)
  around a reusable view from `_elements/`; the `*-search` composites, `detail-panel`,
  `make-recipe-view`, and the share viewers, `recipe-share-viewer` and `ingredient-share-viewer`,
  sit here too.
- **`app/_elements/tables/`** and **`app/_elements/charts/`** — reusable widgets. Each component
  file consolidates two layers: a bare presentational element (`PropertiesTable`,
  `CompositionBreakdown`, `PropertiesBarChart`, `RecipeTable`, `RecipeEditorTable`, etc.) and a
  view that wraps it with a toolbar (`PropertiesView`, `CompositionBreakdownView`,
  `PropertiesChartView`, `RecipeEditor`). The view layer is the drop-in widget consumers outside
  the calculator (e.g. recipe search) reuse. `FreezingCurvesChart` and `FreezingCurvesTable` have
  no toolbar, so their files hold only the bare elements.
- **`lib/recipe/recipe.ts`** — recipe data layer: `Recipe`/`RecipeSummary` types, factory helpers
  (`makeEmptyRecipeContext`, `makeRecipeResources*`), update helpers (`makeUpdatedRecipe*`),
  serialization (`stringifyRecipe`, `parseRecipeString`), and localStorage persistence. Pure
  utilities — no JSX, no React. `Recipe extends RecipeSummary` so display components that only
  need `id`/`name`/`mixProperties` can take the slim shape.
- **`lib/sci-cream/sci-cream.ts`** — small helpers around `@workspace/sci-cream` types
  (`groupEnabledCompKeys`, `filterActiveKeys`). What one panel shows or grades is in its own file,
  such as the keys it shows on Auto: `overview.ts`, `balancing.ts`, `compare.ts`.
- **`lib/sci-cream/profile.ts`** — the calculator's `ProfileSetting`, the profile it grades the
  main recipe against, its base and flavors either chosen or `"auto"`, read from the recipe:
  `resolveProfile` gives the crate's `Profile`, and `getComposedRanges` its ranges, composed once.
- **`lib/database/`** — Drizzle ORM schema (`schema.ts`), connection (`client.ts`), and the URL
  helper both share (`util.ts`). Six tables: `users`, `ingredients` (user-defined specs stored as
  JSON), `recipes` with `recipe_versions` (keyed `(recipe_id, version)`), and `batches` with
  `batch_recipes` (keyed `(batch_id, position)`, holding a composite FK to `recipe_versions` for
  provenance only). The `categoryEnum` takes the crate's `Category` names from
  `@workspace/sci-cream/enums`, which loads no WASM.
- **`lib/data/`** — every `"use server"` action, one module per domain (`ingredients`, `recipes`,
  `batches`, `comments`); each export is an endpoint a browser can POST to, keeping that surface
  enumerable. Pure logic stays in `lib/<domain>/`. No action takes a user identifier — the client's
  claim about itself — so identity comes from the signed session, via `requireUser()`. Every file
  directly here is a `"use server"` module; `lib/data/support/` holds the non-endpoints they call.
  Each action opens with `action(name, ctx)`, which logs start and binds the name into its calls.
- **`scripts/`** — run by `pnpm`, never imported by the app: `seed.ts`, `baseline.ts`, `*.sh`.
  Helpers they share, rather than entry points, live in `scripts/lib/` — as they do in the crate.
  `build` runs `copy-rustdoc.sh`, which copies the crate's `doc:site` output into the gitignored
  `public/rustdoc-files/` and rewrites each page through the app's HTML pipeline, wrapping its
  citations as on the app's pages and dropping rustdoc's encoding, so code reading them
  parses them. `app/rustdoc/` prerenders a page for each, showing it in a frame at the same
  path under `/rustdoc/`, both `X-Robots-Tag: noindex`. Each page's head script, the crate's
  `docs/site/in-header.html`, moves a page opened outside the frame into it, sends links out of
  it, and takes the app's theme. The window holds the docs' history, not the frame: `RustdocFrame`
  makes each link in the frame an entry of the window's, then replaces the frame's page to match.
  It sends a link to a section of rustdoc's `docs` page to the Reference chapter owning it,
  by the app's router, as it does any link to the app. For `pnpm dev`, run `pnpm copy:rustdoc`
  after rebuilding the crate.
- **`src/__tests__/seed-assets.ts`** — what `scripts/seed.ts` writes and the suites assert against.
- **`lib/auth.ts`** — NextAuth v5 (beta) with GitHub + Google OAuth providers.
- **`app/blog/`**, **`app/docs/`** — markdown-rendered content. `app/docs/reference/` serves the
  crate's Reference instead, its chapters' HTML rendered by `lib/docs-reference.ts`. Its one entry
  in `content/docs/_nav.json`, `reference`, places it and its chapters in the contents. A post's
  `author`, in its frontmatter, and a Reference chapter's, in the crate's `docs/_chapters.json`, is
  a key in `content/_authors.json`, and `updated` the date of its last substantive revision, which
  its byline, structured data, and Open Graph tags all show. Set `updated` by hand when a claim,
  value, or source changes, not for a typo, link, heading, or layout. The other docs pages have no
  byline. A page's frontmatter `description` is its search snippet: aim for 140 to 160 characters,
  since Google cuts it at about 160, with what matters most in the first 120, where mobile cuts it.
  A page citing `[^N]` gets the crate's bibliography entry appended by `getMarkdownPage`.

#### UI layering pattern

Five of the calculator's display widgets follow the same three-layer split:

1. **Bare** (`_elements/tables/*` or `_elements/charts/*`) — pure presentation; props in, JSX out.
2. **View** (same file as bare) — adds the toolbar (`KeyFilterSelect`, `QtyToggleSelect`, etc.)
   and owns toolbar state. Accepts an optional `toolbarPrefix?: ReactNode` so the panel can slot
   in its drag handle without breaking the toolbar's flex row.
3. **Panel** (`_components/*-panel.tsx`) — adds the `grid-component` wrapper, the drag handle (via
   `toolbarPrefix`), and applies `filterActiveSlots(recipes)` to drop empty reference slots before
   passing to the view.

The calculator page uses panels; recipe-search and other future consumers reuse the views (or
bare elements) directly.

When working on UI components, prefer routing recipe → mix-property calculations through
`WasmBridge` rather than constructing `Recipe` / `RecipeLine` from JS — the bridge is the
performance-tuned path and is what production code uses.

#### Toolbar control order

Toolbars are hand-rolled, so these left-to-right orders are the convention. Omit what doesn't
apply; never reshuffle what remains.

Widget selects (the `.toolbar` row in each `*View`):

```text
{toolbarPrefix} → RecipeSelect → KeyFilterSelect → QtyToggleSelect → DeltaToggleSelect
                → NormModeSelect → ColorModeSelect → (ad-hoc display toggles) → ml-auto group
```

Entity actions (detail-panel headers, editor action rows):

```text
New → Save → Star / Rating → Edit → Open page → Share → Load → Delete
```

Destructive last is the rule that matters. Delete is always the shared `DeleteAction`
(`_components/detail-panel.tsx`), which owns its `window.confirm` — don't hand-roll a trash button
or add a second confirmation.

#### Styling: `globals.css` carries the look, the `.tsx` carries the box

A class in `globals.css` describes what something looks like — color, border, radius, shadow,
typography. Size and position belong at the call site, where they vary per usage: `.action-button`
is the model, defining no padding at all.

Component classes live in `@layer components`, ordered below `utilities`, so a call-site utility
wins the tie; keep new ones there. The rules after the layer are unlayered only because they must
beat stylesheets no layer outranks: the `@import`ed ones, and `@tailwindcss/typography`, which
generates into `utilities`. An ordinary class out there silently beats its call site, which then
needs `!` to win back.

Layout may stay in a class when it _is_ the class — a cross-file invariant (`.table-pin-*`'s
z-order), a shared contract (`.toolbar`'s gap, `page-gutters`), a widget's geometry
(`.range-meter-*`), or an overridable shared default (`.header-button`'s `p-2`).

## Linting strictness

The Rust crate uses a very strict configuration: `clippy::all`, `clippy::pedantic`,
`clippy::nursery`, and `clippy::cargo` are all `warn`, plus selected `clippy::restrictions`
(`unwrap_used`, `dbg_macro`, `print_stdout`, `todo`, `unimplemented`). All public items must have
docs (`missing_docs = "warn"`, `rustdoc::all = "warn"`). `unsafe_code` is `warn`. Aim for zero
warnings; use of `#[allow(...)]` should be rare and justified.

ESLint on both packages runs with `--max-warnings=0`. Both it and Prettier
cover `src/` and `scripts/` in the app, and `src/ts/`, `benches/`, and `scripts/` in the crate,
where ESLint also covers `docs/generated/`, for the TypeScript `gen:constants` writes there.
