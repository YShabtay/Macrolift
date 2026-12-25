import type { AppState, FoodEntry, NutritionPlan, StepLog, WeeklyBalanceAdjustment } from '../types/fitness';
import { getStepsForDate } from './stepsCalculations';
import { getActiveAdjustment, getDailyTargets } from './weeklyBalance';
import { sumTotals } from './nutritionLog';
import { addDaysIso } from './dateMath';
import { daysBetween, getWeekEnd, getWeekStart } from './weightCalculations';

export type StepGoalMode = 'weekly' | 'daily';
export type StepMode = 'balance_steps' | 'add_calories';

/** Calories burned per step for a 70 kg person; scaled by body weight. */
export const KCAL_PER_STEP_AT_70KG = 0.04;

export function getStepMode(state: Pick<AppState, 'stepMode'>): StepMode {
  return state.stepMode ?? 'balance_steps';
}

/** The extra steps in the week's total that a calorie rebalance asked for (boost per day x the days it covers); 0 when there is none or it is another week's. */
export function getStepBoostExtraSteps(adjustment: WeeklyBalanceAdjustment | undefined, date: string): number {
  const stepsBoost = getActiveAdjustment(adjustment, date)?.steps;
  if (!stepsBoost) return 0;
  const boostDays = Math.max(stepsBoost.days ?? daysBetween(stepsBoost.fromDate, stepsBoost.toDate ?? getWeekEnd(stepsBoost.fromDate)) + 1, 1);
  return stepsBoost.boost * boostDays;
}

export interface WeeklyStepsPlan {
  weekStart: string;
  /** The goal per day, as set. */
  targetDailySteps: number;
  /** The week's total goal: 7 x the daily goal, plus any extra walking a calorie rebalance asked for. */
  weeklyTarget: number;
  /** Days of the week before the viewed day (0 on Sunday). */
  daysBefore: number;
  /** Days left in the week counting the viewed day itself, through Saturday (7 on Sunday, 1 on Saturday). Never below 1. */
  daysRemaining: number;
  /** Steps entered from Sunday through the day before the viewed day. */
  walkedBeforeToday: number;
  /** Average steps over the earlier days that have an entry; null when none has. */
  averageBefore: number | null;
  /** Steps walked on the viewed day so far. */
  stepsOnDay: number;
  /** Earlier days of the week with no entry: each is taken to have walked the daily goal. */
  unloggedDays: number;
  /** What the week still needs, counted from the start of the viewed day (0 once the week's target is reached). */
  stepsNeeded: number;
  /** What the viewed day and each day after it needs to walk to finish on the weekly goal. Walking above the average before lowers it, a short day raises it. */
  targetForTodayAndRemaining: number;
  /** What is still left of that target today (0 once reached); updates as the day's steps are entered. */
  leftToday: number;
}

/**
 * The weekly step plan, Sunday to Saturday. The user sets a daily goal (4,500 -> 31,500 for the week). What was walked on the days BEFORE the viewed day
 * is taken off the week's total and the rest is shared over the viewed day and the days after it, so walking above the average so far lowers the goal,
 * and a short day raises it. The viewed day counts as a day still to walk until it is over, so on a morning with nothing entered yet the number is a
 * sensible daily target, and it stays the same while the day's steps are entered (what is left of it is `leftToday`). An earlier day with no entry counts as
 * the daily goal: a day that was not logged (or came before the user joined) is not a day not walked, and must not pile onto the days that are left. Computed live from the history, so editing an earlier day updates it at once. `extraSteps` is walking a calorie rebalance asked for, added to the
 * week's total.
 */
