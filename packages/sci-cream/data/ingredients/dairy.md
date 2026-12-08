# Dairy

## 0% Milk

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 0 } }
```

## 1% Milk

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 1 } }
```

## 2% Milk

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 2 } }
```

## 3.25% Milk

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 3.25 } }
```

## 3.5% Milk

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 3.5 } }
```

## 3.6% Milk

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 3.6 } }
```

## 4% Milk

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 4 } }
```

## 5% Cream

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 5 } }
```

## 6% Cream

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 6 } }
```

## 10% Cream

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 10 } }
```

## 15% Cream

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 15 } }
```

## 18% Cream

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 18 } }
```

## 35% Cream

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 35 } }
```

## 36% Cream

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 36 } }
```

## 40% Cream

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 40 } }
```

## 48% Cream

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 48 } }
```

## 55% Cream

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 55 } }
```

## Unsalted Butter

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 82, "msnf": 1 } }
```

Simplified version of [USDA Unsalted Butter](crate::docs::ingredients#usda-unsalted-butter) and
[Goff & Hartel Unsalted Butter](crate::docs::ingredients#goff--hartel-unsalted-butter). Butter is at
least 80% milk fat in the US (U.S. Code 21, 321a)[^145], Canada (CFIA, 2025, Volume 7, 7.3.1)[^136],
and Codex, which also caps its MSNF at 2% (Codex, CXS 279-1971, §3.3)[^144].

## Salted Butter

```json
{
  "category": "Dairy",
  "CompositeSpec": {
    "ByPercentage": [
      ["Unsalted Butter", 98.4],
      ["Salt", 1.6]
    ]
  }
}
```

[Unsalted Butter](crate::docs::ingredients#unsalted-butter) with 1.6% salt, near the 1.61% of [USDA
Salted Butter](crate::docs::ingredients#usda-salted-butter), for 80.7% milk fat.

## Butter Oil

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 99.6, "msnf": 0.1 } }
```

At the US and Codex limits for butteroil: at least 99.6% milk fat in both, and at most 0.3% moisture
and 0.1% other constituents in the US (USDA, CFR 7, 58.347)[^147], (Codex, CXS 280-1973,
§3.3)[^146]. [USDA Anhydrous Butter Oil](crate::docs::ingredients#usda-anhydrous-butter-oil) and
[Goff & Hartel Butter Oil](crate::docs::ingredients#goff--hartel-butter-oil) fall short of the fat
minimum, at 99.48% and 99%.

## Anhydrous Milk Fat

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 99.8, "msnf": 0.1 } }
```

At the US and Codex limits for anhydrous milkfat: at least 99.8% milk fat and at most 0.1% moisture
in both, and at most 0.1% other constituents in the US (USDA, CFR 7, 58.347)[^147], (ADPI, 2024,
p. 1)[^148], (Codex, CXS 280-1973, §3.3)[^146]. Codex sets the same limits for anhydrous butteroil.
It sits between the 99.9% fat of [Goff & Hartel Anhydrous Milk
Fat](crate::docs::ingredients#goff--hartel-anhydrous-milk-fat) and the 99.48% of [USDA Anhydrous
Butter Oil](crate::docs::ingredients#usda-anhydrous-butter-oil).

## Skim Milk

```json
{ "for": "0% Milk" }
```

## Whole Milk

```json
{ "for": "3.25% Milk" }
```

## Full Fat Milk

```json
{ "for": "3.6% Milk" }
```

This entry exists mostly for alignment with the nomenclature in _I Segreti del Gelato (Secrets of
Ice-Cream)_ (Corvitto, 2005, p. 149)[^3].

## Half and Half

```json
{ "for": "10% Cream" }
```

## Table Cream

```json
{ "for": "18% Cream" }
```

## Whipping Cream

```json
{ "for": "35% Cream" }
```

## Heavy Cream

```json
{ "for": "36% Cream" }
```

## Double Cream

```json
{ "for": "48% Cream" }
```

## Clotted Cream

```json
{ "for": "55% Cream" }
```

## Butter

```json
{ "for": "Unsalted Butter" }
```

## Clarified Butter

```json
{ "for": "Butter Oil" }
```

FNDDS makes its [Ghee, clarified
butter](https://fdc.nal.usda.gov/food-details/2710168/nutrients) wholly from SR Legacy's [Butter
oil, anhydrous](https://fdc.nal.usda.gov/food-details/173412/nutrients), and Codex gives ghee the
same minimum milk fat as butteroil, 99.6% (Codex, CXS 280-1973, §3.3)[^146].

## Ghee

```json
{ "for": "Butter Oil" }
```

FNDDS makes its [Ghee, clarified
butter](https://fdc.nal.usda.gov/food-details/2710168/nutrients) wholly from SR Legacy's [Butter
oil, anhydrous](https://fdc.nal.usda.gov/food-details/173412/nutrients), and Codex gives ghee the
same minimum milk fat as butteroil, 99.6% (Codex, CXS 280-1973, §3.3)[^146].

## AMF

```json
{ "for": "Anhydrous Milk Fat" }
```

## Lactose-Free 0% Milk

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 0, "lactose_free": true } }
```

## Lactose-Free 1% Milk

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 1, "lactose_free": true } }
```

## Lactose-Free 2% Milk

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 2, "lactose_free": true } }
```

## Lactose-Free 3.25% Milk

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 3.25, "lactose_free": true } }
```

## Lactose-Free 3.5% Milk

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 3.5, "lactose_free": true } }
```

## Lactose-Free 5% Cream

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 5, "lactose_free": true } }
```

## Lactose-Free 10% Cream

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 10, "lactose_free": true } }
```

## Lactose-Free 15% Cream

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 15, "lactose_free": true } }
```

## Lactose-Free 18% Cream

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 18, "lactose_free": true } }
```

## Lactose-Free 35% Cream

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 35, "lactose_free": true } }
```

## Lactose-Free Skim Milk

```json
{ "for": "Lactose-Free 0% Milk" }
```

## Lactose-Free Whole Milk

```json
{ "for": "Lactose-Free 3.25% Milk" }
```

## Lactose-Free Half and Half

```json
{ "for": "Lactose-Free 10% Cream" }
```

## Lactose-Free Table Cream

```json
{ "for": "Lactose-Free 18% Cream" }
```

## Lactose-Free Whipping Cream

```json
{ "for": "Lactose-Free 35% Cream" }
```

## Skimmed Milk Powder

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 1, "msnf": 96 } }
```

Simplified version of [Goff & Hartel Skim Milk
Powder](crate::docs::ingredients#goff--hartel-skim-milk-powder) (Goff & Hartel, 2025, Table 3.2,
p. 48)[^20], also in agreement with bulk products, e.g. ['1% Skimmed Milk Powder Medium - 25
kg'](https://www.pantrylot.com/products/1-skimmed-milk-powder-medium-25-kg). Its fat, moisture, and
protein are within ADPI's limits for skim milk powder (ADPI, 2023, p. 1)[^120] and USDEC's typical
ranges (USDEC, 2018, Table 11, p. 34)[^113].

## Whole Milk Powder

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 26, "msnf": 72 } }
```

Simplified version of [Goff & Hartel Whole Milk
Powder](crate::docs::ingredients#goff--hartel-whole-milk-powder) (Goff & Hartel, 2025, Table 3.2,
p. 48)[^20], also in agreement with bulk products, e.g. ['MMPA - Grade A Whole Milk Powder 26% - 25
Kg'](https://bulkmart.ca/products/mmpa-grade-a-whole-milk-powder-26-25-kg), ['Whole Milk Powder 26%
25 kg'](https://www.pantrylot.com/products/whole-milk-powder-26-25-kg). Its fat, moisture, and
protein are within ADPI's limits for whole milk powder (ADPI, 2023, p. 1)[^121] and USDEC's typical
ranges (USDEC, 2018, Table 11, p. 34)[^113].

## Milk Protein Concentrate 42%

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 1, "msnf": 95, "protein": 42 } }
```

Simplified version of [USDEC Milk Protein Concentrate
42%](crate::docs::ingredients#usdec-milk-protein-concentrate-42) (USDEC, 2018, Table 13,
p. 35)[^113], within ADPI's limits for the grade (ADPI, 2023, p. 2)[^103].

## Milk Protein Concentrate 56%

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 1, "msnf": 95, "protein": 56 } }
```

