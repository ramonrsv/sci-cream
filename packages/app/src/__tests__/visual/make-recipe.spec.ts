import { test, expect, type Page } from "@playwright/test";

import type { Batch } from "@/lib/batch/batch";
import type { RecipeStore } from "@/lib/recipe/recipe";
import { incompressibleText } from "@/__tests__/assets";
import {
  addRecipeToBatch,
  clearFocusAndHover,
  goToPageAndWaitFor,
  loginAsTestUserWithCredentials,
  parkCursor,
  showBatchEditor,
  showBatchTab,
} from "@/__tests__/e2e/util";
import { TEST_USER_B } from "@/__tests__/seed-assets";
import { setViewportHeightForAllAppContentScreenshot } from "@/__tests__/visual/util";
import {
  VIEWPORT_MOBILE_LARGE_PORTRAIT,
  VIEWPORT_MOBILE_SMALL_PORTRAIT,
  VIEWPORT_TABLET_PORTRAIT,
} from "@/__tests__/visual/assets";
import { MAX_BATCH_ENCODED_CHARS, encodeBatchPayload, makeBatchPayload } from "@/lib/batch/share";
import { BatchTab } from "@/lib/batch/tab";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import { CategoryColor } from "@/lib/styles/colors";

/** The ingredient column's dense-tier cap (`max-w-52`), in px: what three or four recipes leave. */
const INGREDIENT_COLUMN_MAX_PX = 208;

/**
 * Where the checklist fits without a sideways scroll, per phone and recipe count. The density
 * tiers in `densityFor` are sized against the small phone, so it is the row that constrains them.
 */
const FIT_MATRIX = [
  { ...VIEWPORT_MOBILE_SMALL_PORTRAIT, fitsUpTo: 3 },
  { ...VIEWPORT_MOBILE_LARGE_PORTRAIT, fitsUpTo: 4 },
];

/** The handheld layouts a recipient is most likely weighing from. */
const PORTRAIT_VIEWPORTS = [
  VIEWPORT_MOBILE_SMALL_PORTRAIT,
  VIEWPORT_MOBILE_LARGE_PORTRAIT,
  VIEWPORT_TABLET_PORTRAIT,
];

/** Owner mode dates the batch today, which would rebase every snapshot daily. */
const FIXED_DATE = "2026-07-18";

/** Two recipes sharing "Sucrose", so a merged row and single-recipe rows both appear. */
const SLOTS = [
  { name: "Strawberry Sorbet", serializedRows: "Strawberry\t300\nSucrose\t100\nWater\t250" },
  { name: "Vanilla Base", serializedRows: "Whole Milk\t500\nSucrose\t120\n35% Cream\t150" },
  { name: "", serializedRows: "" },
];

/** Notes short enough for a line, in the editor and in a shared batch. */
const BATCH_NOTES = "Age 12 h at 4 °C, then churn cold.";

/** Seed the calculator slots so owner mode has recipes to offer. */
async function seedSlots(page: Page, slots: RecipeStore[]) {
  await page.addInitScript(
    ([key, stores]) => {
      window.localStorage.setItem(key as string, JSON.stringify(stores));
    },
    [STORAGE_KEYS.recipeStores, slots],
  );
}

/** Open owner mode with the slots seeded and the date pinned. */
async function openOwnerPage(
  page: Page,
  { recipes = 0, slots = SLOTS }: { recipes?: number; slots?: RecipeStore[] } = {},
) {
  await seedSlots(page, slots);
  await goToPageAndWaitFor(page, "/make-recipe");
  await expect(page.getByTestId("make-recipe-view")).toBeVisible();

  await showBatchEditor(page);
  await page.getByTestId("batch-date").fill(FIXED_DATE);
  for (let slot = 0; slot < recipes; slot++) {
    await addRecipeToBatch(page, `slot:${String(slot)}`);
  }
  if (recipes > 0) await expect(page.getByTestId("batch-checklist")).toBeVisible();
}

/** A shared batch with a title and notes, so link mode's legend and notes both render. */
const SHARED_BATCH: Batch = {
  title: "Friday test batch",
  date: FIXED_DATE,
  notes: BATCH_NOTES,
  recipes: [
    {
      name: "Strawberry Sorbet",
      rows: [
        ["Strawberry", 300],
        ["Sucrose", 100],
      ],
    },
    {
      name: "Vanilla Base",
      rows: [
        ["Whole Milk", 500],
        ["Sucrose", 120],
      ],
    },
  ],
};

