/** Maximum number of supported recipe slots; main recipe and two reference recipes */
export const MAX_RECIPES = 3;
/**
 * Number of ingredient row slots a recipe holds in the data model, and so the upper bound on the
 * rows any recipe table renders. The editor renders only the filled rows; the composition
 * breakdown derives its count per pane with `useVisibleRows`.
 */
export const RECIPE_TOTAL_ROWS = 20;

/** Icon size (px) for grid drag handles. */
export const DRAG_HANDLE_ICON_SIZE = 17;
/** Icon size (px) for component action buttons. */
export const COMPONENT_ACTION_ICON_SIZE = 20;
/**
 * Icon size (px) for the recipe editor's rows, its lock-all and its Add ingredient button:
 * smaller than the toolbar's, to leave the name room beside a row's chevron, lock and remove.
 */
export const RECIPE_EDITOR_ICON_SIZE = COMPONENT_ACTION_ICON_SIZE - 6;
/** Icon size (px) for action buttons inside an entity-search detail panel. */
export const DETAIL_PANEL_ACTION_ICON_SIZE = 14;
/** Icon size (px) for the markers in a search list item, matching the `text-xs` line they share. */
export const LIST_ITEM_MARKER_ICON_SIZE = 12;
/** Icon size (px) for the mark naming a toolbar select, sized under its `text-sm` label. */
export const SELECT_ICON_SIZE = 14;
/** Icon size (px) for the check on a category filter chip and its Clear, matching `text-xs`. */
export const CATEGORY_CHIP_ICON_SIZE = 12;
/** Icon size (px) for the arrows at each end of the category filter's row. */
export const CATEGORY_ARROW_ICON_SIZE = 14;
/** Icon size (px) for a rail nav's disclosure chevron, under its `text-sm` label. */
export const RAIL_NAV_ICON_SIZE = 14;
/** Icon size (px) for a data file intro's disclosure chevron, under its `text-sm` label. */
export const FILE_INTRO_ICON_SIZE = 14;

/**
 * Least width of a tile of an ingredient's figures on its page, so short ones like PAC and Fats
 * come out even. Five this wide stay on one line in the 294px a 360px phone leaves them.
 */
export const INGREDIENT_FIGURE_MIN_W = "*:min-w-13";

/** Icon size (px) for the arrows and marks in the bar over a phone's full-screen side. */
export const PHONE_BAR_ICON_SIZE = 18;

/**
 * Height of the box a saved recipe's comments are edited in. On a phone, where the comments have a
 * tab to themselves, it fills the screen under the header, the recipe's name, and the tabs, with
 * room for the Save button below it.
 */
export const RECIPE_COMMENTS_BOX_H = "min-h-47 max-md:min-h-[max(11.75rem,calc(100dvh-27rem))]";

/** Icon size (px) used in the header. */
export const HEADER_ICON_SIZE = 20;
/** Icon size (px) used in the navbar. */
export const NAVBAR_ICON_SIZE = 20;
/** Diameter (px) of the avatar on the header's account menu button. */
export const AVATAR_SIZE = 28;
/** Diameter (px) of the avatar at the top of the open account menu. */
export const MENU_AVATAR_SIZE = 36;
/** Icon size (px) beside the account menu's items and on the header's Sign in button. */
export const ACCOUNT_MENU_ITEM_ICON_SIZE = 16;
/** Icon size (px) for the account menu button's chevron, smaller than the avatar beside it. */
export const ACCOUNT_MENU_CHEVRON_ICON_SIZE = 14;
/** Icon size (px) for the marks on the Display settings theme options, under `text-sm`. */
export const THEME_OPTION_ICON_SIZE = 14;
/** Icon size (px) for the flag on the admin overview's open reports line, under `text-sm`. */
export const ADMIN_REPORTS_ICON_SIZE = 16;
/** Height (px) of a column chart's plot, with the room above its tallest column for a value. */
export const COLUMN_CHART_HEIGHT_PX = 120;
/** Icon size (px) on the header's Edit layout, Reset and Done buttons, beside a `text-sm` label. */
export const LAYOUT_EDIT_ICON_SIZE = 16;
/** Icon size (px) beside each notifications drawer entry, and on its Mark all read button. */
export const NOTIFICATION_ENTRY_ICON_SIZE = 16;
/** Icon size (px) of the notifications drawer's close button, at the drawer's top corner. */
export const NOTIFICATIONS_CLOSE_ICON_SIZE = 18;

