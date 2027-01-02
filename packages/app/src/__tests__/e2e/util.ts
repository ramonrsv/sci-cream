import { readFileSync } from "node:fs";

import { expect, type Page, type Locator, type Request } from "@playwright/test";

import {
  CompKey,
  comp_key_as_med_str,
  PropKey,
  prop_key_as_med_str,
  getMixProperty,
  getAllNativeBalancingKeys,
  type LightRecipe,
} from "@workspace/sci-cream";

import { Metric } from "@/app/_elements/web-vitals";
import { APP_CONTENT_ID, HYDRATION_MARK } from "@/lib/app-shell";
import { BatchTab } from "@/lib/batch/tab";
import type { GridPanelId } from "@/lib/calculator-grid";
import { CALCULATOR_TAB_PANELS, CalculatorTab } from "@/lib/calculator-tab";
import { rustdocFileOf } from "@/lib/rustdoc";
import { formatCompositionValue, applyQtyToggleAndFormat } from "@/lib/comp-value-format";
import { QtyToggle } from "@/app/_elements/selects/qty-toggle-select";
import { KeyFilter } from "@/app/_elements/selects/key-filter-select";
import { DeltaToggle } from "@/app/_elements/selects/delta-toggle-select";
import { GroupBy, GROUP_BY_LABELS } from "@/lib/group-by";
import { IngredientTab } from "@/lib/ingredient-tab";
import { RecipeTab } from "@/lib/recipe/tab";

import { verify } from "@/lib/util";

import { getSelectBox, getSelectControl, selectOption } from "@/__tests__/e2e/select";

import {
  RecipeID,
  getLightRecipe,
  getRecipeText,
  recipeIdToIdx,
  recipeIdToOption,
} from "@/__tests__/assets";

import { WASM_BRIDGE } from "@/__tests__/util";
import { STORAGE_KEYS } from "@/lib/storage-keys";

declare global {
  interface Window {
    __webVitals: Record<string, Metric>;
  }
}

/** Next's build manifest of the server actions, relative to the app, where the tests run */
const SERVER_ACTIONS_MANIFEST = ".next/server/server-reference-manifest.json";

/** The exported name of each server action by its `next-action` id, read once from the build */
let serverActionNames: Map<string, string> | undefined;

/** True for a server action's request: a POST with Next's `next-action` header */
export function isServerAction(req: Request): boolean {
  return req.method() === "POST" && Boolean(req.headers()["next-action"]);
}

/**
 * The exported name of the server action a request calls, such as `fetchAllUserBatches`.
 *
 * Throws if the build has no such action, so a test can't pass by matching nothing: the server
 * under test must run the local production build.
 */
export function getServerActionName(req: Request): string {
  if (!serverActionNames) {
    const manifest = JSON.parse(readFileSync(SERVER_ACTIONS_MANIFEST, "utf8")) as {
      node: Record<string, { exportedName: string }>;
    };
    serverActionNames = new Map(
      Object.entries(manifest.node).map(([id, { exportedName }]) => [id, exportedName]),
    );
  }

  const id = req.headers()["next-action"];
  const name = serverActionNames.get(id);
  if (!name) throw new Error(`No server action "${id}" in ${SERVER_ACTIONS_MANIFEST}`);
  return name;
}

/**
 * Reveal the header action buttons (clipped while the sidebar is unpinned). Touch devices tap the
 * hamburger to peek; hover devices hover the sidebar, then pin so buttons persist through popups.
 */
export async function showHeaderActionButtons(page: Page) {
  const hamburger = page.locator("#peek-sidebar-button");
  await page.locator("#pin-sidebar-button").waitFor({ state: "attached" });

  if (await hamburger.count()) {
    await hamburger.click();
  } else {
    await page.locator("#sidebar").hover();
    await page.locator("#pin-sidebar-button").click();
  }
  await expect(page.locator("#pin-sidebar-button")).toBeVisible();
}

/**
 * Make the sidebar nav items reachable. Hover devices already show the rail (no-op) - may need to
 * move mouse - unless as narrow as a phone. There, and on touch devices, peek with the menu button,
 * or by hovering the logo that stands in its place, then pin so the rail persists.
 */
export async function showSidebarItems(page: Page) {
  const hamburger = page.locator("#peek-sidebar-button");
  const sidebar = page.locator("#sidebar");
  await page.locator("#pin-sidebar-button").waitFor({ state: "attached" });

  const hasHamburger = (await hamburger.count()) > 0;
  if (!hasHamburger && (await sidebar.isVisible())) return;

  if (hasHamburger) await hamburger.click();
  else await page.locator("#header a").first().hover();
  await page.locator("#pin-sidebar-button").click();
  await expect(sidebar).toBeVisible();
}

/**
 * Follow the sidebar link to `path`: a client-side navigation, so the root layout stays mounted.
 * The sidebar must already be reachable; see {@link showSidebarItems}.
 */
export async function navigateViaSidebar(page: Page, path: string) {
  await page.locator(`#sidebar a[href="${path}"]`).click();
  await page.waitForURL(`**${path}`);
  // Desktop: clicking a rail link hover-opens the peek overlay; move off the sidebar so it
  // collapses before the caller clicks content. No-op on mobile (no hover; rail already pinned).
  const size = page.viewportSize();
  if (size) await page.mouse.move(size.width / 2, size.height / 2);
  // Wait out its close delay and width transition: a click on content under it reopens it on hover
  const sidebar = page.locator("#sidebar");
  await expect(sidebar).not.toHaveClass(/\bsidebar-drawer-peek\b/);
  await sidebar.evaluate(async (el) => {
    await Promise.all(el.getAnimations().map((animation) => animation.finished));
  });
}

/** The calculator's `tab`, which only a phone has. */
export function getCalculatorTab(page: Page, tab: CalculatorTab) {
  return page.getByRole("tab", { name: tab, exact: true });
}

/** The button that shows `panel` in the switch of the calculator's `tab`, on a phone. */
export function getCalculatorTabSwitch(page: Page, tab: CalculatorTab, panel: GridPanelId) {
  const { label } = CALCULATOR_TAB_PANELS[tab].find(({ value }) => value === panel)!;
  const switchGroup = page.getByRole("radiogroup", { name: tab, exact: true });
  return switchGroup.getByRole("radio", { name: label, exact: true });
}

/**
 * On the calculator, show `panel`, which a phone keeps in a tab, maybe behind its switch; wider,
 * all show. One already shown takes no click.
 */
export async function showCalculatorPanel(page: Page, panel: GridPanelId) {
  await waitForHydration(page);
  const tab = Object.values(CalculatorTab).find((tab) =>
    CALCULATOR_TAB_PANELS[tab].some(({ value }) => value === panel),
  )!;
  const tabButton = getCalculatorTab(page, tab);
  if (!(await tabButton.isVisible())) return;

  if ((await tabButton.getAttribute("aria-selected")) !== "true") await tabButton.click();
  if (CALCULATOR_TAB_PANELS[tab].length === 1) return;
  const switchButton = getCalculatorTabSwitch(page, tab, panel);
  if ((await switchButton.getAttribute("aria-checked")) !== "true") await switchButton.click();
}

/** Get `RecipeEditorPanel`'s `RecipeSlotToggle`, the Recipe / Ref A / Ref B radio group */
export function getRecipeEditorSlotToggle(page: Page) {
  return page.locator("#recipe-editor-panel #recipe-slot-toggle");
}