/**
 * Four recipes sharing a pantry, so rows span every column count from one to four.
 * Only a link reaches this width: the calculator has `MAX_RECIPES` slots.
 *
 * The pistachio paste is named long enough to pin the ingredient column to its `max-w-56` cap,
 * and every recipe carries a four-character amount, so each column sits at the width the handheld
 * layouts are tuned against. Relax either and the tight case quietly stops being tested.
 */
const SHARED_BATCH_WIDE: Batch = {
  title: "Four-way tasting batch",
  date: FIXED_DATE,
  recipes: [
    {
      name: "Strawberry Sorbet",
      rows: [
        ["Strawberry", 300],
        ["Sucrose", 97.5],
        ["Water", 250],
      ],
    },
    {
      name: "Vanilla Base",
      rows: [
        ["Whole Milk", 500],
        ["Sucrose", 82.5],
        ["35% Cream", 150],
      ],
    },
    {
      name: "Chocolate Base",
      rows: [
        ["Whole Milk", 400],
        ["Sucrose", 87.5],
        ["Cocoa Powder", 60],
      ],
    },
    {
      name: "Pistachio Base",
      rows: [
        ["Whole Milk", 450],
        ["Sucrose", 110],
        ["35% Cream", 100],
        ["Shoei Sicilian Pistachio Paste, unsalted", 82.5],
      ],
    },
  ],
};

/**
 * The same four recipes wearing picked container colors, including the achromatic pair. Those two
 * are painted solid rather than tinted, so they are the only colors with their own rendering path.
 */
const SHARED_BATCH_COLORED: Batch = {
  ...SHARED_BATCH_WIDE,
  recipes: [
    { ...SHARED_BATCH_WIDE.recipes[0], color: CategoryColor.White },
    { ...SHARED_BATCH_WIDE.recipes[1], color: CategoryColor.Black },
    { ...SHARED_BATCH_WIDE.recipes[2], color: CategoryColor.Purple },
    SHARED_BATCH_WIDE.recipes[3],
  ],
};

/**
 * Five recipes: more than any phone can show at once, so the checklist scrolls. The batch that
 * shows whether the dense tier leaves a useful number of recipes on screen while scrolling.
 */
const SHARED_BATCH_SCROLLING: Batch = {
  ...SHARED_BATCH_WIDE,
  title: "Five-way tasting batch",
  recipes: [
    ...SHARED_BATCH_WIDE.recipes,
    {
      name: "Coffee Base",
      rows: [
        ["Whole Milk", 425],
        ["Sucrose", 92.5],
        ["Espresso", 45],
      ],
    },
  ],
};

/** Open a batch through a real share link, as a recipient would. */
async function goToSharedLink(page: Page, batch: Batch = SHARED_BATCH) {
  const encoded = await encodeBatchPayload(makeBatchPayload(batch));
  await goToPageAndWaitFor(page, `/make-recipe#${encoded}`);
  await expect(page.getByTestId("batch-checklist")).toBeVisible();
}

/** Weigh off a cell of each solid fill and one tint, leaving Sucrose short of dimming its row. */
async function weighOffColoredCells(page: Page) {
  await page.getByTestId("checklist-cell-0-Sucrose").click();
  await page.getByTestId("checklist-cell-1-Sucrose").click();
  await page.getByTestId("checklist-cell-2-Whole Milk").click();

  // Assert the clicks landed, or a miss would quietly bake an unchecked page into the snapshot.
  await expect(page.getByTestId("batch-progress")).toContainText("3 of 13 weighed");
}

/** Weigh off every amount of the two solid-filled recipes, so both their badges read done. */
async function weighOffSolidRecipes(page: Page) {
  const cells: [number, string][] = [
    [0, "Strawberry"],
    [0, "Sucrose"],
    [0, "Water"],
    [1, "Whole Milk"],
    [1, "Sucrose"],
    [1, "35% Cream"],
  ];
  for (const [index, name] of cells) {
    await page.getByTestId(`checklist-cell-${String(index)}-${name}`).click();
  }

  await expect(page.getByTestId("batch-progress")).toContainText("6 of 13 weighed");
}

