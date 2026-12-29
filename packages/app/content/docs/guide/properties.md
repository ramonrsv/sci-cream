---
title: "Properties"
description: "Read every property of the mix in one table, with a column for each recipe and for
how the recipe differs from each reference, grouped by where it comes from."
---

<!-- markdownlint-configure-file { "no-inline-html": { "allowed_elements": ["div"] } } -->

# Properties

Properties lists the mix's properties in a table: a row for each property, and a column for each
recipe the calculator holds. It is the place for exact figures, for comparing the recipe with a
reference property by property, and for the properties the other panels leave out.

## The panel

<div class="guide-figure">

![The Properties panel comparing a chocolate recipe with two references, its parts lettered A to F](/images/guide/properties/panel.png)

- **A**: the gear, which opens the panel's settings.
- **B**: the caption, which says what the figures are.
- **C**: the recipe's column.
- **D**: how the recipe differs from the reference before it.
- **E**: a group of properties, here the milk solids.
- **F**: a difference with no value, as the reference has no cocoa.

</div>

Here the chocolate recipe from the [calculator page](/docs/guide/calculator) is in **Recipe**, with
two references, neither with cocoa, in **Ref A** and **Ref B**.

The panel has three settings behind its gear (A), each described on
[Shared controls](/docs/guide/shared-controls#panel-settings):

- **Properties**: **Active**, the default, shows every property that any recipe in the table has.
  **All** shows every property, zero or not, and **Custom** the ones you pick, starting from a set
  of fats, solids, sugars, PAC and freezing properties.
- **Units**: **Qty (%)**, the default, gives amounts as a share of the mix; **Qty (g)** gives them
  in grams.
- **Delta**: **Rel**, the default, gives each difference in percent; **Abs** in the units shown;
  **Off** leaves the difference columns out.

The caption (B) sums up the settings, such as "% of mix, % change vs each reference".

## Columns

The first column names the property, and stays in place as you scroll the table sideways; the column
headings stay at the top as you scroll down. The recipe's column (C) comes next, then a column for
each reference that holds a recipe. A reference with nothing in it has no column, and with no
references the table shows the recipe alone.

After each reference comes its difference column (D): how the recipe differs from that reference,
under **∆ %** for **Rel** or **∆** for **Abs**. In the figure, the recipe's milk solids are 13.9%
below Ref A's. The difference columns show once **Recipe** holds a recipe and a reference is
loaded.

A property a recipe doesn't have is left blank in its column, as for Ref A's cocoa. A difference of
zero is left blank too. A difference in percent from a reference at zero has no value, and shows as
a dash (F).

Amounts, such as fat or sugars, follow **Units**, and so do energy, POD and PAC, which **Qty (g)**
gives for the whole recipe and **Qty (%)** per 100 g of the mix. Temperatures, such as the freezing
point, and ratios, such as Abs.PAC, read the same in any units.

## Groups

The table is grouped as **Group properties** under **Display settings**, in the page header, sets
it; [Shared controls](/docs/guide/shared-controls#custom-properties) describes the choices. In a
grouped table:

- A group's name, in bold, is a property of its own: the group's total, such as the milk solids
  (E), with the properties it holds indented under it.
- A group that totals one source, such as milk, cocoa or eggs, has a bar in that source's color
  before its name, and a line under it as long as its share of the recipe's mix.
- Under **Groups (repeated)**, the default, a property in two groups shows under both, such as milk
  fat under the milk solids and under the fats.

Under **Flat**, the table lists the properties one after another, with no groups.

With no ingredients in any recipe, **Active** shows no rows.
