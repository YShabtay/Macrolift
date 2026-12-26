import type { FoodEntry, MacroGrams, NutritionPlan, StepLog, WeeklyBalanceAdjustment } from '../types/fitness';
import { getStepsForDate } from './stepsCalculations';
import { daysBetween, formatIsoDate, getWeekEnd, getWeekStart, parseIsoDate } from './weightCalculations';
import { sumTotals } from './nutritionLog';
import { planMinimum } from './calculations';
import { getTargetOnDate } from './targetHistory';

/** Rough walking energy cost used to convert calories to steps (~40 kcal per 1,000 steps). */
export const KCAL_PER_1000_STEPS = 40;
/** Moderate walking cadence, used to turn steps into minutes. */
const STEPS_PER_MINUTE = 100;
/** Gentle limits: never trim more than this share of the daily target, never go below BMR or the app's minimum. */
const MAX_REDUCTION_SHARE = 0.2;
/** Sanity limits on extra walking: per day when spread out, and for a single-day catch-up. */
const MAX_STEP_BOOST = 5000;
const MAX_ONE_DAY_STEP_BOOST = 10000;

function addDays(date: string, days: number): string {
  const d = parseIsoDate(date);
  d.setDate(d.getDate() + days);
  return formatIsoDate(d);
}

/** The adjustment, only if it belongs to the week containing `date` - last week's adjustment is simply ignored. */
export function getActiveAdjustment(adjustment: WeeklyBalanceAdjustment | undefined, date: string): WeeklyBalanceAdjustment | undefined {
  return adjustment && adjustment.weekStart === getWeekStart(date) ? adjustment : undefined;
}

export interface DailyTargets {
  calories: number;
  macros: MacroGrams;
  /** How many kcal the temporary rebalance took off this day's base target (0 normally). */
  reductionKcal: number;
  /** How many kcal of the week's extra steps the user chose to add to this day (0 normally). Already included in `calories` and in the carbs. */
  allowanceKcal: number;
}

/** The kcal of extra-step energy the user put on this date (0 when none, or when the saved choice belongs to another week). */
export function getStepAllowanceKcal(adjustment: WeeklyBalanceAdjustment | undefined, date: string): number {
  const kcal = getActiveAdjustment(adjustment, date)?.stepAllowance?.[date];
  return kcal && kcal > 0 ? Math.round(kcal) : 0;
}

/** The calories of `date`'s target the person chose to use against the week's overshoot (0 when none). */
export function getTodayOffsetKcal(adjustment: WeeklyBalanceAdjustment | undefined, date: string): number {
  const offset = getActiveAdjustment(adjustment, date)?.todayOffset;
  return offset && offset.date === date && Number.isFinite(offset.kcal) && offset.kcal > 0 ? Math.round(offset.kcal) : 0;
}

/** What the earlier weeks left on the balance for the week of `date` (positive = calories not eaten, negative = eaten over); 0 when none. */
export function getCarryInKcal(adjustment: WeeklyBalanceAdjustment | undefined, date: string): number {
  const kcal = getActiveAdjustment(adjustment, date)?.carryInKcal;
  return kcal ? Math.round(kcal) : 0;
}

/** The step calories (calorie mode) that went to cancel the week's overshoot rather than becoming room to eat, over the week of `date` (0 when none). */
export function getStepAppliedKcal(adjustment: WeeklyBalanceAdjustment | undefined, date: string): number {
  const kcal = getActiveAdjustment(adjustment, date)?.stepAppliedToOvershoot;
  return kcal && kcal > 0 ? Math.round(kcal) : 0;
}

/** The reductions that really apply on a date: neither a rebalance nor today's offset takes the target under the minimum. */
function getReductions(plan: NutritionPlan, adjustment: WeeklyBalanceAdjustment | undefined, date: string): { taper: number; offset: number } {
  const calorie = getActiveAdjustment(adjustment, date)?.calorie;
  const room = Math.max(0, getTargetOnDate(plan, date) + getStepAllowanceKcal(adjustment, date) - planMinimum(plan));
  const taper = Math.min(calorie && date >= calorie.fromDate ? calorie.reductionKcal : 0, room);
  return { taper, offset: Math.min(getTodayOffsetKcal(adjustment, date), room - taper) };
}

/** The part of today's offset that really came off the target (all the week's sums use this one, so they agree with the target). */
export function getAppliedTodayOffsetKcal(plan: NutritionPlan, adjustment: WeeklyBalanceAdjustment | undefined, date: string): number {
  return getReductions(plan, adjustment, date).offset;
}