Simplified version of [USDEC Milk Protein Concentrate
56%](crate::docs::ingredients#usdec-milk-protein-concentrate-56) (USDEC, 2018, Table 13,
p. 35)[^113], within ADPI's limits for the grade (ADPI, 2023, p. 2)[^103].

## Milk Protein Concentrate 70%

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 1, "msnf": 95, "protein": 70 } }
```

Simplified version of [USDEC Milk Protein Concentrate
70%](crate::docs::ingredients#usdec-milk-protein-concentrate-70) (USDEC, 2018, Table 13,
p. 35)[^113], within ADPI's limits for the grade (ADPI, 2023, p. 2)[^103].

## Milk Protein Concentrate 80%

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 1, "msnf": 95, "protein": 80 } }
```

Simplified version of ADPI's milk protein concentrate, 80% grade (ADPI, 2023, p. 2)[^103], with the
1% fat and 4% moisture of USDEC's typical concentrates (USDEC, 2018, Table 13, p. 35)[^113], both
within ADPI's limits for the grade. VanWees et al.'s concentrate of the grade (VanWees et al., 2026,
Table 1)[^115] is also available as an individual entry: [VanWees Milk Protein Concentrate
80%](crate::docs::ingredients#vanwees-milk-protein-concentrate-80).

## Milk Protein Concentrate 85%

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 1, "msnf": 95, "protein": 85 } }
```

Simplified version of [USDEC Milk Protein Concentrate
85%](crate::docs::ingredients#usdec-milk-protein-concentrate-85) (USDEC, 2018, Table 13,
p. 35)[^113], within ADPI's limits for the grade (ADPI, 2023, p. 2)[^103].

## Milk Protein Isolate

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 1, "msnf": 95, "protein": 87 } }
```

The isolate end of the ladder, with protein at 91.1% [`STD_PROTEIN_IN_MPI`] of the solids non-fat,
rounded to the gram, and the 1% fat and 4% moisture of USDEC's typical concentrates (USDEC, 2018,
Table 13, p. 35)[^113]. This is 90.6% protein on a dry basis, within the 90-91% typical of isolates
(Patel & Patel, 2014, p. 2)[^114] and ADPI's limits for isolates (ADPI, 2023, p. 2)[^103].

## MPC 42

```json
{ "for": "Milk Protein Concentrate 42%" }
```

## MPC 56

```json
{ "for": "Milk Protein Concentrate 56%" }
```

## MPC 70

```json
{ "for": "Milk Protein Concentrate 70%" }
```

## MPC 80

```json
{ "for": "Milk Protein Concentrate 80%" }
```

## MPC 85

```json
{ "for": "Milk Protein Concentrate 85%" }
```

## MPI

```json
{ "for": "Milk Protein Isolate" }
```

## Whey Powder

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 1, "msnf": 96, "solids_source": "Whey" } }
```

A consolidation of various sources: Ice Cream 8th edition (Goff & Hartel, 2025, Table 3.2,
p. 48)[^20], Reference Manual for U.S. Whey and Lactose Products (USDEC, 2003, p. 28)[^91], USDA
FoodData Central - SR Legacy - [Whey, sweet,
dried](https://fdc.nal.usda.gov/food-details/171283/nutrients). Its 97% solids follow the mix
calculations (Goff & Hartel, 2025, p. 144)[^20], (Goff, n.d., "19. Mix Calculations")[^90], rather
than the 93% of Goff & Hartel's table - see [Goff & Hartel Dry
Whey](crate::docs::ingredients#goff--hartel-dry-whey) for more details. Its fat, moisture, and
protein are within ADPI's limits for dry sweet whey (ADPI, 2023, pp. 1-2)[^93]. Goff & Hartel's and
USDA's are also available as individual entries: [Goff & Hartel Dry
Whey](crate::docs::ingredients#goff--hartel-dry-whey) and [USDA Sweet Whey
Powder](crate::docs::ingredients#usda-sweet-whey-powder). Example bulk product listing: [Whey
Powder - 25 Kg](https://bulkmart.ca/products/whey-powder-25-kg).

## Whey Protein Concentrate 34%

```json
{
  "category": "Dairy",
  "DairySimpleSpec": { "fat": 4, "msnf": 92, "protein": 34, "solids_source": "Whey" }
}
```

Simplified version of [USDEC Whey Protein Concentrate
34%](crate::docs::ingredients#usdec-whey-protein-concentrate-34) (USDEC, 2003, Table 6,
pp. 51-52)[^91], also in agreement with the typical values of the WPC Standard (ADPI, 2023,
p. 1)[^97] and with bulk products, e.g. ['Whey Protein Concentrate WPC 30-40% - 25
Kg'](https://bulkmart.ca/products/whey-protein-concentrate-wpc-30-40-25-kg).

## Whey Protein Concentrate 80%

```json
{
  "category": "Dairy",
  "DairySimpleSpec": { "fat": 7, "msnf": 89, "protein": 80, "solids_source": "Whey" }
}
```

Simplified version of [USDEC Whey Protein Concentrate
80%](crate::docs::ingredients#usdec-whey-protein-concentrate-80) (USDEC, 2003, Table 6,
pp. 51-52)[^91], also in agreement with the typical values of the WPC Standard (ADPI, 2023,
p. 1)[^97], other than its protein (83.3% on a dry basis, as in USDEC's profile, vs ADPI's
80.0-82.0%), and with bulk products, e.g. ['Whey Protein WPC 80% - 20
Kg'](https://bulkmart.ca/products/whey-protein-wpc-80-20-kg).

## Whey Protein Isolate

```json
{
  "category": "Dairy",
  "DairySimpleSpec": { "fat": 1, "msnf": 95, "protein": 90, "solids_source": "Whey" }
}
```

Simplified version of [USDEC Whey Protein
Isolate](crate::docs::ingredients#usdec-whey-protein-isolate) (USDEC, 2003, Table 6,
pp. 51-52)[^91], with its protein at the low end of the typical 90.0-92.0% of whey protein isolate
(USDEC, 2003, p. 33)[^91].

## WPC 34

```json
{ "for": "Whey Protein Concentrate 34%" }
```

## WPC 80

```json
{ "for": "Whey Protein Concentrate 80%" }
```

## WPI

```json
{ "for": "Whey Protein Isolate" }
```

## Micellar Casein Concentrate 42%

```json
{
  "category": "Dairy",
  "DairySimpleSpec": { "fat": 1, "msnf": 94, "protein": 42, "solids_source": "MicellarCasein" }
}
```

Simplified version of ADPI's micellar casein concentrate, 42% grade (ADPI, 2023, p. 2)[^103], with
the 1% fat and 5% moisture of USDEC's typical MCC (USDEC, 2015, Figure 1, p. 1)[^100], both within
ADPI's limits for the grade.

## Micellar Casein Concentrate 70%

```json
{
  "category": "Dairy",
  "DairySimpleSpec": { "fat": 1, "msnf": 94, "protein": 70, "solids_source": "MicellarCasein" }
}
```

Simplified version of ADPI's micellar casein concentrate, 70% grade (ADPI, 2023, p. 2)[^103], with
the 1% fat and 5% moisture of USDEC's typical MCC (USDEC, 2015, Figure 1, p. 1)[^100], both within
ADPI's limits for the grade.

## Micellar Casein Concentrate 80%

```json
{
  "category": "Dairy",
  "DairySimpleSpec": { "fat": 1, "msnf": 94, "protein": 80, "solids_source": "MicellarCasein" }
}
```

Simplified version of ADPI's micellar casein concentrate, 80% grade (ADPI, 2023, p. 2)[^103], with
the 1% fat and 5% moisture of USDEC's typical MCC (USDEC, 2015, Figure 1, p. 1)[^100], both within
ADPI's limits for the grade. Kommineni et al.'s pilot-scale powder of the grade (Kommineni et al.,
2022, Tables 1-2)[^101] is also available as an individual entry: [Kommineni Micellar Casein
Concentrate 80%](crate::docs::ingredients#kommineni-micellar-casein-concentrate-80).

## Micellar Casein Isolate

```json
{
  "category": "Dairy",
  "DairySimpleSpec": { "fat": 1, "msnf": 94, "protein": 85.5, "solids_source": "MicellarCasein" }
}
```

Simplified version of ADPI's micellar casein isolate (ADPI, 2023, p. 2)[^103], at 90.0% protein on a
dry basis, just above its 89.5% minimum, with the 1% fat and 5% moisture of USDEC's typical MCC
(USDEC, 2015, Figure 1, p. 1)[^100], both within ADPI's limits for isolates. USDEC's typical
concentrate is also available as an individual entry: [USDEC Micellar Casein
Concentrate](crate::docs::ingredients#usdec-micellar-casein-concentrate).

## MCC 42

```json
{ "for": "Micellar Casein Concentrate 42%" }
```

## MCC 70

```json
{ "for": "Micellar Casein Concentrate 70%" }
```

## MCC 80

```json
{ "for": "Micellar Casein Concentrate 80%" }
```

## MCI

```json
{ "for": "Micellar Casein Isolate" }
```

## Sodium Caseinate

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 1, "msnf": 95, "solids_source": "Caseinate" } }
```

