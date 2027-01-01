---
title: "Balancing"
description: "Set targets for a recipe's mix and let Balance change its grams to meet them: the
panel's rows, priorities and locks, Auto, and the warnings it gives."
---

<!-- markdownlint-configure-file { "no-inline-html": { "allowed_elements": ["div"] } } -->

# Balancing

The Balancing panel holds targets for the mix's properties, and shows how far the recipe is from
each. **Balance** changes the grams of the recipe's ingredients to meet them. It works on the
recipe in the **Recipe** slot alone; the references are there to take targets from.

Balance only changes amounts. It never adds an ingredient, and never removes one, though it may
take one down to nothing. It keeps any ingredient you lock in the
[recipe editor](/docs/guide/recipe-editor#locks), and makes the recipe come to the batch size, or to
its current total if no batch size is set.

## The panel

<div class="guide-figure">

![The Balancing panel with targets filled from Ref A, its controls lettered A to F](/images/guide/balancing/panel.png)

- **A**: the gear, which opens the panel's settings.
- **B**: **Fill**, which sets every target from the recipe (**M**), **Ref A** or **Ref B**.
- **C**: the eraser, which clears every target.
- **D**: **Balance**, with **Auto** in its right half.
- **E**: the summary, how many targets the recipe meets.
- **F**: the legend for the rows' colors.

</div>

The panel's settings (A) choose its rows and how far off a target reads. **Properties** shows a
standard set of properties under **Auto**, or the ones you pick under **Custom**. **Off by** gives
each row's distance from its target as a percentage of the target (**Rel**), or in the property's
own units (**Abs**). [Shared controls](/docs/guide/shared-controls#panel-settings) describes both.

**Fill** (B) copies each row's value from the recipe you press into its target, which makes that
recipe the goal. Filling from a reference is the usual start, for instance to keep a mix the same
while you swap one of its ingredients. Filling from **M** holds the recipe where it is now, so you
can change a few targets and balance from there. A row the recipe you fill from has no value for is
cleared. The eraser (C) clears every target, but leaves each row's priority as it was.

The summary (E) counts the targets within 5% of the recipe, with a segment for each target colored
by how close it is, and the rest counted after it. Rows with no target aren't counted. Once every
target is within 5%, the summary becomes a **Balanced** banner.

## A row

<div class="guide-figure">

![Two rows of the Balancing panel under their column headings, their parts lettered A to F](/images/guide/balancing/row.png)

- **A**: the priority, here High.
- **B**: the recipe's value now.
- **C**: the target.
- **D**: the distance to the target, as a bar.
- **E**: how far off the target the recipe is.
- **F**: a reference's value, which you can press to make it the target.

</div>

Each row is a property of the mix. Type its target into the box (C), or leave it at "None" for no
target. Pointing at the box, or moving into it, shows a button that clears it.

The bar (D) runs from a mark at the target: left when the recipe is under it, right when over. It
grows with the distance, and its color gives the target's status:

- **Met**, a check mark: the recipe shows the target's value exactly.
- **Good**, in green: within 5% of the target.
- **Close**, in yellow: within 10%.
- **Off**, in orange: within 15%.
- **Far off**, in red: further than that.

The figure (E) gives the same distance in numbers, signed: negative under the target and positive
over it. It reads "Met" for a met target, and "No target" when there is none.

The references' values (F) sit at the end of the row. Pressing one sets this row's target alone,
where **Fill** sets them all.

A row's priority (A) says how much its target matters, next to the others. Press it to step from
**Normal**, a plain dot, to **High**, an amber chevron, then **Critical**, a red double chevron,
then **Low**, a blue chevron pointing down, and back to Normal. When the targets can't all be met at
once, Balance holds higher priorities closer, and gives up lower ones first.

Under **Custom**, each row ends in a ✕ that removes the property from the panel, with its target and
priority.

## Balancing the recipe

Here the recipe is a chocolate ice cream, and Ref A a plain base. Filling from Ref A, as in the
first image, leaves 3 of its 10 targets within 5%. Pressing **Balance** meets them all:

<div class="guide-figure">

![The Balancing panel after Balance, with its Balanced banner and the cocoa rows' new values lettered](/images/guide/balancing/balanced.png)

- **A**: the **Balanced** banner.
- **B**: cocoa butter, down from 1.05%.
- **C**: Cocoa SNF, down from 3.39%.

</div>

Balance writes its new grams into the recipe editor, where every other panel picks them up. If it
can't balance the recipe, **Balance** is outlined in red, and pointing at it says why.

The recipe now matches the base, and that is the trouble. A plain base has no cocoa, so to meet its
targets Balance cut the cocoa powder from 28 g to under 9 g, and the vanilla extract to nothing,
which leaves the ABV row empty. Nothing told it that the chocolate was the point of the recipe.

## Flavorings: targets and locks

Give a flavoring a target where a property measures it: Cocoa SNF for cocoa and chocolate, Nut SNF
for nuts, ABV for a liqueur. Here, typing the recipe's original 3.39 as the Cocoa SNF target brings
the cocoa powder back to 28 g, with every target still within 5%.

The vanilla extract, though, goes from 6 g to about 25 g. No property measures its flavor, so
Balance uses it for its water and alcohol alone. Lock an ingredient like that in the
[recipe editor](/docs/guide/recipe-editor#locks) to keep its grams while the rest are balanced:
vanilla here, or a spice, coffee or a fruit purée.

## Priorities

<div class="guide-figure">

![The Balancing panel with Auto on and Solids at Low priority, 10 of 11 targets within 5%](/images/guide/balancing/locked.png)

- **A**: **Auto**, on.
- **B**: the summary, 10 of 11 targets within 5%.
- **C**: the Solids row's priority, set to Low.
- **D**: how far off Solids is, close.

</div>

With the cocoa target set and the vanilla extract locked, the targets can't all be met, since cocoa
brings solids a plain base doesn't have. Setting Solids to **Low** (C) lets Balance give it up
first: it alone stays close (D), at 10 of 11 (B). Setting a row to **High** or **Critical** does the
opposite, and keeps its target closer than the rest.

## Auto

**Auto** (A) balances the recipe again whenever something Balance works from changes: a target or a
priority, a lock, the batch size or the evaporation, or the recipe's ingredients. Turning it on
balances the recipe at once, which is how the image above came about, and setting Solids to Low
balanced it again straight away. While Auto is on, its half is green and **Balance** is faded.

Typing grams into the recipe editor, or pasting a recipe, turns Auto off, so that your own change
stands. If an error stops it, its half turns yellow, and it waits until the error is fixed.

## Issues

Balancing checks the targets as you set them, and shows what it finds in an issues chip in its
header. [Shared controls](/docs/guide/shared-controls#issues) describes the chip.

<div class="guide-figure">

![The Balancing panel's issues open on a warning about a Sucrose target, the warning and its row lettered](/images/guide/balancing/no-contributor.png)

- **A**: the issues chip, with one warning.
- **B**: the warning.
- **C**: the mark on the row it concerns.

</div>

Here Sucrose was added to the rows under **Custom** and filled from Ref A, which is sweetened partly
with table sugar. The recipe is sweetened with dextrose and fructose alone, so none of its
ingredients has any sucrose, and Balance can't move that target. Since it never adds an ingredient,
add one with sucrose in the recipe editor, or clear the target.

The issues Balancing finds are:

- **Errors**, which turn **Balance** off until fixed: a target out of its property's range, such as
  one below zero; the same target set twice by two properties, such as ABV and alcohol; or locked
  ingredients that make up more than the whole batch.
- **Warnings**, for targets Balance can't meet but can still balance around: a target that none of
  the recipe's ingredients can move, as here; one beyond what any of them can reach; or targets that
  contradict each other, such as milk fat above all fats.
- **Notes**, when there are more targets than the recipe's ingredients can meet at once, so Balance
  finds the closest compromise.

A row with an issue is outlined, in red for an error and amber for a warning, with a mark beside
its name (C); point at the mark to read the issue.

## Targets in other panels

Balancing's targets show as ticks on the bars of [Compare](/docs/guide/calculator#compare), so you
can see them beside the references and the profile's ranges. The calculator keeps the targets and
their priorities in your browser, with the panel's settings, so they are still there when you come
back.
