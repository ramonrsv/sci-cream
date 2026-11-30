/** U+2212 MINUS SIGN, the typographic minus, in place of the hyphen-minus. */
const MINUS_SIGN = "\u2212";

/** U+00A0 NO-BREAK SPACE, which keeps a value on the same line as its unit. */
const NO_BREAK_SPACE = "\u00a0";

/** A temperature in °C as prose prints it: a true minus sign, `decimals`, and the unit. */
export function formatTemp(temp: number, decimals = 1): string {
  return `${temp < 0 ? MINUS_SIGN : ""}${Math.abs(temp).toFixed(decimals)}${NO_BREAK_SPACE}°C`;
}