/** Get the `RecipeEditorPanel` slot button labelled `label`: "Recipe", "Ref A" or "Ref B" */
export function getRecipeEditorSlotButton(page: Page, label: string) {
  return getRecipeEditorSlotToggle(page).getByRole("radio", { name: label, exact: true });
}

/** The label of the slot `RecipeEditorPanel` shows: "Recipe", "Ref A" or "Ref B" */
export async function getRecipeEditorSelectedSlot(page: Page) {
  return (
    await getRecipeEditorSlotToggle(page).locator('[aria-checked="true"]').textContent()
  )?.trim();
}

/**
 * Show the slot labelled `label` in `RecipeEditorPanel`, and wait until it is checked. A slot
 * already checked takes no click, so a page still settling after load needs no pointer input.
 */
export async function selectRecipeEditorSlot(page: Page, label: string) {
  await showCalculatorPanel(page, "recipe");
  const button = getRecipeEditorSlotButton(page, label);
  if ((await button.getAttribute("aria-checked")) !== "true") await button.click();
  await expect(button).toHaveAttribute("aria-checked", "true");
}

/** Get the name of the ingredient at the given position among the recipe editor's rows */
export function getIngredientNameAtIdx(page: Page, index: number) {
  return getIngredientNamesInEditor(page).nth(index);
}

/** Get the recipe editor's Add ingredient button, which opens a search for the ingredient to add */
export function getAddIngredientButton(page: Page) {
  return page.getByTestId("recipe-add-ingredient");
}

/** Get the search field of the open ingredient picker, from Add ingredient or a row's Replace */
export function getIngredientPickerInput(page: Page) {
  return page.getByTestId("ingredient-picker-input");
}

/**
 * Add the recipe behind `sourceId` (`slot:<n>` or `recipe:<id>`) to the make-recipe batch: open
 * Add recipe and click its option, in view since a batch's sources are few. Leaves a phone on Setup
 */
export async function addRecipeToBatch(page: Page, sourceId: string) {
  await showBatchEditor(page);
  await showBatchTab(page, BatchTab.Setup);
  await page.getByTestId("batch-add-recipe").click();
  const input = page.getByTestId("recipe-picker-input");
  await expect(input).toBeFocused();
  await page.locator(`[data-testid="recipe-picker-option"][data-key="${sourceId}"]`).click();
  await expect(input).toBeHidden();
}

/**
 * Add the ingredient `name` to the recipe editor's shown slot as its last row: open Add
 * ingredient, search for the name, and pick it, which the picker lists first for an exact name.
 */
export async function addIngredientToEditor(page: Page, name: string) {
  await getAddIngredientButton(page).click();
  const input = getIngredientPickerInput(page);
  await input.fill(name);
  await expect(page.getByTestId("ingredient-picker-option").first()).toContainText(name);
  // In Firefox, `fill` types as an IME composition, and Headless UI's combobox ignores Enter until
  // two animation frames after the composition ends, so wait two frames before pressing it
  if (page.context().browser()!.browserType().name() === "firefox") {
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
  }
  await input.press("Enter");
  await expect(input).toBeHidden();
}

/** Get ingredient quantity number input element at the given index */
export function getIngredientQtyInputAtIdx(page: Page, index: number) {
  return page.locator('input[data-testid^="recipe-row-"][data-testid$="-qty"]').nth(index);
}

/** Get the recipe editor's evaporation (grams of water removed) number input element. */
export function getEvaporationInput(page: Page) {
  return page.locator('[data-testid="recipe-evaporation-grams"]');
}

/** Scope of the open settings dropdown behind a panel header's gear; one is open at a time */
const OPEN_PANEL_SETTINGS = '[data-testid="panel-settings-panel"]';

/** Open the settings of the panel `panelSelector`, behind the gear in its header, if closed */
export async function openPanelSettings(page: Page, panelSelector: string) {
  const gear = page.locator(`${panelSelector} [data-testid="panel-settings-button"]`);
  if ((await gear.getAttribute("aria-expanded")) !== "true") await gear.click();
  await expect(page.locator(OPEN_PANEL_SETTINGS)).toBeVisible();
}

/** The `KeyFilterSelect`'s custom keys list, open beside the settings that hold its select */
export function getKeyFilterCustomPopup(page: Page) {
  return page.getByTestId("key-filter-close").locator("..");
}

/**
 * Run `action`, then restore the app content's scroll: clicking a gear scrolls it into view, unlike
 * a select's `selectOption`, and a setter shouldn't move what a later screenshot shows.
 */
async function keepingScroll(page: Page, action: () => Promise<void>) {
  const scroller = page.locator(`#${APP_CONTENT_ID}`);
  const [left, top] = await scroller.evaluate((el) => [el.scrollLeft, el.scrollTop]);
  await action();
  await scroller.evaluate((el, [x, y]) => el.scrollTo(x, y), [left, top]);
}

/**
 * Choose `option` in the select `selectSelector` of the panel `panelSelector`'s settings, opening
 * them first and closing them after, leaving nothing over the panel and the page's scroll as is.
 */
async function setPanelSetting(
  page: Page,
  panelSelector: string,
  selectSelector: string,
  option: string,
) {
  await keepingScroll(page, async () => {
    await openPanelSettings(page, panelSelector);
    await selectOption(
      page,
      getSelectControl(page, `${OPEN_PANEL_SETTINGS} ${selectSelector}`),
      option,
    );
    await closePanelSettings(page);
  });
}

/** Open `PropertiesPanel`'s settings, behind the gear in its header, where its selects sit */
export async function openPropertiesPanelSettings(page: Page) {
  await showCalculatorPanel(page, "properties");
  await openPanelSettings(page, "#properties-panel");
}

/** Get `PropertiesPanel`'s `QtyToggle` select input element, in its open settings */
export function getPropertiesPanelQtyToggleSelectInput(page: Page) {
  return getSelectControl(page, `${OPEN_PANEL_SETTINGS} #qty-toggle-select`);
}

/** Scope of `PropertiesPanel`'s `KeyFilterSelect`, in its open settings; control and box. */
const PROPERTIES_KEY_FILTER_SELECT = `${OPEN_PANEL_SETTINGS} #key-filter-select`;

/** Get `PropertiesPanel`'s `KeyFilter` select input element, in its open settings */
export function getPropertiesPanelKeyFilterSelectInput(page: Page) {
  return getSelectControl(page, PROPERTIES_KEY_FILTER_SELECT);
}

/** Get `PropertiesPanel`'s whole `KeyFilterSelect` — box, mark, and control — for screenshots. */
export function getPropertiesPanelKeyFilterSelectBox(page: Page) {
  return getSelectBox(page, PROPERTIES_KEY_FILTER_SELECT);
}

/**
 * Scope of the properties view, in `PropertiesPanel` on the calculator or on a recipe's page; the
 * setters below work on either.
 */
const PROPERTIES_VIEW = "#properties-view";

/** An open recipe's `tab`, which only a phone has. */
export function getRecipeTab(page: Page, tab: RecipeTab) {
  return page.getByRole("tab", { name: tab });
}

/** With a recipe open, show the part of `tab`, which a phone keeps in a tab; wider, all show. */
export async function showRecipeTab(page: Page, tab: RecipeTab) {
  await waitForHydration(page);
  const button = getRecipeTab(page, tab);
  if (await button.isVisible()) await button.click();
}

