import { describe, expect, it } from 'vitest';
import type { FoodEntry } from '../types/fitness';
import { addDaysIso } from './dateMath';
import { CARRY_KEY, buildWeekLedger, getLedgerDayStatus } from './weekLedger';

const meal = (date: string, calories: number): FoodEntry => ({ id: `${date}-${calories}`, date, meal: 'lunch', name: 'x', quantity: '', calories, proteinG: 0, fatG: 0, carbsG: 0 });
const SUN = '2026-12-13';
const day = (i: number) => addDaysIso(SUN, i);
const ledger = (kcalPerDay: (number | null)[], opts: { carryInKcal?: number; through?: string; closed?: (d: string) => boolean } = {}) =>
  buildWeekLedger({
    weekStart: SUN,
    throughDate: opts.through ?? day(kcalPerDay.length - 1),
    foodLog: kcalPerDay.flatMap((k, i) => (k === null ? [] : [meal(day(i), k)])),
    targetOf: () => 2700,
    isClosed: opts.closed ?? (() => true),
    carryInKcal: opts.carryInKcal,
  });

describe('buildWeekLedger', () => {
  it('a day under its target stays open (blue) until a later day over uses its calories, then it is settled', () => {
    const alone = ledger([2700, 2400]);
    expect(alone.days[day(1)].outstandingKcal).toBe(-300);
    expect(getLedgerDayStatus(alone.days[day(1)])).toBe('under');
    // The next day goes 300 over: it spends exactly those 300.
    const next = ledger([2700, 2400, 3000]);
    expect(next.days[day(1)].outstandingKcal).toBe(0);
    expect(getLedgerDayStatus(next.days[day(1)])).toBe('on-target');
    expect(next.days[day(1)].settledWith).toEqual([{ with: day(2), kcal: 300 }]);
    expect(next.days[day(2)].outstandingKcal).toBe(0);
    expect(next.days[day(2)].settledWith).toEqual([{ with: day(1), kcal: 300 }]);
  });

  it('a day over that the savings only partly cover keeps the rest open (orange)', () => {
    const l = ledger([2700, 2400, 3026]); // 300 saved, 326 over: 26 left... under the tolerance, so it is settled
    expect(l.days[day(2)].outstandingKcal).toBe(26);
    expect(getLedgerDayStatus(l.days[day(2)])).toBe('on-target');
    const bigger = ledger([2700, 2400, 3300]); // 600 over: 300 left
    expect(bigger.days[day(2)].outstandingKcal).toBe(300);
    expect(getLedgerDayStatus(bigger.days[day(2)])).toBe('over');
  });

  it('a day under pays the oldest debt first', () => {
    const l = ledger([3000, 3200, 2400]); // two debts of 300 and 500, then 300 saved: the first debt is paid
    expect(l.days[day(0)].outstandingKcal).toBe(0);
    expect(l.days[day(1)].outstandingKcal).toBe(500);
    expect(l.days[day(2)].outstandingKcal).toBe(0);
  });

  it('what the earlier weeks left is the oldest item: a debt is paid by the first savings, a credit covers the first overs', () => {
    const owed = ledger([2400], { carryInKcal: -174 });
    expect(owed.carryOutstandingKcal).toBe(0);
    expect(owed.days[day(0)].settledWith).toEqual([{ with: CARRY_KEY, kcal: 174 }]);
    expect(owed.days[day(0)].outstandingKcal).toBe(-126);
    const credit = ledger([3000], { carryInKcal: 500 });
    expect(credit.days[day(0)].outstandingKcal).toBe(0);
    expect(credit.carryOutstandingKcal).toBe(-200);
  });

  it('the balance is eaten minus target over the days logged, with the carry counted in', () => {
    const l = ledger([2769 - 69, 2821, 2701, 2412, 2980, 2545, 2805], { carryInKcal: -174 });
    const direct = [2700, 2821, 2701, 2412, 2980, 2545, 2805].reduce((s, k) => s + (k - 2700), 0) + 174;
    expect(l.balanceKcal).toBe(direct);
  });

  it('a forgotten meal added later changes the settlement', () => {
    const without = ledger([2400, 3000]);
    const withMeal = ledger([2700, 3000]); // the day was really on target: nothing to cover the next day's 300 over
    expect(withMeal.days[day(0)].outstandingKcal).toBe(0);
    expect(without.days[day(0)].outstandingKcal).toBe(0); // its 300 saved calories were used by the next day
    expect(without.days[day(1)].outstandingKcal).toBe(0);
    expect(withMeal.days[day(1)].outstandingKcal).toBe(300);
  });

  it('a day still open counts only what it went over, its unspent target is not saved yet', () => {
    const l = ledger([2700, 1000], { closed: (d) => d !== day(1) });
    expect(l.days[day(1)].devKcal).toBe(0);
    expect(l.balanceKcal).toBe(0);
  });

  it('skips days with nothing logged', () => {
    const l = ledger([2400, null, 3000]);
    expect(l.days[day(1)]).toBeUndefined();
    expect(l.days[day(0)].outstandingKcal).toBe(0);
    expect(getLedgerDayStatus(undefined)).toBe('none');
  });
});
