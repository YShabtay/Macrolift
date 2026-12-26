import { describe, expect, it } from 'vitest';
import type { AppState, FoodEntry, Gender, UserMetrics, WeeklyBalanceAdjustment } from '../types/fitness';
import { calculateNutritionPlan, clampPlanDelta, getAppliedCorrection, planFloor, withAppliedCorrection } from './calculations';
import { getWeeklyCalorieBudget } from './calorieBudget';
import { sanitizeAppState } from './dataMigration';
import { getDebtAllowance, getOvershootCoverage } from './overshoot';
import { applyTargetAdjustment } from './targetCheck';
import { buildRebalanceOptions, getDailyTargets, getWeeklyEnergyBalance } from './weeklyBalance';

const SUNDAY = '2026-10-11';
const MONDAY = '2026-10-12';
const meal = (date: string, calories: number): FoodEntry => ({ id: `${date}-${calories}`, date, meal: 'lunch', name: 'x', quantity: '', calories, proteinG: 0, fatG: 0, carbsG: 0 });
const offset = (kcal: number): WeeklyBalanceAdjustment => ({ weekStart: SUNDAY, todayOffset: { date: MONDAY, kcal } });
const person = (gender: Gender, age: number, heightCm: number, weightKg: number): UserMetrics => ({
  gender,
  age,
  heightCm,
  weightKg,
  goal: 'lose_weight',
  bodyState: 'athletic',
  trainingDaysPerWeek: 3,
  averageDailySteps: 1000,
});