/** Screenshot the whole checklist page, grown to fit its content. */
async function shootPage(page: Page, name: string) {
  // Park the cursor off the checklist, or it hover-tints whichever cell sits beneath it, and drop
  // the focus a filled date or the Add recipe button keeps once its picker closes.
  await clearFocusAndHover(page);
  await setViewportHeightForAllAppContentScreenshot(page);
  await expect.soft(page.getByTestId("make-recipe-view")).toHaveScreenshot(name);
}

/** Screenshot just the batch editor (the detail panel), as it sits in a real viewport. */
async function shootEditor(page: Page, name: string) {
  await clearFocusAndHover(page);
  await expect.soft(page.getByTestId("batch-editor")).toHaveScreenshot(name);
}

/** Width the checklist scrolls over. `scrollWidth` floors at `clientWidth`, so a fit reads 0. */
async function checklistOverflow(page: Page): Promise<number> {
  const scroller = page.getByTestId("checklist-scroll");
  return scroller.evaluate((el) => el.scrollWidth - el.clientWidth);
}

/** Assert no sideways scroll. */
async function expectNoHorizontalOverflow(page: Page) {
  expect(await checklistOverflow(page)).toBe(0);
}

/** A batch of `count` recipes at the tight case: a name past the cap, four-character amounts. */
function batchOfWidth(count: number): Batch {
  return {
    title: "Fit matrix",
    date: FIXED_DATE,
    recipes: Array.from({ length: count }, (_, index) => ({
      name: `Recipe ${String(index)}`,
      rows: [
        ["Shoei Sicilian Pistachio Paste, unsalted", 97.5],
        ["Whole Milk", 250],
      ] as [string, number][],
    })),
  };
}

/**
 * Screenshot the checklist scrolled to its right-hand end, revealing the columns a narrow viewport
 * hides. The scroll lives in the frozen-panes box, not the page, so that box is scrolled and shot.
 */
async function shootScrolledToLastColumn(page: Page, name: string) {
  const scroller = page.getByTestId("checklist-scroll");
  await setViewportHeightForAllAppContentScreenshot(page);

  // Guard: with no overflow this would silently duplicate the unscrolled snapshot.
  const overflow = await scroller.evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow).toBeGreaterThan(0);

  await scroller.evaluate((el) => {
    el.scrollTo({ left: el.scrollWidth, behavior: "instant" as ScrollBehavior });
  });
  await clearFocusAndHover(page);
  await expect.soft(scroller).toHaveScreenshot(name);
}