/** An open ingredient's `tab`, which only a phone has. */
export function getIngredientTab(page: Page, tab: IngredientTab) {
  return page.getByRole("tab", { name: tab });
}

/** With an ingredient open, show the part of `tab`, as {@link showRecipeTab} does a recipe's. */
export async function showIngredientTab(page: Page, tab: IngredientTab) {
  await waitForHydration(page);
  const button = getIngredientTab(page, tab);
  if (await button.isVisible()) await button.click();
}

/** On a recipe's page, show its properties as the table rather than the Overview */
export async function showRecipePropertiesAsTable(page: Page) {
  await showRecipeTab(page, RecipeTab.Properties);
  await page.getByTestId("properties-shown-as-table").click();
  await expect(page.getByTestId("properties-table-pane")).toBeVisible();
}

/** Choose the properties view's properties filter, through its settings */
export async function setPropertiesPanelKeyFilter(page: Page, keyFilter: KeyFilter) {
  await showCalculatorPanel(page, "properties");
  await setPanelSetting(page, PROPERTIES_VIEW, "#key-filter-select", keyFilter);
}

/** Choose the properties view's units by their short label, through its settings */
export async function setPropertiesPanelQtyToggle(page: Page, label: string) {
  await showCalculatorPanel(page, "properties");
  await setPanelSetting(page, PROPERTIES_VIEW, "#qty-toggle-select", label);
}

/** Choose how the properties view compares references, by short label, through its settings */
export async function setPropertiesPanelDeltaToggle(page: Page, label: string) {
  await showCalculatorPanel(page, "properties");
  await setPanelSetting(page, PROPERTIES_VIEW, "#delta-toggle-select", label);
}

/** Get the header's Display settings button, which opens the theme and grouping panel */
export function getDisplaySettingsButton(page: Page) {
  return page.locator("#display-settings-button");
}

/** Get the header's Display settings panel; see {@link openDisplaySettings} */
export function getDisplaySettingsPanel(page: Page) {
  return page.getByTestId("display-settings-panel");
}

/** Open the header's Display settings panel, unless it is already open */
export async function openDisplaySettings(page: Page) {
  const panel = getDisplaySettingsPanel(page);
  if (!(await panel.isVisible())) await getDisplaySettingsButton(page).click();
  await expect(panel).toBeVisible();
}

/** Pick `label` in the Display settings toggle `toggleId`, then close the panel */
async function setDisplaySetting(page: Page, toggleId: string, label: string) {
  await openDisplaySettings(page);
  const option = getDisplaySettingsPanel(page)
    .locator(`#${toggleId}`)
    .getByRole("radio", { name: label, exact: true });
  await option.click();
  await expect(option).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
  await expect(getDisplaySettingsPanel(page)).toBeHidden();
}

/** Choose the theme by its label, "Light", "Dark" or "System", through Display settings */
export async function setTheme(page: Page, label: "Light" | "Dark" | "System") {
  await setDisplaySetting(page, "theme-toggle", label);
}

/** Choose the global `GroupBy` grouping, through Display settings */
export async function setGroupBy(page: Page, groupBy: GroupBy) {
  await setDisplaySetting(page, "group-by-toggle", GROUP_BY_LABELS[groupBy]);
}

/** Get the header's Sign in button, shown to signed-out visitors in place of the account menu */
export function getSignInButton(page: Page) {
  return page.locator("#sign-in-button");
}

/** Get the header's avatar button, which opens the account menu when signed in */
export function getAccountMenuButton(page: Page) {
  return page.locator("#account-menu-button");
}

/** Get the header's open account menu; see {@link openAccountMenu} */
export function getAccountMenuPanel(page: Page) {
  return page.getByTestId("account-menu-panel");
}

/** Open the header's account menu, unless it is already open */
export async function openAccountMenu(page: Page) {
  const panel = getAccountMenuPanel(page);
  if (!(await panel.isVisible())) await getAccountMenuButton(page).click();
  await expect(panel).toBeVisible();
}

/** The calculator header's Edit layout button, shown while the panels are locked in place */
export function getEditLayoutButton(page: Page) {
  return page.locator("#edit-layout-button");
}

/** The calculator header's Done button, shown while the layout is being edited */
export function getDoneEditingLayoutButton(page: Page) {
  return page.locator("#done-editing-layout-button");
}

/** Unlock the calculator's panels with the header's Edit layout, if they aren't unlocked yet */
export async function startEditingLayout(page: Page) {
  const done = getDoneEditingLayoutButton(page);
  if (!(await done.isVisible())) await getEditLayoutButton(page).click();
  await expect(done).toBeVisible();
}

/** Get `CompositionBreakdownPanel`'s recipe selector element, in its open settings */
export function getCompositionBreakdownPanelRecipeSelector(page: Page) {
  return getSelectControl(page, `${OPEN_PANEL_SETTINGS} #recipe-selection`);
}

/** Open `CompositionBreakdownPanel`'s settings, behind the gear in its header */
export async function openCompositionBreakdownPanelSettings(page: Page) {
  await showCalculatorPanel(page, "composition");
  await openPanelSettings(page, "#composition-breakdown-panel");
}

/** Scope of `CompositionBreakdownPanel`'s `QtyToggleSelect`, in its open settings. */
const BREAKDOWN_QTY_TOGGLE_SELECT = `${OPEN_PANEL_SETTINGS} #qty-toggle-select`;

/** Get `CompositionBreakdownPanel`'s `QtyToggle` select input element, in its open settings */
export function getCompositionBreakdownPanelQtyToggleSelectInput(page: Page) {
  return getSelectControl(page, BREAKDOWN_QTY_TOGGLE_SELECT);
}

/** Get `CompositionBreakdownPanel`'s whole `QtyToggleSelect` — box, mark, control. */
export function getCompositionBreakdownPanelQtyToggleSelectBox(page: Page) {
  return getSelectBox(page, BREAKDOWN_QTY_TOGGLE_SELECT);
}

/** Get `CompositionBreakdownPanel`'s `KeyFilter` select input element, in its open settings */
export function getCompositionBreakdownPanelKeyFilterSelectInput(page: Page) {
  return getSelectControl(page, `${OPEN_PANEL_SETTINGS} #key-filter-select`);
}

/** Choose `CompositionBreakdownPanel`'s properties filter, through its settings */
export async function setCompositionBreakdownPanelKeyFilter(page: Page, keyFilter: KeyFilter) {
  await showCalculatorPanel(page, "composition");
  await setPanelSetting(page, "#composition-breakdown-panel", "#key-filter-select", keyFilter);
}

/** Show the recipe labelled `label` in `CompositionBreakdownPanel`, through its settings */
export async function setCompositionBreakdownPanelRecipe(page: Page, label: string) {
  await keepingScroll(page, async () => {
    await openCompositionBreakdownPanelSettings(page);
    const select = getCompositionBreakdownPanelRecipeSelector(page);
    // The recipe select is not rendered if it was previously set to Main and only the main recipe
    // is non-empty. In that case, it's already in the correct state, so we skip selecting the
    // recipe when the select is absent.
    if (await select.isVisible()) await selectOption(page, select, label);
    await closePanelSettings(page);
  });
}

/** Choose `CompositionBreakdownPanel`'s units by their short label, through its settings */
export async function setCompositionBreakdownPanelQtyToggle(page: Page, label: string) {
  await showCalculatorPanel(page, "composition");
  await setPanelSetting(page, "#composition-breakdown-panel", "#qty-toggle-select", label);
}