/**
 * The calorie/macro target for one date. The base plan unless a rebalance reduction covers that date (same week, on or after its
 * start date); the cut comes out of fat and carbs in proportion to their calories, protein stays put. A step allowance the user put on
 * the date is added on top, all of it to carbs (4 kcal/g), since protein and fat are what usually run over.
 */
export function getDailyTargets(plan: NutritionPlan, adjustment: WeeklyBalanceAdjustment | undefined, date: string): DailyTargets {
  const { taper, offset } = getReductions(plan, adjustment, date);
  const reduction = taper + offset;
  const allowance = getStepAllowanceKcal(adjustment, date);

  // The target the day had: an earlier day keeps the target from before the plan changed (the difference is in carbs, like an allowance).
  const baseCalories = getTargetOnDate(plan, date);
  const baseMacros = baseCalories === plan.targetCalories ? plan.macros : { ...plan.macros, carbsG: Math.max(Math.round(plan.macros.carbsG + (baseCalories - plan.targetCalories) / 4), 0) };
  let calories = baseCalories;
  let macros = baseMacros;
  if (reduction > 0) {
    const fatKcal = baseMacros.fatG * 9;
    const carbKcal = baseMacros.carbsG * 4;
    const flexKcal = fatKcal + carbKcal;
    const fatShare = flexKcal > 0 ? fatKcal / flexKcal : 0.5;
    calories = baseCalories - reduction;
    macros = {
      proteinG: baseMacros.proteinG,
      fatG: Math.max(Math.round(baseMacros.fatG - (reduction * fatShare) / 9), 0),
      carbsG: Math.max(Math.round(baseMacros.carbsG - (reduction * (1 - fatShare)) / 4), 0),
    };
  }
  if (allowance > 0) {
    calories += allowance;
    macros = { ...macros, carbsG: macros.carbsG + Math.round(allowance / 4) };
  }
  return { calories, macros, reductionKcal: Math.max(reduction, 0), allowanceKcal: allowance };
}

export interface StepBoostBreakdown {
  /** True when a step boost covers this date. */
  active: boolean;
  /** Extra steps per day the rebalance asked for (already net of the spare steps walked when it was chosen). */
  gross: number;
  /** Kept for the daily-goal screens; always 0 now that the boost is stored net. */
  credited: number;
  /** What is added to the goal on that day. */
  net: number;
  /** Always false now; kept for the daily-goal screens. */
  creditFromYesterdayOnly: boolean;
}

/**
 * How a temporary step boost applies on `date`. The boost stored is already net: when it was chosen, the spare steps walked that week had been taken
 * off what there was to make up (the rebalance screen works from the overshoot after the net step credit), so nothing is subtracted again here.
 * Subtracting them a second time counted the same steps twice and made the step screens disagree with the calorie ones.
 */
export function getStepBoostBreakdown(
  baseGoal: number,
  adjustment: WeeklyBalanceAdjustment | undefined,
  date: string,
  stepLogs: StepLog[] = [],
): StepBoostBreakdown {
  void baseGoal;
  void stepLogs;
  const none: StepBoostBreakdown = { active: false, gross: 0, credited: 0, net: 0, creditFromYesterdayOnly: false };
  const active = getActiveAdjustment(adjustment, date);
  const steps = active?.steps;
  if (!active || !steps || date < steps.fromDate || (steps.toDate && date > steps.toDate)) return none;
  return { active: true, gross: steps.boost, credited: 0, net: steps.boost, creditFromYesterdayOnly: false };
}

/**
 * Bonus steps a PAST day contributed to an active step boost (the mirror of the credit shown on the boosted day). Null when the day
 * didn't beat its goal, or no boost that starts after it is active this week.
 */
export function getCarriedBonus(
  baseGoal: number,
  adjustment: WeeklyBalanceAdjustment | undefined,
  date: string,
  stepLogs: StepLog[],
): { steps: number; toDate: string } | null {
  const active = getActiveAdjustment(adjustment, date);
  const steps = active?.steps;
  if (!active || !steps || date >= steps.fromDate) return null;
  const bonus = getStepsForDate(stepLogs, date) - baseGoal;
  return bonus > 0 ? { steps: bonus, toDate: steps.fromDate } : null;
}

