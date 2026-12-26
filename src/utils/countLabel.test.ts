import { describe, expect, it } from 'vitest';
import { countLabel } from './countLabel';

describe('countLabel', () => {
  it('uses the singular form for one', () => {
    expect(countLabel(1, 'שקילה אחת', 'שקילות')).toBe('שקילה אחת');
    expect(countLabel(2, 'שקילה אחת', 'שקילות')).toBe('2 שקילות');
    expect(countLabel(0, 'שקילה אחת', 'שקילות')).toBe('0 שקילות');
  });
});
