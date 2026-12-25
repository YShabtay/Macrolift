import { describe, expect, it, vi } from 'vitest';
import { calculateNutritionPlan } from './calculations';
import { getWeeklyCoachInsight } from './coachInsights';
import { getWorkoutTemplate } from '../data/workoutTemplates';
import {
  buildDemoMetrics,
  buildDemoPhases,
  buildDemoPhotoEntries,
  buildDemoScheduleAndProgress,
  buildDemoStepLogs,
  buildDemoWeekFoodLog,
  buildDemoWeightLogs,
  getDemoDates,
} from './demoData';
import { filterLogsToPhase, getPhaseStats, validatePhases } from './phases';
import { getOvershootCoverage, shouldOfferRebalance } from './overshoot';
import { getWeightSyncSuggestion } from './profileWeightSync';
import { stepNetKcal, withStepMode } from './weeklySteps';

// The demo account is what screenshots and visitors see: it has to show the step chart with long and short days, a bank, and a week that is over.
describe('demo data for the steps and calories screens', () => {
  const metrics = buildDemoMetrics();
  const plan = calculateNutritionPlan(metrics);
  const goal = metrics.averageDailySteps;
  const SATURDAY = '2026-10-10';

  it('has both days above and days below the step goal in the same week', () => {
    const logs = buildDemoStepLogs(goal, SATURDAY);
    const week = logs.filter((s) => s.date >= '2026-10-04' && s.date < SATURDAY);
    const net = week.map((s) => stepNetKcal(s.steps, true, goal, metrics.weightKg));
    expect(net.some((n) => n > 0)).toBe(true);
    expect(net.some((n) => n < 0)).toBe(true);
    expect(logs.find((s) => s.date === SATURDAY)?.steps).toBeGreaterThan(goal);
  });

  it('puts a week of meals before today, each day near the target', () => {
    const food = buildDemoWeekFoodLog(plan, SATURDAY);
    expect(new Set(food.map((f) => f.date)).size).toBe(6); // Sunday to Friday
    expect(food.every((f) => f.date < SATURDAY)).toBe(true);
    expect(buildDemoWeekFoodLog(plan, '2026-10-04')).toEqual([]); // nothing before a Sunday
  });

  it('shows a week that is over, so the rebalance screen has something to explain, even with the step calories counted', () => {
    const foodLog = buildDemoWeekFoodLog(plan, SATURDAY);
    const stepLogs = buildDemoStepLogs(goal, SATURDAY);
    const adjustment = withStepMode(undefined, { mode: 'add_calories', stepLogs, foodLog, plan, targetDailySteps: goal, weightKg: metrics.weightKg, today: SATURDAY });
    const coverage = getOvershootCoverage({ foodLog, plan, adjustment, today: SATURDAY });
    expect(coverage.weekOverSoFarKcal).toBeGreaterThan(50);
    expect(shouldOfferRebalance(coverage)).toBe(true);
    expect(coverage.stepsAppliedKcal).toBeGreaterThan(0); // the spare step calories went to the overshoot first
  });
});

describe('demo data for the progress periods', () => {
  const TODAY = '2026-10-10';
  const phases = buildDemoPhases(TODAY);
  const logs = buildDemoWeightLogs(68.8, TODAY);

  it('has a cut that ends the day before the bulk starts, and the bulk is still going', () => {
    expect(validatePhases(phases)).toBeNull();
    expect(phases.map((p) => p.goal)).toEqual(['lose_weight', 'gain_muscle']);
    expect(phases[0].endDate).toBe('2026-04-10');
    expect(phases[1].startDate).toBe('2026-04-11');
    expect(phases[1].endDate).toBeUndefined();
  });

  it('has one weigh-in per date, every weigh-in inside one of the periods, ending at today\'s weight', () => {
    expect(new Set(logs.map((l) => l.date)).size).toBe(logs.length);
    expect(logs.every((l) => phases.some((p) => filterLogsToPhase([l], p, TODAY).length === 1))).toBe(true);
    expect(logs[logs.length - 1]).toMatchObject({ date: TODAY, weightKg: 68.8 });
  });

  it('does not make the app move the profile weight on its own (the average is within a kilo of it)', () => {
    expect(getWeightSyncSuggestion({ metrics: { ...buildDemoMetrics(), weightKg: 68.8 }, weightLogs: logs, today: TODAY })).toBeNull();
  });

  it('tells a cut that lost weight and a bulk that gained it', () => {
    const cut = getPhaseStats(filterLogsToPhase(logs, phases[0], TODAY));
    const bulk = getPhaseStats(filterLogsToPhase(logs, phases[1], TODAY));
    expect(cut.changeKg).toBeLessThan(-4);
    expect(bulk.changeKg).toBeGreaterThan(1);
  });
});


// The demo is told relative to today, so photos, periods, weigh-ins and workouts must agree on any day a visitor opens it.
describe.each(['2026-10-04', '2026-12-25', '2027-06-09'])('the demo story tells one story on %s', (today) => {
  const logs = buildDemoWeightLogs(68.8, today);
  const { bulkStart } = getDemoDates(today);
  const workoutPlan = getWorkoutTemplate('fbw', 3);
  const { schedule, progress } = buildDemoScheduleAndProgress(workoutPlan.days, today);

  it('gives each photo the weight that was weighed that day, the first on the day the bulk started', () => {
    const photos = buildDemoPhotoEntries(logs, today);
    for (const photo of photos) expect(photo.weightKg).toBe(logs.find((l) => l.date === photo.date)?.weightKg);
    expect(photos[0]).toMatchObject({ date: bulkStart, weightKg: 66.5 });
    expect(photos[1].weightKg).toBeGreaterThan(68);
    expect(photos[1].date < today).toBe(true);
    expect(buildDemoMetrics(today).bulkingPlan?.startDate).toBe(bulkStart);
  });

  it('has trained three times a week since the bulk started, and only up to today', () => {
    const done = new Set(progress.map((p) => p.date));
    expect(done.size).toBeGreaterThanOrEqual(75);
    expect([...done].every((d) => d >= bulkStart && d <= today)).toBe(true);
    expect(schedule.filter((e) => e.date < today).every((e) => done.has(e.date))).toBe(true);
  });

  it('has enough weigh-ins for the coach to read the trend', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(`${today}T12:00:00`));
    const insight = getWeeklyCoachInsight({ goal: 'gain_muscle', weightLogs: logs, workoutPlan, progress: [] });
    vi.useRealTimers();
    expect(insight.message).not.toContain('שקילות בכל שבוע');
  });
});
