import { devices, test, expect, type Page } from "@playwright/test";

import {
  addRecipeToBatch,
  getBatchTab,
  goToPageAndWaitFor,
  navigateViaSidebar,
  showBatchEditor,
  showBatchTab,
  showSearchList,
  showSidebarItems,
  waitForHydration,
} from "@/__tests__/e2e/util";
import type { Batch } from "@/lib/batch/batch";
import { encodeBatchPayload, makeBatchPayload } from "@/lib/batch/share";
import { BatchTab } from "@/lib/batch/tab";
import { STORAGE_KEYS } from "@/lib/storage-keys";

/** Two recipes sharing "Sucrose", so the merged row and per-recipe cells are always exercised. */
const BATCH: Batch = {
  title: "Test batch",
  date: "2026-07-18",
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

/** Build a `/make-recipe#<payload>` URL (relative to baseURL) for the given batch. */
async function makeBatchLink(batch: Batch): Promise<string> {
  return `/make-recipe#${await encodeBatchPayload(makeBatchPayload(batch))}`;
}

/** Seed the calculator slots so owner mode has sources to offer. */
async function seedCalculatorSlots(page: Page) {
  await page.addInitScript(
    ([key, stores]) => {
      window.localStorage.setItem(key as string, JSON.stringify(stores));
    },
    [
      STORAGE_KEYS.recipeStores,
      [
        { name: "Strawberry Sorbet", serializedRows: "Strawberry\t300\nSucrose\t100" },
        { name: "Vanilla Base", serializedRows: "Whole Milk\t500\nSucrose\t120" },
        { name: "", serializedRows: "" },
      ],
    ],
  );
}

/**
 * Assert the first recipe's cell is painted white, not merely marked solid. Both values need a
 * browser: a dropped fill or a missing ink token fails nothing, it just renders wrong.
 */
async function expectWhiteFill(page: Page) {
  const cell = page.getByTestId("checklist-cell-0-Sucrose");
  await expect(cell).toHaveClass(/cat-solid/);
  await expect(cell).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(cell).toHaveCSS("color", "rgb(25, 25, 23)");
}

/**
 * With the Notes tab open, check that their box reaches the bottom of the batch editor, and that
 * long notes scroll inside it. The box's height comes down through the Markdown editor's own
 * wrappers, which only a browser lays out.
 */
async function expectNotesFillEditor(page: Page) {
  const editor = page.getByTestId("batch-editor");
  const notes = page.getByTestId("batch-notes");

  /** How far the bottom of the notes' box is above the bottom of the editor */
  const gapBelowNotes = async () => {
    const [editorBox, notesBox] = [await editor.boundingBox(), await notes.boundingBox()];
    return editorBox!.y + editorBox!.height - (notesBox!.y + notesBox!.height);
  };
  await expect.poll(gapBelowNotes).toBeLessThan(24); // The editor's padding, and the borders
  await expect.poll(gapBelowNotes).toBeGreaterThan(0);

  await notes.fill("Churn cold. ".repeat(500));
  const overflow = (el: Element) => el.scrollHeight - el.clientHeight;
  await expect.poll(() => notes.evaluate(overflow)).toBeGreaterThan(0);
  await expect.poll(() => editor.evaluate(overflow)).toBe(0);
}

test.describe("Make-Recipe Checklist", () => {
  test("owner builds a merged checklist from two calculator slots", async ({ page }) => {
    await seedCalculatorSlots(page);
    await goToPageAndWaitFor(page, "/make-recipe");

    await expect(page.getByTestId("share-batch-button")).toBeDisabled();

    await addRecipeToBatch(page, "slot:0");
    await addRecipeToBatch(page, "slot:1");

    await showBatchTab(page, BatchTab.Checklist);

    // The shared ingredient merges into one row carrying the summed total and both recipes' cells
    await expect(page.getByTestId("checklist-total-Sucrose")).toHaveText("220");
    await expect(page.getByTestId("checklist-cell-0-Sucrose")).toHaveText("100");
    await expect(page.getByTestId("checklist-cell-1-Sucrose")).toHaveText("120");

    // Letter badges distinguish the recipes without relying on color alone
    await expect(page.getByTestId("recipe-badge-0").first()).toHaveText("A");
    await expect(page.getByTestId("recipe-badge-1").first()).toHaveText("B");

    await expect(page.getByTestId("batch-progress")).toContainText("0 of 4 weighed");
    await expect(page.getByTestId("share-batch-button")).toBeEnabled();
  });

  test("a container color the owner picks rides the link to the recipient", async ({ page }) => {
    await seedCalculatorSlots(page);
    await goToPageAndWaitFor(page, "/make-recipe");
    await addRecipeToBatch(page, "slot:0");

    // White is the case that proves color is data: it is never assigned by position, and it is
    // painted solid rather than tinted, so both facts have to survive the round trip.
    await page.getByTestId("builder-color-button").click();
    await page.getByTestId("builder-color-White").click();
    await showBatchTab(page, BatchTab.Checklist);
    await expectWhiteFill(page);

    await page.getByTestId("share-batch-button").click();
    const link = page.getByTestId("batch-share-link");
    await expect(link).toHaveValue(/\/make-recipe#.+/);

    await goToPageAndWaitFor(page, await link.inputValue());
    await expectWhiteFill(page);
  });

  // A drained badge is mostly border at this size, so the border stays opaque: faded toward the
  // page instead, a white chip vanishes on a light background — and only a browser can tell.
  test("a finished recipe's solid badge keeps a border that survives the drain", async ({
    page,
  }) => {
    await seedCalculatorSlots(page);
    await goToPageAndWaitFor(page, "/make-recipe");
    await addRecipeToBatch(page, "slot:0");
    await addRecipeToBatch(page, "slot:1");

    await page.getByTestId("builder-color-button").first().click();
    await page.getByTestId("builder-color-White").click();

    await showBatchTab(page, BatchTab.Checklist);
    for (const name of ["Strawberry", "Sucrose"]) {
      await page.getByTestId(`checklist-cell-0-${name}`).click();
    }
    await expect(page.getByTestId("batch-progress")).toContainText("2 of 4 weighed");

    // The builder wears the same badges, so the header's copy is the one that carries the state.
    const badge = page.getByTestId("checklist-header").getByTestId("recipe-badge-0");
    await expect(badge).toHaveAttribute("data-done", "true");
    await expect(badge).toHaveCSS("text-decoration-line", "line-through");

    // A canvas reads the alpha out: matching the `oklab()` string would pin the color too.
    const alpha = await badge.evaluate((el) => {
      const context = document.createElement("canvas").getContext("2d");
      if (!context) throw new Error("no 2d context");
      context.fillStyle = getComputedStyle(el).borderTopColor;
      context.fillRect(0, 0, 1, 1);
      return context.getImageData(0, 0, 1, 1).data[3];
    });
    expect(alpha).toBe(255);
  });

  test("the shared link shows the same checklist to a recipient with no account", async ({
    browser,
  }) => {
    // A fresh context has no auth and no localStorage — the helper's own device
    const context = await browser.newContext();
    const page = await context.newPage();
    await goToPageAndWaitFor(page, await makeBatchLink(BATCH));

    await expect(page.getByRole("heading", { name: "Test batch" })).toBeVisible();
    await expect(page.getByText("shared checklist")).toBeVisible();
    await expect(page.getByTestId("checklist-total-Sucrose")).toHaveText("220");
    await expect(page.getByTestId("batch-progress")).toContainText("0 of 4 weighed");

    // A recipient cannot edit the batch or reshare it
    await expect(page.getByTestId("batch-builder")).toBeHidden();
    await expect(page.getByTestId("share-batch-button")).toBeHidden();

    await context.close();
  });

  test("checkoff persists across a reload on the recipient's device", async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const link = await makeBatchLink(BATCH);
    await goToPageAndWaitFor(page, link);

    await page.getByTestId("checklist-cell-1-Whole Milk").click();
    await expect(page.getByTestId("batch-progress")).toContainText("1 of 4 weighed");

    await page.reload();
    await expect(page.getByTestId("checklist-cell-1-Whole Milk")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(page.getByTestId("batch-progress")).toContainText("1 of 4 weighed");

    await context.close();
  });

  test("a row is done only once every contributing recipe's cell is checked", async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await goToPageAndWaitFor(page, await makeBatchLink(BATCH));

    const sucrose = page.getByTestId("checklist-row-Sucrose");
    await page.getByTestId("checklist-cell-0-Sucrose").click();
    await expect(sucrose).toHaveAttribute("data-done", "false");

    await page.getByTestId("checklist-cell-1-Sucrose").click();
    await expect(sucrose).toHaveAttribute("data-done", "true");

    await context.close();
  });

  test("a different batch does not inherit another batch's checkoff state", async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();

    await goToPageAndWaitFor(page, await makeBatchLink(BATCH));
    await page.getByTestId("checklist-cell-0-Sucrose").click();
    await expect(page.getByTestId("batch-progress")).toContainText("1 of 4 weighed");

    // Same ingredients, different amounts — a different thing to weigh, so progress starts fresh
    const other: Batch = {
      ...BATCH,
      recipes: [{ name: "Strawberry Sorbet", rows: [["Sucrose", 999]] }],
    };
    await goToPageAndWaitFor(page, await makeBatchLink(other));
    await expect(page.getByTestId("checklist-cell-0-Sucrose")).toHaveAttribute(
      "aria-checked",
      "false",
    );

    await context.close();
  });

  test("an invalid link shows a checklist-specific error and no partial checklist", async ({
    page,
  }) => {
    await goToPageAndWaitFor(page, "/make-recipe#not-a-real-payload");

    await expect(page.getByTestId("make-recipe-error")).toContainText("checklist link");
    await expect(page.getByTestId("batch-checklist")).toBeHidden();
    await expect(page.getByTestId("batch-builder")).toBeHidden();
  });

  test("the share dialog exposes a copyable link that round-trips", async ({ page }) => {
    await seedCalculatorSlots(page);
    await goToPageAndWaitFor(page, "/make-recipe");
    await addRecipeToBatch(page, "slot:0");

    await page.getByTestId("share-batch-button").click();
    const link = page.getByTestId("batch-share-link");
    await expect(link).toHaveValue(/\/make-recipe#.+/);

    // The generated link renders the same amounts it was built from
    await goToPageAndWaitFor(page, await link.inputValue());
    await expect(page.getByTestId("checklist-cell-0-Strawberry")).toHaveText("300");
  });
});

/** A laptop's window, with room in the editor for two recipes and the whole of their checklist */
const WIDE_VIEWPORT = { width: 1280, height: 900 };

test.describe("The batch editor's tabs", () => {
  test.use({ viewport: WIDE_VIEWPORT, hasTouch: false });

  /** Open owner mode with both of the seeded recipes in the batch. */
  async function openWithTwoRecipes(page: Page) {
    await seedCalculatorSlots(page);
    await goToPageAndWaitFor(page, "/make-recipe");
    await addRecipeToBatch(page, "slot:0");
    await addRecipeToBatch(page, "slot:1");
  }

  test("the checklist and the notes take turns under the recipes, and keep what's in them", async ({
    page,
  }) => {
    await openWithTwoRecipes(page);
    const builder = page.getByTestId("batch-builder");
    const checklist = page.getByTestId("batch-checklist");
    const notes = page.getByTestId("batch-notes");

    await expect(getBatchTab(page, BatchTab.Checklist)).toHaveAttribute("aria-selected", "true");
    await expect(checklist).toBeInViewport({ ratio: 0.99 });
    await expect(notes).toBeHidden();
    await page.getByTestId("checklist-cell-1-Whole Milk").click();

    await getBatchTab(page, BatchTab.Notes).click();
    await expect(checklist).toBeHidden();
    await expect(builder).toBeInViewport({ ratio: 0.99 });
    await notes.fill("Churn cold.");

    await getBatchTab(page, BatchTab.Checklist).click();
    await expect(notes).toBeHidden();
    await expect(page.getByTestId("checklist-cell-1-Whole Milk")).toHaveAttribute(
      "aria-checked",
      "true",
    );

    await getBatchTab(page, BatchTab.Notes).click();
    await expect(notes).toHaveText("Churn cold.");
  });

  test("the notes fill the editor, and scroll inside their box when they're long", async ({
    page,
  }) => {
    await openWithTwoRecipes(page);
    await showBatchTab(page, BatchTab.Notes);
    await expectNotesFillEditor(page);
  });

  test("a short window scrolls the editor, rather than squash the open tab", async ({ page }) => {
    await openWithTwoRecipes(page);
    await page.setViewportSize({ ...WIDE_VIEWPORT, height: 420 });

    const editor = page.getByTestId("batch-editor");
    await expect
      .poll(() => editor.evaluate((el) => el.scrollHeight - el.clientHeight))
      .toBeGreaterThan(0);
    await showBatchTab(page, BatchTab.Notes);
    await expect
      .poll(async () => (await page.getByTestId("batch-notes").boundingBox())!.height)
      .toBeGreaterThan(100);
  });

  test("the tab stays through a visit to another page, but not a reload", async ({ page }) => {
    await goToPageAndWaitFor(page, "/make-recipe");
    await showSidebarItems(page);
    await showBatchTab(page, BatchTab.Notes);

    await navigateViaSidebar(page, "/recipes");
    await navigateViaSidebar(page, "/make-recipe");
    await expect(page.getByTestId("batch-notes")).toBeVisible();

    await page.reload();
    await waitForHydration(page);
    await expect(getBatchTab(page, BatchTab.Checklist)).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId("batch-notes")).toBeHidden();
  });

  test("a narrow window gives the recipes a tab too, until it's wide again", async ({ page }) => {
    await openWithTwoRecipes(page);
    await showBatchTab(page, BatchTab.Notes);
    await page.getByTestId("batch-notes").fill("Churn cold.");

    await page.setViewportSize({ ...WIDE_VIEWPORT, width: 600 });
    await showBatchEditor(page);
    await expect(page.getByTestId("batch-builder")).toBeHidden();
    await showBatchTab(page, BatchTab.Notes);
    await expect(page.getByTestId("batch-notes")).toHaveText("Churn cold.");
    await showBatchTab(page, BatchTab.Setup);
    await expect(page.getByTestId("batch-builder")).toBeVisible();

    await page.setViewportSize(WIDE_VIEWPORT);
    await expect(getBatchTab(page, BatchTab.Setup)).toHaveCount(0);
    await expect(getBatchTab(page, BatchTab.Checklist)).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId("batch-builder")).toBeVisible();
    await expect(page.getByTestId("batch-checklist")).toBeVisible();
  });
});

