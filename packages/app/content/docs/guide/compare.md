---
title: "Compare"
description: "See at a glance how the mix's key properties stand: a bar for each against the range
its style allows, with ticks for the references and Balancing's targets."
---

<!-- markdownlint-configure-file { "no-inline-html": { "allowed_elements": ["div"] } } -->

# Compare

Compare draws the mix's key properties as bars, each on a track of its own, shaded with the range
the style you're making allows. It shows at a glance which properties are in range and which are
not, how the recipe stands against its references, and how far it is from Balancing's targets.

## The panel

<div class="guide-figure">

![The Compare panel showing a chocolate recipe against two references, its parts lettered A to F](/images/guide/compare/panel.png)

- **A**: the gear, which opens the panel's settings.
- **B**: the recipe's bar, here for MSNF, colored by how it stands.
- **C**: a reference's line, here Ref A's egg SNF.
- **D**: Balancing's target for MSNF.
- **E**: the ideal part of a property's range, here for the fats.
- **F**: the readout, with the values for the property picked, here MSNF.

</div>

Here the chocolate recipe from the [calculator page](/docs/guide/calculator) is in **Recipe**, with
two references in **Ref A** and **Ref B**, and targets in [Balancing](/docs/guide/balancing) for
the solids, the milk fat and the MSNF.

## Bars and tracks

Each property has a row with its name, its track and the recipe's value. A tall panel draws the
properties as rows, as in the figure; a wide one draws them as columns, side by side.

On each track:

- The recipe's bar (B) runs from the track's start, its length the recipe's value.
- Each reference has a thin gray line under the bar (C), ending in a tick at its value: first Ref A,
  then Ref B, each in the shade the readout gives it.
- A property with a target in Balancing has a short tick across the bar (D), at the target.
- The track is shaded with the property's range, from the profile the
  [Overview](/docs/guide/overview) grades the recipe against: yellow for what is acceptable, and
  green for what is ideal (E). A range with no ideal part is green throughout. A property with no
  range, such as the egg SNF here, has a plain track.

Each property is scaled on its own track, so lengths compare within a property, but not from one
property to the next, and the chart has no axis. Amounts, such as fat or sugars, are given as a
share of the mix.

The recipe's bar and its value are colored by how the property stands:

- **Green**: within the ideal range, or close to the target.
- **Yellow** and **orange**: a little off, in the acceptable range or just past it, or a little
  further from the target.
- **Red**: well outside the range, or far from the target.
- **Gray**: nothing to grade it by, with no range and no target.

With a target, the color follows the target, as **Colors** sets by default. In the figure, the
recipe's MSNF is red: 8.84, against a target of 11. Its solids and milk fat are close to their
targets, and green. To raise the MSNF, [Breakdown](/docs/guide/breakdown) shows which ingredients
bring it.

## The readout

The readout (F) under the chart names each recipe, and the target where any property has one. Point
at a property, or tap it, to show its values there; the property's row is shaded while it's picked.
A dash means there is no value to show.

The chart also works from the keyboard: tab to it, and use the arrow keys to step through the
properties, or Home and End to go to the first or the last.

## Settings

The panel has three settings behind its gear (A):

- **Properties**: **Auto**, the default, shows a standard set of properties, less any that no recipe
  has. **Custom** shows the ones you pick; see
  [Shared controls](/docs/guide/shared-controls#panel-settings).
- **Scale**: how each property is laid out on its track.
  - **Spread**, the default, fits the range, the recipe, the references and the target on the
    track, with room on each side.
  - **Target** puts the target in the middle of the track, so the bar shows which side of it the
    recipe falls.
  - **Value** puts the recipe's value in the middle.
  - **Range** stretches the acceptable range across the track.

  Where a property has no target, no value or no range to center on, it uses **Spread**.

- **Colors**: what the bar's color grades.
  - **Auto**, the default, grades by the target where there is one, and by the range otherwise.
  - **Range** grades by the range alone.
  - **Target** grades by the target alone; a property with no target is gray.
  - **Worst** gives the worse of the two.

While any setting is not its default, the gear has a dot.

## Grades

Graded by the range, a value is green within the ideal range, or within the acceptable range where
there is no ideal one. It is yellow elsewhere in the acceptable range, orange just outside it, by
up to 15% of the range's width, and red further out.

Graded by the target, a value is green within 5% of the target, yellow within 10%, orange within
15%, and red further off. A target of zero can't be graded this way.
