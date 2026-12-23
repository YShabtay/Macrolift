import { describe, expect, it } from 'vitest';
import type { WorkoutPlan, WorkoutScheduleEntry } from '../types/fitness';
import { FIXED_WEEK_HORIZON_WEEKS, applyFixedWeek, fillFixedWeek, sanitizeFixedWeek } from './scheduleHelpers';

// 2026-12-23 is a Wednesday; its week starts on Sunday 12-20.
const TODAY = '2026-12-23';
const plan = (ids: string[]) => ({ days: ids.map((id) => ({ id, exercises: [] })) }) as unknown as WorkoutPlan;
const FBW = plan(['A', 'B', 'C']);
const on = (schedule: WorkoutScheduleEntry[], date: string) => schedule.find((s) => s.date === date)?.dayId;
const week = (schedule: WorkoutScheduleEntry[], dates: string[]) => dates.map((d) => on(schedule, d));
const NEXT_WEEK = ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'];

describe('fixed weekly schedule', () => {
  it('writes workouts on the chosen weekdays and rest on the others, the same every week', () => {
    const s = fillFixedWeek(FBW, [], [0, 1, 2], TODAY);
    expect(week(s, NEXT_WEEK)).toEqual(['A', 'B', 'C', 'rest', 'rest', 'rest', 'rest']);
    expect(on(s, '2027-03-07')).toBe('A');
    expect(on(s, '2027-03-09')).toBe('C');
  });

  it('starts from today and reaches the horizon', () => {
    const s = fillFixedWeek(FBW, [], [0, 1, 2], TODAY);
    expect(s[0].date).toBe(TODAY);
    expect(s).toHaveLength(FIXED_WEEK_HORIZON_WEEKS * 7 - 3); // less Sunday to Tuesday of this week
    expect(s.every((e) => e.fixed)).toBe(true);
  });

  it('keeps rotating the workouts when the number of days differs, so none is left out', () => {
    const s = fillFixedWeek(FBW, [], [0, 3], '2026-12-27');
    const trained = s.filter((e) => e.dayId !== 'rest').slice(0, 6).map((e) => e.dayId);
    expect(new Set(trained.slice(0, 3))).toEqual(new Set(['A', 'B', 'C']));
    expect(trained.slice(3)).toEqual(trained.slice(0, 3));
  });

  it('leaves dates that already have an entry or were trained, and returns the same list when nothing is missing', () => {
    const manual = { date: '2026-12-28', dayId: 'rest' };
    const s = fillFixedWeek(FBW, [manual], [0, 1, 2], TODAY, ['2026-12-29']);
    expect(on(s, '2026-12-28')).toBe('rest');
    expect(on(s, '2026-12-29')).toBeUndefined();
    expect(fillFixedWeek(FBW, s, [0, 1, 2], TODAY, ['2026-12-29'])).toBe(s);
  });

  it('takes over from today when chosen, keeping the past, trained days and custom activities', () => {
    const before: WorkoutScheduleEntry[] = [
      { date: '2026-12-21', dayId: 'C' },
      { date: '2026-12-24', dayId: 'A' },
      { date: '2026-12-28', dayId: 'custom', customLabel: 'ריצה' },
      { date: '2026-12-30', dayId: 'B' },
    ];
    const s = applyFixedWeek(FBW, before, [0, 1, 2], TODAY, ['2026-12-30']);
    expect(on(s, '2026-12-21')).toBe('C');
    expect(on(s, '2026-12-24')).toBe('rest');
    expect(on(s, '2026-12-28')).toBe('custom');
    expect(on(s, '2026-12-30')).toBe('B');
  });

  it('removes only what it wrote when turned off', () => {
    const filled = applyFixedWeek(FBW, [{ date: '2026-12-01', dayId: 'A', fixed: true }], [0, 1, 2], TODAY);
    const withManual = [...filled.filter((e) => e.date !== '2026-12-28'), { date: '2026-12-28', dayId: 'B' }];
    expect(applyFixedWeek(FBW, withManual, null, TODAY)).toEqual([
      { date: '2026-12-01', dayId: 'A', fixed: true },
      { date: '2026-12-28', dayId: 'B' },
    ]);
  });

  it('accepts only real weekdays when reading saved data', () => {
    expect(sanitizeFixedWeek([2, 0, 2, 9, -1, '1'])).toEqual([0, 2]);
    expect(sanitizeFixedWeek([])).toBeUndefined();
    expect(sanitizeFixedWeek('x')).toBeUndefined();
  });
});