test.describe("The batch editor's tabs on a phone", () => {
  const { viewport, hasTouch } = devices["Pixel 5"];
  test.use({ viewport, hasTouch });

  test("the recipes, the checklist and the notes take turns, and keep what's in them", async ({
    page,
  }) => {
    await seedCalculatorSlots(page);
    await goToPageAndWaitFor(page, "/make-recipe");
    const builder = page.getByTestId("batch-builder");
    const checklist = page.getByTestId("batch-checklist");
    const notes = page.getByTestId("batch-notes");

    // With no recipes yet it opens on Setup, and adding them stays there
    await showBatchEditor(page);
    await expect(page.getByRole("tablist", { name: "Batch" }).getByRole("tab")).toHaveText(
      Object.values(BatchTab),
    );
    await expect(getBatchTab(page, BatchTab.Setup)).toHaveAttribute("aria-selected", "true");
    await addRecipeToBatch(page, "slot:0");
    await addRecipeToBatch(page, "slot:1");
    await expect(builder).toBeInViewport({ ratio: 0.99 });
    await expect(checklist).toBeHidden();
    await expect(notes).toBeHidden();

    await getBatchTab(page, BatchTab.Checklist).click();
    await expect(builder).toBeHidden();
    await page.getByTestId("checklist-cell-1-Whole Milk").click();
    await expect(page.getByTestId("batch-progress")).toContainText("1 of 4 weighed");

    await getBatchTab(page, BatchTab.Notes).click();
    await expect(checklist).toBeHidden();
    await notes.fill("Churn cold.");

    // With recipes to weigh, it opens on the checklist
    await showSearchList(page);
    await showBatchEditor(page);
    await expect(checklist).toBeInViewport({ ratio: 0.99 });
    await expect(page.getByTestId("checklist-cell-1-Whole Milk")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await getBatchTab(page, BatchTab.Notes).click();
    await expect(notes).toHaveText("Churn cold.");
  });

  test("the notes fill the screen under the tabs, and scroll inside their box", async ({
    page,
  }) => {
    await goToPageAndWaitFor(page, "/make-recipe");
    await showBatchEditor(page);
    await showBatchTab(page, BatchTab.Notes);
    await expectNotesFillEditor(page);
  });
});
