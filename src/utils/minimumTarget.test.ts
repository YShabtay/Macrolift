import { describe, expect, it } from 'vitest';
import type { UserMetrics } from '../types/fitness';
import { NUTRITION_FORMULA_VERSION, calculateNutritionPlan, getLowIntakeWarning } from './calculations';
import { sanitizeAppState } from './dataMigration';
import { getOvershootCoverage } from './overshoot';
import { getTargetBaseWeight } from './weightTarget';

const small = {
  gender: 'female', age: 60, heightCm: 150, weightKg: 42, averageDailySteps: 1000, trainingDaysPerWeek: 3, goal: 'lose_weight', bodyState: 'average',
} as unknown as UserMetrics;
const man = { ...small, gender: 'male', age: 25, heightCm: 175, weightKg: 70, averageDailySteps: 8000, goal: 'maintain' } as UserMetrics;

describe('minimum calorie target', () => {
  it('holds a cut at 1,200 for a woman and says so', () => {
    expect(calculateNutritionPlan(small).targetCalories).toBe(1200);
    expect(getLowIntakeWarning({ ...small, weightKg: 48 })).toContain('1,200');
  });

  it('warns about cutting at a low BMI', () => {
    expect(getLowIntakeWarning({ ...small, weightKg: 40 })).toContain('BMI');
  });

  it('says nothing to someone far above the minimum', () => {
    expect(getLowIntakeWarning(man)).toBeNull();
    expect(getLowIntakeWarning({ ...man, goal: 'lose_weight' })).toBeNull();
  });
});

describe('a saved target from before the minimum', () => {
  const load = (targetCalories: number) =>
    sanitizeAppState({
      profile: { id: 'p', name: 'בדיקה', createdAt: '2026-01-01', metrics: small },
      nutritionPlan: { ...calculateNutritionPlan(small), targetCalories },
      nutritionFormulaVersion: NUTRITION_FORMULA_VERSION,
    })?.nutritionPlan.targetCalories;

  it('is raised to the minimum, and a target above it is left alone', () => {
    expect(load(1025)).toBe(1200);
    expect(load(1300)).toBe(1300);
  });
});

describe('a day with nothing logged', () => {
  const plan = calculateNutritionPlan(man);

  it('is not counted as calories saved once it is over', () => {
    const coverage = getOvershootCoverage({ foodLog: [], plan, adjustment: undefined, today: '2026-12-25', todayClosed: true });
    expect(coverage.weekOverSoFarKcal).toBe(0);
    expect(coverage.closableKcal).toBe(0);
  });
});

describe('target weight against the form', () => {
  it('uses a newly typed weight, and the recent average otherwise', () => {
    expect(getTargetBaseWeight(80, 42, 43)).toBe(80);
    expect(getTargetBaseWeight(80, 80, 77)).toBe(77);
    expect(getTargetBaseWeight(80, 80)).toBe(80);
  });
});