A consolidation of various sodium caseinate sources: (Southward, n.d., Table 1, p. 9)[^96], (USDEC,
2015, Figure 1, p. 1)[^100], (Ornua, n.d.)[^539], (Glenstal Foods, n.d.)[^540]. Its protein, fat,
and moisture are within the limits for edible caseinates of ADPI (ADPI, 2024, p. 1)[^102] and Codex
(Codex, CXS 290-1995, §3.3)[^104]. Southward's and USDEC's are also available as individual entries:
[Southward Sodium Caseinate](crate::docs::ingredients#southward-sodium-caseinate) and [USDEC
Sodium Caseinate](crate::docs::ingredients#usdec-sodium-caseinate). Example bulk product listings:
[Sodium Caseinate - 25 Kg](https://bulkmart.ca/products/sodium-caseinate-25-kg), [NZMP Sodium
Caseinate
180](https://www.nzmp.com/global/en/ingredients/proteins/caseins-and-caseinates/caseinates/nzmp-sodium-caseinate-180.html).

## Goff & Hartel Skim Milk

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 0, "msnf": 8.6, "protein": 3.2 } }
```

(Goff & Hartel, 2025, Table 3.2, p. 48)[^20]

## Goff & Hartel 3% Milk

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 3, "msnf": 8.33, "protein": 3.1 } }
```

(Goff & Hartel, 2025, Table 3.2, p. 48)[^20]

## Goff & Hartel 4% Milk

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 4, "msnf": 8.79, "protein": 3.2 } }
```

(Goff & Hartel, 2025, Table 3.2, p. 48)[^20]

## Goff & Hartel 5% Milk

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 5, "msnf": 9.1, "protein": 3.3 } }
```

(Goff & Hartel, 2025, Table 3.2, p. 48)[^20]

## Goff & Hartel 18% Cream

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 18, "msnf": 7.31, "protein": 2.6 } }
```

(Goff & Hartel, 2025, Table 3.2, p. 48)[^20]

## Goff & Hartel 30% Cream

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 30, "msnf": 6.24, "protein": 2.2 } }
```

(Goff & Hartel, 2025, Table 3.2, p. 48)[^20]

## Goff & Hartel 35% Cream

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 35, "msnf": 5.69, "protein": 2.1 } }
```

(Goff & Hartel, 2025, Table 3.2, p. 48)[^20]

## Goff & Hartel 40% Cream

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 40, "msnf": 5.35, "protein": 1.9 } }
```

(Goff & Hartel, 2025, Table 3.2, p. 48)[^20]

## Goff & Hartel 50% Cream

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 50, "msnf": 4.45, "protein": 1.6 } }
```

(Goff & Hartel, 2025, Table 3.2, p. 48)[^20]

## Goff & Hartel Unsalted Butter

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 82.5, "msnf": 0.5 } }
```

(Goff & Hartel, 2025, Table 3.2, p. 48)[^20], without the table's 0.8% protein, almost certainly an
error. Protein can't exceed the row's 0.5% MSNF, which its 83% total solids confirm. At the 33-37.5%
protein share of MSNF in the table's other milk rows, 0.8% protein would take 2.1-2.4% MSNF, beyond
the 2% allowed by Codex (Codex, CXS 279-1971, §3.3)[^144], and 84.6-84.9% total solids, above the
82.1-83.0% of the unsalted samples behind [USDA Unsalted
Butter](crate::docs::ingredients#usda-unsalted-butter). Its protein is instead calculated
internally with the standard 37.5% share, which comes to 0.19%.

## Goff & Hartel Butter Oil

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 99, "msnf": 0 } }
```

(Goff & Hartel, 2025, Table 3.2, p. 48)[^20]

## Goff & Hartel Anhydrous Milk Fat

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 99.9, "msnf": 0 } }
```

(Goff & Hartel, 2025, Table 3.2, p. 48)[^20]

## Goff & Hartel Evaporated Milk

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 10, "msnf": 23, "protein": 8.6 } }
```

(Goff & Hartel, 2025, Table 3.2, p. 48)[^20]

## Goff & Hartel 8% Condensed Milk

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 8, "msnf": 22, "protein": 8.2 } }
```

(Goff & Hartel, 2025, Table 3.2, p. 48)[^20]

## Goff & Hartel 10% Condensed Milk

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 10, "msnf": 26, "protein": 9.7 } }
```

(Goff & Hartel, 2025, Table 3.2, p. 48)[^20]

## Goff & Hartel Condensed Skim Milk, 20% MSNF

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 0, "msnf": 20, "protein": 7.4 } }
```

(Goff & Hartel, 2025, Table 3.2, p. 48)[^20]

## Goff & Hartel Condensed Skim Milk, 30% MSNF

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 0, "msnf": 30, "protein": 11.1 } }
```

(Goff & Hartel, 2025, Table 3.2, p. 48)[^20]

## Goff & Hartel Sweetened Condensed Milk

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 8, "msnf": 23, "protein": 8.5, "sucrose": 42 } }
```

(Goff & Hartel, 2025, Table 3.2, p. 48)[^20]

## Goff & Hartel Sweetened Condensed Skim Milk

```json
{
  "category": "Dairy",
  "DairySimpleSpec": { "fat": 0.5, "msnf": 30, "protein": 11.1, "sucrose": 42 }
}
```

(Goff & Hartel, 2025, Table 3.2, p. 48)[^20]

## Goff & Hartel Skim Milk Powder

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 0.7, "msnf": 96.3, "protein": 36 } }
```

(Goff & Hartel, 2025, Table 3.2, p. 48)[^20]

## Goff & Hartel Whole Milk Powder

```json
{ "category": "Dairy", "DairySimpleSpec": { "fat": 26, "msnf": 72, "protein": 27 } }
```

(Goff & Hartel, 2025, Table 3.2, p. 48)[^20]

## Goff & Hartel Dry Whey

```json
{
  "category": "Dairy",
  "DairySimpleSpec": { "fat": 0, "msnf": 97, "protein": 12.9, "solids_source": "Whey" }
}
```

(Goff & Hartel, 2025, Table 3.2, p. 48)[^20], with 97% MSNF in place of the table's 93%, likely an
error. The 93% leaves 7% water, above both the 5.0% moisture maximum for dry whey (ADPI, 2023,
p. 2)[^93] and the under 4% usual for dried dairy products (Goff & Hill & Ferrer, 2026,
Chapter 28)[^62], while the book's own mix calculations take whey powder at 97% solids (Goff &
Hartel, 2025, p. 144)[^20], as does Goff's e-Book (Goff, n.d., "19. Mix Calculations")[^90].

## USDA Fat-Free (Skim) Milk

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 90.8,
    "energy": 34,
    "fat": 0.08,
    "saturated_fat": 0.049,
    "trans_fat": 0,
    "sugars": { "lactose": 5.05 },
    "protein": 3.43,
    "ash": 0.77
  }
}
```

USDA FoodData Central - Foundation - [Milk, nonfat, fluid, with added vitamin A and vitamin D (fat
free or skim)](https://fdc.nal.usda.gov/food-details/746776/nutrients)

## USDA 2% Reduced-Fat Milk

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 89.1,
    "energy": 50,
    "fat": 1.9,
    "saturated_fat": 1.11,
    "trans_fat": 0.07,
    "sugars": { "lactose": 4.89 },
    "protein": 3.36,
    "ash": 0.75
  }
}
```

USDA FoodData Central - Foundation - [Milk, reduced fat, fluid, 2% milkfat, with added vitamin A and
vitamin D](https://fdc.nal.usda.gov/food-details/746778/nutrients)

## USDA Whole Milk

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 88.1,
    "energy": 61,
    "fat": 3.2,
    "saturated_fat": 1.86,
    "trans_fat": 0.112,
    "sugars": { "lactose": 4.81 },
    "protein": 3.27,
    "ash": 0.8
  }
}
```

