import type { FoodEntry } from '../types/fitness';
import { addDaysIso } from './dateMath';
import { getEntriesForDate, sumTotals } from './nutritionLog';

/** Under this many kcal left, a day counts as settled. */
export const SETTLED_TOLERANCE_KCAL = 30;

/** The source of a debt that came in from an earlier week (it is not a day of this week). */
export const CARRY_KEY = 'carry';

export interface LedgerLink {
  /** The other day (a date), or `CARRY_KEY` for what the earlier weeks left. */
  with: string;
  kcal: number;
}

export interface DayLedger {
  eatenKcal: number;
  targetKcal: number;
  /** What the day counted for: eaten minus target (a day still open counts only what it went over). Positive = over. */
  devKcal: number;
  /** What is still open of it after the later days used it: positive = still over (a debt), negative = still saved (a credit), 0 = settled. */
  outstandingKcal: number;
  /** For an under day: the later days that used its calories. For an over day: the earlier days whose savings covered it. */
  settledWith: LedgerLink[];
}

export interface WeekLedger {
  days: Record<string, DayLedger>;
  /** What the earlier weeks left that is still open (positive = a debt), after this week's days used it. */
  carryOutstandingKcal: number;
  /** Everything still open: what the week is over (positive) or under (negative) by. */
  balanceKcal: number;
}

interface Open {
  key: string;
  kcal: number;
}

/**
 * The week day by day as a ledger, derived from the food log every time (nothing is stored, so adding a forgotten meal to a past day changes it at once).
 * A day under its target holds saved calories, a day over holds a debt, and each later day first uses what the earlier days hold: a day over spends the
 * oldest savings, a day under pays the oldest debt. What is left on a day is what is still open on it; a day with nothing open is settled. The week's balance
 * is the sum of what is open, which is the same number as eaten minus target over the days logged, with what the earlier weeks left counted in.
 * `carryInKcal` is that carry (positive = saved, negative = owed); it is the oldest item. Days with nothing logged are not days of eating nothing, they are skipped.
 */
export function buildWeekLedger(params: {
  weekStart: string;
  /** The last day to count (today for the current week, the last day of an earlier week). */
  throughDate: string;
  foodLog: FoodEntry[];
  targetOf: (date: string) => number;
  /** Whether a day's unspent target counts as saved: days that are over, or marked as done eating. */
  isClosed: (date: string) => boolean;
  carryInKcal?: number;
}): WeekLedger {
  const { weekStart, throughDate, foodLog, targetOf, isClosed, carryInKcal = 0 } = params;
  const days: Record<string, DayLedger> = {};
  const credits: Open[] = [];
  const debts: Open[] = [];
  const links = new Map<string, LedgerLink[]>();
  const link = (key: string, other: string, kcal: number) => {
    const list = links.get(key) ?? [];
    list.push({ with: other, kcal: Math.round(kcal) });
    links.set(key, list);
  };

  if (Math.round(carryInKcal) > 0) credits.push({ key: CARRY_KEY, kcal: Math.round(carryInKcal) });
  else if (Math.round(carryInKcal) < 0) debts.push({ key: CARRY_KEY, kcal: -Math.round(carryInKcal) });

  for (let day = weekStart; day <= throughDate; day = addDaysIso(day, 1)) {
    const entries = getEntriesForDate(foodLog, day);
    if (entries.length === 0) continue;
    const eatenKcal = Math.round(sumTotals(entries).calories);
    const targetKcal = Math.round(targetOf(day));
    const raw = eatenKcal - targetKcal;
    const dev = raw > 0 || isClosed(day) ? raw : 0;
    days[day] = { eatenKcal, targetKcal, devKcal: dev, outstandingKcal: 0, settledWith: [] };

    if (dev > 0) {
      // Over: spend the oldest savings first.
      let left = dev;
      while (left > 0 && credits.length > 0) {
        const c = credits[0];
        const used = Math.min(c.kcal, left);
        c.kcal -= used;
        left -= used;
        link(day, c.key, used);
        if (c.key !== CARRY_KEY) link(c.key, day, used);
        if (c.kcal <= 0) credits.shift();
      }
      if (left > 0) debts.push({ key: day, kcal: left });
    } else if (dev < 0) {
      // Under: pay the oldest debt first.
      let left = -dev;
      while (left > 0 && debts.length > 0) {
        const d = debts[0];
        const used = Math.min(d.kcal, left);
        d.kcal -= used;
        left -= used;
        link(day, d.key, used);
        if (d.key !== CARRY_KEY) link(d.key, day, used);
        if (d.kcal <= 0) debts.shift();
      }
      if (left > 0) credits.push({ key: day, kcal: left });
    }
  }

  for (const [date, ledger] of Object.entries(days)) {
    ledger.settledWith = links.get(date) ?? [];
    const debt = debts.find((d) => d.key === date)?.kcal ?? 0;
    const credit = credits.find((c) => c.key === date)?.kcal ?? 0;
    ledger.outstandingKcal = Math.round(debt - credit);
  }
  const carryDebt = debts.find((d) => d.key === CARRY_KEY)?.kcal ?? 0;
  const carryCredit = credits.find((c) => c.key === CARRY_KEY)?.kcal ?? 0;
  const balanceKcal = Math.round(debts.reduce((s, d) => s + d.kcal, 0) - credits.reduce((s, c) => s + c.kcal, 0));
  return { days, carryOutstandingKcal: Math.round(carryDebt - carryCredit), balanceKcal };
}

/** The dot colour of a day: green when nothing is open on it any more (or it was on target), orange while it still holds a debt, blue while it still holds savings. */
export function getLedgerDayStatus(day: DayLedger | undefined): 'on-target' | 'over' | 'under' | 'none' {
  if (!day) return 'none';
  if (day.outstandingKcal > SETTLED_TOLERANCE_KCAL) return 'over';
  if (day.outstandingKcal < -SETTLED_TOLERANCE_KCAL) return 'under';
  return 'on-target';
}
