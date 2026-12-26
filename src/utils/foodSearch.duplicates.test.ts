import { describe, expect, it } from 'vitest';
import { COMMON_FOODS } from '../data/commonFoods';
import { searchFoods } from './foodSearch';

describe('one food, one line', () => {
  it('hides an AI copy of a built-in food', () => {
    const pizza = COMMON_FOODS.find((f) => f.name === 'פיצה')!;
    const results = searchFoods('פיצה', [{ ...pizza, id: 'ai-pizza', fromAI: true }, ...COMMON_FOODS]);
    expect(results.filter((f) => f.name === 'פיצה').map((f) => f.id)).toEqual(['pizza']);
  });
});