USDA FoodData Central - Foundation - [Milk, whole, 3.25% milkfat, with added vitamin
D](https://fdc.nal.usda.gov/food-details/746782/nutrients)

## USDA Half and Half Cream

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 80.6,
    "energy": 131,
    "fat": 11.5,
    "saturated_fat": 7.03,
    "trans_fat": 0.464,
    "sugars": { "lactose": 4.13 },
    "protein": 3.13,
    "ash": 0.51
  }
}
```

USDA FoodData Central - SR Legacy - [Cream, fluid, half and
half](https://fdc.nal.usda.gov/food-details/171255/nutrients)

## USDA Light Cream

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 73.8,
    "energy": 195,
    "fat": 19.1,
    "saturated_fat": 10.2,
    "trans_fat": 0.625,
    "sugars": { "lactose": 3.67 },
    "protein": 2.96,
    "ash": 0.61
  }
}
```

USDA FoodData Central - SR Legacy - [Cream, fluid, light (coffee cream or table
cream)](https://fdc.nal.usda.gov/food-details/170857/nutrients)

## USDA Heavy Cream

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 58.13,
    "energy": 343,
    "fat": 35.56,
    "saturated_fat": 20.4,
    "sugars": { "lactose": 2.92 },
    "protein": 2.02
  }
}
```

USDA FoodData Central - Survey (FNDDS) - [Cream,
heavy](https://fdc.nal.usda.gov/food-details/2705597/nutrients), which FNDDS composes from
Foundation's [Cream, heavy](https://fdc.nal.usda.gov/food-details/2346386/nutrients) and, for the
sugars Foundation doesn't report, SR Legacy's [Cream, fluid, heavy
whipping](https://fdc.nal.usda.gov/food-details/170859/nutrients). FNDDS's [Ingredient Nutrient
Values](https://www.ars.usda.gov/ARSUserFiles/80400530/apps/2021-2023%20FNDDS%20At%20A%20Glance%20-%20Ingredient%20Nutrient%20Values.xlsx)
spreadsheet lists each value's source.

## USDA Unsalted Butter

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 17.4,
    "energy": 717,
    "fat": 81.5,
    "saturated_fat": 50.5,
    "sugars": { "lactose": 0.06 },
    "protein": 0.85,
    "ash": 0.09
  }
}
```

USDA FoodData Central - Foundation - [Butter, stick,
unsalted](https://fdc.nal.usda.gov/food-details/789828/nutrients), which lists only water and fat,
with the rest from SR Legacy's record of the same food (NDB 1145), [Butter, without
salt](https://fdc.nal.usda.gov/food-details/173430/nutrients). That record's own water repeats its
salted record's, leaving its proximates 1.72 g short. FNDDS fills Foundation's salted butter from SR
Legacy the same way, in its [Butter,
stick](https://fdc.nal.usda.gov/food-details/2710155/nutrients). FNDDS's [Ingredient Nutrient
Values](https://www.ars.usda.gov/ARSUserFiles/80400530/apps/2021-2023%20FNDDS%20At%20A%20Glance%20-%20Ingredient%20Nutrient%20Values.xlsx)
spreadsheet lists each value's source.

## USDA Salted Butter

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 16.2,
    "energy": 717,
    "fat": 81.1,
    "saturated_fat": 51.4,
    "trans_fat": 3.28,
    "sugars": { "lactose": 0.06 },
    "protein": 0.85,
    "ash": 2.11,
    "salt": { "from_sodium": 632 }
  }
}
```

USDA FoodData Central - SR Legacy - [Butter,
salted](https://fdc.nal.usda.gov/food-details/173410/nutrients), with its salt from the 643 mg of
sodium it lists, less the 11 mg of [Butter, without
salt](https://fdc.nal.usda.gov/food-details/173430/nutrients).

## USDA Anhydrous Butter Oil

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 0.24,
    "energy": 876,
    "fat": 99.48,
    "saturated_fat": 61.9,
    "sugars": {},
    "protein": 0.28,
    "ash": 0
  }
}
```

USDA FoodData Central - SR Legacy - [Butter oil,
anhydrous](https://fdc.nal.usda.gov/food-details/173412/nutrients). Its fat is the unrounded 99.48 g
from SR Legacy's [CSV
download](https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip),
since the page's 99.5 g would take its proximates past 100 g.

## Sealtest 0% Skim Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 250 },
    "energy": 90,
    "total_fat": { "percent": 0 },
    "sugars": 12,
    "protein": 9
  }
}
```

From [nutrition facts table](https://www.sealtest.ca/en/products/milks/skim-milk)

## Sealtest 1% Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 250 },
    "energy": 110,
    "total_fat": { "percent": 1 },
    "saturated_fat": 1.5,
    "trans_fat": 0.1,
    "sugars": 13,
    "protein": 9
  }
}
```

From [nutrition facts table](https://www.sealtest.ca/en/products/milks/1-milk)

## Sealtest 2% Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 250 },
    "energy": 130,
    "total_fat": { "percent": 2 },
    "saturated_fat": 3,
    "trans_fat": 0.2,
    "sugars": 13,
    "protein": 9
  }
}
```

From [nutrition facts table](https://www.sealtest.ca/en/products/milks/2-milk)

## Sealtest 3.25% Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 250 },
    "energy": 160,
    "total_fat": { "percent": 3.25 },
    "saturated_fat": 5,
    "trans_fat": 0.3,
    "sugars": 13,
    "protein": 9
  }
}
```

From [nutrition facts table](https://www.sealtest.ca/en/products/milks/325-milk)

## Sealtest Light Cream 5%

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 15 },
    "energy": 10,
    "total_fat": { "percent": 5 },
    "saturated_fat": 0.5,
    "sugars": 1,
    "protein": 0.5
  }
}
```

From [nutrition facts table](https://www.sealtest.ca/en/products/creams/light-cream-5)

## Sealtest Half and Half Cream 10%

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 15 },
    "energy": 20,
    "total_fat": { "percent": 10 },
    "saturated_fat": 1,
    "sugars": 1,
    "protein": 0.4
  }
}
```

From [nutrition facts table](https://www.sealtest.ca/en/products/creams/half-and-half-cream-10)

## Sealtest Table Cream 18%

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 15 },
    "energy": 30,
    "total_fat": { "percent": 18 },
    "saturated_fat": 1.5,
    "trans_fat": 0.1,
    "sugars": 1,
    "protein": 0.4
  }
}
```

From [nutrition facts table](https://www.sealtest.ca/en/products/creams/table-cream-18)

## Sealtest Whipping Cream 35%

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 15 },
    "energy": 50,
    "total_fat": { "percent": 35 },
    "saturated_fat": 3,
    "trans_fat": 0.1,
    "carbohydrates": 1,
    "sugars": 0,
    "protein": 0.3
  }
}
```

From [nutrition facts table](https://www.sealtest.ca/en/products/creams/whipping-cream-35).

## Lactantia PurFiltre Skim Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 250 },
    "energy": 90,
    "total_fat": { "grams": 0.2 },
    "saturated_fat": 0.1,
    "sugars": 13,
    "protein": 9
  }
}
```

From [nutrition facts table](https://lactantia.ca/food_product/lactantia-purfiltre-skim-milk/).

## Lactantia PurFiltre 1% Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 250 },
    "energy": 100,
    "total_fat": { "grams": 2.5 },
    "saturated_fat": 1.5,
    "trans_fat": 0.1,
    "sugars": 12,
    "protein": 9
  }
}
```

From [nutrition facts table](https://lactantia.ca/food_product/lactantia-purfiltre-1-milk-2/).

## Lactantia PurFiltre 2% Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 250 },
    "energy": 130,
    "total_fat": { "grams": 5 },
    "saturated_fat": 3.5,
    "trans_fat": 0.2,
    "sugars": 12,
    "protein": 9
  }
}
```

From [nutrition facts table](https://lactantia.ca/food_product/lactantia-purfiltre-2/).

## Lactantia PurFiltre 3.25% Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 250 },
    "energy": 160,
    "total_fat": { "grams": 8 },
    "saturated_fat": 5,
    "trans_fat": 0.3,
    "sugars": 12,
    "protein": 9
  }
}
```