/** Whether the sidebar is pinned open by default. */
export const DEFAULT_SIDEBAR_PINNED = false;

/**
 * The media query Tailwind's `md:` compiles to, the one width at which the layout switches between
 * mobile and desktop. In `rem`, so script and CSS agree whatever the browser's font size.
 */
export const MD_MEDIA_QUERY = "(width >= 48rem)";

// ---- Width atoms (per breakpoint), composed into the state widths below ----------------------

/** Mobile: sidebar fully hidden. */
export const SIDEBAR_W_HIDDEN_SM = "w-0";
/** Mobile: icon-only rail. */
export const SIDEBAR_W_RAIL_SM = "w-14";
/** Desktop: icon-only rail. */
export const SIDEBAR_W_RAIL_LG = "md:w-18";
/** Mobile: full-width drawer. */
export const SIDEBAR_W_EXPANDED_SM = "w-54";
/** Desktop: full width. */
export const SIDEBAR_W_EXPANDED_LG = "md:w-58";
/** Mobile: in-flow gutter beside the hidden drawer. */
export const SIDEBAR_W_SPACER_SM = "w-4";

// ---- Composed state widths (mobile base + desktop `md:`) -------------------------------------

/** Unpinned sidebar: hidden on mobile, rail on desktop. */
export const SIDEBAR_W_REST = `${SIDEBAR_W_HIDDEN_SM} ${SIDEBAR_W_RAIL_LG}`;
/** Pinned sidebar: rail on mobile, expanded on desktop. */
export const SIDEBAR_W_PINNED = `${SIDEBAR_W_RAIL_SM} ${SIDEBAR_W_EXPANDED_LG}`;
/** Peek overlay drawer: expanded at both breakpoints. */
export const SIDEBAR_W_PEEK = `${SIDEBAR_W_EXPANDED_SM} ${SIDEBAR_W_EXPANDED_LG}`;

/** Unpinned in-flow spacer: mobile gutter, rail on desktop. */
export const SIDEBAR_W_SPACER_REST = `${SIDEBAR_W_SPACER_SM} ${SIDEBAR_W_RAIL_LG}`;
/** Pinned in-flow spacer: matches the pinned sidebar width. */
export const SIDEBAR_W_SPACER_PINNED = SIDEBAR_W_PINNED;

/** Unpinned header-left: rail at both breakpoints (logo/hamburger stays tappable on mobile). */
export const HEADER_W_REST = `${SIDEBAR_W_RAIL_SM} ${SIDEBAR_W_RAIL_LG}`;
/** Pinned header-left: matches the pinned sidebar width. */
export const HEADER_W_PINNED = SIDEBAR_W_PINNED;
/** Peek header-left: matches the peek sidebar width. */
export const HEADER_W_PEEK = SIDEBAR_W_PEEK;

/** Header height, and the in-flow spacer that has to match it. Reads the `--header-h` metric. */
export const HEADER_H = "h-(--header-h)";

// ----  Fixed sizes for react-grid-layout components ----------------------------------------------

// These values are carefully chosen so that the fixed height components (RecipeGrid, IngCompGrid)
// and the grid container heights match exactly, so that there is enough margin after the components
// to accommodate a possible scrollbar, and so that REACT_GRID_COMPONENT_HEIGHT is a whole unit so
// that we can resize components back to their original size (resize is only allowed in whole units)
//
// @todo REACT_GRID_COMPONENT_HEIGHT * REACT_GRID_ROW_HEIGHT != STD_COMPONENT_H_PX; I don't
// understand what's going on here, but I'm sick of trying to get react-grid-layout to behave, so
// leaving it like this for now; it seems to work well, at least on Chrome and on a 1440p display.

