# Sweeteners

Sweeteners are one of the most important components in ice cream mixes, playing several crucial
roles. Their main and eponymous function is to provide sweetness, which increases the palatability
of the products and helps to enhance flavors (Goff & Hartel, 2025, p. 14, 63-64)[^20], (Clarke,
2004, p. 42)[^4], (Raphaelson, 2023, February)[^1]. They are also key contributors to lowering the
freezing point of water and controlling the amount of ice in the frozen product, which is a major
factor in determining its softness and texture (Goff & Hartel, 2025, p. 14, 63-64)[^20], (Clarke,
2004, p. 24, 28-29, 42)[^4], (Raphaelson, 2023, February)[^1] - this is discussed in more detail in
the section on [Freezing Point Depression](crate::docs#freezing-point-depression). Sweeteners can
also influence the texture of ice cream by affecting its viscosity, with higher viscosity tending to
give creamier products (Clarke, 2004, p. 42)[^4]. Lastly, they may contribute to reducing the
formation and growth of ice crystals, through hygroscopic effects, effectively acting as
stabilizers, albeit much less powerful than dedicated stabilizers (Raphaelson, 2023, February)[^1].

Different types of sweeteners have different properties and contribute differently to these various
aspects of ice cream (Clarke, 2004, p. 42)[^4], (Goff & Hartel, 2025, p. 64)[^20], (Raphaelson,
2023, February)[^1]. Good ice cream formulations make use of a variety of different sweeteners
to achieve a desired balance of these properties (Goff & Hartel, 2025, p. 14)[^20], (Raphaelson,
2023, February)[^1]. For example, [glucose (dextrose)](crate::docs#glucose) is less sweet than
[sucrose (table sugar)](crate::docs#sucrose) but has stronger freezing point depression, so it is
often used to lower the sweetness of a formulation while still providing good texture and softness
(Goff & Hartel, 2025, p. 66, 68)[^20], (Clarke, 2004, p. 42)[^4], (Raphaelson, 2023, February)[^1].

<!-- app-only: <figure>
<img data-inline src="/images/reference/sweetener-map.svg" alt="Chart of sugars and polyols by
sweetness, POD, and freezing point depression, PAC, with sucrose at 100 on both. Lactose, maltose,
trehalose, and maltitol lower the freezing point about as much as sucrose, and are less sweet.
Glucose, galactose, sorbitol, xylitol, erythritol, and glycerin lower it more, and are less sweet.
Only fructose is sweeter, and it lowers it more too.">
<figcaption>Sugars and polyols against sucrose, weight for weight. Sweetness, as <a
href="index.html#pod">POD</a>, is mostly from published tables (Goff & Hartel, 2013, Table 3.4,
p. 67)[^2], (Spillane, 2006, Table 8.5, p. 159)[^9], (Hull, 2010, Appendix C.3, p. 324)[^15];
freezing point depression, as <a href="index.html#pac-afp-fpdf-se">PAC</a>, is calculated from molar
mass.</figcaption>
</figure> -->

Many kinds of sweeteners are used in ice cream. These can be, somewhat imperfectly, divided into the
following groups (below) based on their chemistry, production, and properties in ice cream mixes.
See the linked page for more details on each group and their common members.

- [**Sugars**](crate::docs#sugars), in this library, refer to mono- and disaccharides, for example
  glucose (dextrose), fructose, galactose, sucrose, and lactose. These are traditionally and most
  commonly the primary sweeteners used in most ice cream formulations. Sucrose, also known as table
  sugar, is the most common of these, typically used in the highest proportion or as the sole
  sweetener, and often provides the reference for understanding other sugars and sweeteners.
- [**Polyols**](crate::docs#polyols), or sugar alcohols, are reduced-calorie, sugar-free bulk
  sweeteners, for example erythritol, maltitol, sorbitol, and xylitol. Because they have similar
  sweetness and physical properties to sucrose, they can be used to replace sugars in ice cream
  formulations. They have several health advantages, such as a low glycemic index and suitability
  for diabetics, which has led to a growing interest in their use in Sugar-Free ice creams.
- [**Artificial Sweeteners**](crate::docs#artificial-sweeteners), in this library, refer to
  non-saccharide high-intensity sweeteners typically ranging from 10s to 100s of thousands of times
  sweeter than sucrose. They can be produced synthetically (e.g. aspartame, sucralose) or extracted
  from natural sources (e.g. stevia and monk fruit extracts). In ice cream formulations their sole
  purpose is to provide sweetness without contributing to any other functional properties.
- [**Fibers**](crate::docs#fibers) (dietary) are a diverse group of compounds, including complex
  carbohydrates, which cannot be digested by human enzymes in the small intestine. Consumption of
  dietary fiber is associated with a multitude of health benefits. In ice cream making certain types
  of fiber, most notably inulin and oligofructose, can be used as substitutes for sugars and fats,
  providing similar functional properties along with several health-promoting properties.
- [**Glucose Syrups and Powders**](crate::docs#glucose-syrups-and-powders) are made from the
  hydrolysis of starch, gradually breaking down long polysaccharide chains into smaller ones, down
  to di- and monosaccharides. The dextrose equivalent (DE) value measures the degree of that
  process. As DE increases, various properties of the products change, contributing differently
  to the properties of the mix, making it possible to use them to optimize ice cream formulations.
  Most notably, their use enhances smoothness by providing a firmer and more chewy texture.

Some sweetener products - such as maple syrup, brown sugar, molasses, and honey -, in addition to
their sweetening effect (usually from sugars), also contain characteristic flavouring components.
Their use in ice creams is limited by the unique flavours that they impart, which may lend
themselves well to some ice cream flavours, but can have adverse effects in others, resulting in an
unbalanced end product (Goff & Hartel, 2025, p. 68-69)[^20], (Raphaelson, 2023, February)[^1]. For
example, honey can be used to great effect in products such as honey-vanilla ice cream, but would
otherwise throw off most mildly flavoured white mixes (Goff & Hartel, 2025, p. 69)[^20].

## POD

Potere Dolcificante (POD), Italian for _Sweetening Power_ (SP), Relative Sweetness, and Sucrose
Equivalence are related terms, usually expressed as a percentage, per mille, multiplicative factor,
or g/100g of total mix by weight, that indicate an ingredient or set of ingredients' ability to
increase the sweetness of a mix, relative to sucrose's ability (Corvitto, 2005, p. 68)[^3], (Goff &
Hartel, 2025, p. 64-65, 70)[^20], (Raphaelson, 2023, February)[^1]. This app and documentation uses
the terms to reference two related concepts:

1. A factor describing an ingredient's sweetness relative to sucrose. For example, sucrose (the
   reference) has a POD and SP of 100 and relative sweetness of 1.0. Dextrose, which is about 80% as
   sweet as sucrose, has a POD and SP of 80 and relative sweetness of 0.8.
2. A dimensionless quantity, usually as g/100g of total mix, describing the sweetening effect of an
   ingredient or set of ingredients' concentration in a mix as a sucrose equivalence. For example,
   100g of sucrose in 1000g of mix has a POD, SP, and sucrose equivalence of 10, i.e. 10 g/100g or
   10%. Similarly, 100g of dextrose in 1000g of mix has a POD, SP, and sucrose equivalence of 8.

Note that, regarding (2), the equivalence is only with respect to sweetening power, and not
actually equivalent to substituting those ingredients, as doing so would alter the total amount of
mix and the respective proportions of solids and water.

**Note:** POD is often expressed as per mille or g/1000g instead (Raphaelson, 2023, February)[^1],
which would make the examples in (2) 100 and 80. This library expresses it as a percentage or
g/100g, as Corvitto does for a mix's sweetness (Corvitto, 2005, p. 77)[^3], and as that is more
consistent with the internal [`Composition`] that models amounts as percentages.

## Absolute POD

POD, regarding concept (2) above, is useful to determine ingredients' contribution to sweetening the
mix. However, by itself it is not very good at determining the level of sweetness of the final
product. That is because sweetness depends on the concentration of the sweetener in the mix's water,
and so is affected by changes to the mix's water content, as it is by changes to the amounts of
sweeteners (Goff & Hartel, 2025, p. 64)[^20]. As such, the equivalent concentration of sucrose in
water corresponds more closely to the perceived sweetness. The term Absolute POD (Abs. POD, APOD),
coined by this crate, after Underbelly's Absolute PAC (Raphaelson, 2023, Appendix 3)[^1], represents
this ratio, and is calculated as POD divided by total water, as a percentage. Goff & Hartel's
desired sweetness, 13-16% sucrose at 36-38% total solids, is an Abs. POD of 20-26 (Goff & Hartel,
2025, p. 63-64)[^20].

Tasting panels found this relative effect in emulsions (Metcalf & Vickers, 2002, "Abstract")[^182],
(Appelqvist et al., 2016, "Abstract")[^183] and in aerated gels (Goh et al., 2010,
"Abstract")[^184]. It is a guide rather than a measure of perceived sweetness. With more fat, one
panel found ice cream sweeter (Guinard et al., 1997, "Abstract")[^185], and two found no difference,
one with up to 10% fat (Li et al., 1997, "Abstract")[^186], the other only below 7% (Roland et al.,
1999, "Abstract")[^187]. At the same concentration, thicker mixes taste less sweet (Zahn et al.,
2013, Section 3.4)[^188], and so do colder ones (Green & Nachtigal, 2015, "Abstract")[^189].

Note that this effect is relative to the total water content of the mix, before freezing. This is
despite sweeteners in the unfrozen water of a frozen ice cream being far more concentrated, since
an ice lolly, for example, tastes less sweet frozen than melted (Clarke, 2004, p. 181)[^4].
