import type { FoodEntry } from '../types/fitness';

export interface ScaledNutrition {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * The values a logged food has at another weight: the entry's own values scaled by the ratio of the weights (calories whole, macros to one decimal).
 * Null when it cannot be known: the entry has no weight to compare against, or the new weight is not a positive number.
 */
export function scaleEntryToWeight(entry: Pick<FoodEntry, 'weightGrams' | 'calories' | 'proteinG' | 'carbsG' | 'fatG'>, newWeightGrams: number): ScaledNutrition | null {
  const original = entry.weightGrams;
  if (original === undefined || !(original > 0) || !Number.isFinite(newWeightGrams) || !(newWeightGrams > 0)) return null;
  const ratio = newWeightGrams / original;
  return {
    calories: Math.round(entry.calories * ratio),
    proteinG: round1(entry.proteinG * ratio),
    carbsG: round1(entry.carbsG * ratio),
    fatG: round1(entry.fatG * ratio),
  };
}