export function getWeeklyStepsPlan(targetDailySteps: number, stepLogs: StepLog[], date: string, extraSteps = 0): WeeklyStepsPlan {
  const weekStart = getWeekStart(date);
  const daysBefore = daysBetween(weekStart, date);
  const daysRemaining = Math.max(7 - daysBefore, 1);
  const weeklyTarget = targetDailySteps * 7 + extraSteps;

  const earlier = stepLogs.filter((s) => s.date >= weekStart && s.date < date);
  const walkedBeforeToday = earlier.reduce((sum, s) => sum + s.steps, 0);
  const loggedDays = new Set(earlier.map((s) => s.date)).size;
  const unloggedDays = Math.max(0, daysBefore - loggedDays);
  const stepsOnDay = getStepsForDate(stepLogs, date);
  const stepsNeeded = Math.max(0, weeklyTarget - walkedBeforeToday - unloggedDays * targetDailySteps);
  const targetForTodayAndRemaining = Math.round(stepsNeeded / daysRemaining);

  return {
    weekStart,
    targetDailySteps,
    weeklyTarget,
    daysBefore,
    daysRemaining,
    walkedBeforeToday,
    averageBefore: loggedDays > 0 ? Math.round(walkedBeforeToday / loggedDays) : null,
    unloggedDays,
    stepsOnDay,
    stepsNeeded,
    targetForTodayAndRemaining,
    leftToday: Math.max(0, targetForTodayAndRemaining - stepsOnDay),
  };
}

/** Calories to add to a day's budget for the steps walked above the daily goal (0 when at or under it). Used in the 'add_calories' mode. */
export function stepBonusKcal(steps: number, targetDailySteps: number, weightKg: number): number {
  const surplus = steps - targetDailySteps;
  return surplus > 0 ? Math.round(surplus * (weightKg / 70) * KCAL_PER_STEP_AT_70KG) : 0;
}

/** Calories for a number of steps, scaled to body weight. */
export function stepsToKcal(steps: number, weightKg: number): number {
  return steps > 0 ? Math.round(steps * (weightKg / 70) * KCAL_PER_STEP_AT_70KG) : 0;
}

/** The choice a user made, for one week, about steps walked beyond the week's total: 'kcal' = they become calories, 'keep' = they stay as steps only. */
export type StepSurplusChoice = 'kcal' | 'keep';
export type StepSurplusChoices = Record<string, StepSurplusChoice>;

/** How many weeks of surplus choices are kept. */
const SURPLUS_CHOICE_WEEKS = 8;

/** Keeps only valid week -> choice pairs (the most recent weeks); null when nothing usable is left. */
export function sanitizeStepSurplus(raw: unknown): StepSurplusChoices | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const entries = Object.entries(raw as Record<string, unknown>)
    .filter((e): e is [string, StepSurplusChoice] => /^\d{4}-\d{2}-\d{2}$/.test(e[0]) && (e[1] === 'kcal' || e[1] === 'keep'))
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-SURPLUS_CHOICE_WEEKS);
  return entries.length > 0 ? Object.fromEntries(entries) : null;
}

export interface WeekStepSurplus {
  /** The week's step total: 7 x the daily goal, plus any extra walking a calorie rebalance asked for. */
  weeklyTarget: number;
  /** Steps walked from Sunday through the viewed day. */
  walked: number;
  /** Steps beyond the week's total (0 while the total is not reached). */
  surplusSteps: number;
  surplusKcal: number;
}

/** How far past the week's step total the user is, counting Sunday through `date`. Meaningful only in the 'balance_steps' mode, where the total is the goal. */
export function getWeekStepSurplus(params: { stepLogs: StepLog[]; targetDailySteps: number; weightKg: number; date: string; extraSteps?: number }): WeekStepSurplus {
  const { stepLogs, targetDailySteps, weightKg, date, extraSteps = 0 } = params;
  const weekStart = getWeekStart(date);
  const weeklyTarget = targetDailySteps * 7 + extraSteps;
  const walked = stepLogs.filter((s) => s.date >= weekStart && s.date <= date).reduce((sum, s) => sum + s.steps, 0);
  const assumed = getWeeklyStepsPlan(targetDailySteps, stepLogs, date).unloggedDays * targetDailySteps;
  const surplusSteps = Math.max(0, walked + assumed - weeklyTarget);
  return { weeklyTarget, walked, surplusSteps, surplusKcal: stepsToKcal(surplusSteps, weightKg) };
}

/**
 * Calories a finished day's steps add (above the goal) or take away (below it), for a day that has a step entry. The calorie target assumes the goal is
 * walked every day, so a short day really burned less and is netted against the days that went over before anything becomes food. Days with no entry
 * are not counted: a day that was simply not logged is not a day not walked.
 */