/** Choose `PropertiesChartPanel`'s meter scale by its short label, through its settings */
export async function setPropertiesChartPanelNormMode(page: Page, label: string) {
  await showCalculatorPanel(page, "props-chart");
  await setPanelSetting(page, "#properties-chart-panel", "#normalize-toggle-select", label);
}

/**
 * Get `PropertiesPanel`'s value cell element for the given property key and recipe index, which
 * counts recipe columns only, not the delta columns between them.
 */
export function getPropertiesPanelValueElement(
  page: Page,
  propKey: PropKey,
  recipeIdx: number = 0,
) {
  return page
    .locator("#properties-panel table tbody tr")
    .filter({ has: page.locator("td", { hasText: prop_key_as_med_str(propKey) }) })
    .locator("td.comp-val:not([data-delta])")
    .nth(recipeIdx);
}

/**
 * Compute the rendered column index for `recipeId` in panels that drop empty reference slots.
 *
 * Mirrors `filterActiveSlots` (see `lib/recipe.ts`): the main slot is always at column 0, and each
 * populated reference slot occupies the next column in slot-index order. With a gap (e.g. Main +
 * RefB but not RefA), RefB renders at column 1 even though its logical slot index is 2.
 */
export function renderedRecipeColumnIdx(
  recipeId: RecipeID,
  populatedRecipeIds: RecipeID[],
): number {
  const slotIdx = recipeIdToIdx(recipeId);
  if (slotIdx === 0) return 0;

  const refSlots = populatedRecipeIds.map(recipeIdToIdx).filter((idx) => idx !== 0);
  const pos = refSlots.indexOf(slotIdx);

  verify(pos !== -1, `${recipeId} (slot ${slotIdx}) is not in populatedRecipeIds`);
  return 1 + pos;
}

/** Get all header cell elements in the `CompositionBreakdownTable` */
export function getCompositionBreakdownTableHeaders(page: Page) {
  return page.locator("#composition-breakdown-panel #composition-breakdown-table table thead th");
}

/** Get the `CompBreakdownTable`'s value cell element for the given ingredient index and comp key */
export async function getCompositionBreakdownTableValueElement(
  page: Page,
  ingIdx: number,
  compKey: CompKey,
) {
  const headersTxt = await getCompositionBreakdownTableHeaders(page).allTextContents();
  const colIdx = headersTxt.findIndex((text) => text.includes(comp_key_as_med_str(compKey)));

  return page
    .locator("#composition-breakdown-panel #composition-breakdown-table table tbody tr")
    .nth(ingIdx)
    .locator("td")
    .nth(colIdx);
}

/** Write text to the clipboard, using browser-appropriate permissions */
export async function pasteToClipboard(page: Page, browserName: string, text: string) {
  if (browserName === "webkit") {
    throw new Error("Clipboard API not supported in WebKit/Safari");
  }

  const permissions = browserName === "firefox" ? [] : ["clipboard-read", "clipboard-write"];
  await page.context().grantPermissions(permissions);

  await page.evaluate(async (text) => {
    await navigator.clipboard.writeText(text);
  }, text);
}

/** Get the Paste button element */
export function getPasteButton(page: Page) {
  return page.getByRole("button", { name: "Paste" });
}

/** Get the recipe-editor Clear button element */
export function getClearButton(page: Page) {
  return page.getByRole("button", { name: "Clear recipe", exact: true });
}

/** Get signin page email input element */
export function getSigninEmailInput(page: Page) {
  return page.getByPlaceholder("Email");
}

/** Get signin page password input element */
export function getSigninPasswordInput(page: Page) {
  return page.getByPlaceholder("Password");
}

/** Get signin page submit button element for signing in with email */
export function getSigninWithEmailButton(page: Page) {
  return page.getByRole("button", { name: /sign in with email/i });
}

/** Get signup page name input element */
export function getSignupNameInput(page: Page) {
  return page.getByPlaceholder("Name");
}

/** Get signup page email input element */
export function getSignupEmailInput(page: Page) {
  return page.getByPlaceholder("Email");
}

/** Get signup page password input element */
export function getSignupPasswordInput(page: Page) {
  return page.getByPlaceholder("Password (min. 8 characters)");
}

/** Get signup page confirm password input element */
export function getSignupConfirmPasswordInput(page: Page) {
  return page.getByPlaceholder("Confirm password");
}

/** Get signup page submit button element for creating an account */
export function getSignupButton(page: Page) {
  return page.locator("#signup-button");
}

/** Elements used to verify recipe paste, so they can be set up outside of benchmark loops */
export type RecipeUpdateCheckElements = {
  ingIdx: number;
  ingName: Locator;
  ingQtyInput: Locator;
  propServingTemp: Locator;
  ingCompPac: Locator;
};

/**
 * Find elements to check for recipe paste/updates, based on ingredient index
 *
 * **Note:** This function may fail if component aren't configured correctly, e.g. if
 * `RecipeEditor`'s recipe-select isn't set to the correct recipe, if `CompositionBreakdownPanel`'s
 * key filter isn't set to 'All' or if its recipe-select isn't set to the correct recipe, etc. It is
 * the responsibility of the caller to ensure that components are in the correct state before
 * calling this function. See `configureComponentsForRecipeUpdateCheck` for a helper function.
 */
export async function getRecipeUpdateCheckElements(
  page: Page,
  recipeId: RecipeID,
  ingIdx: number = PASTE_CHECK_DEFAULT_ING_IDX,
  populatedRecipeIds?: RecipeID[],
): Promise<RecipeUpdateCheckElements> {
  const recipeIdx = populatedRecipeIds
    ? renderedRecipeColumnIdx(recipeId, populatedRecipeIds)
    : recipeIdToIdx(recipeId);

  const servingTempPropKey = PropKey.ServingTemp;

  const ingName = getIngredientNameAtIdx(page, ingIdx);
  const ingQtyInput = getIngredientQtyInputAtIdx(page, ingIdx);
  const propServingTemp = getPropertiesPanelValueElement(page, servingTempPropKey, recipeIdx);
  const ingCompPac = await getCompositionBreakdownTableValueElement(page, ingIdx, CompKey.TotalPAC);

  return { ingIdx, ingName, ingQtyInput, propServingTemp, ingCompPac };
}

/** Helper function to set up components for recipe update checks; a phone is left on the recipe */
export async function configureComponentsForRecipeUpdateCheck(page: Page, recipeId: RecipeID) {
  await selectRecipeEditorSlot(page, recipeIdToOption(recipeId));
  await setCompositionBreakdownPanelKeyFilter(page, KeyFilter.All);
  await setCompositionBreakdownPanelRecipe(page, recipeIdToOption(recipeId));
  await showCalculatorPanel(page, "recipe");
}

/** Expected values for a recipe update after paste or quantity change */
export type ExpectedRecipeUpdate = {
  ingIdx: number;
  ingName: string;
  ingQty: string;
  servingTemp: string;
  ingCompPac: string;
};

