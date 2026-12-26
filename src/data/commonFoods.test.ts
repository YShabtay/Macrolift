import { describe, expect, it } from 'vitest';
import { COMMON_FOODS } from './commonFoods';
import { searchFoods } from '../utils/foodSearch';

describe('the offline food list', () => {
  it('finds everyday words, also in the plural', () => {
    for (const query of ['סושי', 'פיצה', 'ביצים', 'ביצה', 'תפוחים', 'עגבניות', 'המבורגר']) expect(searchFoods(query, COMMON_FOODS).length, query).toBeGreaterThan(0);
  });

  it('has unique ids and calories that fit the macros', () => {
    expect(new Set(COMMON_FOODS.map((f) => f.id)).size).toBe(COMMON_FOODS.length);
    for (const f of COMMON_FOODS) {
      // Alcohol carries energy outside the macros.
      if (f.id === 'beer' || f.id === 'wine') continue;
      const fromMacros = 4 * f.protein + 4 * f.carbs + 9 * f.fat;
      expect(Math.abs(fromMacros - f.calories), f.name).toBeLessThanOrEqual(Math.max(f.calories * 0.3, 20));
    }
  });
});
