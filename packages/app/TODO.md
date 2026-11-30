<!-- markdownlint-disable MD041 -->

## Next Release

- [ ] Composition values < 0.005 display `0` instead of empty. Look into where and how to handle.
- [ ] Look into whether setting targets from reference should also set zero targets for active keys.
- [ ] Add end-to-end tests for balancing functionality; check surfacing of balancing errors?
- [ ] Add a visual warning indicator for user-defined ingredients that shadow built-in ones.
- [ ] Add visual regression tests for dark mode; not everything, just routes & some key elements.
- [ ] Add visual tests for the save-recipe and save-as-new-version interfaces, inc. color changes,
      and for the dirty/saved status dots in `RecipeEditor` and `/make-recipe`.
- [ ] Add a leading emoji to some selects to make their purpose clearer; also add title/labels.
- [ ] `RecipeEditor` does not update the ingredient name/version if the original is deleted.
- [ ] Increase the height of comments in `/recipes`; it's difficult to edit in such a short slot.
- [ ] `ShareErrorNotice` and `BatchErrorNotice` are byte-identical but for their `data-testid`.
      Share one view-level notice element, distinct from the inline `ActionError`.
- [ ] Add `height` prop to `PropertiesTable` so that it can adapt the number of properties shown.
- [ ] Targets not selected for balancing in `Watchers` can show in `PropertiesChart`; investigate.
- [ ] In the `PropertiesChart` tooltip, move the numeric value to the left so it does not overflow.
- [ ] Make the reference and target ticks in `PropertiesBarChart` more visible. Also in watchers?
- [ ] Move the remaining inline icon `size={…}` literals (12, 13, 14 in `batch-builder`,
      `batch-checklist`, `list-detail-shell`, `watcher-issues`) into named `styles/sizes` constants.
- [ ] Make the mobile docs contents panel overlay the article rather than push it down: at scroll
      offset 0 anchoring is suppressed, so opening shifts the body down and closing snaps it back.
      `.doc-toc` is already sticky, so `absolute inset-x-0 top-full` below `md`, plus dismiss keys.
- [ ] Deleting the selected `/make-recipe` batch clears only `savedBatchId`, so the editor keeps
      the deleted batch's rows as an unbound draft; reset the selection to an empty one instead.
- [ ] Thin ring around the invalid evaporation input: `-outline-offset-2` insets its red outline.
- [ ] Make `RatingFilterSelect` narrower; its width follows the widest option label, `Good+`.
- [ ] The `/make-recipe` `Total (g)` column is `hidden sm:table-cell`, so it goes away on every
      viewport under 640px. Hide it when the table is actually short of space, not on width.
- [ ] Add visual regression tests for the chart tooltips; only their callbacks are unit-tested.
- [ ] Add visual regression coverage for the `/blog` index, the way `docs.spec.ts` covers `/docs`.
- [ ] Increase the navbar logo size; it is `HEADER_ICON_SIZE + 2`, so give it its own constant.
- [ ] Consider saving `CompKey` in `localStorage` by name, so that only renames, not reorderings,
      require a `SCI_CREAM_KEYS_VERSION` bump; alternatively, detect changes to the key enums.

## Up Next

- [ ] Make the batch page (`/make-recipe`) list+editor responsive: list beside the editor on
      desktop, a `Saved batches` / `Editor` toggle on mobile. Shared components, one render tree,
      CSS-driven so nothing remounts on resize; opening a batch on mobile switches to the editor.
- [ ] Add support for showing recipe diffs (ingredient, quantities) between versions of a recipe
      in `/recipes`. Comparing ingredient lines may be tricky, similar to a git diff.
- [ ] Add support for starring built-in recipes, stored per user. They are embedded crate data
      rather than `recipes` rows, so it needs a join table keyed by the entry id, not a column.
- [ ] Add a 'User Guide' navbar item to contain documentation about how to use the app.
- [ ] Add legal pages, a privacy policy and terms of use, and link them from the home page footer.
- [ ] Figure out how to show `sci-cream`'s beginner-friendly overview to new users of the app.
- [ ] Add scoopability and FPD properties component with visuals.
- [ ] Add Nutrition Facts Table component.
- [ ] There are some `react-grid-layout` layout shifts on page refresh; it's worse on mobile.
- [ ] Add tests to verify `/recipes` & `/ingredients`' handling of slow fetches of user content.
- [ ] Consider adding e2e benches for `/recipes` & `/ingredients`, inc. web vitals, first-load, etc.
- [ ] On mobile, change ingredients comp table height to fit, with max, and move comments below it.
- [ ] Double check the calculator mobile layouts, `FpdGraphPanel` looks too tall on Pixel 8 Pro.
- [ ] Look into how layouts make tables too narrow or too wide, and consider setting maximum table
      widths so that they don't look too wide on some layouts; may look bad in narrow scrollable?
