/** The largest values one logged food may hold: far above any real meal, low enough to stop a slipped finger from wrecking a week's totals. */
export const MAX_ENTRY_CALORIES = 10_000;
export const MAX_ENTRY_MACRO_G = 1_000;
export const MAX_ENTRY_GRAMS = 5_000;

export interface EntryValues {
  calories: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
  weightGrams?: number;
}

/** A message for the first value that can't be saved, or null when all of them can. */
export function getEntryError({ calories, proteinG, fatG, carbsG, weightGrams }: EntryValues): string | null {
  const fmt = (n: number) => n.toLocaleString('he-IL');
  const outside = (value: number, max: number) => !Number.isFinite(value) || value < 0 || value > max;
  if (outside(calories, MAX_ENTRY_CALORIES)) return `קלוריות: מספר בין 0 ל-${fmt(MAX_ENTRY_CALORIES)}`;
  const macros = [
    ['חלבון', proteinG],
    ['שומן', fatG],
    ['פחמימה', carbsG],
  ] as const;
  for (const [label, value] of macros) if (outside(value, MAX_ENTRY_MACRO_G)) return `${label}: מספר בין 0 ל-${fmt(MAX_ENTRY_MACRO_G)} גרם`;
  if (weightGrams !== undefined && outside(weightGrams, MAX_ENTRY_GRAMS)) return `משקל: מספר בין 0 ל-${fmt(MAX_ENTRY_GRAMS)} גרם`;
  return null;
}
