import { describe, expect, it } from 'vitest';
import { scaleEntryToWeight } from './entryScaling';

const pasta = { weightGrams: 150, calories: 525, proteinG: 18.5, carbsG: 105, fatG: 3 };

describe('scaleEntryToWeight', () => {
  it('scales the values by the ratio of the weights (150 g -> 120 g)', () => {
    expect(scaleEntryToWeight(pasta, 120)).toEqual({ calories: 420, proteinG: 14.8, carbsG: 84, fatG: 2.4 });
  });

  it('gives the original values back at the original weight', () => {
    expect(scaleEntryToWeight(pasta, 150)).toEqual({ calories: 525, proteinG: 18.5, carbsG: 105, fatG: 3 });
  });

  it('is null when there is nothing to compare against or the new weight is not usable', () => {
    expect(scaleEntryToWeight({ ...pasta, weightGrams: undefined }, 120)).toBeNull();
    expect(scaleEntryToWeight({ ...pasta, weightGrams: 0 }, 120)).toBeNull();
    expect(scaleEntryToWeight(pasta, 0)).toBeNull();
    expect(scaleEntryToWeight(pasta, Number.NaN)).toBeNull();
  });
});
