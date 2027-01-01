---
title: "Getting Started"
description: "A first recipe, start to finish: load a built-in recipe, read what the calculator says
about it, change an ingredient, balance it back, compare it with the original, and save it."
---

<!-- markdownlint-configure-file { "no-inline-html": { "allowed_elements": ["div"] } } -->

# Getting Started

This walkthrough takes one recipe through a first session with the calculator: load a built-in
recipe, read what the panels say about it, change an ingredient, balance the recipe back to where it
was, compare it with the original, and save it. For a tour of the panels first, see
[Calculator](/docs/guide/calculator).

The recipe is Underbelly's Standard Base. It calls for heavy cream, with 36% fat, and the change is
the one a cook in Britain would make: double cream, with 48%.

## 1. Load a recipe

<div class="guide-figure">

![The recipes page with Standard Base selected, its parts lettered A and B](/images/guide/getting-started/load.png)

- **A**: the recipe, selected in the list.
- **B**: **Load into**, with a button for each of the calculator's recipe slots.

</div>

Go to [Recipes](/recipes) and pick **Standard Base** (A). Its details show its ingredients and how
its mix grades, before it is loaded anywhere.

Load it twice, from the buttons under **Load into** (B):

1. **A**, for Ref A. The calculator opens with the recipe in its first reference slot, where it
   stays as the original to compare against.
2. Back on Recipes, **Recipe**. The calculator opens again, now with the recipe in the Recipe slot,
   the copy you'll change.

The recipe editor shows the Recipe slot, with its eleven ingredients and 923 g in all.

## 2. Read the panels

On a phone the panels take turns, a tab each: **Recipe** for the editor, **Overview**, **Balance**
for Balancing, **Charts** for Compare and Freezing Curves, and **Tables** for Properties; see
[On a phone](/docs/guide/calculator#on-a-phone).

Every panel already reports on the recipe:

- [Overview](/docs/guide/calculator#overview) grades the mix against the ranges for its style, here
  ice cream with a normal base, which the calculator detected. It leads with its hardness at -14°C,
  then counts how its properties grade, and gives each property a card. This recipe grades 13 good
  and 1 fair, its lactose a little above the ideal.
- [Compare](/docs/guide/calculator#compare) draws each property as a bar against those ranges, with
  Ref A's value as a line under it. With the same recipe in both slots, every bar ends at its line.
- [Freezing Curves](/docs/guide/calculator#freezing-curves) shows how hard the ice cream is at each
  temperature, and the temperatures it is good to serve at.

## 3. Change an ingredient

In the recipe editor, click **Heavy Cream** to open its details, then **Replace with another
ingredient**. Type `double` and pick **Double Cream**. The row keeps its 360 g, and every panel
updates at once.

<div class="guide-figure">

![The Compare panel after the change, two of its rows lettered A and B](/images/guide/getting-started/changed.png)

- **A**: milk fat, now 20% of the mix, its bar past the original's line at 15.4%.
- **B**: solids, now 44.5% against the original's 40.2%, and graded above the ideal.

</div>

Compare shows what the change did. With 48% cream in place of 36%, the mix has more milk fat (A),
and so more fat and solids overall (B), richer and denser than the recipe meant.

## 4. Balance it back

The [Balancing](/docs/guide/calculator#balancing) panel can work out new amounts that bring the
recipe back to the original's figures.

<div class="guide-figure">

![The Balancing panel with targets filled from Ref A, its parts lettered A to D](/images/guide/getting-started/targets.png)

- **A**: **Fill** from **A**, which sets each property's target to Ref A's value.
- **B**: how many of the targets the recipe meets, within 5%.
- **C**: a property: its value now, its target, how far off it is, and by how much.
- **D**: **Balance**.

</div>

Press **A** beside **Fill** (A). Each property's target becomes the original's value, and the panel
shows how far the recipe is from each one: 4 of the 10 within 5% (B), and milk fat 30% over its
target (C).

Before balancing, lock the recipe's three stabilizers: locust bean gum, guar gum and lambda
carrageenan. They are a blend, used in set proportions, and for now the balancer moves all of a
recipe's stabilizers into the first of them. Hover over each one's row in the recipe editor and
click its lock, or on a touch screen tap its name and use the lock in its details. It keeps its
amount while the rest change; see [Locks](/docs/guide/recipe-editor#locks).

Then press **Balance** (D). The calculator works out new grams for the recipe's other ingredients
that bring each property to its target, keeping the recipe's total of 923 g. It changes amounts
only: it never adds or removes an ingredient. The panel then shows **Balanced**, with all 10 targets
within 5%.

<div class="guide-figure">

![The recipe's ingredients after balancing, with the stabilizers locked, lettered A to C](/images/guide/getting-started/balanced.png)

- **A**: Whole Milk, now 456 g.
- **B**: Double Cream, now 264 g.
- **C**: a lock, holding locust bean gum at its 0.8 g, as guar gum and lambda carrageenan are.

</div>

The balanced recipe uses 96 g more milk and 96 g less cream (A and B), with small changes to the
milk powder, sugars and salt, and its stabilizers as they were (C).

## 5. Compare with the original

With the original still in Ref A, the panels show how close the new recipe came:

- On Compare, each bar ends at its line again.
- [Properties](/docs/guide/calculator#properties) lists each property for the recipe and for Ref A,
  with the change between them, now under 1% for most.
- On Freezing Curves, the two recipes' curves lie on top of each other.

The slot toggle at the top of the recipe editor switches it to Ref A, to see the original's grams
beside your own; switch back to **Recipe** to carry on.

## 6. Save it

The calculator keeps its three recipes in your browser, so they are still there when you come back.
To keep the new recipe in your account, [sign in](/signin), or [sign up](/signup) for an account.

Then type a name of its own over the recipe's name, such as `Standard Base, double cream`, and press
**Save recipe**. It is saved as the first version of a new recipe, and shows on [Recipes](/recipes)
under **Saved**. From then on, Save recipe and Save as new version keep track of its versions; see
[Name and saving](/docs/guide/recipe-editor#name-and-saving).

## Where next

- [Calculator](/docs/guide/calculator): every panel at a glance, and arranging them.
- [Recipe editor](/docs/guide/recipe-editor): entering a recipe, its batch size and evaporation, its
  ingredients, and locks.
