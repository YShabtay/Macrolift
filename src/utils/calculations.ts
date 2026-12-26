import type { Gender, Goal, GoalIntensity, MacroGrams, NutritionPlan, UserMetrics } from '../types/fitness';
import { estimateStepCalories } from './stepsCalculations';

// ---------------------------------------------------------------------------
// Daily energy expenditure (TDEE)
// ---------------------------------------------------------------------------

/**
 * Everyday life of a free-living adult: 1.4 x BMR. That is the bottom of the "sedentary or light activity" category (PAL 1.40-1.69) in the FAO/WHO/UNU
 * energy requirements report, which is built from doubly labeled water measurements of how much people actually spend. The old textbook figure of
 * 1.2 describes someone who barely moves and is below what free-living adults measure, so building walking and training on top of it fell short.
 */
const BASE_ACTIVITY_FACTOR = 1.4;

/** The everyday figure above already includes ordinary walking up to about this many steps a day; only steps beyond it are added. */
export const BASELINE_DAILY_STEPS = 4000;

/** Bump when the TDEE model changes: stored plans calculated with an older model are recalculated once when the app loads. */
export const NUTRITION_FORMULA_VERSION = 5;

/**
 * How far a person's real TDEE typically sits from the formula (about 8%, from validation studies), and how far once the formula has been
 * corrected against their own weight trend. The calorie target is given as a range over this band so that, whichever way the estimate is off,
 * following the app does not push anyone into the wrong direction.
 */
export const TDEE_BAND = 0.08;
export const TDEE_BAND_CALIBRATED = 0.04;

/**
 * Net energy of an hour of strength training (rest periods included) for a 70 kg person, a conventional estimate rather than a measurement; it scales with body
 * weight like walking does, and with the length of the plan's sessions (see utils/sessionDuration.ts).
 */
export const KCAL_PER_TRAINING_SESSION = 250;
const DEFAULT_SESSION_MINUTES = 60;

/** Steps beyond this are not counted: the step average comes from a typed-in number, and an extreme one would swamp the estimate. */
const MAX_COUNTED_STEPS = 30000;

export interface EnergyBreakdown {
  /** BMR x 1.4: daily life of a free-living adult, including ordinary walking. */
  baseKcal: number;
  /** Walking beyond the ordinary, from the steps above the baseline and body weight (the same per-step cost the step tracker uses). */
  stepsKcal: number;
  /** The training sessions of the week, averaged per day. */
  trainingKcal: number;
  /** The sum, rounded. */
  tdee: number;
}

/**
 * Estimated daily energy expenditure as three parts that add up: daily life, walking beyond the ordinary, and training. Each step above the
 * baseline and each weekly session therefore moves the estimate a little, and one thousand steps are worth the same here as in the step tracker and the weekly balance.
 * Walking and training both scale with body weight, which is what the research on men and women supports: the net cost of walking is the same
 * for both sexes once body mass is accounted for, and the difference in total expenditure between the sexes is mostly lean mass, which the
 * BMR formula already captures with its sex-specific constant. Like every formula it is an average: individual metabolism differs by roughly 10%, which is what the personal calibration corrects.
 */
export function estimateEnergyExpenditure(params: { bmr: number; weightKg: number; dailySteps: number; trainingDaysPerWeek: number; sessionMinutes?: number }): EnergyBreakdown {
  const baseKcal = params.bmr * BASE_ACTIVITY_FACTOR;
  const countedSteps = Math.max(Math.min(params.dailySteps, MAX_COUNTED_STEPS) - BASELINE_DAILY_STEPS, 0);
  const stepsKcal = estimateStepCalories(countedSteps, params.weightKg);
  const sessionHours = (params.sessionMinutes ?? DEFAULT_SESSION_MINUTES) / 60;
  const trainingKcal = (Math.max(params.trainingDaysPerWeek, 0) * KCAL_PER_TRAINING_SESSION * sessionHours * (params.weightKg / 70)) / 7;
  return {
    baseKcal: Math.round(baseKcal),
    stepsKcal,
    trainingKcal: Math.round(trainingKcal),
    tdee: Math.round(baseKcal + stepsKcal + trainingKcal),
  };
}

// ---------------------------------------------------------------------------
// BMR (Mifflin-St Jeor)
// ---------------------------------------------------------------------------

/**
 * Mifflin-St Jeor equation:
 *  Men:   BMR = 10*weight(kg) + 6.25*height(cm) - 5*age + 5
 *  Women: BMR = 10*weight(kg) + 6.25*height(cm) - 5*age - 161
 * (a 166 kcal gap between a man and a woman with the same measurements).
 */
