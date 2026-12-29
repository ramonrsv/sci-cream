---
title: "Breakdown"
description: "See what each ingredient brings to the mix, in a table with a row for each ingredient
and a column for each property, to find which ingredient to change."
---

<!-- markdownlint-configure-file { "no-inline-html": { "allowed_elements": ["div"] } } -->

# Breakdown

Breakdown splits one recipe into its ingredients: a row for each ingredient, and a column for each
property, giving what that ingredient brings to the mix. Use it to find which ingredient carries a
property you want to change, and how much of it.

## The panel

<div class="guide-figure">

![The Breakdown panel showing a chocolate recipe's ingredients, its parts lettered A to E](/images/guide/breakdown/panel.png)

- **A**: the gear, which opens the panel's settings.
- **B**: the total row, for the whole mix.
- **C**: an ingredient, with a dot in the color of its kind.
- **D**: each ingredient's amount in the recipe.
- **E**: what an ingredient brings to a property, here the whipping cream's milk fat.

</div>

Here Breakdown shows the chocolate recipe from the [calculator page](/docs/guide/calculator). The
table is wider than the panel, and scrolls sideways to the rest of the properties.

The panel has three settings behind its gear (A), each described on
[Shared controls](/docs/guide/shared-controls#panel-settings):

- **Recipe**: which recipe the panel shows; see [Showing a reference](#showing-a-reference).
- **Properties**: **Active**, the default, shows every property that any ingredient in the recipe
  has. **All** shows every property, zero or not, and **Custom** the ones you pick, starting from
  milk fat, fats, MSNF, sugars and solids.
- **Units**: **Qty (g)**, the default, gives each ingredient's share of a property in grams of the
  mix; **Qty (%)** gives it as a share of the mix; **Comp.** gives the ingredient's own makeup, in
  grams per 100 g of the ingredient, whatever its amount in the recipe.

The caption sums up the units, such as "grams in the mix".

## Rows and columns

The ingredient column comes first, with the amount column (D) after it, in grams or, under
**Qty (%)**, as a share of the mix. Both stay in place as you scroll the table sideways, and the
headings and the total row stay at the top as you scroll down. A long ingredient name is cut short;
point at it to read it all.

The dot before each ingredient (C) has the color of its kind, such as dairy, sugars or eggs. A
blank cell means the ingredient has none of that property.

The total row (B) gives the whole mix, as the other panels do. Where the recipe loses water to
evaporation, its property totals are for the mix after it, so the water total can be less than the
water the ingredients bring. Its amount is still what the ingredients add up to.

## Cell lines

Under each figure is a line in the ingredient's color, as wide as the ingredient's share of that
column's total. The lines in a column add up to its width, so the longest line shows at a glance
which ingredient carries the most of a property.

In the figure, the mix has 83.4 g of milk fat, and the whipping cream brings 75.3 g of it (E), so
its line nearly fills the column. To lower the milk fat, the cream is the place to start; the whole
milk and the milk powder bring little.

The lines follow the grams in the mix, so they stay the same in any **Units**. Under **Comp.**, a
small amount of a rich ingredient shows a large figure with a short line.

## Showing a reference

**Recipe** shows once a reference holds a recipe. Pick **Ref A** or **Ref B** to break that recipe
down instead.

<div class="guide-figure">

![The Breakdown panel's settings, showing Ref A, its parts lettered A to C](/images/guide/breakdown/reference.png)

- **A**: the recipe the panel shows, here Ref A.
- **B**: the dot on the gear, as a setting is not its default.
- **C**: the caption, which names the reference.

</div>

While the panel shows anything but its defaults, the gear has a dot (B). Set **Recipe** back to
**Recipe** to break down your own recipe again.
