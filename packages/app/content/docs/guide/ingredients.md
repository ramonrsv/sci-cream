---
title: "Ingredients"
description: "Find an ingredient by name or category, see what 100 g of it is made of and how it's
defined, and add it to the calculator's recipe, or share a link to it."
---

<!-- markdownlint-configure-file { "no-inline-html": { "allowed_elements": ["div"] } } -->

# Ingredients

[Ingredients](/ingredients) lists every ingredient the calculator knows: the app's built-in
ingredients and, once you're signed in, the ones you've saved. It's where you look up what an
ingredient is made of, how the app defines it, and where that definition comes from.

## The page

<div class="guide-figure">

![The ingredients page with a search for whole milk and Whole Milk selected, its parts lettered A to G](/images/guide/ingredients/page.png)

- **A**: the search.
- **B**: the source tabs **All**, **Built-in** and **Saved**.
- **C**: the category filter.
- **D**: how many ingredients are shown, of how many in all.
- **E**: the ingredient selected.
- **F**: its category, and the ingredient it's another name for.
- **G**: the selected ingredient's details.

</div>

Here a search for "whole milk" finds ten dairy ingredients, with Whole Milk selected. Whole Milk is
an alias, another name for 3.25% Milk.

## Finding an ingredient

The search (A) matches an ingredient's name or its category, whatever the case, so "stabilizer"
finds the stabilizers. An alias matches only its own name or the name of the ingredient it stands
for, not its category; to see a category with its aliases, use the category filter.

**All**, **Built-in** and **Saved** (B) pick which ingredients the list draws on.

The category filter (C) has a chip for each category, with how many of the ingredients found are in
it. Turn on one or more to show only those categories, and **Clear** to show them all again. A
category with nothing to show can't be turned on. When the chips don't all fit, scroll them
sideways, or with a mouse use the arrows at each end.

The count (D) gives how many ingredients the list shows, of all the ingredients there are, and how
many of those shown are built-in and how many saved.

Each ingredient has one item in the list (E), with its category, and **Alias** if it's another name
for an ingredient.

The search, the categories and the ingredient selected stay as you left them while you go elsewhere
in the app; the source tab is kept in your browser from one visit to the next.

## Aliases

An alias is another name for a built-in ingredient, such as Whole Milk for 3.25% Milk, or Heavy
Cream for 36% Cream. Its details (F) say which ingredient it stands for, with a link to it, and show
that ingredient's composition. In a recipe, an alias works just as the ingredient it stands for
does.

## An ingredient's details

<div class="guide-figure">

![The details of 30% Milk Chocolate, its parts lettered A to H](/images/guide/ingredients/detail.png)

- **A**: the ingredient's category.
- **B**: the actions: add it to the recipe, open its page, and share it.
- **C**: what 100 g of it is made of.
- **D**: how the app defines it.
- **E**: what to read about it.
- **F**: its composition, property by property.
- **G**: notes on all the ingredients in its group.
- **H**: notes on this ingredient.

</div>

The header gives the ingredient's name, its category (A) and whether it's built-in or saved.

The bar (C) shows what 100 g of the ingredient is made of, by where each part comes from: milk,
cocoa, nut and egg solids, then sweeteners, stabilizers, emulsifiers and any other solids, then
alcohol and water. It shows only the parts the ingredient has, and milk's own sugars count as milk
solids, not as sweeteners. Here 30% Milk Chocolate is milk solids, cocoa solids and sweeteners, and
2% other solids.

Under the bar are a few of its figures per 100 g, the same ones as in
[a recipe row's details](/docs/guide/recipe-editor#row-details), chosen for its category. Hovering
over a figure shows its full name.

The definition (D) is the ingredient as the app holds it: a few figures, such as a milk's fat, or a
chocolate's cocoa and milk solids and its sugars, from which the app works out the rest. **List**
gives them by name, and the line above the list says what they are of, such as the total weight, or
a label's serving. A sweetener's are often of its dry weight, with its solids given apart, and an
alias shows the definition of the ingredient it names. A blend's are how much of each ingredient is
in it, with links to their pages. **JSON** shows the same definition in the form the calculator
reads.

**Learn more** (E) leads to the documentation: the chapters of the
[Reference](/docs/reference) on what the definition holds, such as sugars or cocoa, each with a line
on what it covers, and last, every field of that kind of definition in the
[API](/rustdoc/sci_cream/index.html).

The composition (F) is everything the app works out from the definition, from energy to PAC, per
100 g of the ingredient: amounts in grams, and energy in kcal. Its gear chooses which properties it
shows: **Active**, at first, leaves out those that are zero, **All** shows every one, and **Custom**
shows those you pick; see [Properties](/docs/guide/shared-controls#properties).

A built-in ingredient can have notes of two kinds. **About** (G) opens notes that hold for all the
ingredients in the same group, such as how the app defines chocolates; only some groups have them.
Below it, the ingredient's own notes (H) give where its figures come from, and anything to know
about it. Here the notes give the products that 30% Milk Chocolate averages.

## Adding to the recipe

**Add to recipe** (B) adds the ingredient to the calculator's Recipe slot, at the end, with no
weight yet. You stay on the page, so you can add several in turn. Once the recipe holds it, the
button gives way to **In recipe** and **Open**, which opens the calculator on the recipe to fill in
the weights. A recipe holds up to 20 ingredients, so when it's full the button is disabled.

The recipe is kept in your browser, so this works whether you're signed in or not. See
[Adding an ingredient](/docs/guide/recipe-editor#adding-an-ingredient) for adding one from the
recipe editor.

## Ingredient pages and sharing

Each built-in ingredient has a page of its own, at an address you can link to, which the second of
the actions (B) opens. It shows the same details, with **Add to recipe** and **Share**, and a link
back to all the ingredients. A recipe's ingredients link to these pages; see
[A recipe's details](/docs/guide/recipes#a-recipes-details).

**Share**, the last of the actions, gives the ingredient's link to copy. The link goes by the
ingredient's name, so it shows the ingredient as the app has it when it's opened. To share a recipe,
see [Sharing](/docs/guide/sharing).

## Your saved ingredients

<div class="guide-figure">

![The ingredients page showing a saved ingredient, its parts lettered A to D](/images/guide/ingredients/saved.png)

- **A**: the **Saved** tab.
- **B**: a saved ingredient.
- **C**: the tag that marks it as saved.
- **D**: its one action, **Add to recipe**.

</div>

> [!NOTE]
> Support for saved ingredients is a work in progress.

Ingredients you've saved are listed under **Saved** (A), and need you to be signed in. Here a saved
sweetener, made of fructose alone, is selected.

A saved ingredient (B) shows its definition and composition as a built-in one does, marked **saved**
(C), and its one action is **Add to recipe** (D). It has no page of its own, so it has no link to
open or share.

You can use a saved ingredient in any recipe by its name. One saved under the name of a built-in
ingredient takes that ingredient's place in your recipes. In the recipe editor's
[ingredient search](/docs/guide/recipe-editor#adding-an-ingredient), your saved ingredients are
marked **Yours**.

## On a phone

On a phone the list fills the screen. Tap an ingredient to open its details over it, and use the bar
at the top to go back to the list, or to step to the previous or next ingredient.

The details come in three tabs: **Specification**, **Composition** and **Comments**. The tab you're
on stays open as you step to the next ingredient, to compare the same part of each. **Comments**
holds both kinds of a built-in ingredient's notes, and is grayed out for an ingredient with neither.
