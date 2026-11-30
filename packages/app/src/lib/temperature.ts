/**
 * A temperature in °C as prose prints it: `decimals` places, then the unit, closed up without a
 * no-break space, as the crate's docs write it. One rounding to zero takes no sign.
 */
export function formatTemp(temp: number, decimals = 1): string {
  // Rounding first turns -0.04 into -0, which `toFixed` prints without a sign
  const rounded = Number(temp.toFixed(decimals));
  return `${rounded.toFixed(decimals)}°C`;
}
