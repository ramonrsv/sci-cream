/**
 * Version of the sci-cream keys in saved selections, balancing targets, and priorities: `PropKey`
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
  calculatorTabs: "calculator-tabs", // Root of its phone tabs: retained :tab | :panels
  groupBy: "group-by",
  batchSize: "batch-size", // Set in the recipe editor, kept by Balance
  ingredientSpecShownAs: "ingredient-spec-shown-as", // List or JSON, for every ingredient's details
  recentIngredients: "recent-ingredients", // Names picked last in the recipe editor, newest first
  trackingOptOut: "tracking-opt-out", // Caches the signed-in user's opt-out of Vercel's analytics

  // ---- Balancing: targets, priorities, show toggles; keys via useKeyFilterState -----------------
  balancingTargets: `balancing-targets${SCKV}`,
  balancingPriorities: `balancing-priorities${SCKV}`,

  // ---- Per-view roots: ${root}:qty | :filter | :selected; retained :recipeIdx -------------------
  propertiesPanelView: `properties-panel-view${SCKV}`,
  propertiesOverviewPanelView: `properties-overview-panel-view${SCKV}`, // Also :profile-open
  compositionBreakdownPanelView: `composition-breakdown-panel-view${SCKV}`,
  propertiesChartPanelView: `properties-chart-panel-view${SCKV}`,
  fpdGraphPanelRange: "fpd-graph-panel-range", // Focus or Full
  balancingPanelView: `balancing-panel-view${SCKV}`,
  recipeEditorPanel: "recipe-editor-panel",
  recipeSearchPropertiesView: `recipe-search-properties-view${SCKV}`,
  recipeSharePropertiesView: `share-properties-view${SCKV}`,
  ingredientSearchCompositionView: `ingredient-search-composition-view${SCKV}`,
  ingredientShareCompositionView: `ingredient-share-composition-view${SCKV}`,

  // ---- Markdown-field roots, one per render site: ${root}:mode ----------------------------------
  recipeSearchComments: "recipe-search-comments",
  makeRecipeNotes: "make-recipe-notes",

  // ---- Search roots: ${root}:source; retained :query | :entry -----------------------------------
  recipeSearch: "recipe-search", // Also :favourites | :rating; retained :version | :tab
  ingredientSearch: "ingredient-search", // Also retained :categories | :tab

  // ---- Make-recipe ------------------------------------------------------------------------------
  // The owner's working batch; also the root of the batch list, ${root}:favourites, retained
  // :query, and of the editor's tabs, retained :tab
  makeRecipeBatch: "make-recipe-batch",
  // Per-batch checkoff state: ${root}:h<hash> per batch, plus ${root}:index, the MRU for eviction
  makeRecipeChecklist: "make-recipe-checklist",
  // The owner's container colors, in the order recipes take them (see `batch-colors.ts`)
  makeRecipeColors: "make-recipe-colors",
  // Source ids (`slot:<n>`, `recipe:<id>`) added to a batch last, newest first
  makeRecipeRecent: "make-recipe-recent",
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
