---
title: "Overview"
description: "Grade a recipe against the style you're making: choose its profile, then read its
hardness, how many properties are in range, and a tile for each property."
---

<!-- markdownlint-configure-file { "no-inline-html": { "allowed_elements": ["div"] } } -->

# Overview

The Overview grades the recipe in the **Recipe** slot against a profile: the style of frozen
dessert you're making, with its tier, base and flavors. Each property shown gets a tile, with the
recipe's value and where it sits in the range the profile gives it. The references aren't graded
here; the other panels show them beside the recipe.

## The panel

<div class="guide-figure">

![The Overview panel grading a chocolate recipe as Premium ice cream, its parts lettered A to F](/images/guide/overview/panel.png)

- **A**: the gear, which opens the panel's settings.
- **B**: the profile, folded to a line that sums it up.
- **C**: the recipe's hardness at serving temperature.
- **D**: how many properties are at each status.
- **E**: a tile for each property.
- **F**: the legend for the tiles' meters.

</div>

Here the chocolate recipe from the [calculator page](/docs/guide/calculator) is graded as Premium
ice cream. Its fat is too high for Premium, and its solids a little low.

The panel's one setting (A), **Properties**, chooses its tiles:

- **Auto** shows the main properties, such as fats, MSNF, solids, POD and serving temperature, less
  any the recipe has none of. The others the profile gives a range, such as lactose, show only when
  they need a look: outside their ideal band, or out of range.
- **Ranged** shows every property the profile gives a range.
- **Custom** shows the ones you pick. A property the profile gives no range shows its value alone,
  marked **No range**.

[Shared controls](/docs/guide/shared-controls#properties) describes the setting on every panel.

The profile (B) folds down to one line, such as "Ice Cream · Premium · Normal · Chocolate". Press
the line to open the profile or fold it again; the panel remembers which.

The counts (D) sum up the tiles: **good** in the ideal band, or in range where there is none;
**fair** in range but outside the ideal band; **marginal** just out of range; and **out** further
out. Pointing at a count says what it means. A status no tile has gets no count.

With no ingredients in the recipe, the panel shows no tiles, and says to add some.

## The profile

<div class="guide-figure">

![The Overview's profile open, with Custard chosen where the recipe reads as Normal, its fields lettered A to E](/images/guide/overview/profile.png)

- **A**: **Style**, the kind of frozen dessert.
- **B**: **Tier**, how rich it is.
- **C**: **Base**, with the base the recipe reads as beside it.
- **D**: a flavor, pressed where the profile has it.
- **E**: **Auto**, which reads the flavors from the recipe again.

</div>

Each part of the profile changes the ranges. **Style** (A) sets them for a whole style:
**Ice Cream**, **Gelato**, **Frozen Yogurt**, **Sherbet** or **Sorbet**. **Tier** (B) narrows them
for how rich the mix is. Ice cream has eight tiers, from **Non-Fat** to **Super-Premium**, and
frozen yogurt two, **Non-Fat** and **Regular**. **Any** keeps the style's own ranges, wide enough
for every tier. The tier is never read from the recipe, since a mix's composition doesn't place it
in one. Changing the style sets the tier back to **Any**, and the base to **Auto**.

**Base** (C) is what the mix is built on: for ice cream **Egg-Free**, **Normal** or **Custard**,
and for gelato **White**, without egg, or **Yellow**, with yolk. On **Auto**, the panel reads the
base from the recipe's egg:

- **Egg-Free**, or **White** for gelato, at 0.5% egg solids or less.
- **Normal** above that, or **Yellow** for gelato.
- **Custard**, for ice cream only, at 2.5% yolk solids or more.

The base it reads shows as **Detected** beside the select. When you choose another, it turns amber,
as here, where a custard's ranges ask for more yolk than the recipe has.

Flavors shift the ranges too: **Chocolate**, **Nut** and **Alcohol**, any number at once. The panel
reads them from the recipe: chocolate at 2% cocoa solids non-fat, nut at 2% nut solids non-fat, and
alcohol at 1.5% ABV, more than a vanilla extract brings. Press a flavor (D) to add or remove it, and
the profile keeps the flavors you set from then on. A flavor set otherwise than the recipe reads
gets a dashed amber border. **Auto** (E) goes back to reading the flavors from the recipe.

A few profiles' parts don't agree, where one part's rules leave a property's ideal band outside its
range, or leave it no range at all. A **Profile issues** chip in the header then says which parts
and which property; [Shared controls](/docs/guide/shared-controls#issues) describes the chip.

The profile is kept in the browser. Compare shades its bars with the same ranges, and Freezing
Curves its serving range, as
[How the panels work together](/docs/guide/calculator#how-the-panels-work-together) describes.

## Hardness

Under the profile, the panel shows how hard the recipe is at serving temperature. It reads the
recipe's hardness curve, the one [Freezing Curves](/docs/guide/freezing-curves) draws, at the middle
of the profile's serving temperature range: -14°C for ice cream.

The track under the figure has three zones. **Soft** is below 70%, **Standard** from 70% to 80%,
and **Hard** from 80%. The app takes 75% as the ideal for serving, and Standard spans 5 points
either side of it. The values at the track's ends, 60 and 90, are there for scale. A zone is a way
of serving rather than a fault, so it takes no status color.

The **Serving Temp** tile reads the same curve the other way: the temperature at which the recipe
is 75% hard.

## The tiles

<div class="guide-figure">

![Four of the Overview's tiles, one at each status, lettered A to D](/images/guide/overview/tiles.png)

- **A**: just out of range, **Slightly low**.
- **B**: further out, **Too high**.
- **C**: in the ideal band, **Ideal**.
- **D**: in range, outside the ideal band, **Above ideal**.

</div>

Each tile has the property's name and its status at the top, and its value under them. Beside the
value, a meter draws the property's range. The band is the range the profile accepts, green over
its ideal band and yellow outside it; with no ideal band, it is green throughout. The upright bar is
the recipe's value, in its status color. The numbers under the meter are the range's ends, and the
smaller ones the ideal band's, where they fit.

A tile in range, inside the ideal band where there is one, stays plain, with a green dot by its
status: **Ideal**, or **In range** where there is no ideal band. Any other tile takes a tint of its
status color:

- **Below ideal** or **Above ideal** (D) in yellow, within range but outside the ideal band.
- **Slightly low** or **Slightly high** (A) in orange, just out of range.
- **Too low** or **Too high** (B) in red, further out.

A long name is cut short to fit. Pointing at a tile shows its name in full, with its status, such
as "Solids: Just below range".