From [nutrition facts table](https://lactantia.ca/food_product/lactantia-purfiltre-3-25-milk/).

## Lactantia Half and Half Cream 10%

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 15 },
    "energy": 20,
    "total_fat": { "grams": 1.5 },
    "saturated_fat": 1,
    "sugars": 1,
    "protein": 0.5
  }
}
```

From [nutrition facts table](https://lactantia.ca/food_product/lactantia-half-half-10-cream/).

## Lactantia Table Cream 18%

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 15 },
    "energy": 25,
    "total_fat": { "grams": 2.5 },
    "saturated_fat": 1.5,
    "trans_fat": 0.1,
    "sugars": 1,
    "protein": 0.4
  }
}
```

From [nutrition facts table](https://lactantia.ca/food_product/lactantia-18-table-cream-1l/).

## Lactantia Whipping Cream 35%

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 15 },
    "energy": 50,
    "total_fat": { "grams": 5 },
    "saturated_fat": 3,
    "trans_fat": 0.1,
    "sugars": 0,
    "protein": 0.3
  }
}
```

From [nutrition facts
table](https://lactantia.ca/food_product/lactantia-35-old-fashioned-whipping-cream-1l/).

## Lactantia Lactose-Free Skim Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 250 },
    "energy": 90,
    "total_fat": { "grams": 0.2 },
    "saturated_fat": 0.1,
    "sugars": 13,
    "protein": 9,
    "lactose_free": true
  }
}
```

From [nutrition facts table](https://lactantia.ca/food_product/lactantia-lactose-free-skim-milk/),
the same as that of [Lactantia PurFiltre Skim
Milk](crate::docs::ingredients#lactantia-purfiltre-skim-milk). Lactase splits the lactose into
glucose and galactose, which the table counts alike as sugars.

## Lactantia Lactose-Free 1% Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 250 },
    "energy": 100,
    "total_fat": { "grams": 2.5 },
    "saturated_fat": 1.5,
    "trans_fat": 0.1,
    "sugars": 12,
    "protein": 9,
    "lactose_free": true
  }
}
```

From [nutrition facts table](https://lactantia.ca/food_product/lactantia-lactose-free-1-milk-2/),
the same as that of [Lactantia PurFiltre 1%
Milk](crate::docs::ingredients#lactantia-purfiltre-1-milk). Lactase splits the lactose into glucose
and galactose, which the table counts alike as sugars.

## Lactantia Lactose-Free 2% Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 250 },
    "energy": 130,
    "total_fat": { "grams": 5 },
    "saturated_fat": 3.5,
    "trans_fat": 0.2,
    "sugars": 12,
    "protein": 9,
    "lactose_free": true
  }
}
```

From Maxi's [nutrition facts
table](https://www.maxi.ca/en/milk-lactose-free-2-partly-skimmed/p/20301822001_EA), the same as
that of [Lactantia PurFiltre 2% Milk](crate::docs::ingredients#lactantia-purfiltre-2-milk).
Lactase splits the lactose into glucose and galactose, which the table counts alike as sugars.
Lactantia's [product page](https://lactantia.ca/food_product/lactantia-lactose-free/) gave the 3.25%
milk's table when retrieved in October 2026.

## Lactantia Lactose-Free 3.25% Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 250 },
    "energy": 160,
    "total_fat": { "grams": 8 },
    "saturated_fat": 5,
    "trans_fat": 0.3,
    "sugars": 12,
    "protein": 9,
    "lactose_free": true
  }
}
```

From [nutrition facts table](https://lactantia.ca/food_product/lactantia-lactose-free-3-25/), the
same as that of [Lactantia PurFiltre 3.25%
Milk](crate::docs::ingredients#lactantia-purfiltre-325-milk). Lactase splits the lactose into
glucose and galactose, which the table counts alike as sugars.

## Lactantia Lactose-Free Half and Half Cream 10%

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 15 },
    "energy": 20,
    "total_fat": { "grams": 1.5 },
    "saturated_fat": 1,
    "sugars": 1,
    "protein": 0.5,
    "lactose_free": true
  }
}
```

From [nutrition facts
table](https://lactantia.ca/food_product/lactose-free-10-half-and-half-cream/), the same as that of
[Lactantia Half and Half Cream 10%](crate::docs::ingredients#lactantia-half-and-half-cream-10).
Lactase splits the lactose into glucose and galactose, which the table counts alike as sugars.

## Lactantia Lactose-Free Whipping Cream 35%

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 15 },
    "energy": 50,
    "total_fat": { "grams": 5 },
    "saturated_fat": 3,
    "trans_fat": 0.1,
    "sugars": 0,
    "protein": 0.3,
    "lactose_free": true
  }
}
```

From [nutrition facts
table](https://lactantia.ca/food_product/lactantia-lactose-free-35-whipping-cream/), the same as
that of [Lactantia Whipping Cream 35%](crate::docs::ingredients#lactantia-whipping-cream-35). Its
table rounds the sugars to 0 g, so it lacks the glucose and galactose that [Lactose-Free 35%
Cream](crate::docs::ingredients#lactose-free-35-cream) carries.

## Fairlife Fat Free Ultra-Filtered Lactose-Free Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 240 },
    "energy": 80,
    "total_fat": { "grams": 0 },
    "sugars": 6,
    "protein": 13,
    "lactose_free": true
  }
}
```

From [nutrition facts table](https://fairlife.com/ultra-filtered-milk/fat-free-skim-milk/)

## Fairlife 2% Reduced Fat Ultra-Filtered Lactose-Free Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 240 },
    "energy": 120,
    "total_fat": { "grams": 4.5 },
    "saturated_fat": 3,
    "sugars": 6,
    "protein": 13,
    "lactose_free": true
  }
}
```

From [nutrition facts table](https://fairlife.com/ultra-filtered-milk/reduced-fat-2-percent-milk/)

## Fairlife Whole Ultra-Filtered Lactose-Free Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 240 },
    "energy": 150,
    "total_fat": { "grams": 8 },
    "saturated_fat": 5,
    "sugars": 6,
    "protein": 13,
    "lactose_free": true
  }
}
```

From [nutrition facts table](https://fairlife.com/ultra-filtered-milk/whole-milk/)

## Fairlife Skim Ultrafiltered Lactose-Free Milk (Canada)

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 250 },
    "energy": 80,
    "total_fat": { "grams": 0.3 },
    "sugars": 6,
    "protein": 14,
    "lactose_free": true
  }
}
```

From [nutrition facts table](https://www.coca-cola.com/ca/en/brands/fairlife/products/ultrafiltered)

## Fairlife 2% Ultrafiltered Lactose-Free Milk (Canada)

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 250 },
    "energy": 130,
    "total_fat": { "grams": 4.5 },
    "saturated_fat": 3,
    "sugars": 6,
    "protein": 14,
    "lactose_free": true
  }
}
```

From [nutrition facts table](https://www.coca-cola.com/ca/en/brands/fairlife/products/ultrafiltered)

## Fairlife Whole Ultrafiltered Lactose-Free Milk (Canada)

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 250 },
    "energy": 160,
    "total_fat": { "grams": 8 },
    "saturated_fat": 5,
    "sugars": 6,
    "protein": 14,
    "lactose_free": true
  }
}
```

From [nutrition facts table](https://www.coca-cola.com/ca/en/brands/fairlife/products/ultrafiltered)

## Lactantia UltraPur 0% Ultrafiltered Lactose-Free Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 250 },
    "energy": 130,
    "total_fat": { "grams": 0.3 },
    "saturated_fat": 0.2,
    "sugars": 10,
    "protein": 20,
    "lactose_free": true
  }
}
```

From [nutrition facts table](https://www.lactantia.ca/food_product/lactantia-ultrapur-0-20g-protein-1-5l/)

## Lactantia UltraPur 2% Ultrafiltered Lactose-Free Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 250 },
    "energy": 170,
    "total_fat": { "grams": 5 },
    "saturated_fat": 3.5,
    "trans_fat": 0.2,
    "carbohydrates": 11,
    "sugars": 10,
    "protein": 20,
    "lactose_free": true
  }
}
```

From [nutrition facts table](https://www.lactantia.ca/food_product/lactantia-ultrapur-2-20g-protein-1-5l/)

## Lactantia UltraPur 3.25% Ultrafiltered Lactose-Free Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 250 },
    "energy": 200,
    "total_fat": { "grams": 8 },
    "saturated_fat": 6,
    "trans_fat": 0.3,
    "carbohydrates": 10,
    "sugars": 9,
    "protein": 20,
    "lactose_free": true
  }
}
```