/** The daily step goal for a date in the fixed-goal mode: the base goal plus the rebalance boost that covers it. */
export function getEffectiveStepGoal(
  baseGoal: number,
  adjustment: WeeklyBalanceAdjustment | undefined,
  date: string,
  stepLogs: StepLog[] = [],
): number {
  return baseGoal + getStepBoostBreakdown(baseGoal, adjustment, date, stepLogs).net;
}

/** What a rebalance already chosen will change tomorrow (shown today, when the adjustment hasn't started yet). */
export function getTomorrowAdjustments(
  plan: NutritionPlan,
  adjustment: WeeklyBalanceAdjustment | undefined,
  baseStepGoal: number,
  today: string,
  stepLogs: StepLog[] = [],
): { calorieReductionKcal: number; stepBoost: number } {
  const tomorrow = addDays(today, 1);
  return {
    calorieReductionKcal: getDailyTargets(plan, adjustment, tomorrow).reductionKcal,
    stepBoost: getStepBoostBreakdown(baseStepGoal, adjustment, tomorrow, stepLogs).net,
  };
}

export interface WeeklyEnergyBalance {
  /** Days from Sunday through today on which something was logged (today always counts). */
  daysCounted: number;
  eatenKcal: number;
  targetKcal: number;
  /** Positive = above the target so far this week. */
  balanceKcal: number;
}

/**
 * Cumulative calories eaten vs the cumulative target for the current week (Sunday to today). Only days with logged food count
 * (plus today), so days the user simply didn't track don't masquerade as a big deficit.
 */
export function getWeeklyEnergyBalance(
  foodLog: FoodEntry[],
  plan: NutritionPlan,
  adjustment: WeeklyBalanceAdjustment | undefined,
  today: string,
): WeeklyEnergyBalance {
  const weekStart = getWeekStart(today);
  const daysElapsed = daysBetween(weekStart, today) + 1;
  let eatenKcal = 0;
  let targetKcal = 0;
  let daysCounted = 0;

  for (let i = 0; i < daysElapsed; i++) {
    const date = addDays(weekStart, i);
    const entries = foodLog.filter((f) => f.date === date);
    if (entries.length === 0 && date !== today) continue;
    daysCounted++;
    eatenKcal += sumTotals(entries).calories;
    targetKcal += getDailyTargets(plan, adjustment, date).calories;
  }

  // Spare step calories that cancelled the overshoot count as part of the week's budget, and so does what the earlier weeks left over (or owe).
  // The calories of today's target set aside against the overshoot stay part of the week's budget: lowering today's target moves them, it does not remove them.
  targetKcal += getStepAppliedKcal(adjustment, today) + getCarryInKcal(adjustment, today) + getAppliedTodayOffsetKcal(plan, adjustment, today);
  return { daysCounted, eatenKcal: Math.round(eatenKcal), targetKcal: Math.round(targetKcal), balanceKcal: Math.round(eatenKcal - targetKcal) };
}

export interface RebalanceOptions {
  /** The one-time overshoot to make up for (total, not per day). */
  excessKcal: number;
  /** The steps that burn the whole overshoot; 0 when there is nothing to make up. */
  netStepsNeeded: number;
  /** Days left in the week after today (Saturday = 0). The week is the scope: nothing carries into the next one. */
  daysRemaining: number;
  /** Energy equivalent of the overshoot in grams of fat (9 kcal/g) - for reassurance, not a literal prediction. */
  fatEquivalentG: number;
  /** Total steps that burn the overshoot (about 40 kcal per 1,000 steps). */
  totalStepsToBurn: number;
  /** Option A: the total surplus split evenly over the remaining days of the week. */
  taper: { available: boolean; perDayKcal: number; days: number; fromDate: string; capped: boolean };
  /** Option B1: all the extra walking on a single day - tomorrow, or today when the week ends today. */
  stepsOneDay: {
    /** Steps still left to walk after the credit. */
    steps: number;
    /** How much the day's goal rises right now (what the button promises). */
    goalIncrease: number;
    /** The gross amount to store; the live credit is subtracted from it whenever the goal is read. */
    storedBoost: number;
    date: string;
    isToday: boolean;
    minutes: number;
    capped: boolean;
  };
  /** Option B2: the extra walking split over the remaining days (only meaningful with 2+ days left). */
  stepsSpread: { available: boolean; perDay: number; storedPerDay: number; days: number; fromDate: string; minutes: number; capped: boolean };
}

/**
 * Splits a ONE-TIME overshoot of `excessKcal` into the rebalance options. The surplus is a single pool: spread over the remaining days
 * it is divided (190 kcal over 2 days = 95 per day), never repeated per day. With no days left, spreading options aren't available.
 */
