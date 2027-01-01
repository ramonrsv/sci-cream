---
title: "Calculator"
description: "The calculator at a glance: its seven panels, its three recipe slots, how the panels
work together as a recipe changes, and arranging them."
---

<!-- markdownlint-configure-file { "no-inline-html": { "allowed_elements": ["div"] } } -->

# Calculator

The [calculator](/calculator) is where a recipe is developed. You enter the recipe in one panel,
and six others report on its mix as you change it, each from its own side. This page is a tour of
the whole; a panel's own page covers its controls.

<div class="guide-figure">

![The whole calculator with a chocolate recipe and two references loaded, its seven panels lettered A to G](/images/guide/calculator/whole.png)

- **A**: **Recipe editor**, where the recipe is entered and saved.
- **B**: **Overview**, how the recipe grades against the style you're making.
- **C**: **Compare**, the key properties as bars, each against its range.
- **D**: **Balancing**, targets for the mix, and changing the recipe to meet them.
- **E**: **Freezing Curves**, how hard the ice cream is at each temperature.
- **F**: **Properties**, every property of the mix, for each recipe side by side.
- **G**: **Breakdown**, what each ingredient brings to the mix.

</div>

## The panels

### Recipe editor

The [recipe editor](/docs/guide/recipe-editor) (A) holds the recipe: its ingredients and their
grams, its batch size and evaporation, and its name. It is where you change the recipe, and where
you save it to your account. It also picks which of the three [recipe slots](#recipe-slots) you
are working on.

### Overview

The [Overview](/docs/guide/overview) (B) grades the recipe against a profile: a style, such as Ice
Cream or Gelato, a tier, a base, and flavors. The profile starts from what it detects in the recipe,
such as a chocolate flavor, and you can choose each part yourself. Under it are the recipe's
hardness at serving temperature, a count of the properties at each grade, and a tile for each
property, with its value and where it sits in the style's range. Look here first, to see whether the
recipe fits its style and which properties are out of range.

### Compare

[Compare](/docs/guide/compare) (C) draws the key properties as bars, each on a track of its own,
shaded with the range the Overview's profile gives it, so a bar shows at a glance how the property
stands. Ticks mark the references' values and Balancing's targets. Pointing at a bar shows its exact
values in the readout under the chart.

### Balancing

[Balancing](/docs/guide/balancing) (D) holds targets for the mix's properties. **Balance** changes
the grams of the recipe's ingredients to meet them, keeping its batch size and any ingredients you
locked; it never adds or removes an ingredient. A target can be typed, or filled from a reference,
which makes that recipe the goal. Use it to bring a property into range, or to keep a mix the same
when you swap one ingredient for another.

### Freezing Curves

[Freezing Curves](/docs/guide/freezing-curves) (E) draws each recipe's hardness as it cools, and the
share of its water frozen. The caption gives the temperatures at which the recipe is scoopable. The
table under the chart gives, for each recipe, where it starts freezing, the temperature to draw it
from the machine, the temperature to serve it at, and how hard it is in a home freezer. Use it to
see how the recipe will scoop, and to compare that with a reference.

### Properties

[Properties](/docs/guide/properties) (F) lists every property of the mix in a table, with a column
for each recipe, and a column for how far each reference is from the recipe. Use it for exact
figures, and for properties the other panels don't show.

### Breakdown

[Breakdown](/docs/guide/breakdown) (G) shows one recipe at a time, with a row for each ingredient
and a column for each property: what that ingredient brings to the mix's energy, milk solids, fat,
sugars and the rest. Use it to find which ingredient carries a property you want to change.

## Recipe slots

The calculator holds three recipes at once. **Recipe** is the one you are developing. **Ref A** and
**Ref B** hold references to compare it against, such as a [built-in recipe](/recipes) or an earlier
version of your own. The recipe editor's slot toggle picks which one it shows; see
[Recipe slots](/docs/guide/recipe-editor#recipe-slots) on its page.

The panels show the slots differently:

- **Overview** grades the recipe alone.
- **Balancing** changes the recipe alone, and can fill its targets from a reference.
- **Compare** draws the references as ticks on the recipe's bars.
- **Freezing Curves** draws a curve for each recipe, each in its own color.
- **Properties** gives each recipe a column, and each reference a column of how it differs.
- **Breakdown** shows one recipe at a time, chosen in its settings.

An empty reference is left out of every panel. Each slot has a mark, a dot for Recipe, a ring for
Ref A and a dashed ring for Ref B, which the panels use for it too.

## How the panels work together

Every panel follows the recipe. Change an ingredient's grams in the recipe editor, and every other
panel shows the new mix at once. A few panels also feed each other:

- The Overview's profile sets the ranges that Compare shades its bars with, and the serving range
  that Freezing Curves shades.
- Balancing's targets show as ticks on Compare.
- **Balance** writes its new grams into the recipe editor, and follows what is set there: a locked
  ingredient keeps its grams, and the recipe comes to the batch size, or to the same total as before
  if none is set.
- Balancing's **Auto** balances the recipe again whenever a target, a lock or the batch size
  changes. Typing grams into the recipe editor, or pasting a recipe, turns it off, so your own
  change stands.

A round of work goes much like this: load or enter a recipe, read the Overview, set targets in
Balancing and balance, then check the result against a reference in Compare, Freezing Curves and
Properties, and save it as a new version.

The calculator keeps its recipes, targets and panel settings in your browser, so they are still
there when you come back.

## Panel headers

Every panel's header is laid out the same way. It starts with the panel's name, or in the recipe
editor with its slot toggle. A gear follows, opening the panel's settings, such as which properties
it shows; a dot on the gear means a setting differs from its default. Then may come a short caption,
such as the scoopable range on Freezing Curves, and the panel's buttons sit at the right end.
[Shared controls](/docs/guide/shared-controls) covers the header, and the settings several panels
share.

## Arranging the panels

Panels stay put until you press **Edit layout** in the page header. While editing, every panel is
outlined, and you can:

- move a panel by dragging the grip before its name;
- resize a panel by dragging the handle at the middle of any of its edges;
- press **Reset** to go back to the default layout, after confirming;
- press **Done**, or Esc, to finish.

The calculator has a layout for each range of window widths, up to four panels across on a wide
screen, and keeps each one you arrange in your browser. A panel too small for its content scrolls.

## On a phone

A phone shows one panel at a time, filling the screen, with five tabs above it: **Recipe**,
**Overview**, **Balance**, **Charts** and **Tables**. Charts switches between Compare and Freezing
Curves, and Tables between Properties and Breakdown. There is no layout to arrange there.