/** Get expected values for recipe update from light recipe and WASM bridge calculations */
export function getExpectedRecipeUpdateValues(
  lightRecipe: LightRecipe,
  ingIdx: number = PASTE_CHECK_DEFAULT_ING_IDX,
): ExpectedRecipeUpdate {
  const ingName = lightRecipe[ingIdx][0];
  const ingQty = lightRecipe[ingIdx][1];

  const mixProps = WASM_BRIDGE.calculate_recipe_mix_properties(lightRecipe);
  const servingTempVal = getMixProperty(mixProps, PropKey.ServingTemp);

  const ingCompPacVal = WASM_BRIDGE.get_ingredient_by_name(ingName).get_comp(CompKey.TotalPAC);

  const servingTemp = formatCompositionValue(servingTempVal);
  const ingCompPac = applyQtyToggleAndFormat(
    ingCompPacVal,
    ingQty,
    undefined,
    QtyToggle.Quantity,
    true,
  );

  return { ingIdx, ingName, ingQty: ingQty.toString(), servingTemp, ingCompPac };
}

/** Create `updateCount` expected recipe update values for a given ingredient in a light recipe */
export function makeExpectedRecipeUpdates(
  updateCount: number,
  lightRecipe: LightRecipe,
  ingIdx: number,
): ExpectedRecipeUpdate[] {
  const localLightRecipe = [...lightRecipe];
  const updates: ExpectedRecipeUpdate[] = [];

  for (let i = 0; i < updateCount; i++) {
    localLightRecipe[ingIdx][1] += 1;
    updates.push(getExpectedRecipeUpdateValues(localLightRecipe, ingIdx));
  }

  return updates;
}

/** Make expected recipe update values for multiple quantity updates for each recipe */
export function makePerRecipeQtyUpdatesExpectedValues(
  updateCount: number,
  recipeIds: RecipeID[],
  ingIdx: number,
): Map<RecipeID, Array<ExpectedRecipeUpdate>> {
  return new Map(
    recipeIds.map((id) => [id, makeExpectedRecipeUpdates(updateCount, getLightRecipe(id), ingIdx)]),
  );
}

/** Expect that recipe update elements have the expected values */
export async function expectRecipeElementsToHaveExpected(
  elements: RecipeUpdateCheckElements,
  expected: ExpectedRecipeUpdate,
  timeout?: number,
) {
  await expect(elements.ingName).toHaveText(expected.ingName, { timeout });
  await expect(elements.ingQtyInput).toHaveValue(expected.ingQty, { timeout });
  await expect(elements.propServingTemp).toHaveText(expected.servingTemp, { timeout });
  await expect(elements.ingCompPac).toHaveText(expected.ingCompPac, { timeout });
}

/**
 * Helper function to check for recipe update completion after paste or quantity change
 *
 * **Note:** This function modifies selectors to check for specific ingredient and property values,
 * so it may not leave components in the same state that they were before the function call.
 */
export async function expectRecipeUpdateCompleted(
  page: Page,
  recipeId: RecipeID,
  expected: ExpectedRecipeUpdate,
  populatedRecipeIds?: RecipeID[],
  timeout?: number,
) {
  await configureComponentsForRecipeUpdateCheck(page, recipeId);

  const elements = await getRecipeUpdateCheckElements(
    page,
    recipeId,
    expected.ingIdx,
    populatedRecipeIds,
  );
  await expectRecipeElementsToHaveExpected(elements, expected, timeout);
}

/**
 * Ingredient index to check for name and quantity equality after recipe updates
 *
 * **Note:** This corresponds to 'Fructose' in the main and reference recipes
 */
export const PASTE_CHECK_DEFAULT_ING_IDX = 6;

/**
 * Expect that a recipe paste is reflected in all the relevant components
 *
 * **Note:** This function modifies selectors to check for specific ingredient and property values,
 * so it may not leave components in the same state that they were before the function call.
 */
export async function expectRecipePasteCompleted(
  page: Page,
  recipeId: RecipeID,
  populatedRecipeIds?: RecipeID[],
  timeout?: number,
) {
  const lightRecipe = getLightRecipe(recipeId);
  const ingIdx = PASTE_CHECK_DEFAULT_ING_IDX;

  const expected = getExpectedRecipeUpdateValues(lightRecipe, ingIdx);
  await expectRecipeUpdateCompleted(page, recipeId, expected, populatedRecipeIds, timeout);
}

/**
 * Helper function to paste a recipe into a `RecipeEditor`, based on the recipe ID
 *
 * This function selects the recipe in `RecipeEditor`, pastes the recipe text to the clipboard, and
 * clicks the paste button, but does not wait for the recipe update to be reflected in the relevant
 * components. It is the responsibility of the caller to wait for the update completion if needed,
 * e.g. by calling `expectRecipePasteCompleted`.
 *
 * **Note:** This function modifies selectors to paste recipes in corresponding `RecipeEditor`
 * slots, so it may not leave components in the same state that they were before the function call.
 */
export async function pasteRecipeIntoEditor(page: Page, browserName: string, recipeId: RecipeID) {
  await selectRecipeEditorSlot(page, recipeIdToOption(recipeId));

  await pasteToClipboard(page, browserName, getRecipeText(recipeId));
  const pasteButton = getPasteButton(page);

  await waitForRecipeEditorHydrationReady(page);
  await pasteButton.click();
}

/**
 * Helper function to paste recipe and wait for update completion, used in multiple tests
 *
 * This function selects the recipe in `RecipeEditor`, pastes the recipe text to the clipboard,
 * clicks the paste button, and waits for the recipe update to be reflected in the components.
 *
 * **Note:** This function modifies selectors to paste recipes in corresponding `RecipeEditor`
 * slots, so it may not leave components in the same state that they were before the function call.
 */
export async function pasteRecipeAndWaitForUpdate(
  page: Page,
  browserName: string,
  recipeId: RecipeID,
  populatedRecipeIds?: RecipeID[],
  timeout?: number,
) {
  await pasteRecipeIntoEditor(page, browserName, recipeId);
  await expectRecipePasteCompleted(page, recipeId, populatedRecipeIds, timeout);
}

/**
 * Helper function to fill a recipe into a `RecipeEditor`, based on the recipe ID
 *
 * This function selects the recipe in `RecipeEditor`, adds each ingredient of the recipe after the
 * slot's rows and fills in its quantity, but does not wait for the recipe update to be reflected in
 * the relevant components. It is the responsibility of the caller to wait for the update completion
 * if needed, e.g. by calling `expectRecipePasteCompleted`.
 *
 * **Note:** This function modifies selectors to fill recipes in corresponding `RecipeEditor` slots,
 * so it may not leave components in the same state that they were before the function call.
 */
export async function fillRecipeIntoEditor(page: Page, recipeId: RecipeID) {
  await selectRecipeEditorSlot(page, recipeIdToOption(recipeId));

  await waitForRecipeEditorHydrationReady(page);

  const rowCount = await getIngredientNamesInEditor(page).count();
  for (const [lineIdx, [name, qty]] of getLightRecipe(recipeId).entries()) {
    await addIngredientToEditor(page, name);
    await getIngredientQtyInputAtIdx(page, rowCount + lineIdx).fill(String(qty));
  }
}

/**
 * Wait until recipe-editor hydration from local storage has settled.
 *
 * `RecipeEditor` mounts with empty rows, then rehydrates from storage in a `useEffect`. If a test
 * starts editing during that window, the hydration update can overwrite user input and produce
 * flaky assertions. We treat hydration as "ready" once the editor's rows (their names and the
 * first row's quantity) stay unchanged for a short stability window.
 */
