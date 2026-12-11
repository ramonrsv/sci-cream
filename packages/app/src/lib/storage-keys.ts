/**
 * Version of the sci-cream keys in saved selections, watcher targets, and priorities: `PropKey`
 * names, and `CompKey` numbers in the composition views. This should be bumped, which resets that
 * saved state, whenever the variants of `CompKey`, `RatioKey`, or `FpdKey` change in name or order.
 */
const SCI_CREAM_KEYS_VERSION = 3;
const SCKV = `@${SCI_CREAM_KEYS_VERSION}`;

/**
 * All keys of state that outlives a component: in `localStorage` (`usePersistedState`), or in
 * memory across client-side navigation but not a reload (`useRetainedState`).
 *
 * Per-view state uses a root key plus a colon-separated suffix, e.g. `${root}:qty`,
 * `${root}:filter`, `${root}:recipeIdx`, and one root can hold leaves in both stores. Roots are
 * listed below, with their retained leaves marked; {@link leafKey} derives the full leaf keys
 * inside the colocated hooks (`useQtyToggleState`, `useKeyFilterState`, `useRecipeIdxState`).
 */
export const STORAGE_KEYS = {
  recipeStores: "recipe-stores",
  sidebarPinned: "sidebar-pinned",
  calculatorLayouts: "calculator-layouts",
  calculatorProfile: "calculator-profile",
  groupBy: "group-by",

  // ---- Watchers: targets, priorities, total, show toggles; keys via useKeyFilterState -----------
  watcherTargets: `watcher-targets${SCKV}`,
  watcherPriorities: `watcher-priorities${SCKV}`,
  watcherTotal: "watcher-total",
  watcherShowRange: "watcher-show-range",
  watcherShowTarget: "watcher-show-target",
  watcherShowRefs: "watcher-show-refs",

  // ---- Per-view roots: ${root}:qty | :filter | :selected; retained :recipeIdx | :slot -----------
  propertiesPanelView: `properties-panel-view${SCKV}`,
  propertiesOverviewPanelView: `properties-overview-panel-view${SCKV}`, // Also :profile-open
  compositionBreakdownPanelView: `composition-breakdown-panel-view${SCKV}`,
  propertiesChartPanelView: `properties-chart-panel-view${SCKV}`,
  watchersPanelView: `watchers-panel-view${SCKV}`,
  recipeEditorPanel: "recipe-editor-panel",
  recipeSearchPropertiesView: `recipe-search-properties-view${SCKV}`,
  recipeSharePropertiesView: `share-properties-view${SCKV}`,
  recipeShareLoadAction: "share-load-action",
  ingredientSearchCompositionView: `ingredient-search-composition-view${SCKV}`,
  ingredientShareCompositionView: `ingredient-share-composition-view${SCKV}`,

  // ---- Markdown-field roots, one per render site: ${root}:tab -----------------------------------
  recipeSearchComments: "recipe-search-comments",
  makeRecipeNotes: "make-recipe-notes",

  // ---- Search roots: ${root}:source; retained :query | :entry -----------------------------------
  recipeSearch: "recipe-search", // Also :favourites | :rating; retained :slot | :version
  ingredientSearch: "ingredient-search",

  // ---- Make-recipe ------------------------------------------------------------------------------
  // The owner's working batch; also the batch list's root: ${root}:favourites, retained :query
  makeRecipeBatch: "make-recipe-batch",
  // Per-batch checkoff state: ${root}:h<hash> per batch, plus ${root}:index, the MRU for eviction
  makeRecipeChecklist: "make-recipe-checklist",
  // The owner's container colors, in the order recipes take them (see `batch-colors.ts`)
  makeRecipeColors: "make-recipe-colors",
} as const;

/**
 * Derives the leaf key `${root}:${suffix}`, or `undefined` without a root, which makes
 * `usePersistedState` and `useRetainedState` behave as plain `useState`.
 *
 * @example leafKey("properties-panel-view", "qty") // → "properties-panel-view:qty"
 */
export function leafKey(root: string | undefined, suffix: string): string | undefined {
  return root !== undefined ? `${root}:${suffix}` : undefined;
}
