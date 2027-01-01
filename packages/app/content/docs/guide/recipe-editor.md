---
title: "Recipe editor"
description: "Entering and changing a recipe: the three recipe slots, saving it and its versions,
batch size and evaporation, and adding, replacing, and locking ingredients."
---

<!-- markdownlint-configure-file { "no-inline-html": { "allowed_elements": ["div"] } } -->

# Recipe editor

The recipe editor is the [calculator](/calculator)'s panel for entering a recipe, ingredient by
ingredient, and for changing it as the other panels report on its mix.

<div class="guide-figure">

![The recipe editor, with a saved recipe changed and 50 g evaporated, its parts lettered A to H](/images/guide/recipe-editor/panel.png)

- **A**: the recipe slot shown: **Recipe**, the one under development, or **Ref A** and **Ref B**,
  references to compare it against.
- **B**: the recipe's actions: copy, paste, share, and clear.
- **C**: the recipe's name, and saving it.
- **D**: the batch size, the grams the recipe makes, and scaling the recipe to it.
- **E**: evaporation, the grams of water boiled off while preparing it.
- **F**: the ingredients, each with its share of the mix and its grams.
- **G**: the yield, the grams the recipe makes once its evaporation is boiled off.
- **H**: **Add ingredient**, and how many ingredients the recipe holds of the most it can.

</div>

## Recipe slots

The calculator holds three recipes at once. **Recipe** is the one being developed: it is the one
the Balancing panel changes, the Overview grades, and the editor can save. **Ref A** and **Ref B**
hold references, such as a [built-in recipe](/recipes) or an earlier version of your own, which the
other panels show beside it.

The slot toggle (A) picks which of the three the editor shows, and everything else in the panel acts
on that one. Each slot has its own mark, a dot for Recipe, a ring for Ref A and a dashed ring for
Ref B, which the charts use for it too.

