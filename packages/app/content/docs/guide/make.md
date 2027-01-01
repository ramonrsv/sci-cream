---
title: "Make"
description: "Turn one or more recipes into a weighing checklist, tick off each amount as you weigh
it, and save the batch or share the checklist with whoever is weighing."
---

<!-- markdownlint-configure-file { "no-inline-html": { "allowed_elements": ["div"] } } -->

# Make

[Make](/make-recipe) is for the day you make ice cream. It turns one or more recipes into a batch: a
weighing checklist with every ingredient you need, how much of it each recipe takes, and how much in
all, which you tick off as you weigh. You can save a batch to make again, or share its checklist
with whoever is doing the weighing.

## The page

<div class="guide-figure">

![The make page with the batch Friday tasting batch open, its parts lettered A to D](/images/guide/make/page.png)

- **A**: the search of your saved batches, and beside it the favourites filter.
- **B**: **New batch**.
- **C**: the saved batch open in the editor.
- **D**: the editor, with the batch's details and recipes, and its checklist and notes in tabs.

</div>

Here the saved batch "Friday tasting batch", a strawberry sorbet and a vanilla base, is open, with
four of its six amounts weighed.

The editor (D) always holds one batch, kept in your browser from one visit to the next, whether
you're signed in or not. **New batch** (B) starts an empty one, dated today. If the batch in the
editor has changes you haven't saved, it asks before it discards them, and so does opening a saved
batch.

## Building a batch

<div class="guide-figure">

![A batch of a saved chocolate ice cream and a strawberry sorbet, its parts lettered A to G](/images/guide/make/builder.png)

- **A**: the batch's title.
- **B**: the day it's made.
- **C**: a recipe's letter, in the color of the container you mix it in.
- **D**: the version of a saved recipe to weigh.
- **E**: how much the recipe weighs in all, in grams.
- **F**: removing the recipe from the batch.
- **G**: **Add recipe**.

</div>

The title (A) and the day (B) are what the batch is known by in your saved batches. The day starts
as today; a batch made another day can carry that day instead.

**Add recipe** (G) searches the recipes you can add, the ones you added most recently first:

- each of the calculator's [recipe slots](/docs/guide/calculator#recipe-slots) that holds a recipe,
  by its name, or **Recipe**, **Ref A** or **Ref B** if it has none;
- once you're signed in, each recipe you've saved, with how many versions it has if more than one.

A built-in recipe goes in by way of the calculator: [load it](/docs/guide/recipes#loading-a-recipe)
into a slot, then add that slot. A recipe already in the batch is marked "in batch", and can still
be added again. A batch holds up to eight recipes.

Each recipe the batch holds is a copy of it as it was added. Changing the recipe in the calculator,
or saving a new version of it, leaves the batch as it was. For a saved recipe with more than one
version, the version select (D) picks which to weigh, the latest at first. Here the chocolate ice
cream is at its second version, rated Great.

Each recipe has a letter, A, B and so on in the order added, which marks its amounts in the
checklist. Its color (C) is there to match the bowl or container you mix it in: click the letter to
pick another of ten colors. The app remembers the color you pick for each place, first, second and
so on, and gives the recipe in that place of a later batch the same color.

Under the recipes, the **Checklist** and **Notes** tabs take turns in the rest of the editor. The
notes are for how you make the batch, such as how long to age the mix and at what temperature to
churn it, and what you notice. They're in Markdown, with buttons for bold, italics, links, lists and
quotes, and one to edit the Markdown itself.

## The checklist

<div class="guide-figure">

![The checklist of Friday tasting batch with four of six amounts weighed, its parts lettered A to G](/images/guide/make/checklist.png)

- **A**: how much of the batch is weighed.
- **B**: saving, starring, sharing and deleting the batch.
- **C**: each ingredient's total across the batch.
- **D**: recipe A, all weighed.
- **E**: an ingredient both recipes take.
- **F**: an amount weighed.
- **G**: an ingredient all weighed.

</div>

The checklist has a row for each ingredient in the batch, in the order the recipes first take them,
and a column for each recipe, under its letter. Each amount is in grams. An ingredient two recipes
take, such as the sucrose here (E), has one row, with an amount under each, and its total for the
batch under **Total (g)** (C). Ingredients are merged by their exact name, so "Whole Milk" and
"3.25% Milk" stay on rows of their own. With only one recipe, the checklist has no letters and no
total, just a column of grams.

Click an amount as you weigh it, and it's ticked and struck through (F); click it again to take the
tick off. An ingredient with every amount weighed is dimmed and struck through (G), and so is the
letter of a recipe with every amount weighed (D). Under the batch's title, the progress (A) gives
how many of the batch's amounts are weighed, here four of six.

The ticks are kept in your browser, and go with the batch's recipes and amounts. Changing its title,
day, notes or colors keeps them; changing its recipes, or the amounts they weigh, starts the
checklist afresh. So when you make the same batch again, last time's ticks are still there: click
them off before you start. The app keeps the ticks of the 20 checklists you used last.

## Saving a batch

The buttons beside the batch's title (B) save the batch and share its checklist. Saving needs you
signed in; sharing doesn't.

- **Save** saves it as a new batch. Once saved, the button reads **Update**, and saves your changes
  over it; the one beside it, **Save as a new batch**, saves a copy, leaving the saved one as it
  was.
- The star marks the batch as a favourite, once it's saved.
- **Share checklist** gives a link to the checklist; see
  [Sharing a checklist](#sharing-a-checklist).
- **Delete batch**, once it's saved, deletes it from your saved batches when you confirm. It stays
  in the editor, unsaved, so you can still save it again.

A batch needs a recipe before it can be saved or shared. Before the title, a dot shows whether the
batch in the editor matches its saved copy: gray when it does, amber when it has changes you haven't
saved.

Your saved batches are listed beside the editor, the newest first, each with its day, how many
recipes it has and their names (C in [the page](#the-page)). Click one to open it in the editor.
The search (A in [the page](#the-page)) matches a batch's title, its day, its notes, and the names
of its recipes and their ingredients, whatever the case. The star beside it shows only your
favourites. The search stays as you left it while you go elsewhere in the app; the favourites
filter is kept in your browser.

Signed out, you can build a batch, weigh it and share its checklist, but not save it.

## Sharing a checklist

**Share checklist** gives a link to the batch's checklist, to copy and send to whoever is weighing.
The link holds the whole checklist, so nothing of it is stored on the app's server, and it works
whether or not they're signed in. If any recipe shows a version, **Include version labels** adds
those to the link, which otherwise leaves them out. A long link, from a batch of many recipes or
long notes, comes with a warning that some chat apps may cut it short. A checklist too big for a
link gets a note in its place.

Opened, the link shows the checklist with its title, day, notes and recipes, marked "shared
checklist". Whoever opens it can tick it off on their own device. Their ticks stay there, and yours
stay with you: neither sees the other's. [Sharing](/docs/guide/sharing) covers the app's other
links.

## On a phone

On a phone the list of saved batches fills the screen, headed by the batch in the editor. Tap it,
or **New batch**, or a saved batch, to open the editor over the list, and use **Batches** at the
top to go back. There the batch's title, day and recipes have a tab too, **Setup**, before
**Checklist** and **Notes**. A batch opens on its checklist, or on Setup while it has no recipes.
The checklist leaves out the totals, and with three or more recipes, the ticks; a weighed amount is
still struck through.