describe.each([
  { who: 'a woman', gender: 'female' as const, minimum: 1200, small: person('female', 60, 150, 42), large: person('female', 30, 170, 75) },
  { who: 'a man', gender: 'male' as const, minimum: 1500, small: person('male', 70, 158, 50), large: person('male', 30, 182, 90) },
])('the calorie minimum for $who', ({ minimum, small, large }) => {
  const atFloor = calculateNutritionPlan(small);
  const roomy = calculateNutritionPlan(large);

  it('is stored with the plan', () => {
    expect(atFloor.minimumKcal).toBe(minimum);
    expect(atFloor.targetCalories).toBe(minimum);
    expect(roomy.minimumKcal).toBe(minimum);
  });

  it('is not passed by setting today against the week (1)', () => {
    const foodLog = [meal(SUNDAY, atFloor.targetCalories + 2000), meal(MONDAY, 0)];
    const before = getOvershootCoverage({ foodLog, plan: atFloor, adjustment: undefined, today: MONDAY });
    expect(before.offsettableKcal).toBe(0);
    expect(before.blockedByMinimumKcal).toBeGreaterThan(0);
    // Even an offset saved earlier lowers nothing and pays nothing.
    expect(getDailyTargets(atFloor, offset(574), MONDAY).calories).toBe(minimum);
    const after = getOvershootCoverage({ foodLog, plan: atFloor, adjustment: offset(574), today: MONDAY });
    expect(after.todayOffsetKcal).toBe(0);
    expect(after.weekOverSoFarKcal).toBe(before.weekOverSoFarKcal);
    expect(getWeeklyEnergyBalance(foodLog, atFloor, offset(574), MONDAY)).toEqual(getWeeklyEnergyBalance(foodLog, atFloor, undefined, MONDAY));
  });

  it('lets only the part above the minimum be set off (1)', () => {
    const room = roomy.targetCalories - planFloor(roomy);
    const foodLog = [meal(SUNDAY, roomy.targetCalories + room + 500)];
    const coverage = getOvershootCoverage({ foodLog, plan: roomy, adjustment: undefined, today: MONDAY });
    expect(coverage.offsettableKcal).toBe(room);
    expect(coverage.blockedByMinimumKcal).toBeGreaterThan(0);
    expect(getDailyTargets(roomy, offset(coverage.offsettableKcal), MONDAY).calories).toBe(planFloor(roomy));
  });

  it('stops today at the resting metabolism when that is above the minimum', () => {
    const plan = { ...roomy, targetCalories: minimum + 400, bmr: minimum + 250 };
    const foodLog = [meal(SUNDAY, plan.targetCalories + 2000)];
    expect(getDailyTargets(plan, offset(400), MONDAY).calories).toBe(plan.bmr);
    expect(getOvershootCoverage({ foodLog, plan, adjustment: undefined, today: MONDAY })).toMatchObject({ offsettableKcal: 150, floorIsBmr: true });
    expect(buildRebalanceOptions(3000, plan, MONDAY).taper.perDayKcal).toBe(150);
  });

  it('reports all of the overshoot that stays, not only what was left to eat today', () => {
    const plan = { ...roomy, targetCalories: minimum + 300, bmr: minimum - 200 };
    const foodLog = [meal(SUNDAY, plan.targetCalories + 2300), meal(MONDAY, 100)];
    const before = getOvershootCoverage({ foodLog, plan, adjustment: undefined, today: MONDAY });
    expect(before).toMatchObject({ offsettableKcal: 300, blockedByMinimumKcal: 2000 });
    const after = getOvershootCoverage({ foodLog, plan, adjustment: offset(300), today: MONDAY });
    expect(after).toMatchObject({ weekOverSoFarKcal: 2000, blockedByMinimumKcal: 2000 });
  });

  it('does not let a correction that had no effect come back later', () => {
    const stale = { ...small, targetAdjustmentKcal: -600 };
    const loaded = sanitizeAppState({ profile: { name: 'x', metrics: stale } }) as AppState;
    expect(loaded.profile.metrics.targetAdjustmentKcal).toBeUndefined();
    expect(withAppliedCorrection(stale).targetAdjustmentKcal).toBeUndefined();
    const real = applyTargetAdjustment(sanitizeAppState({ profile: { name: 'x', metrics: large } }) as AppState, -100, MONDAY).profile.metrics;
    expect(withAppliedCorrection(real)).toBe(real);
  });

  it('does not ask for a debt again after it was set off (2)', () => {
    const debt = 200;
    const foodLog = [meal(SUNDAY, roomy.targetCalories + debt)];
    const coverage = getOvershootCoverage({ foodLog, plan: roomy, adjustment: offset(debt), today: MONDAY });
    const target = getDailyTargets(roomy, offset(debt), MONDAY).calories;
    expect(getDebtAllowance({ owedKcal: debt, offsetKcal: coverage.todayOffsetKcal, targetKcal: target, minimumKcal: minimum }).debtKcal).toBe(0);
  });

  it('never says to eat less than the minimum (2)', () => {
    expect(getDebtAllowance({ owedKcal: 2000, offsetKcal: 0, targetKcal: roomy.targetCalories, minimumKcal: minimum })).toEqual({
      debtKcal: 2000,
      canEatKcal: minimum,
      notTodayKcal: 2000 - (roomy.targetCalories - minimum),
    });
    expect(getDebtAllowance({ owedKcal: 574, offsetKcal: 0, targetKcal: minimum, minimumKcal: minimum })).toEqual({ debtKcal: 574, canEatKcal: minimum, notTodayKcal: 574 });
  });

  it('holds when an overshoot is spread over the week (3)', () => {
    const plan = { ...roomy, targetCalories: minimum + 100, bmr: minimum - 200 };
    expect(buildRebalanceOptions(3000, plan, MONDAY).taper.perDayKcal).toBe(100);
    expect(buildRebalanceOptions(3000, atFloor, MONDAY).taper.available).toBe(false);
  });

  it('stops a manual cut and saves only what happened (4)', () => {
    expect(getAppliedCorrection(small, -600)).toBe(0);
    const state = sanitizeAppState({ profile: { name: 'x', metrics: small } }) as AppState;
    const next = applyTargetAdjustment(state, -600, MONDAY);
    expect(next.profile.metrics.targetAdjustmentKcal).toBeUndefined();
    expect(next.nutritionPlan.targetCalories).toBe(minimum);

    const start = sanitizeAppState({ profile: { name: 'x', metrics: large } }) as AppState;
    const partly = applyTargetAdjustment(start, -600, MONDAY);
    expect(partly.profile.metrics.targetAdjustmentKcal).toBeGreaterThanOrEqual(-600);
    expect(partly.nutritionPlan.targetCalories).toBe(start.nutritionPlan.targetCalories + (partly.profile.metrics.targetAdjustmentKcal ?? 0));
    expect(partly.nutritionPlan.targetCalories).toBeGreaterThanOrEqual(minimum);
    expect(clampPlanDelta(atFloor, -300)).toBe(0);
    expect(clampPlanDelta(atFloor, 200)).toBe(200);
  });

  it('holds in the suggested pace of the week', () => {
    const plan = { ...roomy, targetCalories: minimum + 50, bmr: minimum - 300 };
    const budget = getWeeklyCalorieBudget([meal(SUNDAY, 6000)], plan, undefined, MONDAY, MONDAY);
    expect(budget.pace?.kcal).toBeGreaterThanOrEqual(minimum);
  });
});