export async function waitForRecipeEditorHydrationReady(page: Page) {
  await expect(getAddIngredientButton(page)).toBeVisible();

  const stableWindowMs = 300;
  const maxWaitMs = 5000;

  /** The editor's row names, and the first row's quantity if it has rows */
  const snapshot = async () => {
    const names = await getIngredientNamesInEditor(page).allTextContents();
    const qty = names.length > 0 ? await getIngredientQtyInputAtIdx(page, 0).inputValue() : "";
    return [...names, qty];
  };

  await expect(async () => {
    const valuesBefore = await snapshot();
    await page.waitForTimeout(stableWindowMs);
    const valuesAfter = await snapshot();

    expect(valuesBefore).toEqual(valuesAfter);
  }).toPass({ timeout: maxWaitMs });
}

/** Get the names of every ingredient row in the recipe editor, in order */
export function getIngredientNamesInEditor(page: Page) {
  return page.getByTestId("recipe-editor-table-pane").locator('tbody [data-testid$="-name"]');
}

/**
 * Helper function to fill a recipe and wait for update completion, used in multiple tests
 *
 * This function selects the recipe in `RecipeEditor`, fills each ingredient name and quantity input
 * based on the recipe, and waits for the recipe update to be reflected in the relevant components.
 *
 * **Note:** This function modifies selectors to fill recipes in corresponding slots in
 * `RecipeEditor`, so it may not leave components in the same state that they were before the call.
 */
export async function fillRecipeAndWaitForUpdate(page: Page, recipeId: RecipeID, timeout?: number) {
  await fillRecipeIntoEditor(page, recipeId);
  await expectRecipePasteCompleted(page, recipeId, undefined, timeout);
}

/**
 * Helper function to clear recipe and wait for update completion, used in multiple tests
 *
 * **Note:** This function modifies selectors to clear recipes in corresponding `RecipeEditor`
 * slots, so it may not leave components in the same state that they were before the function call.
 */
export async function clearRecipeAndWaitForUpdate(page: Page, recipeId: RecipeID) {
  const ingIdx = PASTE_CHECK_DEFAULT_ING_IDX;

  const clearButton = getClearButton(page);

  await selectRecipeEditorSlot(page, recipeIdToOption(recipeId));
  await clearButton.click();

  const elements = await getRecipeUpdateCheckElements(page, recipeId, ingIdx);
  await expect(elements.ingName).toHaveCount(0);
  await expect(elements.ingQtyInput).toHaveCount(0);
}

/* eslint-disable jsdoc/check-param-names */
/**
 * Helper function to log in as a test user using email and password credentials
 *
 * This function navigates to the sign-in page, fills in the email and password fields,
 * clicks the sign-in button, and waits for the redirect away from `/signin`. A failed sign-in
 * returns to `/signin?error=…`, so it times out rather than passing as signed in.
 *
 * It lands where the app's own flows would. From a page, it returns there, as the header's Sign in
 * button does, through NextAuth's `signIn()`. From a blank tab, it visits `/signin` directly and
 * lands on the home page, as typing the address does.
 *
 * @param testUser - An object containing the email and password of the test user
 */
export async function loginAsTestUserWithCredentials(
  page: Page,
  testUser: { email: string; password: string },
) {
  const onPage = new URL(page.url()).protocol !== "about:";
  const query = onPage ? `?${new URLSearchParams({ callbackUrl: page.url() })}` : "";
  await page.goto(`/signin${query}`);
  await getSigninEmailInput(page).fill(testUser.email);
  await getSigninPasswordInput(page).fill(testUser.password);
  await getSigninWithEmailButton(page).click();
  await page.waitForURL((url) => url.pathname !== "/signin");
}
/* eslint-enable jsdoc/check-param-names */

/**
 * Park the cursor top-right, off the content and off the sidebar's hover zone that would open the
 * peek drawer over it. Top-right stays in the cropped-out header, so it adds no hover artifacts.
 */
export async function parkCursor(page: Page) {
  await page.mouse.move((page.viewportSize()?.width ?? 1) - 1, 0);
}

/** Enum representing different playwright `Page` load states */
export enum LoadState {
  Load = "load",
  DomContentLoaded = "domcontentloaded",
  NetworkIdle = "networkidle",
}

/**
 * Helper function to navigate to a page and wait for a specific load state
 *
 * This function navigates to the given URL and waits for the specified load state to be reached.
 * By default, it waits for `LoadState::NetworkIdle`.
 *
 * It waits for hydration too, which a busy machine can reach after network idle: a click on content
 * still mounting retries as it moves, scrolling its target into view at a new alignment each time.
 *
 * It also parks the cursor: a browser may hover whatever loads beneath it, and on the sidebar's
 * hover zone that opens the peek drawer, which overlays the content until it finishes closing,
 * shortly after the cursor leaves. A click beneath it meanwhile retries and scrolls likewise, so
 * this waits for the drawer to clear the content.
 */
export async function goToPageAndWaitFor(
  page: Page,
  url: string,
  loadState: LoadState = LoadState.NetworkIdle,
) {
  await page.goto(url);
  await page.waitForLoadState(loadState);
  await parkCursor(page);
  await waitForHydration(page);
  await page.waitForFunction((contentId) => {
    const sidebar = document.getElementById("sidebar");
    if (!sidebar) return true; // No drawer: a chromeless route
    const content = document.getElementById(contentId)!;
    return sidebar.getBoundingClientRect().right <= content.getBoundingClientRect().left;
  }, APP_CONTENT_ID);
}

/**
 * Wait until the root client tree has hydrated.
 *
 * `networkidle` can be reached before React attaches its handlers, and a click in that window is
 * swallowed. `WebVitals` sets `HYDRATION_MARK` from a root effect, so the mark means it is safe.
 */
export async function waitForHydration(page: Page) {
  await page.waitForFunction(
    (mark) => performance.getEntriesByName(mark).length > 0,
    HYDRATION_MARK,
  );
}

/** Mark the window, which loading the app anew would clear. */
export async function markWindow(page: Page) {
  await page.evaluate(() => Object.assign(window, { appStayed: true }));
}

/** Whether the window keeps its mark: the app wasn't loaded anew since {@link markWindow}. */
export async function appStayed(page: Page): Promise<boolean> {
  return page.evaluate(() => "appStayed" in window);
}

/** Escape any regex metacharacters in `s` so it can be embedded in a `RegExp` literal */
function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Locator for a `.search-list-item` whose title span (the `.text-primary` child) is exactly
 * `name`. Avoids substring collisions where `hasText: name` would also match longer names
 * containing `name` as a prefix/substring (e.g. "Sugar-Free Base" vs the seeded longer
 * "Sugar-Free Base (with user-defined)").
 */
function searchListItemByName(page: Page, name: string) {
  return page
    .locator(".search-list-item")
    .filter({
      has: page.locator(".text-primary", { hasText: new RegExp(`^${escapeRegExp(name)}$`) }),
    });
}

/** On a search page, go back to the list from an entry, or Make's editor, a phone shows over it. */
export async function showSearchList(page: Page) {
  const searchInput = page.locator('input[type="search"]');
  const button = page.getByTestId("phone-back");
  // One or the other shows; waiting for it keeps an unhydrated page from passing for a wide one
  await expect(searchInput.or(button).filter({ visible: true })).toBeVisible();
  if (await button.isVisible()) await button.click();
  await expect(searchInput).toBeVisible();
}