function mifflinStJeor(gender: Gender, weightKg: number, heightCm: number, age: number): number {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (gender === 'male' ? 5 : -161);
}

export function calculateBMR(metrics: UserMetrics): number {
  return mifflinStJeor(metrics.gender, metrics.weightKg, metrics.heightCm, metrics.age);
}

// ---------------------------------------------------------------------------
// Macros
// ---------------------------------------------------------------------------

const KCAL_PER_G_PROTEIN = 4;
const KCAL_PER_G_FAT = 9;
const KCAL_PER_G_CARBS = 4;

/**
 * Protein is 2.0 g/kg for everyone: the recommendations for people who train (1.6-2.2 g/kg) do not differ by sex. Fat is 0.9 g/kg for men and
 * 1.0 g/kg for women (hormonal balance matters most for women); carbohydrates take all the remaining calories (never negative).
 */
export function calculateMacros(targetCalories: number, weightKg: number, gender: Gender): MacroGrams {
  const proteinG = Math.round(weightKg * 2.0);
  const fatG = Math.round(weightKg * (gender === 'female' ? 1.0 : 0.9));
  const remainingKcal = targetCalories - proteinG * KCAL_PER_G_PROTEIN - fatG * KCAL_PER_G_FAT;
  const carbsG = Math.max(0, Math.round(remainingKcal / KCAL_PER_G_CARBS));
  return { proteinG, fatG, carbsG };
}

// ---------------------------------------------------------------------------
// Unified calculation
// ---------------------------------------------------------------------------

export type CalorieGoal = 'lean_bulk' | 'bulk' | 'maintenance' | 'cut' | 'aggressive_cut' | 'recomp';

/** Slight deficit for body recomposition, as a fraction of TDEE (never below BMR). */
const RECOMP_DEFICIT_FRACTION = 0.05;

/** A cut never goes deeper than this share of TDEE: -550 kcal is mild for a large man and a third of a small woman's intake. */
const MAX_DEFICIT_FRACTION = 0.25;

/** A deficit is never planned below this many calories (or below maintenance, when maintenance itself is lower). */
export const MIN_TARGET_KCAL: Record<Gender, number> = { female: 1200, male: 1500 };

const BMI_UNDERWEIGHT = 18.5;

/** The lowest target to plan for someone who burns `tdee` a day. */
export const getMinimumTarget = (gender: Gender, tdee: number): number => Math.min(MIN_TARGET_KCAL[gender], tdee);

/** The plan's own minimum; plans from before it was stored get the lower of the two, until they are loaded again. */
export const planMinimum = (plan: Pick<NutritionPlan, 'tdee' | 'minimumKcal'>): number => plan.minimumKcal ?? getMinimumTarget('female', plan.tdee);

/** The line no day's target is lowered past: the app's minimum, or the resting metabolism when that is higher. */
export const planFloor = (plan: Pick<NutritionPlan, 'bmr' | 'tdee' | 'minimumKcal'>): number => Math.max(plan.bmr, planMinimum(plan));

/** How much of a change to a plan's target really happens: a cut stops at the floor (a target already under it just does not go lower). */
export function clampPlanDelta(plan: NutritionPlan, deltaKcal: number): number {
  const current = plan.targetCalories;
  return Math.max(current + deltaKcal, Math.min(current, planFloor(plan))) - current;
}

/**
 * BMR (Mifflin-St Jeor, by gender) -> TDEE (daily life + walking + training, plus the user's personal calibration) -> goal calories -> gender-aware macros.
 *  lean_bulk: TDEE + 220 (a stable 200-250 kcal; 120 is lost in NEAT swings and food-label error)
 *  bulk: TDEE + 400
 *  maintenance: TDEE
 *  cut: TDEE - 400, aggressive_cut: TDEE - 550 - both never below BMR and never deeper than 25% of TDEE
 *  recomp: TDEE - 5%, never below BMR
 * No target that lowers calories goes under MIN_TARGET_KCAL (capped at TDEE).
 */
