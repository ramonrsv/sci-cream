# Ice Cream Science Recipes

<!-- app-only: <img src="/images/docs/ice_cream_science_logo.webp" alt="Ice Cream Science Logo"
width="400" style="display: block; margin: 0 auto; background: white"> -->

These are recipes from [Ice Cream Science](https://www.icecreamscience.com/).

Any ingredient translation clarifications are provided per recipe. The author's composition
calculations roughly match those produced by the `sci-cream` library; any significant differences
are discussed inline for any affected recipes.

## Chocolate Ice Cream

```json
{
  "author": "Ice Cream Science",
  "profile": { "style": "IceCream", "base": "Custard", "flavors": ["Chocolate"] },
  "recipe": [
    ["Double Cream", 417],
    ["Skim Milk", 319],
    ["Skimmed Milk Powder", 46],
    ["Sucrose", 140],
    ["Egg Yolk", 78],
    ["Cocoa Powder, 17% Fat", 30],
    ["70% Dark Chocolate", 50],
    ["Salt", 3],
    ["Vanilla Extract", 5],
    ["Instant Coffee", 1]
  ],
  "evaporation": 150
}
```

[Ice Cream Science's Chocolate Ice
Cream](https://www.icecreamscience.com/blog/chocolate-ice-cream-recipe) recipe, visited 2026-07-07.

The preparation instructions ask for the dairy, sugar, and egg yolk mix to be reduced by 15%, which
works out to 150g of water evaporated. The recipe states '1 tsp vanilla extract', which is ~5g. The
recipe asks for '3g whole coffee beans' to be heated with the mix and then strained out. This has a
negligible effect on the mix composition; I suspect that it's equivalent to a tiny amount of instant
coffee, so I have modeled it as 1g of instant coffee. The recipe does not specify a fat content for
the cocoa powder; 17% fat is a common mid-range value.

## Sweet Cream Ice Cream

```json
{
  "author": "Ice Cream Science",
  "profile": { "style": "IceCream", "base": "Custard", "flavors": [] },
  "recipe": [
    ["36% Cream", 474],
    ["2% Milk", 413],
    ["Sucrose", 141],
    ["Egg Yolk", 72]
  ],
  "evaporation": 352
}
```

[Ice Cream Science's Sweet Cream Ice
Cream](https://www.icecreamscience.com/blog/homemade-sweet-cream-ice-cream-recipe) recipe, visited
2026-07-10.

The recipe uses 'semi-skimmed milk', which I assume is ~2% partly skimmed milk. The preparation
instructions ask for the mix to be concentrated by "about 32%", which works out to 352g of water
evaporated, for a final yield of ~750g.

## Pistachio Ice Cream

```json
{
  "author": "Ice Cream Science",
  "profile": { "style": "IceCream", "base": "Custard", "flavors": ["Nut"] },
  "recipe": [
    ["Double Cream", 417],
    ["Skim Milk", 319],
    ["Skimmed Milk Powder", 46],
    ["Sucrose", 140],
    ["Egg Yolk", 78],
    ["Pistachio", 110]
  ],
  "evaporation": 150
}
```

[Ice Cream Science's Pistachio Ice
Cream](https://www.icecreamscience.com/blog/roasted-pistachio-ice-cream-recipe) recipe, visited
2026-07-10.

The preparation instructions ask for 15% weight reduction of the pre-pistachio mixture, which works
out to 150g of water evaporated.

## Roasted Hazelnut Ice Cream

```json
{
  "author": "Ice Cream Science",
  "profile": { "style": "IceCream", "base": "Custard", "flavors": ["Nut"] },
  "recipe": [
    ["Double Cream", 417],
    ["Skim Milk", 319],
    ["Skimmed Milk Powder", 46],
    ["Sucrose", 140],
    ["Egg Yolk", 78],
    ["Hazelnut", 110]
  ],
  "evaporation": 150
}
```

[Ice Cream Science's Roasted Hazelnut Ice
Cream](https://www.icecreamscience.com/blog/roasted-hazelnut-ice-cream-recipe) recipe, visited
2026-07-17.

The preparation instructions ask for 15% weight reduction of the pre-hazelnut mixture, which works
out to 150g of water evaporated.

## Roasted Almond Ice Cream

```json
{
  "author": "Ice Cream Science",
  "profile": { "style": "IceCream", "base": "Custard", "flavors": ["Nut"] },
  "recipe": [
    ["Double Cream", 417],
    ["Skim Milk", 319],
    ["Skimmed Milk Powder", 46],
    ["Sucrose", 140],
    ["Egg Yolk", 78],
    ["Almond", 110]
  ],
  "evaporation": 150
}
```

[Ice Cream Science's Roasted Almond Ice
Cream](https://www.icecreamscience.com/blog/roasted-almond-ice-cream-recipe) recipe, visited
2026-07-17.

The preparation instructions ask for 15% weight reduction of the pre-almond mixture, which works out
to 150g of water evaporated.

## Vanilla Bean Ice Cream

```json
{
  "author": "Ice Cream Science",
  "profile": { "style": "IceCream", "base": "Custard", "flavors": [] },
  "recipe": [
    ["Double Cream", 370],
    ["Whole Milk", 418],
    ["Skimmed Milk Powder", 53],
    ["Sucrose", 139],
    ["Egg Yolk", 70],
    ["Vanilla Extract", 10],
    ["Vanilla Bean Pod (5g/pod)", 5]
  ],
  "evaporation": 180
}
```

[Ice Cream Science's Vanilla Bean Ice
Cream](https://www.icecreamscience.com/blog/vanilla-bean-ice-cream-recipe) recipe, visited
2026-07-17.

The preparation instructions ask for a post-evaporation weight of 871g, which works out to ~180g of
water evaporated. The recipe states '2 tsp vanilla extract', which is ~10g, and one vanilla bean
pod.

## Vanilla Bean Gelato

```json
{
  "author": "Ice Cream Science",
  "profile": { "style": "Gelato", "base": "Yellow", "flavors": [] },
  "recipe": [
    ["Double Cream", 96],
    ["Whole Milk", 647],
    ["Skimmed Milk Powder", 45],
    ["Inulin Powder", 44],
    ["Sucrose", 148],
    ["Egg Yolk", 70],
    ["Vanilla Extract", 10],
    ["Vanilla Bean Pod (5g/pod)", 5]
  ],
  "evaporation": 180
}
```

[Ice Cream Science's Vanilla Bean
Gelato](https://www.icecreamscience.com/blog/vanilla-bean-gelato-recipe) recipe, visited 2026-07-17.

The preparation instructions ask for a post-evaporation weight of 871g, which works out to ~180g of
water evaporated. The recipe states '2 tsp vanilla extract', which is ~10g, and one vanilla bean
pod.

## Egg-free Vanilla Bean Ice Cream

```json
{
  "author": "Ice Cream Science",
  "profile": { "style": "IceCream", "base": "EggFree", "flavors": [] },
  "recipe": [
    ["Double Cream", 288],
    ["Whole Milk", 543],
    ["Skimmed Milk Powder", 45],
    ["Inulin Powder", 35],
    ["Sucrose", 139],
    ["Vanilla Extract", 10],
    ["Vanilla Bean Pod (5g/pod)", 5]
  ],
  "evaporation": 180
}
```

[Ice Cream Science's Egg-free Vanilla Bean Ice
Cream](https://www.icecreamscience.com/blog/egg-free-vanilla-bean-ice-cream-recipe) recipe, visited
2026-07-17.

The preparation instructions ask for a post-evaporation weight of 871g, which works out to ~180g of
water evaporated. The recipe states '2 tsp vanilla extract', which is ~10g, and one vanilla bean
pod.

## Ninja Creami NC301 Easy No-Cook Tres Leches (US)

```json
{
  "author": "Ice Cream Science",
  "profile": { "style": "IceCream", "base": "EggFree", "flavors": [] },
  "recipe": [
    ["Horizon Organic Heavy Whipping Cream", 183],
    ["Organic Valley Organic Whole Milk", 179],
    ["Carnation Sweetened Condensed Milk (US)", 165]
  ]
}
```

[Ice Cream Science's Ninja Creami NC301 Easy No-Cook Tres Leches
(US)](https://www.icecreamscience.com/blog/ninja-creami-nc30-easy-no-cook-tres-leches-recipe)
recipe, visited 2026-07-06.

Sci-Cream's composition of the ingredients used in the recipe do not agree with Ice Cream Science's
composition - milk is 3.23% vs 3.6% fat, cream is 33.4% vs 32.4% fat, and most importantly,
sweetened condensed milk is 46% vs ~58% sucrose. As a result, the mix composition differs
significantly from Ice Cream Science's composition, with total solids 41.1% vs 46.34%, MSNF 10.9% vs
12.16%, fat 15.5% vs 16.02%, and sucrose 14.5% vs 18.15%. This is the US version of the recipe; see
[Ninja Creami NC301 Easy No-Cook Tres Leches
(UK)](crate::docs::recipes#ninja-creami-nc301-easy-no-cook-tres-leches-uk) for the UK version. This
is a no-cook recipe intended to be made using the Ninja Creami NC301 ice cream maker; I am not sure
how it would perform in a standard ice cream maker.

## Ninja Creami NC301 Easy No-Cook Tres Leches (UK)

```json
{
  "author": "Ice Cream Science",
  "profile": { "style": "IceCream", "base": "EggFree", "flavors": [] },
  "recipe": [
    ["Tesco British Double Cream", 125],
    ["Tesco British Whole Milk", 188],
    ["Carnation Condensed Milk (UK)", 213]
  ]
}
```

[Ice Cream Science's Ninja Creami NC301 Easy No-Cook Tres Leches
(UK)](https://www.icecreamscience.com/blog/ninja-creami-nc30-easy-no-cook-tres-leches-recipe)
recipe, visited 2026-07-06.

Sci-Cream's resulting mix composition matches Ice Cream Science's stated composition to within ~5%.
This is the UK version of the recipe; see [Ninja Creami NC301 Easy No-Cook Tres Leches
(US)](crate::docs::recipes#ninja-creami-nc301-easy-no-cook-tres-leches-us) for the US version. This
is a no-cook recipe intended to be made using the Ninja Creami NC301 ice cream maker; I am not sure
how it would perform in a standard ice cream maker.
