import { expect, test, type Page } from "@playwright/test";

import { RecipeID } from "@/__tests__/assets";
import { APP_CONTENT_ID } from "@/lib/app-shell";

import {
  getRecipeUpdateCheckElements,
  configureComponentsForRecipeUpdateCheck,
  expectRecipeElementsToHaveExpected,
  makePerRecipeQtyUpdatesExpectedValues,
  pasteRecipeAndWaitForUpdate,
  clearRecipeAndWaitForUpdate,
  navigateViaSidebar,
  selectIngredientByName,
  selectRecipeByName,
  showSidebarItems,
  PASTE_CHECK_DEFAULT_ING_IDX,
} from "@/__tests__/e2e/util";

import { formatByteSizeBenchmarkResultForUpload } from "@/__benches__/util";
import {
  allBenchmarkResultsForUpload,
  doBenchmarkMemoryMeasurements as doBenchmarkMemoryMeasurementsGeneric,
  getCollectedHeapSize,
  getUsedJSHeapSize,
} from "@/__benches__/e2e/util";

// No warmup here (unlike the timing benches): peak-heap noise is GC-timing jitter, which the median
// of 3 already absorbs, and a memory run is too expensive to spend one on what the median discards.
const COUNT_MEMORY_RUNS = 3;

const COUNT_OPERATION_LOOPS = 5; // Number of times to loop an operation sequence
const COUNT_QTY_UPDATES_PER_LOOP = 30; // Number of times to update ingredient quantity per loop

/**
 * Loops of typical operations run before the memory they leave held is measured: until the JS
 * engine has compiled and cached what they run, which takes about 7, its heap grows without a leak.
 */
const COUNT_LEAK_WARMUP_LOOPS = 8;

/** Loops in each run of the held memory bench, whose growth it averages per loop. */
const COUNT_LOOPS_PER_LEAK_RUN = 2;

/**
 * The recipes, then ingredients, a round trip selects in turn: two of each, so every visit swaps
 * the detail panel's content, whichever entry the page kept selected from the last.
 */
const ROUND_TRIP_RECIPES = ["Standard Base", "French Variation"];
const ROUND_TRIP_INGREDIENTS = ["Sucrose", "Whole Milk"];

/** The docs a round trip reads: a Markdown page, then a chapter of the Reference. */
const ROUND_TRIP_DOCS_PAGE = "/docs/overview";
const ROUND_TRIP_REFERENCE_CHAPTER = "/docs/reference/freezing-point-depression";

/**
 * The API docs' page a round trip opens, by the sidebar's API item, then the link it follows in
 * their frame, and the route the address bar follows the frame to.
 */
const ROUND_TRIP_API_DOCS_PAGE = "/rustdoc/sci_cream/index.html";
const ROUND_TRIP_API_DOCS_LINK = "recipe/index.html";
const ROUND_TRIP_API_DOCS_LINKED = "/rustdoc/sci_cream/recipe/index.html";

/**
 * Round trips made before the memory they leave held is measured. After these the heap still
 * grows about 100 KB a trip: mostly code the JS engine compiles, less with each trip, and the rest
 * the browser's own records of each navigation, such as its performance timeline entries.
 */
const COUNT_ROUND_TRIP_WARMUP = 10;

/** Round trips in each run of the held memory bench, whose growth it averages per trip. */
const COUNT_ROUND_TRIPS_PER_RUN = 4;

const RECIPE_IDS_TO_TEST = [RecipeID.Main, RecipeID.RefA, RecipeID.RefB];

const PER_RECIPE_QTY_UPDATES_EXPECTED_VALUES = makePerRecipeQtyUpdatesExpectedValues(
  COUNT_QTY_UPDATES_PER_LOOP,
  RECIPE_IDS_TO_TEST,
  PASTE_CHECK_DEFAULT_ING_IDX,
);

/**
 * Helper function to run memory usage benchmarks and collect results for upload
 *
 * It wraps the generic {@link doBenchmarkMemoryMeasurements} function, providing a fixed number of
 * runs, automatically formatting results for upload, and storing them in a shared array for output.
 */
function doBenchmarkMemoryMeasurements(
  name: string,
  run: () => Promise<number>,
  unit: "MB" | "KB" = "MB",
) {
  return doBenchmarkMemoryMeasurementsGeneric(COUNT_MEMORY_RUNS, name, run, 0, unit).then(
    (result) => {
      allBenchmarkResultsForUpload.push(formatByteSizeBenchmarkResultForUpload(result, unit));
      return result;
    },
  );
}

/**
 * One loop of typical operations in the calculator: paste each recipe, update an ingredient's
 * quantity in each, then clear them, calling `afterStep` at the start and after every step.
 */
async function doTypicalOperations(
  page: Page,
  browserName: string,
  afterStep: () => Promise<void> = async () => {},
) {
  await afterStep();

  for (const recipeId of RECIPE_IDS_TO_TEST) {
    await pasteRecipeAndWaitForUpdate(page, browserName, recipeId);
    await afterStep();
  }

  for (const recipeId of RECIPE_IDS_TO_TEST) {
    await configureComponentsForRecipeUpdateCheck(page, recipeId);

    for (const expected of PER_RECIPE_QTY_UPDATES_EXPECTED_VALUES.get(recipeId)!) {
      const elements = await getRecipeUpdateCheckElements(page, recipeId, expected.ingIdx);

      await elements.ingQtyInput.fill(expected.ingQty);
      await expectRecipeElementsToHaveExpected(elements, expected);

      await afterStep();
    }
  }

  for (const recipeId of RECIPE_IDS_TO_TEST) {
    await clearRecipeAndWaitForUpdate(page, recipeId);
    await afterStep();
  }
}