/** Height of a grid component in react-grid-layout units. */
export const REACT_GRID_COMPONENT_HEIGHT = 11;
/** Pixel height of a single react-grid-layout row unit. */
export const REACT_GRID_ROW_HEIGHT = 36;
/** Standard fixed height (px) for full-height grid components such as `RecipeGrid` */
export const STD_COMPONENT_H_PX = 596;

// ----  Recipe/breakdown table row metrics --------------------------------------------------------

// Derived from the Tailwind classes on the rows themselves, not measured at runtime, so they must
// be updated alongside those classes. Callers compose their own `<thead>` height from these;
// `useVisibleRows` divides by them, so being a few px out only ever gains or loses a single row.

/** Rendered height (px) of a table's column-header `<tr>` (its `h-7`). */
export const TABLE_COL_HEADER_H_PX = 28;
/** Rendered height (px) of a table's body or totals `<tr>` (their `h-6.5`). */
export const TABLE_BODY_ROW_H_PX = 26;
/**
 * Width of a Properties or Composition value cell: 1.5x its 6-character figure and `px-1.25`
 * padding. Their name column has no width of its own, so the value columns grow into width the
 * names don't need up to this, and shrink back to their figures when the table is tight.
 */
export const TABLE_VALUE_CELL_W = "w-[calc(1.5*(6ch+0.625rem))]";

// ----  Search picker list metrics (ingredient and recipe pickers) --------------------------------

// The picker's list is virtual, so it sizes itself from these rather than measuring its options;
// the jsdom test setup gives them the same heights, so tests render the options a browser would.

/** Rendered height (px) of one search picker option (its `select-option` padding and line). */
export const SEARCH_PICKER_OPTION_HEIGHT_PX = 32;
/** Most a search picker's list grows to (px), nine options, before it scrolls. */
export const SEARCH_PICKER_LIST_MAX_HEIGHT_PX = 9 * SEARCH_PICKER_OPTION_HEIGHT_PX;
/** Icon size (px) for the search mark inside a search field, before its text. */
export const SEARCH_INPUT_ICON_SIZE = 14;
/** Icon size (px) for the search mark beside a search picker's `text-sm` input. */
export const SEARCH_PICKER_ICON_SIZE = 15;
/** Icon size (px) for the slot or saved mark before a recipe picker option's name. */
export const RECIPE_PICKER_OPTION_ICON_SIZE = 14;
/** Icon size (px) on the batch builder's Add recipe button, beside its `text-sm` label. */
export const BATCH_ADD_RECIPE_ICON_SIZE = 14;
/** Icon size (px) on the New batch button above the saved batches, beside its `text-sm` label. */
export const NEW_BATCH_ICON_SIZE = 14;
/**
 * Width of the Add recipe picker on wider screens: the button's, up to 400px, so a recipe's
 * qualifier stays near its name. A width, not a max-width, since the popup's anchoring sets an
 * inline max-width of its own. Phones keep the button's width.
 */
export const RECIPE_PICKER_POPUP_W = "sm:w-[min(var(--button-width),25rem)]";

// ----  Shared chart chrome (tooltip + layout) ----------------------------------------------------

/** Tooltip corner radius (px). */
export const TOOLTIP_CORNER_RADIUS = 8;
/** Tooltip inner padding (px). */
export const TOOLTIP_PADDING = 10;
/** Tooltip border width (px). */
export const TOOLTIP_BORDER_WIDTH = 1;
/** Monospace font family for tooltip body text, so numeric columns align. */
export const TOOLTIP_BODY_FONT = "ui-monospace, SFMono-Regular, Menlo, monospace";
