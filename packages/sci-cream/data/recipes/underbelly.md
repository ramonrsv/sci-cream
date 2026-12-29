# Underbelly Recipes

<!-- app-only: <img src="/images/docs/underbelly_logo.png" alt="Underbelly Logo"
width="400" style="display: block; margin: 0 auto; background: black"> -->

These are recipes from Underbelly's [ice cream blog](https://under-belly.org/category/ice-cream/).

'Whole Milk' is usually quoted as 3.3%, which I assume is 3.25% rounded up, consistent with
[Sci-Cream's definition](crate::docs::ingredients#whole-milk). 'Heavy Cream' is quoted as 36%,
consistent with [Sci-Cream's definition](crate::docs::ingredients#heavy-cream). The [Egg
Yolk](crate::docs::ingredients#egg-yolk) amounts are usually whole multiples of 18g large egg yolks.
Any other ingredient translation clarifications are provided per recipe. The author's composition
calculations roughly match those produced by the `sci-cream` library; any significant differences
are discussed inline for any affected recipes.

Stabilizers are typically a mix of pure gums or other similarly strong stabilizers, like
[Carboxymethyl Cellulose](crate::docs::ingredients#carboxymethyl-cellulose). Underbelly lists the
following blends, though some recipes use other proportions:

- [Underbelly Easy-to-find Stabilizer
  Blend](crate::docs::ingredients#underbelly-easy-to-find-stabilizer-blend)
- [Underbelly General Purpose Stabilizer
  Blend](crate::docs::ingredients#underbelly-general-purpose-stabilizer-blend)
- [Underbelly Eggless Ice Cream Stabilizer
  Blend](crate::docs::ingredients#underbelly-eggless-ice-cream-stabilizer-blend)
- [Underbelly Sorbet Stabilizer
  Blend](crate::docs::ingredients#underbelly-sorbet-stabilizer-blend)

Generic blends in the proportions of the General Purpose and Sorbet blends, and of those used in the
recipes below, are also available:

- [Stabilizers, LBG-GG-LC 4:2:1](crate::docs::ingredients#stabilizers-lbg-gg-lc-421)
- [Stabilizers, LBG-GG-LC 4:3:2](crate::docs::ingredients#stabilizers-lbg-gg-lc-432)
- [Stabilizers, LBG-GG-LC 5:2:1](crate::docs::ingredients#stabilizers-lbg-gg-lc-521)
- [Stabilizers, CMC-GG-LC 2:1:1](crate::docs::ingredients#stabilizers-cmc-gg-lc-211)

Several recipes use 15g of [Invert Sugar](crate::docs::ingredients#invert-sugar), which can be
replaced by 6g each of [Dextrose](crate::docs::ingredients#dextrose) and
[Fructose](crate::docs::ingredients#fructose), which are much easier to work with, as per
[this](https://under-belly.org/basic-ice-cream-recipe-examples/#comment-709) and
[this](https://under-belly.org/basic-ice-cream-recipe-examples/#comment-12) comment.

## Standard Base

```json
{
  "author": "Underbelly",
  "profile": { "style": "IceCream", "base": "Normal", "flavors": [] },
  "recipe": [
    ["Whole Milk", 360],
    ["Heavy Cream", 360],
    ["Skimmed Milk Powder", 55],
    ["Egg Yolk", 36],
    ["Sucrose", 70],
    ["Dextrose", 25],
    ["Invert Sugar", 15],
    ["Locust Bean Gum", 0.8],
    ["Guar Gum", 0.4],
    ["Lambda Carrageenan", 0.2],
    ["Salt", 0.7]
  ]
}
```

[Underbelly's Standard Base](https://under-belly.org/basic-ice-cream-recipe-examples/) recipe,
posted 2016-05-25, visited 2026-05-7.

The stabilizers are the 4:2:1 [Underbelly General Purpose Stabilizer
Blend](crate::docs::ingredients#underbelly-general-purpose-stabilizer-blend), total 1.4g.

## Standard Base (Revised)

```json
{
  "author": "Underbelly",
  "profile": { "style": "IceCream", "base": "Normal", "flavors": [] },
  "recipe": [
    ["Whole Milk", 412],
    ["Heavy Cream", 375],
    ["Skimmed Milk Powder", 47],
    ["Egg Yolk", 36],
    ["Sucrose", 90],
    ["Dextrose", 22],
    ["Glycerin", 15],
    ["Locust Bean Gum", 1.0],
    ["Guar Gum", 0.5],
    ["Lambda Carrageenan", 0.25],
    ["Salt", 0.8]
  ]
}
```

A revised version of Underbelly's original [Standard Base](crate::docs::recipes#standard-base), from
a Reddit [comment](https://www.reddit.com/r/icecreamery/s/3euXW8aCdp) on
[r/icecreamery](https://www.reddit.com/r/icecreamery), posted 2025-12-16, visited 2026-12-26.

The stabilizers are the 4:2:1 [Underbelly General Purpose Stabilizer
Blend](crate::docs::ingredients#underbelly-general-purpose-stabilizer-blend), total 1.75g, quoted as
_"1.8g pre-blended stabilizers... locust bean gum (tested with TIC Gums POR/A, soluble at 74°C.
Version from Modernist Pantry is identical)"_.

> The published base recipe on the Underbelly site is many years old and overdue for an update.
> There's been quite a bit of evolution since then. It's still relevant as a demonstration of ideas,
> but not what I make (or use as a point of departure) anymore.
>
> Here's a current version: \[as in the recipe\]
>
> Mix dry ingredients and blend into the milk. Blend on high for 30 seconds to disperse.
>
> Add yolks and cream, blend briefly to combine.
>
> Pasteurize 77°C for 30 minutes (pasteurizer, lab hotplate, or immersion circulator. Add another 15
> minutes if using a circulator)
>
> Stain \[sic\] into clean blender and blend on high for 30 seconds to homogenize. Or use a
> rotor/stator homogenizer or good immersion blender.
>
> Chill and age in fridge before freezing.

## French Variation

```json
{
  "author": "Underbelly",
  "profile": { "style": "IceCream", "base": "Custard", "flavors": [] },
  "recipe": [
    ["Whole Milk", 360],
    ["Heavy Cream", 360],
    ["Skimmed Milk Powder", 15],
    ["Egg Yolk", 108],
    ["Sucrose", 75],
    ["Dextrose", 35],
    ["Invert Sugar", 15],
    ["Locust Bean Gum", 0.6],
    ["Guar Gum", 0.3],
    ["Lambda Carrageenan", 0.15],
    ["Salt", 0.7]
  ]
}
```

[Underbelly's French Variation](https://under-belly.org/basic-ice-cream-recipe-examples/) recipe,
posted 2016-05-25, visited 2026-05-7.

The stabilizers are the 4:2:1 [Underbelly General Purpose Stabilizer
Blend](crate::docs::ingredients#underbelly-general-purpose-stabilizer-blend), total 1.05g.

## Light Variation

```json
{
  "author": "Underbelly",
  "profile": { "style": "IceCream", "base": "EggFree", "flavors": [] },
  "recipe": [
    ["Whole Milk", 480],
    ["Heavy Cream", 240],
    ["Skimmed Milk Powder", 85],
    ["Sucrose", 70],
    ["Dextrose", 30],
    ["Invert Sugar", 15],
    ["Soy Lecithin Powder", 2],
    ["Locust Bean Gum", 0.8],
    ["Guar Gum", 0.6],
    ["Lambda Carrageenan", 0.4],
    ["Salt", 0.7]
  ]
}
```

[Underbelly's Light Variation](https://under-belly.org/basic-ice-cream-recipe-examples/) recipe,
posted 2016-05-25, visited 2026-05-7.

The stabilizers are a 4:3:2 blend, total 1.8g, and 2g of 'Soy Lecithin'. This is inconsistent with
[Underbelly Eggless Ice Cream Stabilizer
Blend](crate::docs::ingredients#underbelly-eggless-ice-cream-stabilizer-blend), which uses a 4:2:1
blend, and 4 'Soy Lecithin'. It's also inconsistent with the 2.1g of stabilizers in the composition
table, and with the stated 4.5g of 'Soy Lecithin' in the discussion. The stabilizer blends were both
ostensibly edited on 2018-10, but they are inconsistent with each other.

## "Double Origin" Chocolate Ice Cream

```json
{
  "author": "Underbelly",
  "profile": { "style": "IceCream", "base": "EggFree", "flavors": ["Chocolate"] },
  "recipe": [
    ["Whole Milk", 470],
    ["Heavy Cream", 240],
    ["Cocoa Powder, 22% Fat", 70],
    ["70% Dark Chocolate", 90],
    ["Dextrose", 84],
    ["Fructose", 29],
    ["Soy Lecithin Powder", 2],
    ["Locust Bean Gum", 0.8],
    ["Guar Gum", 0.6],
    ["Lambda Carrageenan", 0.4],
    ["Salt", 1.2],
    ["Vanilla Extract", 10]
  ]
}
```

[Underbelly's "Double Origin" Chocolate Ice
Cream](https://under-belly.org/ice-cream-flavor-chocolate/) recipe, posted 2018-09-25, visited
2026-06-16.

Cocoa powder is assumed to be 22% fat, typical of the brands mentioned, e.g. Valrhona, and agrees
with the stated total fat content. Chocolate is assumed to be 70% dark chocolate, in the middle of
the stated 67-72% range. The stabilizers are a 4:3:2 blend, total 1.8g, and 2g of 'Soy Lecithin' -
this does not match any of Underbelly's listed stabilizer blends, though it does match the [Light
Variation](crate::docs::recipes#light-variation) blend. The resulting composition agrees with the
stated 'Analysis' - except POD and PAC.

## Single Origin Cocoa Ice Cream

```json
{
  "author": "Underbelly",
  "profile": { "style": "IceCream", "base": "EggFree", "flavors": ["Chocolate"] },
  "recipe": [
    ["Whole Milk", 395],
    ["Heavy Cream", 310],
    ["Skimmed Milk Powder", 30],
    ["Cocoa Powder, 17% Fat", 110],
    ["Sucrose", 80],
    ["Dextrose", 50],
    ["Fructose", 12],
    ["Soy Lecithin Powder", 2],
    ["Locust Bean Gum", 0.8],
    ["Guar Gum", 0.6],
    ["Lambda Carrageenan", 0.4],
    ["Salt", 1.2],
    ["Vanilla Extract", 10]
  ]
}
```

[Underbelly's Single Origin Cocoa Ice Cream](https://under-belly.org/ice-cream-flavor-chocolate/)
recipe, posted 2018-09-25, visited 2026-06-16.

Cocoa powder is taken as 17% fat, in the middle of the stated 15-20% range. The stabilizers are a
4:3:2 blend, total 1.8g, and 2g of 'Soy Lecithin' - this does not match any of Underbelly's listed
stabilizer blends, though it does match the [Light Variation](crate::docs::recipes#light-variation)
blend. The resulting composition agrees with the stated 'Analysis'.

## Grand Marnier Ice Cream

```json
{
  "author": "Underbelly",
  "profile": { "style": "IceCream", "base": "Normal", "flavors": ["Alcohol"] },
  "recipe": [
    ["Whole Milk", 360],
    ["Heavy Cream", 360],
    ["Skimmed Milk Powder", 55],
    ["Egg Yolk", 36],
    ["Sucrose", 70],
    ["Invert Sugar", 5],
    ["Honey", 7],
    ["Locust Bean Gum", 1],
    ["Guar Gum", 0.4],
    ["Lambda Carrageenan", 0.2],
    ["Salt", 0.7],
    ["Grand Marnier", 60]
  ]
}
```

[Underbelly's Grand Marnier Ice Cream](https://under-belly.org/booze-flavored-ice-cream/) recipe,
posted 2016-12-16, visited 2026-06-21.

The recipe specifies 'Chestnut Honey'. The stabilizers are a unique 5:2:1 blend, total 1.6g

## Bourbon Smash Ice Cream

```json
{
  "author": "Underbelly",
  "profile": { "style": "IceCream", "base": "Normal", "flavors": ["Alcohol"] },
  "recipe": [
    ["Whole Milk", 340],
    ["Heavy Cream", 360],
    ["Skimmed Milk Powder", 55],
    ["Egg Yolk", 36],
    ["Sucrose", 85],
    ["Invert Sugar", 12],
    ["Locust Bean Gum", 0.8],
    ["Guar Gum", 0.4],
    ["Lambda Carrageenan", 0.2],
    ["Salt", 1],
    ["Lemon Zest", 4],
    ["Lemon Juice", 24],
    ["Bourbon Whiskey", 65],
    ["Angostura Aromatic Bitters", 2],
    ["Fresh Spearmint", 12],
    ["Peppermint Essential Oil", 0.1]
  ]
}
```

[Underbelly's Bourbon Smash Ice Cream](https://under-belly.org/booze-flavored-ice-cream/) recipe,
posted 2016-12-16, visited 2026-06-21.

The stabilizers are the 4:2:1 [Underbelly General Purpose Stabilizer
Blend](crate::docs::ingredients#underbelly-general-purpose-stabilizer-blend), total 1.4g. [Lemon
Zest](crate::docs::ingredients#lemon-zest) and [Fresh
Spearmint](crate::docs::ingredients#fresh-spearmint) may only partially contribute to the
composition, depending on the preparation, e.g. if the mint is infused rather than blended into the
mix. 'Bourbon' is listed as 43%, which Sci-Cream's [Bourbon
Whiskey](crate::docs::ingredients#bourbon-whiskey) matches, but other bourbons can range from 40-45%
ABV; one can substitute in 'X% ABV Spirit' to match the specific bourbon used. The recipe states
"very fresh mint leaves" and "mint essential oil" without specifying a variety - spearmint is
commonly used in cocktails, and peppermint essential oil is most common.