The three recipes are kept in your browser, so they are still there when you come back to the
calculator. They aren't saved to your account until you save them; see
[Name and saving](#name-and-saving).

## Actions

The actions (B) act on the recipe in the slot shown:

- **Copy recipe to clipboard**: copies its ingredients as two columns, ingredient and grams,
  separated by tabs, which a spreadsheet pastes as two columns.
- **Paste recipe from clipboard**: replaces its ingredients with the ones on the clipboard, in the
  same two columns, with or without an `Ingredient` header row. Rows copied from a spreadsheet paste
  the same way. The recipe keeps its name, so a paste over a saved recipe is an edit of it.
- **Share recipe**: opens a link and an embed for the recipe, which anyone can open without an
  account; see [Sharing](/docs/guide/sharing).
- **Clear recipe**: empties the slot, its name and evaporation included.

## Name and saving

<div class="guide-figure">

![The name row of a saved recipe with an unsaved edit, its parts lettered A to F](/images/guide/recipe-editor/save.png)

- **A**: the save status: no dot when the recipe isn't a saved one, gray when it matches the version
  loaded, amber when it has changes not yet saved.
- **B**: the recipe's name.
- **C**: the version loaded.
- **D**: the name the next version gets.
- **E**: **Save as new version**.
- **F**: **Save recipe**.

</div>

Saving needs an account, and is for the main recipe, the one in the **Recipe** slot. It needs a name
and at least one ingredient; until then the save buttons are grayed out, and hovering one says what
is missing.

**Save recipe** (F) saves a new recipe as its first version. Once a saved recipe is loaded, from
[your recipes](/recipes) or by saving it, Save recipe writes your changes over the version loaded,
the one the badge (C) shows. A changed name renames the recipe. Your saved recipes are listed on
Recipes, where you can rate and star them and write comments on each version; see
[Your saved recipes](/docs/guide/recipes#your-saved-recipes).

**Save as new version** (E) keeps the version loaded as it was and saves your changes as the next
version. The field before it (D) shows the name that version will get; type over it to name it
yourself, in a form like `3`, `3.1` or `4.2-b`. A name already used is outlined in red.

After a save, both save buttons turn green for a moment, or red if it failed; hovering Save recipe
then says why.

## Batch size and evaporation

Under the name row are two figures, each with a button that acts on it.

**Batch (g)** (D) is the grams the recipe is meant to make. Until one is typed, the field shows the
recipe's current total. **Scale** resizes every ingredient in proportion so the recipe makes the
batch size, without changing its mix; pressing Enter in the field does the same. The Balancing
panel's Balance keeps the recipe at the batch size too. The batch size is one figure for the whole
calculator, whichever slot is shown.

**Evap (g)** (E) is the grams of water evaporated while preparing the recipe, as when a base is
cooked down in an open pan. The analysis then describes the mix after evaporation, and the Total row
shows the yield beside it (G in the figure: `→ 564 g` for 50 g evaporated from 614 g). An
evaporation greater than the mix's water is outlined in red.

**De-evaporate** reformulates the recipe as one that makes the same mix with no evaporation, so it
can be made without cooking it down, as when a base is cooked sous vide. Locked ingredients keep
their share of the finished mix, and the rest change around them.

## Ingredients

<div class="guide-figure">

![The ingredient rows, with a locked ingredient and a misspelt one, their parts lettered A to E](/images/guide/recipe-editor/rows.png)

- **A**: an ingredient, which shows or hides its details.
- **B**: a locked ingredient's lock.
- **C**: the lock for every ingredient at once.
- **D**: an ingredient's grams.
- **E**: an ingredient the calculator doesn't know.

</div>

Each row is one ingredient: the dot of its category, in the colors the other panels use, its name,
its share of the mix's total weight, and its grams (D), the one field in the row to type into. A
line under the row, in the category's color, draws its share too. The **Total** row adds them up.

### Adding an ingredient

<div class="guide-figure">

![The ingredient search, with "whole" typed, its parts lettered A and B](/images/guide/recipe-editor/picker.png)

- **A**: the search.
- **B**: an ingredient already in the recipe.

</div>

**Add ingredient**, under the rows, opens a search of the [ingredient list](/ingredients). Typing
matches an ingredient by its name, by the ingredient an alias stands for, or by its category, so
`stabilizer` finds every stabilizer. With nothing typed, the ingredients you picked last come first.
An ingredient the recipe already holds is marked "in recipe" (B), so adding it again is a choice you
make knowingly. The arrow keys move through the list, Enter picks, and Esc closes it.

The new ingredient goes at the end, with its grams field ready to type into. Pressing Enter there
opens the search again for the next one. A recipe holds up to 20 ingredients, and the count beside
Add ingredient shows how many it has. To look an ingredient up first, or to add several from the
list, see [Ingredients](/docs/guide/ingredients).

### Removing and reordering

Hovering over a row shows its **Remove** button. A removed ingredient can be put back with **Undo**,
which shows for a few seconds after.

Hovering over a row also turns its dot into a grip: drag it to move the ingredient up or down. With
the keyboard, Tab to the grip, press Space, move the row with the arrow keys, and press Space again.
On a touch screen, the dot is the grip, and Remove is in the row's details.

### Row details

<div class="guide-figure">

![The details of Whole Milk, their parts lettered A to D](/images/guide/recipe-editor/details.png)

- **A**: replacing the ingredient with another.
- **B**: locking it for balancing, moving it up or down, and removing it.
- **C**: what the ingredient is, and a link to its page.
- **D**: some of its figures, per 100 g of it.

</div>

Clicking an ingredient's name (A in the rows figure) opens its details under it, and clicking it
again closes them. One ingredient's details show at a time.

**Replace with another ingredient** (A) opens the same search as Add ingredient, and puts the
ingredient picked in this row, keeping its grams. Below it (B) are the ingredient's lock, see
[Locks](#locks), and buttons to move it up or down or remove it.

Then comes what the ingredient is (C): its category, the ingredient it stands for if its name is an
alias, as Whole Milk is for 3.25% Milk, and a link to its page. The page opens in place of the
calculator, and Back returns to the recipe as you left it, with the same details open.

Last are a few of its figures per 100 g (D), chosen for its category. A dairy ingredient such as
Whole Milk shows its fat, milk solids-not-fat, protein, sugars, and freezing point depression power
(PAC). A chocolate shows its cocoa butter and cocoa solids non-fat, and a stabilizer the gums or
starches it is made of. Hovering over a figure shows its full name.

### Ingredients the calculator doesn't know

A pasted recipe can hold a name the calculator doesn't know, such as a misspelling. Its name is red
and underlined (E), and the row counts for nothing; grams typed beside it are outlined in red as
well. Its details say so: replace it with an ingredient the calculator knows, or remove it.

> [!NOTE]
> Ingredients you save to your account show in the search as "Yours", and work like built-in ones.
> Support for them is still a work in progress.

### Locks

A lock (B) holds an ingredient at its amount while the recipe is balanced or de-evaporated, so the
other ingredients change around it. Locks are on the main recipe only. An unlocked ingredient's lock
appears when you hover over its row, and is in its details too; a locked one's always shows. The
lock in the Total row (C) locks every ingredient, or unlocks them all once all are locked.

Locking an ingredient while the [Balancing](/docs/guide/balancing) panel's Auto is on balances the
recipe again right away, with the ingredient held.