From [nutrition facts table](https://www.lactantia.ca/food_product/lactantia-ultrapur-3-25-20g-protein-1-5l/)

## Neilson 0% Ultrafiltered Skim Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 250 },
    "energy": 110,
    "total_fat": { "grams": 0 },
    "sugars": 9,
    "protein": 18
  }
}
```

From [nutrition facts table](https://www.neilsondairy.com/en/products/protein/0-ultrafiltered-milk).
Not lactose-free, as no lactase is listed among its ingredients.

## Neilson 2% Ultrafiltered Partly Skimmed Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 250 },
    "energy": 150,
    "total_fat": { "grams": 5 },
    "saturated_fat": 3.5,
    "trans_fat": 0.2,
    "sugars": 9,
    "protein": 18
  }
}
```

From [nutrition facts table](https://www.neilsondairy.com/en/products/protein/2-ultrafiltered-milk).
Not lactose-free, as no lactase is listed among its ingredients.

## Neilson 3.25% Ultrafiltered Homogenized Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 250 },
    "energy": 180,
    "total_fat": { "grams": 8 },
    "saturated_fat": 5,
    "trans_fat": 0.3,
    "sugars": 9,
    "protein": 18
  }
}
```

From [nutrition facts
table](https://www.neilsondairy.com/en/products/protein/3-25-ultrafiltered-milk). Not lactose-free,
as no lactase is listed among its ingredients.

## Neilson 1% 18g Protein Beverage, Lactose-Free

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 250 },
    "energy": 130,
    "total_fat": { "grams": 2.5 },
    "saturated_fat": 1.5,
    "trans_fat": 0.1,
    "carbohydrates": 9,
    "sugars": 8,
    "protein": 18,
    "lactose_free": true
  }
}
```

From [ingredients list and nutrition facts
table](https://www.neilsondairy.com/en/products/protein/1-protein).

Ingredients: _"Skim milk, Water, Milk protein concentrate, Cream, Lactase, Dipotassium phosphate,
Corn starch, Carrageenan, Vitamin A palmitate, Vitamin D3."_

## Neilson 2% 18g Protein Beverage, Lactose-Free

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 250 },
    "energy": 150,
    "total_fat": { "grams": 5 },
    "saturated_fat": 3.5,
    "trans_fat": 0.2,
    "carbohydrates": 9,
    "sugars": 8,
    "protein": 18,
    "lactose_free": true
  }
}
```

From [ingredients list and nutrition facts
table](https://www.neilsondairy.com/en/products/protein/2-protein).

Ingredients: _"Skim milk, Water, Milk protein concentrate, Cream, Lactase, Dipotassium phosphate,
Corn starch, Carrageenan, Vitamin A palmitate, Vitamin D3."_

## Neilson 3.25% 18g Protein Beverage, Lactose-Free

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 250 },
    "energy": 180,
    "total_fat": { "grams": 8 },
    "saturated_fat": 5,
    "trans_fat": 0.3,
    "carbohydrates": 9,
    "sugars": 8,
    "protein": 18,
    "lactose_free": true
  }
}
```

From [ingredients list and nutrition facts
table](https://www.neilsondairy.com/en/products/protein/325-protein).

Ingredients: _"Skim milk, Water, Cream, Milk protein concentrate, Lactase, Dipotassium phosphate,
Corn starch, Carrageenan, Vitamin D3."_

## USDA Fat-Free Evaporated Milk

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 79.4,
    "energy": 78,
    "fat": 0.2,
    "saturated_fat": 0.121,
    "sugars": { "lactose": 11.4 },
    "protein": 7.55,
    "ash": 1.5
  }
}
```

USDA FoodData Central - SR Legacy - [Milk, canned, evaporated, nonfat, with added vitamin A and
vitamin D](https://fdc.nal.usda.gov/food-details/170878/nutrients)

## USDA 2% Reduced-Fat Evaporated Milk

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 78,
    "energy": 92,
    "fat": 1.96,
    "saturated_fat": 1.214,
    "sugars": { "lactose": 11.15 },
    "protein": 7.42
  }
}
```

USDA FoodData Central - Survey (FNDDS) - [Milk, evaporated, reduced fat
(2%)](https://fdc.nal.usda.gov/food-details/2705400/nutrients), which FNDDS calculates from 100 g of
SR Legacy's [nonfat evaporated milk](https://fdc.nal.usda.gov/food-details/170878/nutrients) with
1.8 g of anhydrous butter oil. FNDDS's [Ingredient Nutrient
Values](https://www.ars.usda.gov/ARSUserFiles/80400530/apps/2021-2023%20FNDDS%20At%20A%20Glance%20-%20Ingredient%20Nutrient%20Values.xlsx)
spreadsheet lists each value's source. SR Legacy's own [2% evaporated
milk](https://fdc.nal.usda.gov/food-details/171302/nutrients) is not lab-analyzed.

## USDA Whole Evaporated Milk

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 74,
    "energy": 134,
    "fat": 7.56,
    "saturated_fat": 4.59,
    "sugars": { "lactose": 10 },
    "protein": 6.81,
    "ash": 1.55
  }
}
```

USDA FoodData Central - SR Legacy - [Milk, canned, evaporated, with added vitamin D and without
added vitamin A](https://fdc.nal.usda.gov/food-details/171276/nutrients)

## Carnation Fat Free Evaporated Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 15 },
    "energy": 10,
    "total_fat": { "grams": 0 },
    "sugars": 2,
    "protein": 1
  }
}
```

From [nutrition facts table](https://www.carnationmilk.ca/en/products/fat-free-skim)

## Carnation 2% Evaporated Partly Skimmed Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 15 },
    "energy": 15,
    "total_fat": { "percent": 2 },
    "saturated_fat": 0.2,
    "carbohydrates": 2,
    "sugars": 1,
    "protein": 1
  }
}
```

From [nutrition facts table](https://www.carnationmilk.ca/en/products/2-partly-skimmed)

## Carnation Evaporated Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 15 },
    "energy": 20,
    "total_fat": { "grams": 1 },
    "saturated_fat": 0.5,
    "carbohydrates": 2,
    "sugars": 1,
    "protein": 1
  }
}
```

From [nutrition facts table](https://www.carnationmilk.ca/en/products/evaporated-milk)

## USDA Sweetened Condensed Milk

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 27.2,
    "energy": 321,
    "fat": 8.7,
    "saturated_fat": 5.49,
    "sugars": { "lactose": 9.6, "sucrose": 44.8 },
    "protein": 7.91,
    "ash": 1.83
  }
}
```

USDA FoodData Central - SR Legacy - [Milk, canned, condensed,
sweetened](https://fdc.nal.usda.gov/food-details/171275/nutrients). Sucrose content from USDA
FoodData Central - Foundation - [Sweetened condensed
milk](https://fdc.nal.usda.gov/food-details/2758990/nutrients), with lactose as the rest of the
54.4 g of total sugars.

## Eagle Brand Original Sweetened Condensed Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 15 },
    "energy": 70,
    "total_fat": { "grams": 1.5 },
    "saturated_fat": 1,
    "sugars": 11,
    "protein": 1,
    "sucrose": 8.81
  }
}
```

From [nutrition facts table](https://www.eaglebrand.ca/en/products/original). The label does not
specify the lactose and sucrose breakdown, so sucrose is assumed to be 45% of total weight (USDA,
2026, "Sweetened condensed milk")[^517], total weight calculated at 1.305g/ml (Goff & Hartel, 2025,
Table 3.2, p. 48)[^20].

## Eagle Brand Low Fat Sweetened Condensed Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 15 },
    "energy": 70,
    "total_fat": { "grams": 1 },
    "saturated_fat": 0.5,
    "sugars": 12,
    "protein": 2,
    "sucrose": 8.92
  }
}
```

From [nutrition facts table](https://www.eaglebrand.ca/en/products/low-fat). The label does not
specify the lactose and sucrose breakdown, so sucrose is assumed to be 45% of total weight (USDA,
2026, "Sweetened condensed milk")[^517], total weight calculated at 1.321g/ml (Goff & Hartel, 2025,
Table 3.2, p. 48)[^20].

## Eagle Brand Dulce de Leche Caramel Flavoured Sauce

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 15 },
    "energy": 70,
    "total_fat": { "grams": 1.5 },
    "saturated_fat": 0.5,
    "carbohydrates": 11,
    "sugars": 10,
    "protein": 2,
    "sucrose": 8.22
  }
}
```

