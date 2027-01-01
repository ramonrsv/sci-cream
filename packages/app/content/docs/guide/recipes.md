---
title: "Recipes"
description: "Find a recipe by name, author or ingredient, see how its mix grades, and load it into
the calculator; and rate, star and comment on the recipes you've saved."
---

<!-- markdownlint-configure-file { "no-inline-html": { "allowed_elements": ["div"] } } -->

# Recipes

[Recipes](/recipes) holds the app's built-in recipes, from published authors, and, once you're
signed in, the recipes you've saved. It's where you find a recipe, see how its mix grades, and load
it into the calculator, to compare against or to change.

## The page

<div class="guide-figure">

![The recipes page with a search for Underbelly and Standard Base selected, its parts lettered A to E](/images/guide/recipes/page.png)

- **A**: the search.
- **B**: the filters: favourites, rating, and the source tabs **All**, **Built-in** and **Saved**.
- **C**: how many recipes are shown, of how many in all.
- **D**: the recipe selected.
- **E**: the selected recipe's details.

</div>

Here a search for "underbelly" finds the eight built-in recipes by Underbelly, with Standard Base
selected.

## Finding a recipe

The search (A) matches a recipe's name, its author, or the names of its ingredients, in any of its
versions, whatever the case. So "underbelly" finds that author's recipes, and "dextrose" finds every
recipe that uses dextrose.

The filters (B) narrow the list further:

- **Show favourites only**, the star, shows only the recipes you've starred.
- **Filter by rating** shows only the recipes with a version rated as it says: **Rated** for any
  rating, **Good+** for Good or Great, or just **Great** or **Bad**. **Any** shows every recipe.
- **All**, **Built-in** and **Saved** pick which recipes the list draws on.

Built-in recipes have no star or rating, so with the favourites filter on, or a rating picked, the
list shows only your saved recipes.

The count (C) gives how many recipes the list shows, of all the recipes there are, and how many of
those shown are built-in and how many saved.

Each recipe has one item in the list (D), with its author if it's built-in. A saved recipe's item
shows its star if it's a favourite, its best rating, and how many versions it has, if more than one.

The search and the recipe selected stay as you left them while you go elsewhere in the app; the
filters are kept in your browser from one visit to the next.

## A recipe's details

<div class="guide-figure">

![The details of Underbelly's Standard Base, its parts lettered A to F](/images/guide/recipes/detail.png)

- **A**: the author, a link to their page.
- **B**: the actions: open the recipe's page, share it, and load it into the calculator.
- **C**: the ingredients, with each one's share of the mix and its weight.
- **D**: the mix's properties, as the Overview or a table.
- **E**: notes on all of the author's recipes.
- **F**: notes on this recipe.

</div>

The header gives the recipe's name, its author (A) and whether it's built-in or saved. Under it, a
bar shows the mix by category, such as dairy and sweeteners.

The ingredients (C) are listed with their share of the mix and their weight. A recipe that loses
water as it cooks also shows how much, and the weight of the mix after. A built-in ingredient's name
links to its page under [Ingredients](/ingredients), unless you've saved one of your own by that
name, which the recipe then uses.

The properties (D) grade the mix as the [Overview](/docs/guide/overview) panel does, or with
**Table** list them as the [Properties](/docs/guide/properties) panel does. A built-in recipe is
graded as its own style. A saved one is graded as ice cream, with its base and flavors read from the
mix, unless you pick another style under **Profile**.

A built-in recipe has two sets of notes. **About** its author (E) opens notes that hold for all of
that author's recipes, such as how their ingredients were translated into the app's. Below it, the
recipe's own notes (F) give where it comes from, and anything to know about it.

The author's name (A) opens their page, with these notes and a list of their recipes. Of the actions
(B), the first opens the recipe on a page of its own, at an address you can link to, with its
own buttons to open it in the calculator. **Share** gives links to the recipe, to send or to embed
in a web page; see [Sharing](/docs/guide/sharing).

## Loading a recipe

**Load into** (B) has a button for each of the calculator's
[recipe slots](/docs/guide/calculator#recipe-slots): **Recipe**, **A** for Ref A and **B** for
Ref B. Each puts the recipe in that slot, in place of what was there, and opens the calculator on
it. For a saved recipe with more than one version, it loads the version shown.

A built-in recipe loaded into Recipe also sets the Overview's
[profile](/docs/guide/overview#the-profile) to the recipe's style, as its properties (D) are graded
here. A saved version loaded into Recipe can be saved again, over itself or as a new version; see
[Name and saving](/docs/guide/recipe-editor#name-and-saving).

[Getting Started](/docs/getting-started) loads a recipe into two slots, to change one and compare it
against the other.

## Your saved recipes

<div class="guide-figure">

![The details of a saved recipe with two versions, its parts lettered A to D](/images/guide/recipes/saved.png)

- **A**: the actions: the star, share, load, and **Delete saved recipe**.
- **B**: the version shown.
- **C**: the version's rating, **Edit version details**, and **Delete this version**.
- **D**: the version's comments, with **Save comments**.

</div>

Recipes you save in the [recipe editor](/docs/guide/recipe-editor#name-and-saving) are listed here
under **Saved**, and need you to be signed in. Here a saved chocolate recipe has two versions, the
newer one rated Great.

The star (A) adds the recipe to your favourites, or takes it out. The bin at the end deletes the
recipe, with all its versions, once you confirm.

The version select (B) lists the versions newest first, each by its name, with its label, its
rating's icon, and **latest** for the newest. The version picked is the one the details show, and
the one that is loaded and shared.

The buttons beside it (C) are for that version:

- The rating opens a choice of **Bad**, **Good** and **Great**. Picking the rating it has clears
  it; an unrated version shows a faded thumbs-up.
- **Edit version details**, the pencil, renames the version and gives it a label, a short note
  that shows beside it in the select. A name is in a form like `3`, `3.1` or `4.2-b`, and can't be
  one the recipe already has; left empty, the version goes by its number.
- **Delete this version**, the bin, deletes the version once you confirm. It shows only when the
  recipe has more than one.

The comments (D) are the version's notes. Write them as text, with the toolbar for bold, italic,
code, links, lists and quotes, or switch to their Markdown source with the button on the right.
**Save comments** saves them to the version.

## On a phone

On a phone the list fills the screen. Tap a recipe to open its details over it, and use the bar at
the top to go back to the list, or to step to the previous or next recipe.

The details come in three tabs: **Ingredients**, **Properties** and **Comments**. The tab you're on
stays open as you step to the next recipe, to compare the same part of each. **Comments** also holds
a built-in recipe's notes, and is grayed out for one with neither. It carries a dot while a saved
recipe's comments have edits you haven't saved.