export function calculatePreciseNutrition(params: {
  gender: Gender;
  weightKg: number;
  heightCm: number;
  age: number;
  dailyStepGoal: number;
  workoutDaysPerWeek: number;
  /** Average length of a session in minutes; an hour when unknown. */
  sessionMinutes?: number;
  goal: CalorieGoal;
  /** Personal correction added to the formula's TDEE (from the calibration against the user's own weight trend). */
  tdeeAdjustmentKcal?: number;
  /** A correction to the whole calorie target and range that the user accepted after the weight trend showed it was off. */
  targetAdjustmentKcal?: number;
}) {
  const { gender, weightKg, heightCm, age, dailyStepGoal, workoutDaysPerWeek, sessionMinutes, goal, tdeeAdjustmentKcal = 0, targetAdjustmentKcal = 0 } = params;

  const bmr = mifflinStJeor(gender, weightKg, heightCm, age);
  const energy = estimateEnergyExpenditure({ bmr, weightKg, dailySteps: dailyStepGoal, trainingDaysPerWeek: workoutDaysPerWeek, sessionMinutes });
  const formulaTdee = energy.tdee;
  const tdee = formulaTdee + Math.round(tdeeAdjustmentKcal);

  // The surplus or deficit the goal asks for, and the plausible range of maintenance around the estimate. A surplus is the estimate plus the surplus, and that
  // is the daily target; the range around it (the estimate is off by up to the band either way) is kept as the safe range to adjust within. A deficit is planned
  // from the HIGH end of the range (if maintenance is really higher, the deficit is not deeper than intended) and moves down.
  const band = Math.round(tdeeAdjustmentKcal) !== 0 ? TDEE_BAND_CALIBRATED : TDEE_BAND;
  const tdeeHigh = Math.round(tdee * (1 + band));
  const minimum = getMinimumTarget(gender, tdee);
  const floor = Math.max(Math.round(bmr), minimum);

  let targetCalories = tdee;
  let targetMin = Math.round(tdee * (1 - band / 2));
  let targetMax = Math.round(tdee * (1 + band / 2));
  let intendedOffsetKcal = 0;
  if (goal === 'lean_bulk' || goal === 'bulk') {
    intendedOffsetKcal = goal === 'lean_bulk' ? 220 : 400;
    // The target is the planned surplus on the estimate itself (it used to start from the low end of maintenance, which for a +220 plan left only about +30
    // over the estimate: almost no surplus at all). Half the band either side is the range to adjust within.
    const half = Math.round((tdee * band) / 2);
    targetCalories = tdee + intendedOffsetKcal;
    targetMin = targetCalories - half;
    targetMax = targetCalories + half;
  } else if (goal === 'cut' || goal === 'aggressive_cut') {
    intendedOffsetKcal = goal === 'cut' ? -400 : -550;
    const cutFloor = Math.max(floor, Math.round(tdee * (1 - MAX_DEFICIT_FRACTION)));
    targetCalories = Math.max(tdeeHigh + intendedOffsetKcal, cutFloor);
    targetMin = Math.max(tdee + intendedOffsetKcal, cutFloor);
    targetMax = targetCalories;
  } else if (goal === 'recomp') {
    const center = Math.max(Math.round(tdee * (1 - RECOMP_DEFICIT_FRACTION)), floor);
    const half = Math.round((tdee * band) / 2);
    intendedOffsetKcal = center - tdee;
    targetCalories = center;
    targetMin = Math.max(center - half, floor);
    targetMax = center + half;
  }

  // The accepted weight-trend correction moves the start and both ends of the range by the same amount (never below the floor).
  const shift = Math.round(targetAdjustmentKcal);
  if (shift !== 0) {
    targetCalories = Math.max(targetCalories + shift, floor);
    targetMin = Math.max(targetMin + shift, floor);
    targetMax = Math.max(targetMax + shift, targetCalories);
  }

  const { proteinG, fatG, carbsG } = calculateMacros(targetCalories, weightKg, gender);

  // Whether the minimum is what holds the target up, so the screens can say so.
  const lowersCalories = goal === 'cut' || goal === 'aggressive_cut' || goal === 'recomp' || shift < 0;
  const isAtMinimum = lowersCalories && minimum > Math.round(bmr) && targetCalories <= minimum;

  return {
    isAtMinimum,
    bmr: Math.round(bmr),
    tdee,
    formulaTdee,
    energy,
    targetCalories,
    targetMin,
    targetMax,
    intendedOffsetKcal,
    proteinGrams: proteinG,
    carbGrams: carbsG,
    fatGrams: fatG,
  };
}