From [nutrition facts table](https://www.eaglebrand.ca/en/products/dulce-de-leche). The label does
not specify the lactose and sucrose breakdown, so sucrose is assumed to be 42% of total weight
(USDA, 2019, "Dulce de Leche")[^519], total weight calculated at 1.305g/ml (Goff & Hartel, 2025,
Table 3.2, p. 48)[^20].

## USDA Skim Milk Powder

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 3.16,
    "energy": 362,
    "fat": 0.77,
    "saturated_fat": 0.499,
    "sugars": { "lactose": 52 },
    "protein": 36.2,
    "ash": 7.93
  }
}
```

USDA FoodData Central - SR Legacy - [Milk, dry, nonfat, regular, without added vitamin A and vitamin
D](https://fdc.nal.usda.gov/food-details/170877/nutrients)

## USDA Whole Milk Powder

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 2.47,
    "energy": 496,
    "fat": 26.7,
    "saturated_fat": 16.7,
    "sugars": { "lactose": 38.4 },
    "protein": 26.3,
    "ash": 6.08
  }
}
```

USDA FoodData Central - SR Legacy - [Milk, dry, whole, without added vitamin
D](https://fdc.nal.usda.gov/food-details/173454/nutrients)

## Medallion Skim Milk Powder

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "grams": 25 },
    "energy": 90,
    "total_fat": { "grams": 0 },
    "carbohydrates": 13,
    "sugars": 12,
    "protein": 9
  }
}
```

From [nutrition facts table](https://www.medallionmilk.com/products/skim-milk-powder-500g-bag)

## Medallion Whole Milk Powder

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "grams": 30 },
    "energy": 150,
    "total_fat": { "grams": 8 },
    "saturated_fat": 5,
    "sugars": 11,
    "protein": 8
  }
}
```

From [nutrition facts table](https://www.medallionmilk.com/products/whole-milk-powder-500g-bag)

## Theland Skim Milk Powder

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "grams": 25 },
    "energy": 92,
    "total_fat": { "grams": 0.3 },
    "sugars": 13.3,
    "protein": 8.7
  }
}
```

From nutrition facts table (could not find a link - it's sold in Asian markets, but was able to use
the packaging label from a bag I had on hand).

## Theland Whole Milk Powder

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "grams": 25 },
    "energy": 131,
    "total_fat": { "grams": 7.4 },
    "sugars": 9.8,
    "protein": 6.3
  }
}
```

From nutrition facts table (could not find a link - it's sold in Asian markets, but was able to use
the packaging label from a bag I had on hand)

## USDEC Milk Protein Concentrate 42%

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 3.5,
    "fat": 1,
    "sugars": { "lactose": 47 },
    "protein": 42,
    "ash": 6.5
  }
}
```

(USDEC, 2018, Table 13, p. 35)[^113]

## USDEC Milk Protein Concentrate 56%

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 4.1,
    "fat": 1.1,
    "sugars": { "lactose": 32 },
    "protein": 56,
    "ash": 6.8
  }
}
```

(USDEC, 2018, Table 13, p. 35)[^113]

## USDEC Milk Protein Concentrate 70%

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 4,
    "fat": 1.2,
    "sugars": { "lactose": 18 },
    "protein": 70,
    "ash": 6.8
  }
}
```

(USDEC, 2018, Table 13, p. 35)[^113]

## USDEC Milk Protein Concentrate 85%

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 3.8,
    "fat": 1.4,
    "sugars": { "lactose": 3.2 },
    "protein": 85,
    "ash": 6.6
  }
}
```

(USDEC, 2018, Table 13, p. 35)[^113]

## VanWees Milk Protein Concentrate 80%

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 5.15,
    "fat": 0.97,
    "sugars": { "lactose": 6.59 },
    "protein": 80.4,
    "casein": 64.32,
    "ash": 6.89
  }
}
```

(VanWees et al., 2026, Table 1)[^115], Idaho Milk Products' concentrate, used in their high-protein
frozen desserts. Its listed casein is exactly 80% of its protein, the ratio of milk.

## USDA Sweet Whey

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 93.1,
    "energy": 27,
    "fat": 0.36,
    "saturated_fat": 0.23,
    "sugars": { "lactose": 5.14 },
    "protein": 0.85,
    "ash": 0.53,
    "solids_source": "Whey"
  }
}
```

USDA FoodData Central - SR Legacy - [Whey, sweet,
fluid](https://fdc.nal.usda.gov/food-details/171282/nutrients)

## USDA Sweet Whey Powder

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 3.19,
    "energy": 353,
    "fat": 1.07,
    "saturated_fat": 0.684,
    "sugars": { "lactose": 74.5 },
    "protein": 12.9,
    "ash": 8.35,
    "solids_source": "Whey"
  }
}
```

USDA FoodData Central - SR Legacy - [Whey, sweet,
dried](https://fdc.nal.usda.gov/food-details/171283/nutrients). USDEC reprints it as the dry sweet
whey of its nutritional composition table (USDEC, 2003, Table 6, pp. 51-52)[^91].

## USDEC Whey Protein Concentrate 34%

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 3.93,
    "energy": 369,
    "fat": 3.93,
    "sugars": { "lactose": 50.8 },
    "protein": 34.36,
    "ash": 6.99,
    "solids_source": "Whey"
  }
}
```

(USDEC, 2003, Table 6, pp. 51-52)[^91]

## USDEC Whey Protein Concentrate 80%

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 4.11,
    "energy": 412,
    "fat": 6.6,
    "sugars": { "lactose": 5.31 },
    "protein": 80,
    "ash": 3.98,
    "solids_source": "Whey"
  }
}
```

(USDEC, 2003, Table 6, pp. 51-52)[^91]

## USDEC Whey Protein Isolate

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 4.5,
    "energy": 371,
    "fat": 0.5,
    "sugars": { "lactose": 0.87 },
    "protein": 90.75,
    "ash": 3.38,
    "solids_source": "Whey"
  }
}
```

(USDEC, 2003, Table 6, pp. 51-52)[^91]

## USDEC WPC 34

```json
{ "for": "USDEC Whey Protein Concentrate 34%" }
```

## USDEC WPC 80

```json
{ "for": "USDEC Whey Protein Concentrate 80%" }
```

## USDEC WPI

```json
{ "for": "USDEC Whey Protein Isolate" }
```

## Hilmar 9000 Whey Protein Isolate

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 4.5,
    "energy": 372,
    "fat": 0.5,
    "sugars": { "lactose": 1 },
    "protein": 89,
    "ash": 2.5,
    "solids_source": "Whey"
  }
}
```

From [product bulletin](https://www.hilmar.com/wp-content/uploads/2023/07/Hilmar-9000-WPI.pdf)
(revised March 2026), typical values. They sum to 97.5%, so the 2.5 g they leave unaccounted are
other milk solids, beside the ash.

## USDEC Micellar Casein Concentrate

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 5,
    "fat": 1,
    "sugars": { "lactose": 1 },
    "protein": 83,
    "ash": 7.8,
    "solids_source": "MicellarCasein"
  }
}
```

(USDEC, 2015, Figure 1, p. 1)[^100]. Its values sum to 97.8%, so the 2.2 g they leave unaccounted
are counted under other milk solids.

## Kommineni Micellar Casein Concentrate 80%

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 4.49,
    "fat": 2.98,
    "sugars": { "lactose": 5.13 },
    "protein": 79.25,
    "casein": 71.74,
    "ash": 8.15,
    "solids_source": "MicellarCasein"
  }
}
```

(Kommineni et al., 2022, Tables 1-2)[^101], a pilot-scale powder averaged over three batches.

## Southward Sodium Caseinate

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 3.8,
    "fat": 1.1,
    "sugars": { "lactose": 0.1 },
    "protein": 91.4,
    "ash": 3.6,
    "solids_source": "Caseinate"
  }
}
```

(Southward, n.d., Table 1, p. 9)[^96]

## USDEC Sodium Caseinate