test.describe("Visual Regression: Make Recipe", () => {
  test("make recipe - empty", async ({ page }) => {
    await openOwnerPage(page);
    await expect(page.getByTestId("checklist-empty")).toBeVisible();
    await shootEditor(page, "make-recipe-empty.png");
  });

  test("make recipe - empty - dark", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await openOwnerPage(page);
    await expect(page.getByTestId("checklist-empty")).toBeVisible();
    await shootEditor(page, "make-recipe-empty-dark.png");
  });

  test("make recipe - one recipe carries the unit in its own column", async ({ page }) => {
    // The lone-recipe header drops the batch total and the letter badges, so it is its own layout.
    await openOwnerPage(page, { recipes: 1 });
    await shootEditor(page, "make-recipe-single.png");
  });

  test("make recipe - two recipes merged", async ({ page }) => {
    await openOwnerPage(page, { recipes: 2 });
    await shootEditor(page, "make-recipe-recipes.png");
  });

  test("make recipe - two recipes merged - dark", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await openOwnerPage(page, { recipes: 2 });
    await shootEditor(page, "make-recipe-recipes-dark.png");
  });

  test("make recipe - notes tab", async ({ page }) => {
    await openOwnerPage(page, { recipes: 2 });
    await showBatchTab(page, BatchTab.Notes);
    await page.getByTestId("batch-notes").fill(BATCH_NOTES);
    await shootEditor(page, "make-recipe-notes.png");
  });

  test("make recipe - notes tab - dark", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await openOwnerPage(page, { recipes: 2 });
    await showBatchTab(page, BatchTab.Notes);
    await page.getByTestId("batch-notes").fill(BATCH_NOTES);
    await shootEditor(page, "make-recipe-notes-dark.png");
  });

  /** With no recipes, open the notes, still empty, and wait for their editor to load. */
  async function openEmptyNotes(page: Page) {
    await openOwnerPage(page);
    await showBatchTab(page, BatchTab.Notes);
    await expect(page.getByRole("button", { name: "Bold" })).toBeEnabled();
  }

  test("make recipe - notes tab, empty", async ({ page }) => {
    await openEmptyNotes(page);
    await shootEditor(page, "make-recipe-notes-empty.png");
  });

  test("make recipe - notes tab, empty - dark", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await openEmptyNotes(page);
    await shootEditor(page, "make-recipe-notes-empty-dark.png");
  });

  /** Open the Add recipe picker over a batch holding the second slot, so it lists first */
  async function openPickerWithRecent(page: Page) {
    await openOwnerPage(page);
    await addRecipeToBatch(page, "slot:1");
    await page.getByTestId("batch-add-recipe").click();
    await expect(page.getByTestId("recipe-picker-option").first()).toContainText("in batch");
    await parkCursor(page);
    return page.locator(".popup", { has: page.getByTestId("recipe-picker-input") });
  }

  test("make recipe - add recipe picker, recent first", async ({ page }) => {
    const picker = await openPickerWithRecent(page);
    await expect.soft(picker).toHaveScreenshot("recipe-picker-recent.png");
  });

  test("make recipe - add recipe picker, recent first - dark", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    const picker = await openPickerWithRecent(page);
    await expect.soft(picker).toHaveScreenshot("recipe-picker-recent-dark.png");
  });

  test("make recipe - add recipe picker, searching", async ({ page }) => {
    await openOwnerPage(page);
    await page.getByTestId("batch-add-recipe").click();
    await page.getByTestId("recipe-picker-input").fill("vanilla");
    await expect(page.getByTestId("recipe-picker-option")).toHaveCount(1);
    await parkCursor(page);
    const picker = page.locator(".popup", { has: page.getByTestId("recipe-picker-input") });
    await expect.soft(picker).toHaveScreenshot("recipe-picker-search.png");
  });

  // A saved recipe keeps its version count beside "in batch" once the batch has it
  test("make recipe - add recipe picker, saved recipe versions", async ({ page }) => {
    await loginAsTestUserWithCredentials(page, TEST_USER_B);
    await goToPageAndWaitFor(page, "/make-recipe");
    await expect(page.getByTestId("make-recipe-view")).toBeVisible();

    const options = page.getByTestId("recipe-picker-option");
    await page.getByTestId("batch-add-recipe").click();
    await page.getByTestId("recipe-picker-input").fill("chocolate ice");
    await options.filter({ hasText: "2 versions" }).click();
    await page.getByTestId("batch-add-recipe").click();
    await page.getByTestId("recipe-picker-input").fill("chocolate ice");
    await expect(options).toHaveCount(2);
    await expect(options.first()).toContainText("2 versions · in batch");
    await parkCursor(page);
    const picker = page.locator(".popup", { has: page.getByTestId("recipe-picker-input") });
    await expect.soft(picker).toHaveScreenshot("recipe-picker-versions.png");
  });

  // The popup takes the button's width, so on a phone it must still fit the screen beside it
  test.describe("make recipe - add recipe picker - small phone", () => {
    test.use({ hasTouch: VIEWPORT_MOBILE_SMALL_PORTRAIT.hasTouch });

    test("picker open", async ({ page }) => {
      await page.setViewportSize(VIEWPORT_MOBILE_SMALL_PORTRAIT.viewport);
      await openPickerWithRecent(page);
      await expect.soft(page).toHaveScreenshot("recipe-picker-recent-mobile-small-portrait.png");
    });
  });

  // Shot with the page, as each tab's part fills the phone's screen under the editor's header
  test.describe("make recipe - tabs - small phone", () => {
    test.use({ hasTouch: VIEWPORT_MOBILE_SMALL_PORTRAIT.hasTouch });

    test("setup, checklist and notes", async ({ page }) => {
      await page.setViewportSize(VIEWPORT_MOBILE_SMALL_PORTRAIT.viewport);
      await openOwnerPage(page);
      await addRecipeToBatch(page, "slot:0");
      await addRecipeToBatch(page, "slot:1");
      await showBatchTab(page, BatchTab.Notes);
      await page.getByTestId("batch-notes").fill(BATCH_NOTES);

      for (const tab of Object.values(BatchTab)) {
        await showBatchTab(page, tab);
        await clearFocusAndHover(page);
        await expect
          .soft(page)
          .toHaveScreenshot(`make-recipe-${tab.toLowerCase()}-mobile-small-portrait.png`);
      }
    });
  });

  test("make recipe - some amounts checked off", async ({ page }) => {
    await openOwnerPage(page, { recipes: 2 });

    // One cell of a shared row and one of a single-recipe row: both leave their row unfinished,
    // so this pins the checked cell against its unchecked neighbours in the same column.
    await page.getByTestId("checklist-cell-0-Sucrose").click();
    await page.getByTestId("checklist-cell-0-Strawberry").click();
    await expect(page.getByTestId("batch-progress")).toContainText("2 of 6 weighed");

    await shootEditor(page, "make-recipe-cells-checked.png");
  });

  test("make recipe - whole rows checked off", async ({ page }) => {
    await openOwnerPage(page, { recipes: 2 });

    // Sucrose needs both recipes before the row reads as done; Strawberry needs only its one cell.
    await page.getByTestId("checklist-cell-0-Sucrose").click();
    await page.getByTestId("checklist-cell-1-Sucrose").click();
    await page.getByTestId("checklist-cell-0-Strawberry").click();
    await expect(page.getByTestId("checklist-row-Sucrose")).toHaveAttribute("data-done", "true");
    await expect(page.getByTestId("checklist-row-Strawberry")).toHaveAttribute("data-done", "true");

    await shootEditor(page, "make-recipe-rows-done.png");
  });

  test("make recipe - a whole recipe checked off", async ({ page }) => {
    await openOwnerPage(page, { recipes: 2 });

    // Every amount of recipe A and nothing else, which is the mixed state worth pinning: A's badge
    // drains while B's stays lit, and the rows A alone contributes read done while Sucrose cannot.
    for (const name of ["Strawberry", "Sucrose", "Water"]) {
      await page.getByTestId(`checklist-cell-0-${name}`).click();
    }
    await expect(page.getByTestId("batch-progress")).toContainText("3 of 6 weighed");

    // The builder wears the same badges, so the assertion has to name the header's copy.
    const header = page.getByTestId("checklist-header");
    await expect(header.getByTestId("recipe-badge-0")).toHaveAttribute("data-done", "true");
    await expect(header.getByTestId("recipe-badge-1")).toHaveAttribute("data-done", "false");

    await shootEditor(page, "make-recipe-recipe-done.png");
  });

  test("make recipe - whole page, signed out", async ({ page }) => {
    // Owner mode's full layout: search bar, the sign-in list prompt, and the empty editor.
    await openOwnerPage(page);
    await expect(page.getByTestId("batch-list-empty")).toContainText("Sign in"); // Not "Loading…"
    await shootPage(page, "make-recipe-page.png");
  });

  test("make recipe - whole page, signed out - dark", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await openOwnerPage(page);
    await expect(page.getByTestId("batch-list-empty")).toContainText("Sign in"); // Not "Loading…"
    await shootPage(page, "make-recipe-page-dark.png");
  });

  test("make recipe - whole page, a saved batch loaded from the list", async ({ page }) => {
    await loginAsTestUserWithCredentials(page, TEST_USER_B);
    await goToPageAndWaitFor(page, "/make-recipe");
    await expect(page.getByTestId("make-recipe-view")).toBeVisible();

    // Seeded batches populate the list; load the newest so it binds and its row highlights.
    // Click the title within the list; the whole card is one button, so its name isn't the title.
    await page.getByTestId("batch-list").getByText("Friday tasting batch", { exact: true }).click();
    await expect(page.getByTestId("batch-status-dot")).toHaveAttribute("aria-label", "Saved");
    await expect(page.locator('li[aria-current="true"]')).toContainText("Friday tasting batch");

    await shootPage(page, "make-recipe-page-loaded.png");
  });

  test("make recipe - shared link, as the recipient sees it", async ({ page }) => {
    await goToSharedLink(page);

    // Link mode swaps the builder for the legend and notes, and drops the share action
    await shootPage(page, "make-recipe-shared.png");
  });

  // The recipient reads this at the bench, phone or tablet in hand, so the narrow layouts are the
  // ones that matter most: the checklist is a table, and its columns are what run out of width.
  for (const { name, viewport, screenshot, hasTouch } of PORTRAIT_VIEWPORTS) {
    test.describe(`make recipe - shared link - ${name}`, () => {
      test.use({ hasTouch });

      test("shared link", async ({ page }) => {
        await page.setViewportSize(viewport);
        await goToSharedLink(page);

        await shootPage(page, `make-recipe-shared-${screenshot}.png`);
      });
    });
  }

  test("make recipe - four recipes", async ({ page }) => {
    await goToSharedLink(page, SHARED_BATCH_WIDE);
    await expect(page.getByTestId("batch-progress")).toContainText("0 of 13 weighed");

    await shootPage(page, "make-recipe-wide.png");
  });

  // Six columns on a handheld screen: the tightest the checklist gets before it scrolls sideways.
  for (const { name, viewport, screenshot, hasTouch } of PORTRAIT_VIEWPORTS) {
    test.describe(`make recipe - four recipes - ${name}`, () => {
      test.use({ hasTouch });

      test("four recipes", async ({ page }) => {
        await page.setViewportSize(viewport);
        await goToSharedLink(page, SHARED_BATCH_WIDE);

        await shootPage(page, `make-recipe-wide-${screenshot}.png`);
      });
    });
  }

  // The guarantee: four recipes and a name at its cap still fit a large phone without scrolling.
  // Asserted, not eyeballed — a screenshot of a scrolling table looks much like one that fits.
  // It assumes the sidebar at its default, unpinned: pinning spends 40px of the row on the rail,
  // and four recipes then scroll, which is the deliberate cost of that choice.
  test.describe("make recipe - four recipes, fits a large phone", () => {
    test.use({ hasTouch: VIEWPORT_MOBILE_LARGE_PORTRAIT.hasTouch });

    test("no horizontal overflow", async ({ page }) => {
      await page.setViewportSize(VIEWPORT_MOBILE_LARGE_PORTRAIT.viewport);
      await goToSharedLink(page, SHARED_BATCH_WIDE);

      // Pin both halves of the tight case, so a relaxed fixture fails here, not passing for free.
      for (const recipe of SHARED_BATCH_WIDE.recipes) {
        const widest = Math.max(...recipe.rows.map(([, quantity]) => String(quantity).length));
        expect(widest).toBeGreaterThanOrEqual(4);
      }

      const nameColumn = await page
        .getByTestId("checklist-header")
        .locator("th")
        .first()
        .evaluate((el) => Math.round(el.getBoundingClientRect().width));
      expect(nameColumn).toBe(INGREDIENT_COLUMN_MAX_PX);

      await expectNoHorizontalOverflow(page);
    });
  });

  // Fit is a function of the phone and the count: `densityFor` spends the slack a small count
  // leaves. Both phones are asserted, the small one being the width the tiers are sized against.
  for (const { name, viewport, hasTouch, fitsUpTo } of FIT_MATRIX) {
    test.describe(`make recipe - fit by recipe count - ${name}`, () => {
      test.use({ hasTouch });

      for (const count of [1, 2, 3, 4, 5]) {
        test(`${String(count)} recipes`, async ({ page }) => {
          await page.setViewportSize(viewport);
          await goToSharedLink(page, batchOfWidth(count));

          const overflow = await checklistOverflow(page);
          if (count <= fitsUpTo) expect(overflow).toBe(0);
          else expect(overflow).toBeGreaterThan(0);
        });
      }
    });
  }

  // The fallback the guarantee cannot cover: the small phone is ~55px narrower and still overflows
  // at the name cap, so only it earns a second shot revealing the last column; the tablet fits.
  test.describe("make recipe - four recipes, scrolled to the last column", () => {
    test.use({ hasTouch: VIEWPORT_MOBILE_SMALL_PORTRAIT.hasTouch });

    test("scrolled to the last column", async ({ page }) => {
      await page.setViewportSize(VIEWPORT_MOBILE_SMALL_PORTRAIT.viewport);
      await goToSharedLink(page, SHARED_BATCH_WIDE);

      await shootScrolledToLastColumn(page, "make-recipe-wide-scrolled-mobile-small-portrait.png");
    });
  });

  // A batch too wide to fit, where the frozen name column costs scroll viewport. Shot at the large
  // phone: unscrolled for how many recipes land on screen, then scrolled for the ones pushed off.
  test.describe("make recipe - five recipes", () => {
    test.use({ hasTouch: VIEWPORT_MOBILE_LARGE_PORTRAIT.hasTouch });

    test.beforeEach(async ({ page }) => {
      await page.setViewportSize(VIEWPORT_MOBILE_LARGE_PORTRAIT.viewport);
      await goToSharedLink(page, SHARED_BATCH_SCROLLING);
      await expect(page.getByTestId("batch-progress")).toContainText("0 of 16 weighed");
    });

    test("five recipes", async ({ page }) => {
      await shootPage(page, "make-recipe-scrolling-mobile-large-portrait.png");
    });

    test("scrolled to the last column", async ({ page }) => {
      await shootScrolledToLastColumn(
        page,
        "make-recipe-scrolling-scrolled-mobile-large-portrait.png",
      );
    });
  });

  // The fourth is left unpicked: a partly colored batch is the normal state.
  test("make recipe - picked container colors", async ({ page }) => {
    await goToSharedLink(page, SHARED_BATCH_COLORED);
    await weighOffColoredCells(page);
    await shootPage(page, "make-recipe-colored.png");
  });

  // Dark mode is where the solid pair earns its keep, black especially: it must not vanish.
  test("make recipe - picked container colors - dark", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await goToSharedLink(page, SHARED_BATCH_COLORED);
    await weighOffColoredCells(page);
    await shootPage(page, "make-recipe-colored-dark.png");
  });

  // White and black drain to a tint a badge is too small to hold, so their borders stay opaque to
  // keep the chip. Dark is where black has to survive that drain without going invisible.
  test("make recipe - whole recipes checked off, picked colors", async ({ page }) => {
    await goToSharedLink(page, SHARED_BATCH_COLORED);
    await weighOffSolidRecipes(page);
    await shootPage(page, "make-recipe-colored-done.png");
  });

  test("make recipe - whole recipes checked off, picked colors - dark", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await goToSharedLink(page, SHARED_BATCH_COLORED);
    await weighOffSolidRecipes(page);
    await shootPage(page, "make-recipe-colored-done-dark.png");
  });

  test("make recipe - invalid link error", async ({ page }) => {
    await goToPageAndWaitFor(page, "/make-recipe#not-a-real-payload");
    await expect(page.getByTestId("make-recipe-error")).toBeVisible();
    await expect
      .soft(page.getByTestId("make-recipe-error"))
      .toHaveScreenshot("make-recipe-error.png");
  });
});