/** On `/make-recipe`, open the editor on the current batch, which a phone keeps behind the list. */
export async function showBatchEditor(page: Page) {
  const editor = page.getByTestId("batch-editor");
  const button = page.getByTestId("current-batch-open");
  await expect(editor.or(button).filter({ visible: true })).toBeVisible();
  if (await button.isVisible()) await button.click();
  await expect(editor).toBeVisible();
}

/** The batch editor's `tab`. Only a phone has Setup, which a wider screen always shows. */
export function getBatchTab(page: Page, tab: BatchTab) {
  return page.getByRole("tab", { name: tab, exact: true });
}

/** In the batch editor, already open, show the part of `tab`. */
export async function showBatchTab(page: Page, tab: BatchTab) {
  await expect(page.getByTestId("batch-editor")).toBeVisible();
  const button = getBatchTab(page, tab);
  if (await button.isVisible()) await button.click();
}

/** On the `/recipes` page, select a recipe by its name and wait for the detail panel to appear */
export async function selectRecipeByName(page: Page, name: string) {
  await showSearchList(page);
  await searchListItemByName(page, name).first().click();
  await expect(page.locator(".search-detail-panel")).toBeVisible();
}

/** On the `/ingredients` page, select an entry by its name and wait for the detail panel */
export async function selectIngredientByName(page: Page, name: string) {
  await showSearchList(page);
  await searchListItemByName(page, name).first().click();
  await expect(page.locator(".search-detail-panel")).toBeVisible();
}

/** Navigate to the calculator and paste the given recipes, with support for missing recipe IDs */
export async function goToPageAndPasteRecipes(
  page: Page,
  browserName: string,
  recipeIds: RecipeID[],
) {
  await goToPageAndWaitFor(page, "/calculator");

  const populated: RecipeID[] = [];
  for (const recipeId of recipeIds) {
    populated.push(recipeId);
    await pasteRecipeAndWaitForUpdate(page, browserName, recipeId, populated);
  }
}

/**
 * Inject a Balancing key selection into `localStorage` before navigation, for `BalancingView` to
 * hydrate on mount. Use to control which rows appear in screenshot tests.
 */
export async function presetBalancingSelection(page: Page, propKeys: PropKey[]) {
  const key = `${STORAGE_KEYS.balancingPanelView}:selected`;

  await page.addInitScript(
    ([k, keys]) => {
      localStorage.setItem(k, JSON.stringify(keys));
    },
    [key, propKeys.map(String)] as const,
  );
}

/**
 * Inject the Balancing panel's view settings into `localStorage` before navigation: the `Custom`
 * key filter with `propKeys` picked, and how "Off by" reads. Sets up its rows without opening its
 * settings, unlike {@link selectBalancingKeyFilterCustom}.
 */
export async function presetBalancingView(
  page: Page,
  propKeys: PropKey[],
  offBy: DeltaToggle.Absolute | DeltaToggle.Relative = DeltaToggle.Relative,
) {
  await presetBalancingSelection(page, propKeys);

  const root = STORAGE_KEYS.balancingPanelView;
  await page.addInitScript(
    ([filterKey, filter, deltaKey, delta]) => {
      localStorage.setItem(filterKey, JSON.stringify(filter));
      localStorage.setItem(deltaKey, JSON.stringify(delta));
    },
    [`${root}:filter`, KeyFilter.Custom, `${root}:delta`, offBy] as const,
  );
}

/**
 * Inject a `PropKey`-to-target map into `localStorage` before navigation, for the calculator to
 * hydrate on mount. Drives the chart's target ticks and the Balancing panel in screenshot tests.
 */
export async function presetBalancingTargets(page: Page, targets: Record<string, number>) {
  await page.addInitScript(
    ([k, t]) => {
      localStorage.setItem(k, JSON.stringify(t));
    },
    [STORAGE_KEYS.balancingTargets, targets] as const,
  );
}

/** Locate a Balancing row by its `PropKey` and assert that it is visible. */
export async function locateBalancingRowByKeyAndExpectVisible(page: Page, propKey: PropKey) {
  await showCalculatorPanel(page, "balancing");
  const card = page.locator(`[data-testid="balancing-row-${propKey}"]`);
  await expect(card).toBeVisible();
  return card;
}

/** Get the Balancing toolbar's Balance button element. */
export function getBalancingBalanceButton(page: Page) {
  return page.locator('[data-testid="balancing-balance-button"]');
}

/** Get the Balancing toolbar's continuous auto-balance toggle button element. */
export function getBalancingAutoBalanceToggle(page: Page) {
  return page.locator('[data-testid="balancing-auto-balance-toggle"]');
}

/** Get the Balancing toolbar's fill-targets-from-current-recipe (M) button element. */
export function getBalancingFillAllMainButton(page: Page) {
  return page.locator('[data-testid="balancing-fill-all-main"]');
}

/** Get the recipe editor's batch size (grams) input, which Scale and Balance size the recipe to */
export function getRecipeEditorBatchSizeInput(page: Page) {
  return page.locator('[data-testid="recipe-batch-size"]');
}

/** Get the recipe editor's Scale button, which resizes the shown recipe to the batch size */
export function getRecipeEditorScaleButton(page: Page) {
  return page.locator('[data-testid="recipe-scale-button"]');
}

/** Get a Balancing row's numeric target input element for the given `PropKey`. */
export function getBalancingRowTargetInput(page: Page, propKey: PropKey) {
  return page.locator(`[data-testid="balancing-row-${propKey}-target"]`);
}

/**
 * Get a Balancing row's per-key validation issue marker for `propKey`. Present (any severity) only
 * when `validate_recipe_targets` flags that key, so it is gated on real validation output.
 */
export function getBalancingRowIssue(page: Page, propKey: PropKey) {
  return page.locator(`[data-testid="balancing-row-${propKey}-issue"]`);
}

/** Scope of `BalancingPanel`'s `KeyFilterSelect`, in its open settings; read its control and box */
const BALANCING_KEY_FILTER_SELECT = `${OPEN_PANEL_SETTINGS} #key-filter-select`;

/** Open `BalancingPanel`'s settings, behind the gear in its header, where its selects sit */
export async function openBalancingPanelSettings(page: Page) {
  await showCalculatorPanel(page, "balancing");
  await openPanelSettings(page, "#balancing-panel");
}

/** Get `BalancingPanel`'s `KeyFilter` select input element, in its open settings */
export function getBalancingPanelKeyFilterSelectInput(page: Page) {
  return getSelectControl(page, BALANCING_KEY_FILTER_SELECT);
}

/** Get `BalancingPanel`'s whole `KeyFilterSelect`: box, mark, and control, for screenshots. */
export function getBalancingPanelKeyFilterSelectBox(page: Page) {
  return getSelectBox(page, BALANCING_KEY_FILTER_SELECT);
}

/** Select `KeyFilter.Custom` in the Balancing panel so the preset key selection is honored. */
export async function selectBalancingKeyFilterCustom(page: Page) {
  await openBalancingPanelSettings(page);
  const control = getBalancingPanelKeyFilterSelectInput(page);
  await selectOption(page, control, KeyFilter.Custom);
  await closePanelSettings(page); // they cover the rows
}

/**
 * Drop focus and hover from whatever has them, such as a button just pressed or an input just
 * filled, so screenshots show neither a focus ring nor a hover highlight.
 */
export async function clearFocusAndHover(page: Page) {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await parkCursor(page);
}

