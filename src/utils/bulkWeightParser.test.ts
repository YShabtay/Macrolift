import { describe, expect, it } from 'vitest';
import { parseBulkWeightInput } from './bulkWeightParser';

const read = (text: string) => parseBulkWeightInput(text).entries;

describe('pasted weigh-ins', () => {
  it('keeps the decimals written with a comma', () => {
    expect(read('15/12/2025 84,3')).toEqual([{ date: '2025-12-15', weightKg: 84.3 }]);
    expect(read('15/12/2025,84,3')).toEqual([{ date: '2025-12-15', weightKg: 84.3 }]);
  });

  it('still reads a comma between the date and the weight', () => {
    expect(read('15/12/2025,84')).toEqual([{ date: '2025-12-15', weightKg: 84 }]);
    expect(read('2025-12-15, 84.3')).toEqual([{ date: '2025-12-15', weightKg: 84.3 }]);
  });

  it('reads dotted dates and two-digit years, with tabs or the weight first', () => {
    expect(read('18.12.25\t84')).toEqual([{ date: '2025-12-18', weightKg: 84 }]);
    expect(read('84,5 18.12.2025')).toEqual([{ date: '2025-12-18', weightKg: 84.5 }]);
  });

  it('says why each line was not taken', () => {
    const { entries, skipped } = parseBulkWeightInput('84.3\n31/02/2025 80\n15/12/2025\n15/12/2025 8');
    expect(entries).toEqual([]);
    expect(skipped.map((s) => s.reason)).toEqual(['לא נמצא תאריך', 'תאריך לא תקין או בעתיד', 'לא נמצא משקל', expect.stringContaining('מחוץ לטווח')]);
  });
});