/**
 * Ingredients for the oversized batch, as many as a recipe holds, so its link still opens. What has
 * to clear the length budget is the deflated payload, not the batch, so these names are long and
 * all different — repeated text costs it almost nothing.
 */
const BULK_INGREDIENTS = [
  "Shoei Sicilian Pistachio Paste, unsalted",
  "Valrhona Guanaja 70% couverture",
  "Cacao Barry Extra Brute cocoa powder",
  "Sosa locust bean gum (carob) E410",
  "Danisco Cremodan SE 30 stabiliser",
  "Nielsen-Massey Madagascar Bourbon vanilla paste",
  "Maldon smoked sea salt flakes",
  "Isigny Sainte-Mère crème fraîche",
  "Kerrygold cultured unsalted butter",
  "Bob's Red Mill non-fat dry milk powder",
  "Domino granulated cane sucrose",
  "Now Foods dextrose monohydrate powder",
  "Roquette glucose syrup DE 42 powder",
  "King Arthur malted barley extract",
  "Fabbri Amarena cherry syrup, drained",
  "Agrimontana Piedmont hazelnut paste",
  "Blue Diamond almond praline paste",
  "Chaokoh toasted coconut cream, unsweetened",
  "Lavazza espresso concentrate, double strength",
  "Meyer lemon juice, freshly pressed",
];

