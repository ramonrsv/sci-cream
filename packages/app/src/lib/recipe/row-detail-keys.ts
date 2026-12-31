import { Category, CompKey } from "@workspace/sci-cream";

/** How many figures a row's details show at most, one cell each */
export const ROW_DETAIL_MAX_FIGURES = 5;

/**
 * One cell of a row's details, or a group of them: `parts` stand for those of the keys that the
 * ingredient has, largest first, such as the gums of a stabilizer blend.
 */
export type RowDetailEntry = CompKey | { parts: readonly CompKey[] };

/** The stabilizers a stabilizer's details can name, largest first, as many as fit */
const STABILIZER_PARTS = [
  CompKey.Cornstarch,
  CompKey.TapiocaStarch,
  CompKey.Pectin,
  CompKey.Gelatin,
  CompKey.LocustBeanGum,
  CompKey.GuarGum,
  CompKey.Carrageenans,
  CompKey.CarboxymethylCellulose,
  CompKey.XanthanGum,
  CompKey.SodiumAlginate,
  CompKey.TaraGum,
  CompKey.PropyleneGlycolEsters,
] as const;

/**
 * What a stabilizer is made of, largest first: its gums and starches are carbohydrates, gelatin a
 * protein, and propylene glycol esters a fat
 */
const MADE_OF_PARTS = [
  CompKey.TotalCarbohydrates,
  CompKey.TotalProteins,
  CompKey.TotalFats,
] as const;

/** The emulsifiers an emulsifier's details can name, largest first, as many as fit */
const EMULSIFIER_PARTS = [
  CompKey.Lecithin,
  CompKey.GumArabic,
  CompKey.MonoAndDiglycerides,
  CompKey.DistilledMonoglycerides,
  CompKey.Polysorbate80,
] as const;

/**
 * The figures a row's details show per 100 g of its ingredient, by its category, in order.
 * The ingredient's page shows the same ones.
 */
export const ROW_DETAIL_KEYS: Record<Category, readonly RowDetailEntry[]> = {
  [Category.Dairy]: [
    CompKey.TotalFats,
    CompKey.MSNF,
    CompKey.TotalProteins,
    CompKey.TotalSugars,
    CompKey.TotalPAC,
  ],
  [Category.Sweetener]: [
    CompKey.TotalSolids,
    {
      parts: [
        CompKey.TotalSugars,
        CompKey.TotalPolyols,
        CompKey.TotalArtificial,
        CompKey.TotalFiber,
      ],
    },
    CompKey.POD,
    CompKey.TotalPAC,
  ],
  [Category.Fruit]: [
    CompKey.TotalSolids,
    CompKey.TotalSugars,
    CompKey.TotalFiber,
    CompKey.POD,
    CompKey.TotalPAC,
  ],
  [Category.Chocolate]: [
    CompKey.CocoaButter,
    CompKey.CocoaSNF,
    CompKey.MilkSolids,
    CompKey.TotalSugars,
    CompKey.HF,
  ],
  [Category.Nut]: [
    CompKey.NutFat,
    CompKey.NutSNF,
    CompKey.TotalFats,
    CompKey.TotalSugars,
    CompKey.HF,
  ],
  [Category.Egg]: [
    CompKey.EggSolids,
    CompKey.EggFat,
    CompKey.EggProteins,
    CompKey.YolkSolids,
    CompKey.TotalEmulsifiers,
  ],
  [Category.Alcohol]: [
    CompKey.ABV,
    CompKey.Alcohol,
    CompKey.TotalSugars,
    CompKey.TotalSolids,
    CompKey.TotalPAC,
  ],
  [Category.Stabilizer]: [
    CompKey.TotalStabilizers,
    { parts: STABILIZER_PARTS },
    { parts: MADE_OF_PARTS },
  ],
  [Category.Emulsifier]: [CompKey.TotalEmulsifiers, { parts: EMULSIFIER_PARTS }, CompKey.TotalFats],
  [Category.Flavouring]: [
    CompKey.TotalSolids,
    CompKey.TotalFats,
    CompKey.TotalSugars,
    CompKey.Alcohol,
    CompKey.TotalPAC,
  ],
  [Category.Miscellaneous]: [
    CompKey.TotalSolids,
    CompKey.TotalFats,
    CompKey.SaturatedFat,
    CompKey.Salt,
    CompKey.TotalPAC,
  ],
};

/**
 * The keys a row's details show for an ingredient of `category`, reading its figures with `get`:
 * each group's parts that it has, largest first, as many as fit beside the fixed keys, an earlier
 * group's taking the room it needs first
 */
export function rowDetailKeys(category: Category, get: (key: CompKey) => number): CompKey[] {
  const entries = ROW_DETAIL_KEYS[category];
  const fixed = entries.filter((entry) => typeof entry !== "object").length;
  let room = ROW_DETAIL_MAX_FIGURES - fixed;

  return entries.flatMap((entry) => {
    if (typeof entry !== "object") return [entry];
    const parts = entry.parts
      .map((key) => ({ key, value: get(key) }))
      .filter(({ value }) => value > 0)
      .sort((a, b) => b.value - a.value)
      .slice(0, Math.max(0, room))
      .map(({ key }) => key);
    room -= parts.length;
    return parts;
  });
}