- [ ] In `/ingredients`, the composition table does not have a bottom border; shows when scroll.
- [ ] There is a weird horizontal line in `/ingredient-search-detail-panel-visual-linux.png`
- [ ] Some layouts cause some toolbars to overflow. See if the look of overflowing can be improved.
- [ ] Investigate the use of a settings popover to declutter the toolbars with multiple selects.
- [ ] Make the 'information' icon show in visual regression tests for toolbar space constraints.
- [ ] Explore decoupling balancing from the synchronous re-validation it triggers: each balance
      cycle waits for the solve and a costlier re-validation before the UI updates. Defer it?
- [ ] Pin third-party GitHub Actions to commit SHAs, with a grouped monthly `dependabot.yml`, before
      the `production` secrets go live — `codecov-action@v6` already resolves to v7.0.0, tag moved.
- [ ] Lint the shell scripts with `shellcheck`, as a `lint:sh` script and a CI job beside
      `lint:sql`; they drop and recreate databases now, so its `set -e` and quoting checks pay off.
- [ ] `pnpm test:e2e` run directly fails ~4 comment tests: without `CI=true` its five projects run
      in parallel, posting as one user until they trip the rate limit. Seed a user per project.
- [ ] Review the implicit memoization contract `entity-search` imposes: its results `useMemo` lists
      the `matchesQuery` / `matchesFilters` props, so a fresh callback re-filters the whole pool
      every render. Document it on the props, or restructure so identity stops mattering.
- [ ] Explore enabling React Compiler (`reactCompiler: true` in `next.config.ts`): memoizing from
      the graph it infers would subsume every `useCallback` still load-bearing today — `refresh` in
      `comment-thread` / `report-queue`, `refreshUser*`, `matchesFilters`. Check the build cost.
- [ ] Vendor self-subsetted fonts instead of whole families: `@fontsource/noto-emoji` pulls ~117KB
      to draw three rating glyphs that a 3-glyph cut does in 2.3KB, and Geist ships 728 and 889
      codepoints for Latin text. One subsetting step for all; vendored bytes pin snapshot glyphs.
- [ ] Add the author's custom key selection to the recipe-share payload, as an optional field.
- [ ] Add a recipe summary panel showing only the key properties, simpler than `PropertiesTable`.
- [ ] Share built-in recipes with a link naming them, not one encoding them into the URL fragment.
- [ ] Copy a recipe from a `/make-recipe` batch, or load it into a calculator slot (`LoadAction`).
- [ ] Check off a whole `/make-recipe` row at once, from the ingredient name or its total cell.
- [ ] Carry evaporation into `/make-recipe`: `BatchRecipe.rows` holds names and grams only, so a
      slot's evaporation reaches neither the weighing checklist nor `BatchPayloadRecipe`.
- [ ] `readCalculatorSources` drops the slot's `savedRef`, so a batch built from a calculator slot
      shows no version. Carry it through when the slot is bound to a saved version.
- [ ] Allow short per-recipe notes in a batch; `Batch.notes` covers the whole procedure.
- [ ] Add more color to the interface, particularly the action buttons, favourite, rating badges.
- [ ] Add support for different units of measurement (weight, energy, temperature) at the UI level.
- [ ] Make a grouped `GroupBy` the default; it starts `Ungrouped` to match the first server render.
- [ ] Add a way to resize a recipe without re-balancing it, probably beside `WatchersView`'s
      total-amount input: scale every ingredient row to the new total rather than solving.
- [ ] Pin a clapping-hands glyph the way `DELTA_GLYPH` is pinned and use it for `Rating.Great` in
      place of lucide's `Trophy`; U+1F44F extends the existing `U+1f44d-1f44e` face range.
- [ ] Hide the ratings filter in `/recipes` until the user has at least one rated version.

## Backlog

