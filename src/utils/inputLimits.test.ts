import { describe, expect, it } from 'vitest';
import { parseBulkWeightInput } from './bulkWeightParser';
import { parseBackupFile } from './backupValidation';
import { getEntryError } from './foodLimits';
import { hasSampleDetails } from './localProfiles';
import { parseWeightInput } from './weightInput';
import type { UserProfile } from '../types/fitness';

describe('one weigh-in range everywhere: 20 to 400 kg', () => {
  it('accepts the edges and refuses what is outside them', () => {
    expect(parseWeightInput('20')).toBe(20);
    expect(parseWeightInput('400')).toBe(400);
    for (const bad of ['0', '5', '999', '', 'abc']) expect(parseWeightInput(bad)).toBeNull();
  });

  it('holds for pasted lists', () => {
    const { entries, skippedCount } = parseBulkWeightInput('01/10/2026 30\n02/10/2026 999\n03/10/2026 5');
    expect(entries.map((e) => e.weightKg)).toEqual([30]);
    expect(skippedCount).toBe(2);
  });

  it('holds for an imported list of weigh-ins', () => {
    const result = parseBackupFile(JSON.stringify([{ date: '2026-10-01', weightKg: 70 }, { date: '2026-10-02', weightKg: 999 }]));
    expect(result.ok && result.kind === 'weights' && result.entries.map((e) => e.weightKg)).toEqual([70]);
  });
});

describe('a logged food stays within reason', () => {
  const ok = { calories: 500, proteinG: 30, fatG: 10, carbsG: 60 };

  it('lets a normal meal, and water, through', () => {
    expect(getEntryError(ok)).toBeNull();
    expect(getEntryError({ calories: 0, proteinG: 0, fatG: 0, carbsG: 0 })).toBeNull();
  });

  it('names the value that is too large or not a number', () => {
    expect(getEntryError({ ...ok, calories: 99_999_999 })).toContain('קלוריות');
    expect(getEntryError({ ...ok, proteinG: 5000 })).toContain('חלבון');
    expect(getEntryError({ ...ok, carbsG: -1 })).toContain('פחמימה');
    expect(getEntryError({ ...ok, calories: NaN })).toContain('קלוריות');
    expect(getEntryError({ ...ok, weightGrams: 60_000 })).toContain('משקל');
  });
});

describe('a guest still on the example details', () => {
  const guest = { id: 'g', name: 'אורח', createdAt: '2026-10-01T00:00:00.000Z', isGuest: true, metrics: { gender: 'male', age: 25, heightCm: 175, weightKg: 70 } } as UserProfile;

  it('is told so until the details are changed or saved', () => {
    expect(hasSampleDetails(guest)).toBe(true);
    expect(hasSampleDetails({ ...guest, metrics: { ...guest.metrics, weightKg: 82 } })).toBe(true); // weighing in does not make age and height real
    expect(hasSampleDetails({ ...guest, metrics: { ...guest.metrics, age: 40 } })).toBe(false);
    expect(hasSampleDetails({ ...guest, metrics: { ...guest.metrics, detailsConfirmed: true } })).toBe(false);
    expect(hasSampleDetails({ ...guest, isGuest: false })).toBe(false);
  });
});
