import { describe, expect, it } from 'vitest';
import { getMacroMismatch, getQuantityError, gramsFromQuantity, parseStrictNumber } from './entryInput';

describe('typed food and set numbers', () => {
  it('rejects a minus and letters instead of dropping them', () => {
    expect(parseStrictNumber('-50')).toBeNaN();
    expect(parseStrictNumber('abc')).toBeNaN();
    expect(parseStrictNumber('')).toBe(0);
    expect(parseStrictNumber('12.5')).toBe(12.5);
  });

  it('checks the amount text', () => {
    expect(getQuantityError('-100')).not.toBeNull();
    expect(getQuantityError('abc')).not.toBeNull();
    for (const ok of ['', '150 גרם', 'חצי', '2 כפות', '1 cup']) expect(getQuantityError(ok)).toBeNull();
  });

  it('reads a weight from the amount', () => {
    expect(gramsFromQuantity('100')).toBe(100);
    expect(gramsFromQuantity('150 ג׳')).toBe(150);
    expect(gramsFromQuantity('2')).toBeUndefined();
    expect(gramsFromQuantity('2 כפות')).toBeUndefined();
  });

  it('warns only when the macros clearly exceed the calories', () => {
    expect(getMacroMismatch(100, 90, 90, 90)).toContain('1,530');
    expect(getMacroMismatch(500, 30, 20, 50)).toBeNull();
    expect(getMacroMismatch(200, 0, 0, 0)).toBeNull();
  });
});