- [ ] Give make-recipe a single total-amount input that rescales every recipe to hit total amount.
- [ ] Implement scroll restoration, so that pages return to the last point when navigating back.
- [ ] Look into usability on vertical mobile screens; the shrinking sidebar may not be enough.
- [ ] Make navbar width adjustments more maintainable in `navbar.tsx`. At the moment there are a
      bunch of widths and margins that need to be adjusted, with various runtime conditions.
- [ ] Look into implementing a JS-side ingredient cache so that `Ingredient` WASM objects are only
      created once, then any lookups return JS light clones, which should reduce `.free()` issues.
- [ ] There are many jarring flashes on first page load (some layout changes, a flash of
      invalid-ingredient-name red before loading, etc.), so consider adding a loading screen to
      allow all those things to settle before displaying the main page (see how Monarch does it).
- [ ] Look into Next.js's system for displaying component placeholders to avoid layout changes.
- [ ] Add test to check that `PropertiesTable` has no vertical scroll with default layout/filters.
- [ ] When there are too many properties to show in `PropertiesBarChart`, it kind of silently crops
      the properties being displayed. Look into a way to either indicate the cropping, or add
      support for a horizontal scrollbar as an indicator of when `PropertiesBarChart` overflows.
- [ ] Use new [pnpm/action-setup](https://github.com/pnpm/action-setup) `cache: true` option once
      it's released. See: <https://github.com/pnpm/action-setup/issues/201>
- [ ] There are various calls to `comp_key_as_med_str` and `prop_key_as_med_str` that are also
      JS <-> WASM. These might also benefit from doing a single WASM -> JS call to get a map, then
      subsequent lookups during component render are done within the JS side.
- [ ] Investigate possible performance impact of `composition.get` and `mix_properties.get` calls
      in `CompositionBreakdown` and `PropertiesTable`; there may be a lot of them, which
      could be slow given that they are JS <-> WASM calls. Perhaps doing a single call to get a full
      map once and then doing `.get` calls on the JS side may be more performant.
- [ ] Properly solve the `sslmode=no-verify` issue with `POSTGRES_URL`, see `db/util/getDatabaseUrl`
- [ ] Investigate web workers and Progressive Web Apps (PWA) and their applicability to this app.
- [ ] Add support for ingredient inventory and cost functionality; maybe affects balancing?
- [ ] Consider whether to add support to `CompositionBreakdown` to show deltas between recipes.
- [ ] Investigate methods for performance analysis, including Chrome DevTools Protocol (CDP),
      playwright-performance, etc. Look into generating flamegraphs.
- [ ] Add and/or verify support for C/C++ interoperability with FFI; look into `cxx` crate.
- [ ] Look into `SharedArrayBuffer` to improve JS <-> WASM interoperability performance.
- [ ] Investigate alternatives to custom impl for bundle size benchmarks, e.g. npm `bundlewatch`.
- [ ] Add a "Tools" navbar item with tools like sweeteners lookup, ingredient replacement, etc.
- [ ] Add functionality for user-defined ingredients. This may be tricky with recipe share links.
- [ ] Add support for sharing of user-defined ingredients, similarly to sharing of recipes.
- [ ] Stop `users.name` falling back to the email address: `lib/auth.ts` inserts OAuth users as
      `{ name: user.name ?? user.email }`, and comment threads render that publicly as the byline.
      Add a user-chosen display name, resolved for every payload by one `displayNameFor(user)`.
- [ ] Normalize `users.email` at its four lookup sites (credentials, OAuth linking, signup,
      `requireUser`); nothing lowercases or trims it, so casing alone splits one user in two.
- [ ] Unify date handling: `batches.date` is `text` `YYYY-MM-DD` while nine `timestamp` columns
      carry no zone, and three sites convert differently (UTC midnight in `batch/share.ts`, local
      today in `batch/batch.ts`, `Z` in `comments/comments.ts`). Centralize and format via `Intl`.
- [ ] Find a proper fix for the placeholder `POSTGRES_URL` in the `bundle_benchmark` workflow.
- [ ] Refine performance benchmarks; some of them may not be measuring what they claim to measure.
- [ ] Figure out how to do visual regression tests of animations, e.g. navbar expand/collapse.
- [ ] Look for opportunities to optimize bundle size, particularly in `/ingredients` and `/recipes`.
- [ ] Self-hosted Geist variable woff2 ships full Unicode coverage (~138 KB vs ~51 KB latin-only).
      Consider subsetting to latin + U+2206 (the `∆` glyph) to reclaim ~86 KB of font payload.
- [ ] Add an app "tour" to show users the main components of the app, where to go for docs, etc.
- [ ] Add feature to show different ranges around serving temp in `FpdGraph`, like a 'zoom'.
- [ ] Explore options for a UI system to communicate errors/notification; popups, text bar?
- [ ] Explore undo/redo system - necessary now that automatic balancing has been enabled.
- [ ] Add support for user configurations, e.g. to control units, beta features, dev features, etc.
- [ ] Look into possible optimizations for the many `PropKey` accesses; `getMixProperty` is slow.
- [ ] Investigate why updating pnpm dependencies in 275a906 degraded the performance of `is*Key`.
      275a906: Update /sci-cream & /app pnpm deps to latest
- [ ] Review the sign-in classes in `globals.css`, used in `/signin/page.tsx` and `/signup/page.tsx`
- [ ] `BatchBuilder` assumes `batch.recipes[i]` pairs with `selection.items[i]`: the JSX maps the
      batch while `removeAt`/`colorAt`/`versionAt` index the selection. Nothing enforces it beyond
      `makeBatchFromSelection` mapping 1:1; look into pairing them explicitly via row view-models.
- [ ] Untangle the overlapping batch shapes: `AddableRecipe`, `RecipeSnapshot`, `VersionChoice`,
      `BatchSelection`, `BatchRecipe`, and `SavedBatchJson` all describe a recipe in a batch, and
      `lib/batch/builder` converts between them in every direction. Versions are split the same way.
- [ ] Remove the Firefox `test.fixme` in `recipe-share.spec.ts` once Playwright can query a frame
      Firefox blocks by `frame-ancestors`; with 1.65.1 the query hangs instead of counting 0.

## Completed

- [x] Add a home page with a quick intro and overview, pointing to user guide, docs, etc.
- [x] Migrate every action in `lib/data/` off its `userEmail` argument onto `requireUser()` from
      `lib/data/session.ts` — a caller-supplied email is a claim the client makes about itself, so
      today any user can read or modify another's recipes, ingredients, and batches.
- [x] Look into whether `users.email` should be encrypted or hashed; it is plaintext under a unique
      index, and `lib/data/` looks users up by the value, so any scheme has to stay deterministic.
- [x] Cross out a recipe's `/make-recipe` column header once every cell in that column is checked.
- [x] The mobile sidebar tests click and shoot through the drawer's 200ms width transition:
      `rail sidebar` loses the pin click ~1/10, `expanded sidebar` captures greyscale text
      antialiasing. Wait for the settled width (216px peeked, 56px rail) between clicks and shots.
- [x] Lower `expect.toHaveScreenshot.threshold` in `playwright.config.ts` to ~0.1, then re-check
      every snapshot: the default 0.2 compares by YIQ distance against `35215 * threshold²`, so
      recoloring the focus ring blue-500 → blue-400 scored 572 against 1408 and slipped through.
- [x] `.boxed-input`'s `my-1` is unlayered, so utility overrides (`my-0`) silently no-op. Move
      custom cls into `@layer components`, drop dead `my-0`s and the `my-0!` hack in `recipe.tsx`.
- [x] Change `captureFullContent` to take a `Locator` rather than a testid string, then drop the
      now-redundant `data-testid="app-content"`; `#app-content` carries the docs scroll-padding
      rule, and the other shell landmarks (`#sidebar`, `#header`) are located by id alone.
- [x] Seed a moderator-removed comment so `[removed]` gets visual coverage; it has unit tests only.
      Adding one changes the blog thread snapshots, so it needs a baseline update in the same pass.
- [x] Have a moderator's delete resolve the open reports on that comment: `deleteComment` never
      touches `comment_reports`, so the queue keeps listing a comment it has already blanked, with
      `[removed]` where the body was. Resolve in the same transaction as the tombstone.
- [x] Add support for comments in blog posts, maybe also in documentation posts.
- [x] Split `data.test.ts` by domain to match `lib/data/`; at ~1000 lines it still mixes users,
      ingredients, recipes, and batches. The `db_migration` job in `app.yml` names the file
      literally, so that path becomes a directory or glob.
- [x] Add a recipe version quality signal and/or favorites; one/two thumbs up, thumb down, star?
- [x] Add a reset option to the key selection when `KeySelect.Custom`, to reset to default custom.
- [x] Trigger `Deploy` from `workflow_run` on App CI rather than `push`, so `verify` stops holding a
      runner idle for the ~15 min it takes App CI to finish. Needs `event.workflow_run.head_sha`
      threaded through the checkout and the CI lookup, as `github.sha` is then the branch head.
- [x] Finish the deploy-from-CI cutover in two stages, so a bad config can't leave the app unable to
      ship. Dispatch `Deploy` with `target: preview` to prove the WASM build reproduces on a runner;
      then add `vercel.json` `{ "git": { "deploymentEnabled": { "main": false } } }` and production.
- [x] Look into setting up and how to do database migrations for the production database.
- [x] First real migration: rework `batch_recipes` provenance keying — drop the unused
      `recipe_versions.id` surrogate, or switch to a single `version_id` FK. Needs a backfill and
      column drops (unsafe via `push`), so do it as the first `drizzle-kit generate`/`migrate`.
- [x] Investigate relative delta behavior in `Watchers`, they seem to not be changing gradually.
- [x] `autoLink` has a bug where it includes closing `),` in the produced links; fix or replace.
- [x] Invalid ingredient names are not saved when saving a recipe. They should be, so need a fix.
- [x] Add support for `RecipeEditor` and `CompositionBreakdown` to render the maximum of the number
      of rows needed to fill the current height, and the current number of filled in rows + 1.
- [x] Add support for `RecipeEditor` to display fewer lines than the internal fixed number of lines,
      and to dynamically adjust the number based on the panel size, only showing a scrollbar if the
      any filled lines would be hidden. This may cause issues with `CompositionBreakdown`, which
      currently relies on a fixed number of rows, and won't be easy to make vertically scrollable.
- [x] Add automatic links to specs, docs, etc. in `/ingredients`, based on the loaded spec.
- [x] Add richer syntax highlighting of JSON ingredient specs in `/ingredients` details panel.
- [x] Add support for markdown with a preview tab in comments for `/recipes` and `/ingredients`.
- [x] Try to make the `RecipeEditor` toolbar fit in one row in large mobile portrait layouts.
- [x] Add support for semver-like versions in `/recipes`, e.g. 3.1, 3-a, etc. Should be opt-in.
- [x] Add support for storing experiments: a set of recipes made on a given date, with procedure
      notes. `/make-recipe` already builds the shape (`Batch`); blocked on the DB migration item.
- [x] Add support for storing evaporation in the database; saved recipes currently don't support it.
- [x] Add a way to edit saved recipe version labels; should be easier now that there is more space.
- [x] Should `group-by.tsx`, `session-resources.tsx`, and other `*.tsx` go in `app`, not `lib`?
- [x] Sort out `iconSize`/`buttonClassName` defaults on the share actions: no production call site
      uses them. Make the defaults the common case, or drop them and require both at call sites.
- [x] Let make-recipe badge colors match physical containers. The color is data, not styling: it
      rides in the link, per batch. Costs a payload version bump; white/black need solid fills.
- [x] Add shareable make-recipe link, to click off ingredients that have been measured out for one
      or more recipes. Each recipe should be letter and color coded.
- [x] Write a design doc for recipe share links (openable by anyone, embeddable); cover URL
      encoding and user-defined ingredients. Implementation is tracked in Up Next.
- [x] Add recipe share functionality. Should be a link that anyone can open, and that can be
      embedded into other websites. How to handle user-defined ingredients?
- [x] Recipe validation errors/warnings do not show unless a recipe has some non-zero qty value.
- [x] "Serving Temp." in `Watchers` sometimes shows a target, but it's not balanceable. Needs fix?
- [x] Make it so that only ingredient quantity - not names - updates un-toggle auto-balancing.
- [x] Pasting a recipe from clipboard clears the name and DB reference; it probably shouldn't.
- [x] The All/Built-In/Saved selectors in `/ingredients` and `/recipes` are not persisted to local.
- [x] Recipe versions are ordered in chronological order;should be in reverse chronological order.
- [x] Explore a rapid target-update bench with auto-balance on for solve-under-load throughput.
      Validation is costlier than the solve, so check for queuing/lag when solves outpace it.
- [x] Add water-based gating of the evaporation input, and properly handle sci-cream evap errors.
- [x] Changing color theme does not update the charts until something triggers a re-render. This
      bug was previously fixed and has re-surfaced, so make sure to implement a test to check it.
- [x] `WatcherCard` needs to display a color based on position with an acceptable property range,
      and based on proximity to the balancing target. Figure out how to handle overlapping concerns.
- [x] Add support for coloring bars and watchers based on a value's proximity to the current target.
- [x] When a recipe is deleted, the UI does not update, it still showed the deleted recipe.
- [x] Fix issue where version lists in `RecipeSearch` do not visually update when one is deleted.
- [x] The delete recipe version button moves around with the version name length, which is jarring.
- [x] Add support for displaying balancing targets in `PropertiesBarChart`; lift targets state up
      to the calculator page, threaded like the auto-balance state (no React context).
- [x] Add button in `WatchersView` for clearing all targets, and maybe also for each watcher card?
- [x] Add a button to set current recipe values as its balancing target; useful for small changes.
- [x] Add toggle buttons for enabling/disabling the range bar, target, and ref values in watchers.
- [x] When toolbars overflow, the vertical spacing between items doesn't look right, needs fixing.
- [x] Look into single `props` argument or spread out arguments for Next.js components.
- [x] Add a lock-auto-balancing toggle to automatically balance a recipe whenever any target change
      is made, since balancing is fast to run. It button should untoggle if recipe changes are made.
- [x] Explore adding support for a total mix amount input/slider and balancing target.
- [x] Add support for `PropertiesChart` to auto-rotate orientation based on the pane aspect ratio.
- [x] Fix typo in welcome blog post, "you will **find** areas where it goes well beyond...".
- [x] In `/recipes`, when `KeyFilterSelect` is `Active/All`, there is a quick flicker when switch.
- [x] Add some checkmark-style visual feedback if a balance operation meets target within tolerance.
- [x] Add support for row highlighting on hover to all table components, e.g. `PropertiesTable`.
- [x] Add some visual feedback for when a recipe matches targets within a given precision.
- [x] In `MixPropertiesGrid`, make it so that, if there is a horizontal scroll, the left-most column
      (property headers) does not scroll with the rest of the content.
- [x] `WatcherCard`, and eventually `PropertiesView`, show deltas between reference and current, and
      to balancing targets. These could be absolute (qty or %), or a relative %; how to handle this?
- [x] Add support for `MixPropertiesGrid` to show deltas between the main recipe and the references.
- [x] `FpdKey`s don't support balancing, so they should not have a target, but should be watchable.
- [x] In `/recipes`, there is a fetch for user ingredients every time a recipe is selected.
- [x] When a user is logged in and has user-defined there are "ingredient name not unique" errors.
      This should be handled gracefully, overriding and showing a warning that it shadows built-in.
- [x] Add support for every instance of `KeySelect` to independently store custom keys in local.
- [x] `/calculator` layout persistence reset when navigating from `/recipes`; not when reloading.
- [x] Add visual regression tests for the priority toggle in watchers cards, in all priority states.
- [x] Add a visual regression test for the custom filter settings button and checkbox menu.
- [x] Remove the '"comments": "..."' placeholder in `/ingredients`, just remove the field.
- [x] Closing a `WatcherCard` when on `Auto` doesn't do anything; this needs a fix.
- [x] Add a button to set all currently selected watcher targets from a reference recipe.
- [x] Add a `Balance` button to `WatchersPanel`, with some indicator that is a beta feature.
- [x] Add `Watchers` component where users can select what properties to watch. It should probably
      support displaying deltas between the main and reference recipes, and target min-max ranges.
- [x] Fix the `WatcherCard` diff calculation, it should be main's delta compared to references.
- [x] When a ref property is zero, `WatcherCard` shows A/B with nothing next to it, needs fix.
- [x] Add support for recipe versions, with appropriate UI support and grouping in `RecipeSearch`.
- [x] Add functionality to store component layout so that it is remembered across page reloads. The
      store should start seeded with a default for each resolution, and store any user modification.
- [x] Check how vertical spacing looks like on 1080p/2160p screens; look into dynamic vertical?
- [x] Add recipe save functionality, with support for editable comments/notes.
- [x] Pasting the strawberry sorbet recipe, fixing 'Strawberry [Brix 9]' to remove ' [Brix 9]', then
      pasting a different recipe causes a 'null pointer passed to rust' error; still unclear why.
- [x] Add a navbar item with general ice cream science knowledge, likely referencing `sci-cream`.
- [x] Add a navbar item for a blog-style thing where I can include information from personal
      experience, which would not be appropriate for `sci-cream`. Look into using markdown.
- [x] Document all items in `app`, look for a `missing_docs` equivalent lint.
- [x] In Dark mode, there is a quick flash of white when opening select dropdowns.
- [x] When in Dark mode, if the page is refreshed, it momentarily flashes a Light theme before the
      Dark theme is applied. This can be solved with a blocking script in `layout.tsx` manually
      reading the theme from storage and applying it, but I would rather not do that, looks messy.
      There is also a flash of white when going to the sign-in page when in Dark mode.
- [x] Once user-defined ingredients are supported, use embedded data for the main ingredients set.
- [x] Once embedded data is used for the main ingredient set, re-work `data.ts` to only support
      requesting user-defined ingredients for a user, and implement unit tests for this.
- [x] Add Account and login functionality.
- [x] When expanding the navbar there is a quick flicker of the items; not there when collapsing.
- [x] On a 1440p screen there is vertical scrolling when chrome is showing a bookmarks bar.
- [x] Add tests for all components and utilities in `packages/app`.
- [x] Look into a utility for doing app releases, possibly a simple script to replicate `cargo-rel`.
- [x] Exclude `__tests__` from code coverage reports.
- [x] Add `CHANGELOG.md` for first release, with '# Added' items of all current features.
- [x] Once `0.0.1` is released, look into hosting the app live.
- [x] Integrate Vercel Web Analytics `@vercel/analytics` and Speed Insights `@vercel/speed-insights`
- [x] Use error bars in `MixPropertiesChart` to show typical valid ranges for some properties.
- [x] Add snapshot tests to visually verify that there are no layout changes across viewports.
- [x] The color gradient in `FpdGraph` is only working with `dev:webpack`, not turbopack or build.
- [x] Semver permitted upgrades of `react-grid-layout` (`2.1.0 -> 2.2.2`) and `react-resizable`
      (`3.0.5 -> 3.1.0`) are producing an error (below). For now, remove the caret `^` in
      package.json to force the specific known working versions, but need further investigation.
      `Error occurred prerendering page "/" ... TypeError: b.props.children is not iterable`
- [x] In `IngredientCompositionGrid` make it so that, if there is a horizontal scroll, the left-most
      column (ingredient names and quantities) does not scroll with the rest of the content.
- [x] In `RecipeContext.ingredientCache` we cache `IngredientTransfer` and convert to `Ingredient`
      every time via `into_ingredient_from_spec_js`, instead of caching the `Ingredient` itself.
      This is trivial to change, but I'm purposely leaving it like this until some benchmarking
      capabilities are implemented, since this change is a good candidate to study the effect it has
      on performance.
- [x] Once supported, benchmark the performance impact of pre-fetching all ingredient specs on
      mount, compared to individually fetching specs when requested.
- [x] Add left columns to `IngredientCompositionGrid` to show the ingredient names and quantities,
      so that it can be positioned anywhere and does not have to be besides `RecipeGrid`.
- [x] Add support for for `IngredientCompositionGrid` to show the compositions of reference recipes.
- [x] Save recipes in local storage so that they are not lost when the page is refreshed.
- [x] Looking to making reusable GitHub Workflows for common setup to simplify the CI workflows.
- [x] Figure out how to re-design `Recipe` and `RecipeContext` to avoid having to copy WASM objects
      every time we need to compute the properties of a recipe. This should probably be done after
      benchmark support is available, so that performance impact can guide the design.
- [x] When making changes to either the main recipe or reference recipes, the FPD graph for the
      reference recipes jumps around. Only the reference ones, the main one only moves as modified.
- [x] When making a lot of fast changes to a recipe, e.g. by repeatedly clicking the quantity arrow
      very quickly, the UI can become a bit unresponsive for a few seconds. This much easier to
      reproduce if a log is added to `updateRecipe` in `recipe.tsx`.
- [x] Investigate the stability issues when making many rapid ingredient quantity updates.
- [x] The horizontal scroll bar detection in `MixPropertiesGrid` does not always get refreshed with
      all interactions that can affect it, e.g. when resizing the react-grid-layout component.
- [x] Add `draggableHandle` to all the react-grid-layout components so that they only activate a
      drag when intended, otherwise every action activates a drag, which can cause annoying
      accidental drags, and also has problems with the red background showing all the time.
- [x] Use icons instead of text for the Copy/Paste/... buttons, to save space and make it prettier.
