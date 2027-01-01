---
title: "Shared controls"
description: "The controls several calculator panels share: the header and its gear, the issues
chip, and the settings for their properties, units, and differences."
---

<!-- markdownlint-configure-file { "no-inline-html": { "allowed_elements": ["div"] } } -->

# Shared controls

Several of the [calculator](/docs/guide/calculator)'s panels share the same controls. This page
describes them once; each panel's page says which of them it has and how it sets them.

## The panel header

<div class="guide-figure">

![The Balancing panel's header with its issues open, its gear, issues chip and buttons lettered A to E](/images/guide/shared-controls/header.png)

- **A**: the gear, which opens the panel's settings. The dot on it means a setting differs from its
  default.
- **B**: the issues chip, with a count of the panel's errors and warnings.
- **C**: an error, here a target typed below zero.
- **D**: a warning, here a milk fat target above the target for all fats.
- **E**: the panel's buttons, here Balancing's.

</div>

Every panel's header starts with its name, followed by its gear (A) if it has settings. Next may
come an issues chip (B), then a caption, and the panel's buttons (E) sit at the right end.

The settings behind the gear are the panel's choices about what it shows, which you set once and
leave. Press the gear to open them, and press it again, press Esc, or press anywhere outside them
to close them. A setting takes effect as soon as you choose it. Each panel keeps its settings in
your browser, so they are still there when you come back. The one exception is which recipe a panel
shows: reloading the page sets the recipe editor's slot toggle and Breakdown's [Recipe](#recipe)
setting back to **Recipe**, the one you're developing.

A caption, such as "% of mix" on Properties, says what the panel's figures are without opening its
settings, and changes when you change them. On Freezing Curves the caption gives the recipe's
scoopable range instead.

The Overview's header also holds its profile, under the header line. It folds down to a line that
sums the profile up; press that line to open or fold it.
[Overview](/docs/guide/overview#the-profile) describes the profile.

## Issues

The issues chip (B) shows only when a panel has something to report. It counts the panel's issues
by kind:

- **Errors**, in red, are problems the panel can't work around. In Balancing, an error turns
  **Balance** off until you fix it.
- **Warnings**, in amber, point at something that looks wrong but doesn't stop the panel, such as a
  target the recipe's ingredients can't reach.
- **Notes**, in blue, are for your information, such as Balancing having more targets than the
  recipe's ingredients can meet at once.

Press the chip to read the issues, errors first (C), then warnings (D) and notes. Press the chip
again, the close button, or Esc to close the list.

## Panel settings

<div class="guide-figure">

![The Properties panel's settings open, its three settings lettered A to C](/images/guide/shared-controls/settings.png)

- **A**: **Properties**, which properties the panel shows.
- **B**: **Units**, how amounts are given.
- **C**: **Delta**, how each reference is compared with the recipe.

</div>

Each panel offers the settings that make sense for it, and only some of the choices in each. The
table below lists them, the default first.

| Panel      | Properties           | Units                   | Compared             |
| ---------- | -------------------- | ----------------------- | -------------------- |
| Overview   | Auto, Ranged, Custom |                         |                      |
| Compare    | Auto, Custom         |                         |                      |
| Balancing  | Auto, Custom         |                         | Off by: Rel, Abs     |
| Properties | Active, All, Custom  | Qty (%), Qty (g)        | Delta: Rel, Abs, Off |
| Breakdown  | Active, All, Custom  | Qty (g), Qty (%), Comp. |                      |

Breakdown also has a **Recipe** setting, and [Compare](/docs/guide/compare#settings) has settings of
its own for its bars. A recipe's page and an ingredient's page have some of these settings too, for
their properties and composition.

### Properties

**Properties** chooses which properties the panel shows:

- **Auto** shows the properties that matter for the recipe. On the Overview, these are the main
  ones its profile gives a range, and any other that is off its range or ideal band. On Compare and
  Balancing, they are a standard set, less any that no recipe has, so cocoa butter shows only when a
  recipe holds cocoa.
- **Active** shows every property that any recipe shown has, leaving out those that are zero.
- **All** shows every property, zero or not.
- **Ranged** shows every property the recipe's profile gives a range.
- **Custom** shows the properties you pick.

### Custom properties

<div class="guide-figure">

![The Properties panel's settings set to Custom, with its list of properties open, its parts lettered A to C](/images/guide/shared-controls/custom.png)

- **A**: **Customize properties**, which opens the list.
- **B**: **All Properties**, with the buttons to reset the list and to close it.
- **C**: a group of properties, here the milk solids, with the properties it holds under it.

</div>

With **Custom** chosen, a second gear (A) beside the setting opens the list of properties, with a
box to tick for each one the panel shows. Your picks start from the panel's default, and the panel
keeps them, so you can switch to another choice and back without losing them.

- **All Properties** (B) ticks every property, or, when all are ticked, clears them all.
- **Reset to default properties**, the arrow beside it, goes back to the panel's default picks. On
  Properties and Breakdown, these are a fixed set. On the Overview, Compare and Balancing, they are
  the ones **Auto** shows for the recipe as it is now.
- A group's name (C), in bold, is a property of its own, the group's total. Ticking it shows that
  total, and leaves the properties under it as they are.

How the list is grouped, and the panels' tables with it, is set by **Group properties** under
**Display settings**, the sliders button in the page header: **Flat**, **Groups (unique)**, where
a property that belongs to two groups shows under the first, or **Groups (repeated)**, where it
shows under both.

### Units

**Units** chooses how amounts, such as fat or sugars, are given:

- **Qty (%)**: as a share of the mix, in percent.
- **Qty (g)**: in grams, for the recipe as it is.
- **Comp.**: on Breakdown only, as each ingredient's own makeup, in grams per 100 g of the
  ingredient, whatever its grams in the recipe.

POD, PAC and energy follow the units too: **Qty (g)** gives them for the whole recipe, and
**Qty (%)** per 100 g of the mix. Temperatures, such as Serving Temp, and ratios, such as Abs.PAC,
read the same in any units.

### Delta and Off by

**Delta** on [Properties](/docs/guide/properties) adds a column after each reference, giving how the
recipe differs from it. It shows once **Recipe** and a reference both hold a recipe.

- **Rel**: the recipe's change from the reference, in percent of the reference, under the heading
  **∆ %**.
- **Abs**: the recipe less the reference, in the units shown, under the heading **∆**.
- **Off**: no difference columns.

A difference of zero is left blank. A relative difference from a reference at zero has no value,
and shows as a dash.

**Off by** on Balancing works the same way, comparing the recipe with its targets rather than with a
reference: **Rel** in percent of the target, **Abs** in the property's own units.

### Recipe

**Recipe** on [Breakdown](/docs/guide/breakdown) chooses which recipe it shows: **Recipe**, or a
reference that holds a recipe. It appears once a reference is loaded. While Breakdown shows a
reference, its caption names it.
