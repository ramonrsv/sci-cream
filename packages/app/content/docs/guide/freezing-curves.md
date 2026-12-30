---
title: "Freezing Curves"
description: "See how hard each recipe gets as it cools: its hardness and frozen water by
temperature, where it scoops, draws and serves, and its hardness at any temperature."
---

<!-- markdownlint-configure-file { "no-inline-html": { "allowed_elements": ["div"] } } -->

# Freezing Curves

Freezing Curves draws how each recipe firms up as it gets colder: how hard it is, and how much of
its water is frozen, at each temperature. It shows where the recipe is scoopable, what temperature
to draw it from the machine at and to serve it at, and how it compares with its references.

## The panel

<div class="guide-figure">

![The Freezing Curves panel showing a chocolate recipe and two references, its parts lettered A to F](/images/guide/freezing-curves/panel.png)

- **A**: the caption, the temperatures at which the recipe is scoopable.
- **B**: the chart's range, **Focus** or **Full**.
- **C**: the serving range, from the Overview's profile.
- **D**: each recipe's serving temperature.
- **E**: the recipe's draw temperature.
- **F**: the readout, each recipe's hardness and ice at one temperature, here the home freezer's.

</div>

Here the chocolate recipe from the [calculator page](/docs/guide/calculator) is in **Recipe**, with
two references in **Ref A** and **Ref B**. Each recipe has its slot's color, as in the table under
the chart.

## The chart

The chart runs from warm at the top to cold at the bottom, and from soft on the left to hard on the
right. Each recipe has two lines:

- **Hardness**, the solid line: how hard the recipe is, as a share of its water frozen.
- **Frozen water**, the dashed line: the share of its water that is ice.

Cocoa and nuts make ice cream firmer than its ice alone would, so a recipe with them, such as the
chocolate one here, is harder than its frozen water, and its solid line runs to the right of its
dashed one. Where a recipe has neither, the two lines are one.

The chart is split into three bands, by hardness:

- **Soft**, below 70%: softer than ice cream is usually served, as it is fresh from the machine.
- **Scoopable**, from 70% to 80%: firm, but easy to scoop.
- **Hard**, from 80%: hardened, as after a time in a freezer, and hard to scoop.

The caption (A) gives the temperatures at which the recipe is scoopable, where its hardness line
crosses the band. The Overview calls the same band **Standard**; see
[Hardness](/docs/guide/overview#hardness).

On each recipe's hardness line, two points are ringed:

- **Draw**, at 50% hard: the temperature at which ice cream usually leaves the machine. The
  recipe's is labeled (E).
- **Serve**, at 75% hard, the middle of the scoopable band: the temperature to serve the recipe at.
  Each recipe's is labeled in the right corner (D).

The shaded band (C) is the serving temperature range from the profile the
[Overview](/docs/guide/overview) grades the recipe against: -18°C to -10°C for ice cream. Each
serving label is colored as the Overview grades it: green inside the range, orange just outside it,
and red further out. Here Ref B's is orange, just past the cold end. Where the profile gives the
range an ideal part, the band is green there and yellow elsewhere, and a label in the yellow is
yellow too.

A dotted line marks -18°C, the temperature of a home freezer.

## Focus and Full

**Focus** (B), the default, shows the part of the curves that matters most: from 40% hard, and from
just above the draw temperatures down past the serving temperatures and the home freezer.

**Full** shows the whole curves, from 0% to 100% and from 0°C to -30°C. The choice is kept in the
browser.

<div class="guide-figure">

![The Freezing Curves panel under Full, read at -14°C, its parts lettered A to D](/images/guide/freezing-curves/full.png)

- **A**: **Full**, picked.
- **B**: where the recipe starts freezing.
- **C**: the temperature the readout is at, here -14°C.
- **D**: the readout at that temperature.

</div>

Under **Full**, two more things show:

- A dot where each recipe starts freezing, at 0% frozen water; the recipe's is labeled (B).
- A dashed line at -25°C, the temperature of a storage freezer, at which ice cream keeps for long
  periods.

## The table and the readout

The table under the chart has a row for each recipe:

- **Starts freezing**: the temperature at which the first of its water turns to ice.
- **Draw**: its draw temperature, at 50% hard.
- **Serve**: its serving temperature, at 75% hard.
- **At**: its hardness at the readout's temperature, with the band it falls in, and the share of
  the whole mix that is ice there.

The ice is a share of the mix, not of its water, so it counts what you bite into: a mix with less
water has less ice at the same share of its water frozen.

The readout's temperature is -18°C, the home freezer's, unless you pick another. Point at the chart,
or tap it, to read the curves at that temperature (C); a line crosses the chart there, with a dot on
each hardness line. The chart also works from the keyboard: tab to it, and use the up and down
arrows to move the temperature in steps of 0.5°C. The readout goes back to -18°C when the pointer
leaves the chart, or the chart loses focus.

In the second figure, at -14°C, the recipe and Ref A are scoopable, and Ref B is still soft. That
fits their serving temperatures: Ref B serves colder, at -18°C.

Where the panel is narrow, as on a phone, the **At** column goes, and each recipe's readout takes a
line under its row.