export function buildRebalanceOptions(surplusKcal: number, plan: NutritionPlan, today: string): RebalanceOptions {
  const totalStepsRequired = Math.round((surplusKcal / KCAL_PER_1000_STEPS) * 1000);
  const netStepsNeeded = totalStepsRequired;
  const excessKcal = Math.max(0, Math.round(surplusKcal));
  const weekEnd = getWeekEnd(today);
  const daysRemaining = Math.max(daysBetween(today, weekEnd), 0);
  const tomorrow = addDays(today, 1);

  // A: gentle daily cut over the remaining days, within a safe limit (a share of the target, never below BMR / the floor).
  let perDayKcal = 0;
  let capped = false;
  if (daysRemaining > 0 && excessKcal > 0) {
    const wanted = Math.max(Math.round(excessKcal / daysRemaining), 1);
    const maxPerDay = Math.max(
      Math.min(Math.round(plan.targetCalories * MAX_REDUCTION_SHARE), plan.targetCalories - Math.max(plan.bmr, planMinimum(plan))),
      0,
    );
    perDayKcal = Math.min(wanted, maxPerDay);
    capped = wanted > maxPerDay;
  }

  // B: the same energy as walking.
  const totalStepsToBurn = netStepsNeeded;
  const oneDaySteps = Math.min(totalStepsToBurn, MAX_ONE_DAY_STEP_BOOST);
  const spreadPerDay = daysRemaining > 0 ? Math.round(totalStepsToBurn / daysRemaining) : totalStepsToBurn;
  const spreadCapped = Math.min(spreadPerDay, MAX_STEP_BOOST);

  return {
    excessKcal: surplusKcal,
    netStepsNeeded,
    daysRemaining,
    fatEquivalentG: Math.round(surplusKcal / 9),
    totalStepsToBurn,
    taper: { available: daysRemaining > 0 && perDayKcal > 0, perDayKcal, days: daysRemaining, fromDate: tomorrow, capped },
    stepsOneDay: {
      steps: oneDaySteps,
      // Tomorrow's goal rises by exactly the net steps. On the last day of the week the bonus steps walked *today* are already in today's
      // count, so the goal rises by the net steps plus those; bonus from earlier days is not in today's count and is not added back.
      goalIncrease: netStepsNeeded === 0 ? 0 : Math.min(oneDaySteps, MAX_ONE_DAY_STEP_BOOST),
      storedBoost: netStepsNeeded === 0 ? 0 : Math.min(totalStepsRequired, MAX_ONE_DAY_STEP_BOOST),
      date: daysRemaining > 0 ? tomorrow : today,
      isToday: daysRemaining === 0,
      minutes: Math.round(oneDaySteps / STEPS_PER_MINUTE),
      capped: totalStepsToBurn > MAX_ONE_DAY_STEP_BOOST,
    },
    stepsSpread: {
      available: daysRemaining >= 2,
      perDay: spreadCapped,
      storedPerDay: Math.min(Math.round(totalStepsRequired / Math.max(daysRemaining, 1)), MAX_STEP_BOOST),
      days: daysRemaining,
      fromDate: tomorrow,
      minutes: Math.round(spreadCapped / STEPS_PER_MINUTE),
      capped: spreadPerDay > MAX_STEP_BOOST,
    },
  };
}

/** What the user picked on the rebalance screen (the same shape the screen reports). */
export type RebalanceChoiceInput =
  | { kind: 'taper'; reductionKcal: number; fromDate: string }
  | { kind: 'steps'; boost: number; days: number; fromDate: string; toDate?: string }
  | { kind: 'keep' };

/**
 * The week's adjustment after a rebalance choice. One way of making the overshoot up is active at a time: lowering the next days' targets, or walking
 * more. Choosing one replaces the other, and "carry on as usual" clears both, so the screen can always be used to change or cancel what was planned.
 * Step allowances (the credit the user put on days) are a separate thing and stay.
 */
export function applyRebalanceChoice(current: WeeklyBalanceAdjustment, choice: RebalanceChoiceInput): WeeklyBalanceAdjustment {
  const { calorie: _calorie, steps: _steps, ...rest } = current;
  if (choice.kind === 'taper') return { ...rest, calorie: { reductionKcal: choice.reductionKcal, fromDate: choice.fromDate } };
  if (choice.kind === 'steps') return { ...rest, steps: { boost: choice.boost, days: choice.days, fromDate: choice.fromDate, toDate: choice.toDate } };
  return rest;
}