export function stepNetKcal(steps: number, hasEntry: boolean, targetDailySteps: number, weightKg: number): number {
  if (!hasEntry) return 0;
  const diff = steps - targetDailySteps;
  return diff >= 0 ? stepBonusKcal(steps, targetDailySteps, weightKg) : -Math.round(-diff * (weightKg / 70) * KCAL_PER_STEP_AT_70KG);
}

export interface StepCalorieBank {
  /** What to add to each day's target (date -> kcal): the part of the bank that day actually ate, and for today what is left of it after the overshoot is paid. */
  allowance: Record<string, number>;
  /** What came into today from earlier days of the week, unspent, after the days that fell short are taken off (can be negative). */
  carriedIntoToday: number;
  /** Calories earned from today's steps so far. */
  bonusToday: number;
  /** Everything the steps hold for today: what is carried in plus what today's steps earned (never below 0). */
  availableToday: number;
  /** Of that, what went to cancel the week's calorie overshoot so far (it is not added to today's target). */
  appliedToday: number;
  /** The same over the whole week so far, today included. */
  appliedWeek: number;
}

/**
 * The week's calorie bank in the 'add_calories' mode. Each day's steps above the goal earn calories; calories not used are not lost at midnight,
 * they carry to the next days of the same week (or the week ends on Sunday). A day that fell short of the goal takes calories off the bank first (down to a
 * debt that later days must cover), so only the net walking counts. Today's own steps only add: the day is not over, so a low count so far is not a shortfall yet.
 *
 * What the spare calories do, in this order, on each day:
 * 1. They cancel what the week is over by so far (the days before, eaten against their base target; days under it offset days over it). Only a week that is
 *    over has something to cancel.
 * 2. What is left covers what that day ate above its own base target.
 * 3. What is still left carries to the next day (for today: it is added to today's target, as room to eat).
 * The base target of a day is its target without any step calories, so a lowered target from a rebalance still applies. A past day's allowance is what it
 * spent in step 2, so eaten minus target stays honest and the same calories are never in two days' targets.
 */
export function getStepCalorieBank(params: {
  baseAdjustment: WeeklyBalanceAdjustment | undefined;
  plan: NutritionPlan;
  stepLogs: StepLog[];
  foodLog: FoodEntry[];
  targetDailySteps: number;
  weightKg: number;
  today: string;
  /** What the earlier weeks left on the balance (positive = not eaten): it is part of what the week is over or under by, so steps only cancel what is left over it. */
  carryInKcal?: number;
  /**
   * Set when only the steps beyond the week's total become calories (the 'balance_steps' mode, after the user chose to turn the surplus into calories):
   * a day earns the part of its steps that went past this total, and a short day takes nothing off the bank. Without it, the goal is measured per day.
   */
  weeklyTargetSteps?: number;
}): StepCalorieBank {
  const { baseAdjustment, plan, stepLogs, foodLog, targetDailySteps, weightKg, today, carryInKcal = 0, weeklyTargetSteps } = params;
  const weekStart = getWeekStart(today);
  const allowance: Record<string, number> = {};
  let bank = 0;
  let appliedWeek = 0;
  // What the week is over by after the days so far: each logged day's eaten minus its base target and the step calories it used, less what was cancelled.
  let weekOver = -carryInKcal;
  let walkedSoFar = 0;

  for (let i = 0; i <= daysBetween(weekStart, today); i++) {
    const day = addDaysIso(weekStart, i);
    const daySteps = getStepsForDate(stepLogs, day);
    const isToday = day === today;
    let bonus: number;
    if (weeklyTargetSteps !== undefined) {
      const surplusBefore = Math.max(0, walkedSoFar - weeklyTargetSteps);
      // As in the weekly plan, an earlier day with no entry is taken to have walked the goal.
      walkedSoFar += isToday || stepLogs.some((l) => l.date === day) ? daySteps : targetDailySteps;
      bonus = stepsToKcal(Math.max(0, walkedSoFar - weeklyTargetSteps) - surplusBefore, weightKg);
    } else {
      bonus = isToday ? stepBonusKcal(daySteps, targetDailySteps, weightKg) : stepNetKcal(daySteps, stepLogs.some((l) => l.date === day), targetDailySteps, weightKg);
    }
    const available = Math.max(bank + bonus, 0);
    const applied = Math.min(available, Math.max(0, Math.round(weekOver)));
    const pool = available - applied;
    appliedWeek += applied;
    if (isToday) {
      if (pool > 0) allowance[day] = pool;
      return { allowance, carriedIntoToday: bank, bonusToday: bonus, availableToday: available, appliedToday: applied, appliedWeek };
    }
    const base = getDailyTargets(plan, baseAdjustment, day).calories;
    const entries = foodLog.filter((f) => f.date === day);
    const eaten = sumTotals(entries).calories;
    const used = Math.min(pool, Math.max(0, Math.round(eaten - base)));
    if (used > 0) allowance[day] = used;
    // A debt left by the bank (it was negative) stays a debt for later days.
    bank = bank + bonus - applied - used;
    weekOver = weekOver - applied + (entries.length > 0 ? eaten - base - used : 0);
  }
  return { allowance, carriedIntoToday: bank, bonusToday: 0, availableToday: 0, appliedToday: 0, appliedWeek };
}