/** Notes for the oversized batch; a non-repeating passage, entropy for the same reason. */
const BULK_NOTES =
  "Age each base twelve hours at 4 °C before churning; draw at -6 °C and blast the trays to " +
  "-30 °C within twenty minutes. Pull an overrun reading on every third batch and log it against " +
  "the container letter rather than the recipe title, since the letters survive a rename. " +
  "Rebalance the stabiliser blend whenever total solids drift more than 3.2 % from the target " +
  "sheet, and record which direction it moved. Scale the pistachio paste last: warmed past 26 °C " +
  "it seizes against cold cream and will not disperse without a second pass. Start the chocolate " +
  "bases first, as they want the longest rest, and let the fruit sorbets follow while the dairy " +
  "ages. Rinse the churn with hot water before anything pale, because residual cocoa butter greys " +
  "a strawberry base badly. Verify the blast cabinet has reached temperature before loading — a " +
  "warm start costs an hour of hardening and shows up later as coarse ice.";

/** Three full recipes, each weighing every bulk ingredient at an amount of its own. */
const BULK_SLOTS: RecipeStore[] = [
  "Sicilian Pistachio Gelato",
  "Brown Butter & Amarena",
  "Guanaja Dark Chocolate",
].map((name, slot) => ({
  name,
  serializedRows: BULK_INGREDIENTS.map(
    (ingredient, row) => `${ingredient}\t${(17.3 + slot * 91.7 + row * 13.9).toFixed(1)}`,
  ).join("\n"),
}));