/**
 * Close an open panel's settings dropdown, behind the gear in its header, with Escape.
 *
 * Escape hands focus back to the gear as if by keyboard, so it shows a focus ring, and the click
 * that opened the dropdown leaves the cursor over the gear; both are cleared, see
 * {@link clearFocusAndHover}, so the gear looks at rest in screenshots taken after.
 */
export async function closePanelSettings(page: Page) {
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("panel-settings-panel")).toBeHidden();
  await clearFocusAndHover(page);
}

/** Concatenated values of the recipe editor's ingredient quantity inputs, as a change signal. */
export async function getRecipeEditorQtyInputsSignature(page: Page): Promise<string> {
  return page
    .locator('#recipe-editor-panel input[data-testid^="recipe-row-"][data-testid$="-qty"]')
    .evaluateAll((els) => els.map((el) => (el as HTMLInputElement).value).join(","));
}

/**
 * Which set of balancing targets to seed for a balancing benchmark:
 * - `"auto"` — the app's default `KeyFilter.Auto` heuristic set (the typical real-world case).
 * - `"worst"` — worst-case (largest count, most translations, etc.) set of balanceable keys
 *               selected via `KeyFilter.Custom`; does not include all keys as some resolve to the
 *               same underlying proxies and would clash if targeted simultaneously, a hard error.
 */
export type BalancingTargetSet = "auto" | "worst";

/**
 * Set up the Balancing panel for a balancing benchmark
 *
 * Seed the target set (`"auto"` = the Auto heuristic, `"worst"` = worst-case set of balanceable
 * keys), paste `recipeId`, and fill targets from the current recipe (M button). Targets then equal
 * current values — reachable and error-free — so Balance is enabled and `representativeKey`'s issue
 * marker is clear; the caller reads that key's target back to derive perturbed values.
 *
 * **Note:** mutates panel selectors and leaves the page on the calculator with `recipeId` pasted.
 */
export async function setupBalancingPanel(
  page: Page,
  browserName: string,
  targetSet: BalancingTargetSet,
  representativeKey: PropKey,
  recipeId: RecipeID = RecipeID.Main,
) {
  if (targetSet === "worst") await presetBalancingSelection(page, getAllNativeBalancingKeys());

  await goToPageAndPasteRecipes(page, browserName, [recipeId]);

  if (targetSet === "worst") await selectBalancingKeyFilterCustom(page);

  await locateBalancingRowByKeyAndExpectVisible(page, representativeKey);
  await getBalancingFillAllMainButton(page).click();
}

/**
 * The recipes, then ingredients, a round trip selects in turn: two of each, so every visit swaps
 * the detail panel's content, whichever entry the page kept selected from the last.
 */
const ROUND_TRIP_RECIPES = ["Standard Base", "French Variation"];
const ROUND_TRIP_INGREDIENTS = ["Sucrose", "Whole Milk"];

/**
 * The docs a round trip reads: a Markdown page, whose article links to the Reference, then a
 * chapter of the Reference, which it opens from the API docs' frame.
 */
const ROUND_TRIP_DOCS_PAGE = "/docs/overview";
const ROUND_TRIP_REFERENCE_CHAPTER = "/docs/reference/freezing-point-depression";

/**
 * The API docs' page a round trip opens, by the sidebar's API item, then the link it follows in
 * their frame, the route the address bar follows the frame to, and the link there back up to the
 * page, which links out to {@link ROUND_TRIP_REFERENCE_CHAPTER}.
 */
const ROUND_TRIP_API_DOCS_PAGE = "/rustdoc/sci_cream/index.html";
const ROUND_TRIP_API_DOCS_LINK = "recipe/index.html";
const ROUND_TRIP_API_DOCS_LINKED = "/rustdoc/sci_cream/recipe/index.html";
const ROUND_TRIP_API_DOCS_BACK_LINK = "../index.html";

/** Select the entry named `name` on the page's search list, and wait for its detail panel. */
async function selectEntry(page: Page, name: string, select: typeof selectRecipeByName) {
  await select(page, name);
  const detail = page.locator(".search-detail-panel");
  await expect(detail.getByRole("heading", { name, exact: true })).toBeVisible();
}

/** Move the mouse off the link just followed, clear of the sidebar. */
async function moveMouseClearOfSidebar(page: Page) {
  // Left over the docs' contents, beside the sidebar, the mouse would open its peek drawer
  const size = page.viewportSize();
  if (size) await page.mouse.move(size.width * 0.75, size.height / 2);
}

/** Follow the docs page's own link to `href`, not their contents'. */
async function followDocsLink(page: Page, href: string) {
  await page.locator(`.doc-content a[href="${href}"]`).first().click();
  await page.waitForURL(`**${href}`);
  await moveMouseClearOfSidebar(page);
}

/**
 * Follow the link to `href` in the API docs' frame, once the frame has loaded the page the address
 * bar names, then wait for the address bar to name `route`. A link clicked before the page loads is
 * lost: see the fixme in `rustdoc.spec.ts`.
 */
async function followApiDocsLink(page: Page, href: string, route: string) {
  const named = rustdocFileOf(new URL(page.url()).pathname);
  await page.waitForFunction((file) => {
    const docs = document.querySelector<HTMLIFrameElement>('iframe[title="API documentation"]');
    const shown = docs?.contentDocument;
    return shown?.location.pathname === file && shown.readyState === "complete";
  }, named);

  const apiDocs = page.frameLocator('iframe[title="API documentation"]');
  await apiDocs.locator(`#main-content a[href="${href}"]`).first().click();
  await page.waitForURL(`**${route}`);
  await moveMouseClearOfSidebar(page);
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
 * each on the way: selecting recipes and ingredients, reading the docs by their pages' links, an
 * article's among them, and the API docs by their frame's, within them and out to the Reference.
 * The blog has no published post to open, so its index is all a trip visits. The sidebar must
 * already be reachable; see {@link showSidebarItems}.
 *
 * Every move is a client-side navigation, whose URL Next changes as it commits the page, so a move
 * waits only for its URL. Waiting for `networkidle` would describe the document's first load, and
 * once the frame has loaded a page, Playwright never reaches it again for the page.
 */
export async function doRoundTrip(page: Page) {
  await navigateViaSidebar(page, "/recipes");
  for (const name of ROUND_TRIP_RECIPES) await selectEntry(page, name, selectRecipeByName);

  await navigateViaSidebar(page, "/ingredients");
  for (const name of ROUND_TRIP_INGREDIENTS) await selectEntry(page, name, selectIngredientByName);

  await navigateViaSidebar(page, "/docs");
  await followDocsLink(page, ROUND_TRIP_DOCS_PAGE);
  await scrollThrough(page);
  // The overview's article links to the Reference
  await followDocsLink(page, "/docs/reference");

  await navigateViaSidebar(page, ROUND_TRIP_API_DOCS_PAGE);
  await followApiDocsLink(page, ROUND_TRIP_API_DOCS_LINK, ROUND_TRIP_API_DOCS_LINKED);
  await followApiDocsLink(page, ROUND_TRIP_API_DOCS_BACK_LINK, ROUND_TRIP_API_DOCS_PAGE);
  // A link to rustdoc's `docs` page, which the frame sends to the app's Reference
  await followApiDocsLink(page, ROUND_TRIP_REFERENCE_CHAPTER, ROUND_TRIP_REFERENCE_CHAPTER);
  await scrollThrough(page);

  await navigateViaSidebar(page, "/blog");
  await navigateViaSidebar(page, "/calculator");
}
