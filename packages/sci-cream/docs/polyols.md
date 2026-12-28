<!-- markdownlint-disable MD033 -- needed for id attribute anchors -->
<!-- markdownlint-disable MD041 -- files are concatenated together -->

## Polyols

Polyols, or sugar alcohols, are reduced-calorie, sugar-free bulk sweeteners commonly used as sugar
substitutes, e.g. erythritol, maltitol, sorbitol, xylitol, etc. (Spillane, 2006, p. 153)[^9]. They
are derived from saccharides by the reduction of the aldehyde group (-CHO) to a primary alcohol
(-CH2OH) (Spillane, 2006, p. 153)[^9], (Goff & Hartel, 2025, p. 69)[^20]. Because the intensity of
sweetness and sweetness profile of polyols are close to sucrose, they can be used to replace sugar
for bulk and sweetness in ice cream formulations. This is an advantage of polyols over intense
sweeteners that require bulking agents or fillers (Spillane, 2006, p. 153)[^9].

Polyols also have several health advantages, such as not promoting tooth decay and producing low
glycemic index and reduced insulin response, making them suitable for diabetics (Spillane, 2006,
p. 161)[^9]. This has led to a growing interest in their use in formulations of
No-Sugar-Added/Sugar-Free ice creams (Goff & Hartel, 2025, p. 69)[^20].

**Note**: These are distinct from artificial sweeteners (e.g. aspartame, sucralose, etc.) which
typically have no functional properties other than sweetness. See [`artificial
sweeteners`](crate::docs#artificial-sweeteners) for more details on those.

The detailed breakdown of sugar alcohols in a mix is tracked in [`Polyols`]. [Potere Anti-Congelante
(PAC)](crate::docs#pac-afp-fpdf-se) and [Potere Dolcificante (POD)](crate::docs#pod) values for all
sugars documented here can be found at [`constants::pac`] and [`constants::pod`], respectively.

- <a id="erythritol"></a>**Erythritol** is a sugar alcohol that occurs naturally in some fruits and
  fermented foods. It is about 70% as sweet as sucrose, but has almost no caloric value (0.2
  kcal/g). It has a sweetness profile similar to sucrose with slight acidity and bitterness, no
  aftertaste, clean sweet taste, and a cooling sensation in the mouth. It is approved for general
  use in most countries, including in the US and EU (E968) (Spillane, 2006, Table 8.5, p. 159)[^9],
  (The European Commission, 2025, E968)[^10], (Hull, 2010, Appendix C.3, p. 324)[^15], (European
  Association of Polyols Producers, 2026, "Polyol Erythritol")[^19].

  This component is tracked in [`field@Polyols::erythritol`].

- <a id="maltitol"></a>**Maltitol** is a sugar alcohol derived from maltose obtained from starch. It
  is about 90% as sweet as sucrose, sweeter than most other polyols, has a low cooling effect in the
  mouth, similar to sucrose, and is one of the most hygroscopic polyols. It has a caloric value of
  approximately 2.4 kcal/g. It is often used as a fat replacer because of its creamy mouth feel. It
  is approved for general use in most countries, including in the US and EU (E965) (Spillane, 2006,
  Tables 8.3, 8.5, p. 156, 159)[^9], (The European Commission, 2025, E965)[^10], (Hull, 2010,
  Appendix C.3, p. 324)[^15], (European Association of Polyols Producers, 2026, "Polyol
  Maltitol")[^19]

  This component is tracked in [`field@Polyols::maltitol`].

- <a id="sorbitol"></a>**Sorbitol** is a sugar alcohol that occurs naturally in some fruits. It is
  approximately 50-60% as sweet as sucrose and has a similar sweetness profile, but it has a
  significant cooling effect in the mouth. It is one of the most hygroscopic polyols, and has a
  caloric value of approximately 2.6-3.0 kcal/g. It is approved for general use in most countries,
  including in the US and EU (E420) (Spillane, 2006, Tables 8.3, 8.5, p. 156, 159)[^9], (The
  European Commission, 2025, E420)[^10], (Hull, 2010, Appendix C.3, p. 324)[^15], (European
  Association of Polyols Producers, 2026, "Polyol Sorbitol")[^19].

  This component is tracked in [`field@Polyols::sorbitol`].

- <a id="xylitol"></a>**Xylitol** is a sugar alcohol that occurs naturally in some fruits. It is
  almost as sweet as sucrose at about 95% the sweetness, and has a similar sweetness profile, but it
  has an intense cooling effect in the mouth that makes it less suitable for use in some
  formulations. It is the most hygroscopic polyol, and has a caloric value of approximately 2.4-3.0
  kcal/g. It is approved for general use in most countries, including in the US and EU (E967)
  (Spillane, 2006, Tables 8.3, 8.5, p. 156, 159)[^9], (The European Commission, 2025, E967)[^10],
  (Hull, 2010, Appendix C.3, p. 324)[^15], (European Association of Polyols Producers, 2026, "Polyol
  Xylitol")[^19].

  This component is tracked in [`field@Polyols::xylitol`].

- <a id="glycerin"></a>**Glycerin**, also called glycerol or glycerine, is a three-carbon sugar
  alcohol, and the backbone of triglycerides, from which most of it is produced (IFIC, 2025)[^177],
  (Goff & Hartel, 2025, p. 419)[^20]. It is a clear, syrupy liquid at room temperature, but
  practically non-volatile, boiling at 290°C (554°F), so it does not evaporate out of a mix as water
  and alcohol do (The Soap and Detergent Association, 1990, p. 6, 8-9)[^174]. It is about 65% as
  sweet as sucrose, and relatively sweeter at lower concentrations, but its use is limited by an
  astringent taste and an aftertaste (Goff & Hartel, 2025, Table 3.7, p. 70)[^20], (Moskowitz, 1970,
  Table 3, p. 317)[^179], (Nabors, 2012, p. 517)[^48], (Hull, 2010, p. 67)[^15]. It is approved for
  general use in many countries, including in the US and EU (E422) (U.S. FDA, CFR 21,
  182.1320)[^52], (The European Commission, 2025, E422)[^10], (EFSA et al., 2017)[^175].

  In ice cream, it is mostly used to lower the freezing point, in soft scoop and no-sugar-added
  formulations (Goff & Hartel, 2025, p. 419)[^20], (Hull, 2010, p. 189-191)[^15]. By weight, it does
  so about 3.7 times as much as sucrose, so a little goes a long way. Unlike most polyols, it is
  almost completely absorbed (EFSA et al., 2017, 3.5.1.4 Excretion)[^175], and is not low-calorie,
  at 4.32 kcal/g (CFIA, 2025)[^176].

  It is generally of low toxicity, but a large amount at once can cause headaches and nausea, and
  low blood sugar in young children (FSA, 2026)[^180]. As a precaution, EFSA puts the limit at 125
  mg per kg of body weight at a time, in an opinion on drinks (EFSA et al., 2026)[^181].

  This component is tracked in [`field@Polyols::glycerin`].