test.describe("Visual Regression: Batch Share Dialog", () => {
  test("batch share dialog - popup", async ({ page }) => {
    await openOwnerPage(page, { recipes: 2 });
    await page.getByTestId("share-batch-button").click();

    const dialog = page.getByTestId("batch-share-dialog");
    await expect(dialog).toBeVisible();
    // Wait for the async encode to fill the field, or the placeholder would be captured instead
    await expect(page.getByTestId("batch-share-link")).toHaveValue(/\/make-recipe#.+/);

    // Mask the link: its origin and payload vary by run.
    await expect
      .soft(dialog)
      .toHaveScreenshot("batch-share-dialog.png", { mask: [page.getByTestId("batch-share-link")] });
  });

  test("batch share dialog - dark", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await openOwnerPage(page, { recipes: 2 });
    await page.getByTestId("share-batch-button").click();

    const dialog = page.getByTestId("batch-share-dialog");
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId("batch-share-link")).toHaveValue(/\/make-recipe#.+/);

    await expect
      .soft(dialog)
      .toHaveScreenshot("batch-share-dialog-dark.png", {
        mask: [page.getByTestId("batch-share-link")],
      });
  });

  test("batch share dialog - a link long enough to warn", async ({ page }) => {
    await openOwnerPage(page, { slots: BULK_SLOTS, recipes: 3 });
    await showBatchTab(page, BatchTab.Notes);
    await page.getByTestId("batch-notes").fill(BULK_NOTES);
    await page.getByTestId("share-batch-button").click();

    const dialog = page.getByTestId("batch-share-dialog");
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId("batch-share-link")).toHaveValue(/\/make-recipe#.+/);

    // Assert the warning: under budget the fixture would quietly snapshot a dialog without one.
    await expect(page.getByTestId("batch-share-length-warning")).toBeVisible();

    // The warning prints the link's own length, so these pixels depend on the port's digit count —
    // four for both 3000 (the local default) and 3002 (CI).
    await expect
      .soft(dialog)
      .toHaveScreenshot("batch-share-dialog-long-link.png", {
        mask: [page.getByTestId("batch-share-link")],
      });
  });

  test("batch share dialog - too big for a link", async ({ page }) => {
    await openOwnerPage(page, { recipes: 2 });
    // Typing this much into the notes editor outlasts the test, so the notes go straight into the
    // working batch as this device keeps it, and the page opens again to read them.
    await page.evaluate(
      ([key, notes]) => {
        const selection = JSON.parse(window.localStorage.getItem(key) ?? "{}") as object;
        window.localStorage.setItem(key, JSON.stringify({ ...selection, notes }));
      },
      [STORAGE_KEYS.makeRecipeBatch, incompressibleText(MAX_BATCH_ENCODED_CHARS)],
    );
    await goToPageAndWaitFor(page, "/make-recipe");
    await showBatchEditor(page);
    await expect(page.getByTestId("batch-checklist")).toBeVisible();
    await page.getByTestId("share-batch-button").click();

    const dialog = page.getByTestId("batch-share-dialog");
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId("batch-share-link-problem")).toContainText("too big for a link");
    await expect(page.getByTestId("batch-share-link")).toHaveCount(0);

    await expect.soft(dialog).toHaveScreenshot("batch-share-dialog-too-big.png");
  });
});
