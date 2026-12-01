/**
 * Conventions the user guide's screenshots share between the Playwright `guide` project, which
 * captures them, and the docs pages, which show them.
 *
 * A shot is captured once per theme, as `<shot>.<theme>.png` under {@link GUIDE_SCREENSHOTS_SRC}.
 * A page names it without the theme, as `<shot>.png`, and shows the reader the one for theirs.
 */

/** Root-relative path the shots are served under, which a page's image `src` names them by. */
export const GUIDE_SCREENSHOTS_SRC = "/images/guide/";

/** Device pixels per CSS pixel the shots are captured at, so high-DPI screens show them sharp. */
export const GUIDE_SCREENSHOT_SCALE = 2;

/** The themes each shot is captured in, named as the color schemes that select them. */
export const GUIDE_THEMES = ["light", "dark"] as const;

/** One of {@link GUIDE_THEMES}. */
export type GuideTheme = (typeof GUIDE_THEMES)[number];

/** Whether `src` names a guide shot, or one of its captures: a `.png` under the shots' root. */
export function isGuideScreenshotSrc(src: string): boolean {
  return src.startsWith(GUIDE_SCREENSHOTS_SRC) && src.endsWith(".png");
}

/** The theme a capture's `src` names, `dark` for `x.dark.png`, or `undefined` for a shot's own. */
export function guideScreenshotTheme(src: string): GuideTheme | undefined {
  return GUIDE_THEMES.find((theme) => src.endsWith(`.${theme}.png`));
}

/** The `src` of a shot's capture in `theme`, such as `/images/guide/x.dark.png` for `x.png`. */
export function guideScreenshotVariant(shotSrc: string, theme: GuideTheme): string {
  return `${shotSrc.slice(0, -".png".length)}.${theme}.png`;
}