```json
{
  "category": "Dairy",
  "DairySheetSpec": {
    "water": 4.3,
    "fat": 0.7,
    "sugars": { "lactose": 0.3 },
    "protein": 92.7,
    "ash": 3,
    "solids_source": "Caseinate"
  }
}
```

(USDEC, 2015, Figure 1, p. 1)[^100]. Its values sum to 101.0%, so its water gives way to the listed
solids, from 4.3 g to 3.3 g.

## Leanfit Sport Whey Isolate

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "grams": 39 },
    "energy": 150,
    "total_fat": { "grams": 0.5 },
    "saturated_fat": 0.3,
    "sugars": 1,
    "protein": 35,
    "solids_source": "Whey"
  }
}
```

From [nutrition facts
table](https://leanfit.ca/collections/sport/products/leanfit-sport-whey-isolate-unflavoured-2kg)

## Bulk Barn Whey Protein Isolate 90%

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "grams": 100 },
    "energy": 390,
    "total_fat": { "grams": 1.5 },
    "saturated_fat": 0.3,
    "carbohydrates": 4,
    "sugars": 1,
    "protein": 90,
    "solids_source": "Whey"
  }
}
```

From [nutrition facts table
(unflavored)](https://www.bulkbarn.ca/en/Products/All/Whey-Protein-Isolate-90Percent-1580)

## California Gold Nutrition, Sport, Micellar Casein

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "grams": 30 },
    "energy": 110,
    "total_fat": { "grams": 0.5 },
    "carbohydrates": 2,
    "sugars": 1,
    "protein": 25,
    "solids_source": "MicellarCasein"
  }
}
```

From [nutrition facts
table](https://ca.iherb.com/pr/california-gold-nutrition-sport-micellar-casein-unflavored-slow-absorption-16-oz-454-g/71028)

## MyProtein Impact Whey Protein

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "grams": 25 },
    "energy": 100,
    "total_fat": { "grams": 1 },
    "saturated_fat": 1,
    "carbohydrates": 3,
    "sugars": 1,
    "protein": 19,
    "solids_source": "Whey"
  }
}
```

From [nutrition facts table (unflavored
variant)](https://ca.myprotein.com/p/sports-nutrition/impact-whey-protein/10852500/?variation=15152175)

## MyProtein Clear Whey Isolate

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "grams": 25 },
    "energy": 80,
    "total_fat": { "grams": 0 },
    "sugars": 0,
    "protein": 20,
    "solids_source": "Whey"
  }
}
```

From [nutrition facts table (lemonade
variant)](https://ca.myprotein.com/p/sports-nutrition/clear-whey-isolate/12095867/)

## MyProtein Slow-Release Casein

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "grams": 30 },
    "energy": 110,
    "total_fat": { "grams": 1 },
    "carbohydrates": 3,
    "sugars": 1,
    "protein": 23,
    "solids_source": "MicellarCasein"
  }
}
```

From [nutrition facts table (vanilla
variant)](https://ca.myprotein.com/p/sports-nutrition/slow-release-casein/11092497/?variation=11410392)

## Optimum Nutrition Gold Standard 100% Whey

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "grams": 100 },
    "energy": 374,
    "total_fat": { "grams": 4 },
    "saturated_fat": 1.4,
    "carbohydrates": 4.2,
    "sugars": 3.3,
    "protein": 80,
    "solids_source": "Whey"
  }
}
```

From [nutrition facts table (unflavored
variant)](https://www.optimumnutrition.com/products/gold-standard-100-whey-protein-powder-eu?variant=52105832956171).
Label lists 0.52g of salt.

## Optimum Nutrition Gold Standard 100% Isolate

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "grams": 100 },
    "energy": 361,
    "total_fat": { "grams": 1.2 },
    "saturated_fat": 0.3,
    "carbohydrates": 4,
    "sugars": 1,
    "protein": 83,
    "solids_source": "Whey"
  }
}
```

From [nutrition facts table (vanilla
variant)](https://www.optimumnutrition.com/products/gold-standard-100-isolate-whey-protein-powder-eu?variant=52105839477003).
Label lists 0.12g of salt.

## Optimum Nutrition Gold Standard 100% Casein

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "grams": 100 },
    "energy": 352,
    "total_fat": { "grams": 1.8 },
    "saturated_fat": 1.1,
    "carbohydrates": 11,
    "sugars": 4.3,
    "protein": 73,
    "solids_source": "MicellarCasein"
  }
}
```

From [nutrition facts table (strawberry delight
variant)](https://www.optimumnutrition.com/products/gold-standard-100-casein-protein-powder-eu?variant=52105828106507).
Label lists 1.4g of salt.

## Organic Valley Organic Whole Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 240 },
    "energy": 150,
    "total_fat": { "grams": 8 },
    "saturated_fat": 5,
    "carbohydrates": 12,
    "sugars": 11,
    "protein": 8
  }
}
```

From [nutrition facts table](https://www.organicvalley.coop/products/whole-milk/)

## Horizon Organic Heavy Whipping Cream

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 15 },
    "energy": 50,
    "total_fat": { "grams": 5 },
    "saturated_fat": 3.5,
    "sugars": 0,
    "protein": 1
  }
}
```

From [nutrition facts
table](https://horizon.com/organic-dairy-products/organic-heavy-whipping-cream/organic-heavy-whipping-cream/)

## Carnation Sweetened Condensed Milk (US)

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 30 },
    "energy": 130,
    "total_fat": { "grams": 3.5 },
    "saturated_fat": 2,
    "sugars": 22,
    "protein": 2,
    "sucrose": 18
  }
}
```

From [nutrition facts
table](https://www.verybestbaking.com/carnation/products/sweetened-condensed-milk/). _"Incl. 18g
Added Sugars"_

## Tesco British Whole Milk

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 200 },
    "energy": 132,
    "total_fat": { "grams": 7.4 },
    "saturated_fat": 4.8,
    "sugars": 9.4,
    "protein": 6.5
  }
}
```

From [nutrition facts table](https://www.tesco.com/shop/en-GB/products/252207566). Protein content
estimated as 37.5% [`STD_PROTEIN_IN_MSNF`] of the MSNF, which itself is estimated as 1/54.5%
[`STD_LACTOSE_IN_MSNF`] of the lactose content (Goff & Hartel, 2013, p.181)[^2].

## Tesco British Double Cream

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "ml": 30 },
    "energy": 140,
    "total_fat": { "grams": 15.2 },
    "saturated_fat": 9.4,
    "sugars": 0.5,
    "protein": 0.3
  }
}
```

From [nutrition facts table](https://www.tesco.com/shop/en-GB/products/262479533). Protein content
estimated as 37.5% [`STD_PROTEIN_IN_MSNF`] of the MSNF, which itself is estimated as 1/54.5%
[`STD_LACTOSE_IN_MSNF`] of the lactose content (Goff & Hartel, 2013, p.181)[^2].

## Carnation Condensed Milk (UK)

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "grams": 50 },
    "energy": 161,
    "total_fat": { "grams": 4 },
    "saturated_fat": 2.5,
    "sugars": 27.5,
    "protein": 3.75,
    "sucrose": 22.05
  }
}
```

From [nutrition facts
table](https://www.carnation.co.uk/products/condensed-milk-and-caramel/condensed-milk-tin/).
"Minimum 8% milk fat. 20% milk solids not fat." Protein content estimated as 37.5%
[`STD_PROTEIN_IN_MSNF`] of the 20% milk solids not fat. Sucrose content estimated as
`sugars - lactose`, with lactose estimated as 54.5% [`STD_LACTOSE_IN_MSNF`] of the 20% milk solids
not fat (Goff & Hartel, 2013, p.181)[^2].

## Devon Cream Company Double Cream

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "grams": 100 },
    "energy": 449,
    "total_fat": { "grams": 48 },
    "saturated_fat": 30.5,
    "sugars": 2.6,
    "protein": 1.7
  }
}
```

From [nutrition facts table](https://www.coombecastle.com/product/double-cream/)

## Devon Cream Company Clotted Cream

```json
{
  "category": "Dairy",
  "DairyLabelSpec": {
    "serving_size": { "grams": 100 },
    "energy": 519,
    "total_fat": { "grams": 55 },
    "saturated_fat": 35.3,
    "sugars": 2.2,
    "protein": 1.6
  }
}
```

From [nutrition facts table](https://www.coombecastle.com/product/clotted-cream/)
