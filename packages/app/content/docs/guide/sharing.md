---
title: "Sharing"
description: "Send a recipe as a link or embed it in a web page, open a recipe someone sent you, and
share a built-in ingredient or a batch's weighing checklist."
---

<!-- markdownlint-configure-file { "no-inline-html": { "allowed_elements": ["div"] } } -->

# Sharing

Three things can be shared as a link: a recipe, a built-in ingredient, and a batch's weighing
checklist. Whoever opens the link sees it on a page of its own, without an account.

A link goes one of two ways. A link by name, as a built-in recipe or ingredient has, points to the
entry's own page, and shows it as the app has it when it's opened. A self-contained link carries
the recipe or checklist itself, as it was when you shared it, so nothing of it is stored on the
app's server.

## Sharing a recipe

<div class="guide-figure">

![The share options of a saved recipe with comments and two versions, lettered A to D](/images/guide/sharing/saved.png)

- **A**: whether the link carries the version's comments.
- **B**: whether it carries the version's name.
- **C**: the link, with **Copy link**.
- **D**: the embed, with **Copy embed**.

</div>

**Share** is in a recipe's actions on [Recipes](/docs/guide/recipes#a-recipes-details), and among
the [recipe editor's](/docs/guide/recipe-editor) buttons as **Share recipe**. On Recipes it shares
the recipe shown, or for a saved recipe the version shown; in the editor, the recipe as it stands
there, saved or not. Here it opens for a saved chocolate recipe on Recipes.

A recipe you share this way goes in a self-contained link. The options above the link change what
goes in it:

- **Include comments** (A) adds the version's comments. It shows only when there are some, and
  starts checked. The editor's link never has comments.
- **Include version** (B) adds the version's name, shown beside the recipe's when it's opened. It
  shows for a saved recipe with more than one version or a named one, and in the editor for a saved
  version, and starts unchecked.
- **Your custom ingredients** lists the ingredients the recipe uses that you've
  [saved to your account](/docs/guide/ingredients#your-saved-ingredients). A checked one puts its
  whole definition in the link, for anyone who has it to see. An unchecked one goes by its name
  only, without your definition. None starts checked.

The link (C) opens the recipe's page. The embed (D) is a piece of HTML that shows the recipe in a
frame in a web page of your own, 600 by 675 pixels.

The link holds the whole recipe, so it gets longer with more ingredients, comments and saved
ingredients. A long one comes with a warning under it that some chat apps may cut it short, and
when the recipe is too big for a link, the dialog says so in place of C and D. Leaving out its
comments or custom ingredients makes the link shorter.

### A built-in recipe

<div class="guide-figure">

![The share options of a built-in recipe, lettered A to C](/images/guide/sharing/built-in.png)

- **A**: the choice of link: **By name** or **Self-contained**.
- **B**: the link, with **Copy link**.
- **C**: the embed, with **Copy embed**.

</div>

A built-in recipe can be shared either way (A). It opens on **By name**, whose link (B) is the
address of the recipe's own page, the one the first of its actions opens. **Self-contained** gives
a self-contained link as above instead, with a copy of the recipe as it is now.

## Opening a shared recipe

<div class="guide-figure">

![A shared chocolate recipe, its parts lettered A to E](/images/guide/sharing/viewer.png)

- **A**: marked as a shared recipe, with its version.
- **B**: **Open in calculator as**, with a button for each recipe slot.
- **C**: the ingredients, with each one's share of the mix and its weight.
- **D**: the mix's properties, as the Overview or a table.
- **E**: the version's comments.

</div>

A shared recipe opens with its details laid out as they are on
[Recipes](/docs/guide/recipes#a-recipes-details), marked "shared recipe" (A), or "built-in" with its
author. Its version shows beside the mark, if the link carries one. Here the chocolate recipe above
is shared with its comments and its version.

**Open in calculator as** (B) has a button for each of the calculator's
[recipe slots](/docs/guide/calculator#recipe-slots), as **Load into** does on Recipes. Each puts
the recipe's name, ingredients, amounts and evaporation in that slot, in place of what was there,
and opens the calculator on it. This works signed out; to keep the recipe in your account,
[save it](/docs/guide/recipe-editor#name-and-saving) there. The comments and version stay on the
shared page.

An ingredient that isn't built in and that the link doesn't carry, such as a saved ingredient left
unchecked, is highlighted in the table, and the mix's properties (D) leave it out. A note above the
recipe says so. Saved ingredients come into the calculator by name only, with or without their
definition in the link, so one that isn't built in or saved to your account is
[unknown to it](/docs/guide/recipe-editor#ingredients-the-calculator-doesnt-know) there, for you to
replace.

A self-contained link that was cut short, as some chat apps do to long links, opens with a note that
it's invalid or corrupted. In a chat app, its preview shows the app's own card and not the recipe:
the recipe is in the part of the link after `#`, which stays in the browser.

In an embed, **View full recipe** opens the recipe's page in a new tab, in place of **Open in
calculator as**. On a phone, the page's ingredients, properties and comments each have a tab.

## Sharing an ingredient

A built-in ingredient's **Share**, on
[Ingredients](/docs/guide/ingredients#ingredient-pages-and-sharing) or on its own page, gives a link
to its page by name, with no embed. A saved ingredient has no page, so it has no link; it travels in
a recipe's link instead, as above.

## Sharing a checklist

**Share checklist** on [Make](/docs/guide/make#sharing-a-checklist) gives a self-contained link to a
batch's weighing checklist, with its title, day, notes and recipes. Whoever opens it can tick it off
on their own device, and their ticks stay there.