/**
 * What the days of this week before today owe the step bank: a day that ended below the step goal took calories off it, and while the bank is below zero the
 * steps of the coming days pay that off first. Shown as a debt; the bank itself is never shown below 0.
 */
export function getStepBankDebtKcal(params: Parameters<typeof getStepCalorieBank>[0]): number {
  const bank = getStepCalorieBank(params);
  return Math.max(0, Math.round(-(bank.carriedIntoToday + bank.bonusToday)));
}

/**
 * The adjustment every calorie screen should read for the current week, with the step mode applied.
 * - 'add_calories': the calorie bank above (each day's steps above the goal become calories on the target, unspent calories carrying to the next days of
 *   the week), and a "walk more" rebalance is dropped: the goal for the coming days does not change in this mode.
 * - 'balance_steps': the calorie budget is untouched by steps.
 * Nothing is stored: it is derived from the step and food history on every read, so editing a day changes the numbers at once.
 */
export function withStepMode(
  adjustment: WeeklyBalanceAdjustment | undefined,
  params: { mode: StepMode; stepLogs: StepLog[]; foodLog: FoodEntry[]; plan: NutritionPlan; targetDailySteps: number; weightKg: number; today: string; carryInKcal?: number; stepSurplus?: StepSurplusChoices },
): WeeklyBalanceAdjustment | undefined {
  const { mode, today } = params;
  const carryInKcal = Math.round(params.carryInKcal ?? 0);
  const weekStart = getWeekStart(today);
  const current = getActiveAdjustment(adjustment, today);
  // Whatever step allowance (or carry-over) was saved by an older version is never trusted: the only ones are those derived below.
  const { stepAllowance: _saved, stepAppliedToOvershoot: _savedApplied, carryInKcal: _savedCarry, ...kept } = current ?? { weekStart };
  const withCarry = <T extends object>(a: T): T & { carryInKcal?: number } => (carryInKcal !== 0 ? { ...a, carryInKcal } : a);
  // In the 'balance_steps' mode the user can turn the steps beyond the week's total into calories, for that week only.
  const surplusToKcal = mode === 'balance_steps' && params.stepSurplus?.[weekStart] === 'kcal';
  if (mode === 'balance_steps' && !surplusToKcal) return current || carryInKcal !== 0 ? withCarry(kept) : undefined;

  const { steps: _walkMore, ...withoutWalkMore } = kept;
  // The surplus is counted past the week's total, which includes the extra walking a rebalance asked for, so that walking is kept in this case.
  const baseAdjustment = surplusToKcal ? kept : withoutWalkMore;
  const weeklyTargetSteps = surplusToKcal ? params.targetDailySteps * 7 + getStepBoostExtraSteps(current, today) : undefined;
  const { allowance, appliedWeek } = getStepCalorieBank({ baseAdjustment, plan: params.plan, stepLogs: params.stepLogs, foodLog: params.foodLog, targetDailySteps: params.targetDailySteps, weightKg: params.weightKg, today, carryInKcal, weeklyTargetSteps });
  const hasBonus = Object.keys(allowance).length > 0;
  return hasBonus || appliedWeek > 0 || current || carryInKcal !== 0
    ? withCarry({ ...baseAdjustment, ...(hasBonus ? { stepAllowance: allowance } : {}), ...(appliedWeek > 0 ? { stepAppliedToOvershoot: appliedWeek } : {}) })
    : undefined;
}