/** The app's goal setting expressed as a calorie goal ('gain_muscle' is a lean bulk, or a faster bulk at the aggressive pace). */
function toCalorieGoal(goal: Goal, intensity: GoalIntensity | undefined): CalorieGoal {
  switch (goal) {
    case 'gain_muscle':
      return intensity === 'aggressive' ? 'bulk' : 'lean_bulk';
    case 'lose_weight':
      return 'cut';
    case 'recomp':
      return 'recomp';
    case 'maintain':
    default:
      return 'maintenance';
  }
}

/** The saved profile as the calculation's inputs. */
function toNutritionParams(metrics: UserMetrics): Parameters<typeof calculatePreciseNutrition>[0] {
  return {
    gender: metrics.gender,
    weightKg: metrics.weightKg,
    heightCm: metrics.heightCm,
    age: metrics.age,
    dailyStepGoal: metrics.averageDailySteps,
    workoutDaysPerWeek: metrics.trainingDaysPerWeek,
    sessionMinutes: metrics.sessionMinutes,
    goal: toCalorieGoal(metrics.goal, metrics.goalIntensity),
    tdeeAdjustmentKcal: metrics.tdeeAdjustmentKcal,
    targetAdjustmentKcal: metrics.targetAdjustmentKcal,
  };
}

/** What to tell someone whose goal asks for less food than is safe to plan without a professional; null when there is nothing to warn about. */
export function getLowIntakeWarning(metrics: UserMetrics): string | null {
  const wantsLess = metrics.goal === 'lose_weight' || metrics.goal === 'recomp';
  const bmi = metrics.weightKg / (metrics.heightCm / 100) ** 2;
  if (wantsLess && bmi < BMI_UNDERWEIGHT) {
    return `ה-BMI שלך ${bmi.toFixed(1)}, מתחת לטווח התקין. חיטוב לא מומלץ במצב הזה: כדאי לבחור בשמירה ולהתייעץ עם רופא או דיאטן.`;
  }
  const { isAtMinimum, targetCalories } = calculatePreciseNutrition(toNutritionParams(metrics));
  return isAtMinimum
    ? `היעד נעצר ב-${targetCalories.toLocaleString('he-IL')} קק״ל, המינימום שהאפליקציה מתכננת. לרדת מזה כדאי רק בליווי רופא או דיאטן.`
    : null;
}

/** Builds the full nutrition plan (BMR, TDEE, target calories, macros) from raw user metrics. */
export function calculateNutritionPlan(metrics: UserMetrics): NutritionPlan {
  const result = calculatePreciseNutrition(toNutritionParams(metrics));

  return {
    bmr: result.bmr,
    tdee: result.tdee,
    targetCalories: result.targetCalories,
    macros: { proteinG: result.proteinGrams, fatG: result.fatGrams, carbsG: result.carbGrams },
    calorieDeficitOrSurplus: result.targetCalories - result.tdee,
    targetMin: result.targetMin,
    targetMax: result.targetMax,
    intendedOffsetKcal: result.intendedOffsetKcal,
    minimumKcal: getMinimumTarget(metrics.gender, result.tdee),
  };
}

/** The saved manual / weight-trend correction, cut down to what it really does (one saved beyond the floor counts only up to it). */
export function getAppliedCorrection(metrics: UserMetrics, correctionKcal: number = metrics.targetAdjustmentKcal ?? 0): number {
  if (correctionKcal >= 0) return correctionKcal;
  const target = (shift: number) => calculateNutritionPlan({ ...metrics, targetAdjustmentKcal: shift }).targetCalories;
  return Math.min(0, Math.max(correctionKcal, target(correctionKcal) - target(0)));
}

/**
 * The saved correction is only ever what it really does. Applied to stored data and before the profile changes, so a part that had no
 * effect can never come to life later on its own.
 */
export function withAppliedCorrection(metrics: UserMetrics): UserMetrics {
  const applied = getAppliedCorrection(metrics);
  if (applied === (metrics.targetAdjustmentKcal ?? 0)) return metrics;
  const { targetAdjustmentKcal: _saved, ...rest } = metrics;
  return applied === 0 ? rest : { ...rest, targetAdjustmentKcal: applied };
}

/** What holds a target up, in words: the app's minimum, or the resting metabolism when that is higher. */
export function describeTargetFloor(metrics: UserMetrics): string {
  const { bmr, minimumKcal = 0 } = calculateNutritionPlan(metrics);
  return minimumKcal > bmr
    ? `${minimumKcal.toLocaleString('he-IL')} קק״ל, המינימום שהאפליקציה מתכננת`
    : `${bmr.toLocaleString('he-IL')} קק״ל, חילוף החומרים הבסיסי שלך`;
}