/** Select the entry named `name` on the page's search list, and wait for its detail panel. */
async function selectEntry(page: Page, name: string, select: typeof selectRecipeByName) {
  await select(page, name);
  const detail = page.locator(".search-detail-panel");
  await expect(detail.getByRole("heading", { name, exact: true })).toBeVisible();
}

/** Follow the link to `href` in the page, then move the mouse off it, clear of the sidebar. */
async function followLink(page: Page, href: string) {
  await page.locator(`#${APP_CONTENT_ID} a[href="${href}"]`).first().click();
  await page.waitForURL(`**${href}`);
  // Left over the docs' contents, beside the sidebar, the mouse would open its peek drawer
  const size = page.viewportSize();
  if (size) await page.mouse.move(size.width * 0.75, size.height / 2);
}

/** Scroll the page halfway down, then to its end, as a reader would. */
async function scrollThrough(page: Page) {
  for (const fraction of [0.5, 1]) {
    await page
      .locator(`#${APP_CONTENT_ID}`)
      .evaluate((pane, at) => pane.scrollTo(0, pane.scrollHeight * at), fraction);
    await page.waitForTimeout(150);
  }
}

/**
 * One round trip through the app's routes, by its sidebar, from the calculator back to it, using
 * each on the way: selecting recipes and ingredients, reading the docs, and following a link in
 * the API docs' frame. The blog has no published post to open, so its index is all a trip visits.
 *
 * Every move is a client-side navigation, whose URL Next changes as it commits the page, so a move
 * waits only for its URL. Waiting for `networkidle` would describe the document's first load, and
 * once the frame has loaded a page, Playwright never reaches it again for the page.
 */
async function doRoundTrip(page: Page) {
  await navigateViaSidebar(page, "/recipes");
  for (const name of ROUND_TRIP_RECIPES) await selectEntry(page, name, selectRecipeByName);

  await navigateViaSidebar(page, "/ingredients");
  for (const name of ROUND_TRIP_INGREDIENTS) await selectEntry(page, name, selectIngredientByName);

  await navigateViaSidebar(page, "/docs");
  await followLink(page, ROUND_TRIP_DOCS_PAGE);
  await scrollThrough(page);
  await followLink(page, "/docs/reference");
  await followLink(page, ROUND_TRIP_REFERENCE_CHAPTER);
  await scrollThrough(page);

  await navigateViaSidebar(page, ROUND_TRIP_API_DOCS_PAGE);

  // A link clicked before the frame's page loads is lost: see the fixme in `rustdoc.spec.ts`
  await page.waitForFunction(() => {
    const docs = document.querySelector<HTMLIFrameElement>('iframe[title="API documentation"]');
    const file = docs?.contentDocument;
    return file?.location.pathname.startsWith("/rustdoc-files/") && file.readyState === "complete";
  });

  const apiDocs = page.frameLocator('iframe[title="API documentation"]');
  await apiDocs.locator(`#main-content a[href="${ROUND_TRIP_API_DOCS_LINK}"]`).first().click();
  await page.waitForURL(`**${ROUND_TRIP_API_DOCS_LINKED}`);

  await navigateViaSidebar(page, "/blog");
  await navigateViaSidebar(page, "/calculator");
}

test("should measure peak memory usage during typical operations", async ({
  page,
  browserName,
}) => {
  test.setTimeout(8 * 60 * 1000);

  await doBenchmarkMemoryMeasurements("Peak memory usage during typical ops", async () => {
    await page.goto("/calculator");
    await page.waitForLoadState("networkidle");

    let maxUsage = 0;

    const refreshMaxUsage = async () => {
      maxUsage = Math.max(maxUsage, await getUsedJSHeapSize(page, browserName));
    };

    for (let i = 0; i < COUNT_OPERATION_LOOPS; i++) {
      await doTypicalOperations(page, browserName, refreshMaxUsage);
    }

    return maxUsage;
  });
});

test("should measure the memory each loop of typical operations leaves held", async ({
  page,
  browserName,
}) => {
  test.setTimeout(8 * 60 * 1000);

  await page.goto("/calculator");
  await page.waitForLoadState("networkidle");
  for (let i = 0; i < COUNT_LEAK_WARMUP_LOOPS; i++) {
    await doTypicalOperations(page, browserName);
  }

  // Each run carries on in the same page, so a leak adds up across them as it would in use
  await doBenchmarkMemoryMeasurements(
    "Memory held per loop of typical ops",
    async () => {
      const before = await getCollectedHeapSize(page);
      for (let i = 0; i < COUNT_LOOPS_PER_LEAK_RUN; i++) {
        await doTypicalOperations(page, browserName);
      }
      return ((await getCollectedHeapSize(page)) - before) / COUNT_LOOPS_PER_LEAK_RUN;
    },
    "KB",
  );
});

test("should measure the memory each round trip through the routes leaves held", async ({
  page,
}) => {
  test.setTimeout(8 * 60 * 1000);

  await page.goto("/calculator");
  await page.waitForLoadState("networkidle");
  await showSidebarItems(page);
  for (let i = 0; i < COUNT_ROUND_TRIP_WARMUP; i++) {
    await doRoundTrip(page);
  }

  // Each run carries on in the same page, so a leak adds up across them as it would in use
  await doBenchmarkMemoryMeasurements(
    "Memory held per round trip of routes",
    async () => {
      const before = await getCollectedHeapSize(page);
      for (let i = 0; i < COUNT_ROUND_TRIPS_PER_RUN; i++) {
        await doRoundTrip(page);
      }
      return ((await getCollectedHeapSize(page)) - before) / COUNT_ROUND_TRIPS_PER_RUN;
    },
    "KB",
  );
});
