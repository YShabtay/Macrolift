import { Suspense, lazy, useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { Dumbbell } from 'lucide-react';
import Auth from './components/Auth';
import { clearSession, getSessionUserId } from './utils/authStorage';
const Onboarding = lazy(() => import('./components/Onboarding'));
import Dashboard from './components/Dashboard';
const AICoachDrawer = lazy(() => import('./components/AICoachDrawer'));
import { sanitizeAppState } from './utils/dataMigration';
import { ensureGuestSession, restoreProfileFromSnapshot } from './utils/localProfiles';
import { hasMeaningfulData, snapshotStore, type Snapshot } from './services/snapshotStore';
import { markSnapshotsDismissed, pickRestorableSnapshot, stateFromSnapshot } from './utils/snapshotRestore';
import SnapshotRestorePrompt, { UndoResetBar } from './components/SnapshotRestorePrompt';
import Toast from './components/Toast';
import { useRestTimer } from './context/restTimerContext';
import UndoDeleteBar from './components/UndoDeleteBar';
import { attachTargetHistory, trackTargetHistory } from './utils/targetHistory';
import { getLatestSyncWeekStart, getWeightSyncSuggestion } from './utils/profileWeightSync';
import { GUEST_USER_ID, isGuestFlagSet } from './utils/guestSession';
import { getWeekStart, todayIso } from './utils/weightCalculations';
import { withTargetWeightBookkeeping } from './utils/weightTarget';
import { useToday } from './hooks/useToday';
import { sanitizeStepSurplus, type StepMode, type StepSurplusChoice } from './utils/weeklySteps';
import { storageService } from './services/storageService';
import type {
  AppState,
  BodyMeasurements,
  CircumferenceEntry,
  CircumferenceGoals,
  Exercise,
  ExerciseAlternative,
  FoodEntry,
  FoodTemplate,
  GoalPhase,
  ProgressPhoto,
  SetLog,
  TrainingDaysPerWeek,
  UserMetrics,
  UserProfile,
  WeightLog,
  WorkoutScheduleEntry,
  WorkoutSplitType,
} from './types/fitness';
import type { NutritionPlan, WorkoutPlan } from './types/fitness';
import { calculateMacros, calculateNutritionPlan, clampPlanDelta, withAppliedCorrection } from './utils/calculations';
import { suggestSplitType } from './data/workoutTemplates';
import { buildWorkoutProgram, gymExperienceChanged, trainingSetupChanged } from './utils/programSelection';
import { applyStepGoal, followProfileSteps } from './utils/stepGoalSync';
import { trackGoalChange } from './utils/phases';
import { withSessionMinutes } from './utils/sessionDuration';
import { applyTdeeAdjustment } from './utils/calibration';
import { applyTargetAdjustment } from './utils/targetCheck';
import { buildSwappedExercise, revertSwappedExercise } from './utils/exerciseSwap';
import type { BulkWeightEntry } from './utils/bulkWeightParser';
import { countDaySets, markAllSetsDone, undoFinish } from './utils/finishWorkout';
import FinishWorkoutDialog from './components/FinishWorkoutDialog';
import { applyFixedWeek, distributeProgramSchedule, fillFixedWeek, isDayCompleted, pruneStaleSchedule } from './utils/scheduleHelpers';
import { toggleSetEntry, updateSetLogEntry } from './utils/setLogs';
import { addSavedMeal, toggleFavoriteFood } from './utils/foodShortcuts';
import { saveStepsForDate } from './utils/stepsCalculations';
import { requestPersistentStorage } from './utils/persistentStorage';
import { exportBackup } from './utils/backupExport';
import UpdatePrompt from './components/UpdatePrompt';
import CloudConflictModal from './components/CloudConflictModal';
import { CloudContext, useCloudSync } from './hooks/useCloudSync';
import StandaloneRestorePrompt from './components/StandaloneRestorePrompt';
import { hasSeenStandaloneWelcome, hasSeenWelcomeGuide, isStandalone, markStandaloneWelcomeSeen, markWelcomeGuideSeen } from './utils/pwaInstall';
import WelcomeGuide from './components/WelcomeGuide';
import PullToRefresh from './components/PullToRefresh';
import type { RebalanceChoice } from './components/RebalanceModal';
import { applyRebalanceChoice, getActiveAdjustment } from './utils/weeklyBalance';
import { closedAfterUnrememberedSignIn, setRememberMe } from './utils/rememberMe';
import { quietSession } from './utils/cloudAccount';
import { forgetCloudSignIn } from './services/cloud';

const RESET_OFFLINE = 'לא ניתן למחוק כרגע את העותק בענן, ולכן לא אופס כלום. בדקו את החיבור ונסו שוב.';

async function loadState(userId: string): Promise<AppState | null> {
  // Boot already repaired what's on disk; this keeps the in-memory copy safe too (e.g. after a restore or an unwritable repair).
  return sanitizeAppState(await storageService.getAppState(userId));
}

/**
 * Switches the active workout program: rebuilds the plan from the template (with the user's personalization), recalculates
 * nutrition for the new training frequency, spreads the workouts over the coming weeks of the calendar, and keeps credit for
 * workouts already completed under the old program.
 */
function applyProgramToState(
  prev: AppState,
  splitType: WorkoutSplitType,
  daysPerWeek: TrainingDaysPerWeek,
  metricsUpdates: Partial<UserMetrics> = {},
): AppState {
  const updatedMetrics: UserMetrics = { ...prev.profile.metrics, ...metricsUpdates, trainingDaysPerWeek: daysPerWeek };
  const newWorkoutPlan = buildWorkoutProgram(updatedMetrics, splitType, daysPerWeek);
  // The calorie estimate reads how long the new program's sessions are.
  const metricsWithPlan = withSessionMinutes(updatedMetrics, newWorkoutPlan);

  // The old plan's day ids/exercises are about to disappear, so completed days are remembered by date.
  const completed = new Set(prev.completedWorkoutDates ?? []);
  for (const date of new Set(prev.progress.map((p) => p.date))) {
    if (isDayCompleted(prev.workoutPlan, prev.progress, date)) completed.add(date);
  }

  // Rest / custom days survive; the new program's workouts are placed around them.
  const schedule = respreadSchedule(prev, newWorkoutPlan, completed);

  return {
    ...prev,
    profile: { ...prev.profile, metrics: metricsWithPlan },
    workoutPlan: newWorkoutPlan,
    schedule,
    nutritionPlan: calculateNutritionPlan(metricsWithPlan),
    completedWorkoutDates: [...completed].sort(),
  };
}

const BOOT_TIMEOUT_MS = 1500;

/**
 * The calendar for a new or edited plan: around the fixed week when there is one (the dates it wrote are rewritten with the new plan's workouts,
 * hand-picked ones stay), otherwise the plan's own spread over the coming weeks.
 */
function respreadSchedule(prev: AppState, plan: WorkoutPlan, completed: ReadonlySet<string>): WorkoutScheduleEntry[] {
  const kept = pruneStaleSchedule(prev.schedule, plan);
  if (!prev.fixedWeek) return distributeProgramSchedule(plan, kept, undefined, undefined, [...completed]);
  const today = todayIso();
  const manual = kept.filter((e) => !e.fixed || e.date < today || completed.has(e.date));
  return fillFixedWeek(plan, manual, prev.fixedWeek, today, [...completed]);
}

/**
 * Saves a hand-built plan: it replaces the current one, the calendar is re-spread around the new sessions (workouts already marked done
 * keep their credit), and the weekly training frequency - which feeds the calorie estimate - follows the number of sessions.
 */
function applyCustomPlanToState(prev: AppState, plan: WorkoutPlan): AppState {
  const completed = new Set(prev.completedWorkoutDates ?? []);
  for (const date of new Set(prev.progress.map((p) => p.date))) {
    if (isDayCompleted(prev.workoutPlan, prev.progress, date)) completed.add(date);
  }
  const metrics: UserMetrics = withSessionMinutes({ ...prev.profile.metrics, trainingDaysPerWeek: plan.daysPerWeek }, plan);
  return {
    ...prev,
    profile: { ...prev.profile, metrics },
    workoutPlan: plan,
    schedule: respreadSchedule(prev, plan, completed),
    nutritionPlan: calculateNutritionPlan(metrics),
    completedWorkoutDates: [...completed].sort(),
  };
}

export default function App() {
  // Re-renders the whole tree when the day changes, so no screen keeps showing yesterday's date-based numbers until something else triggers it.
  const today = useToday();
  const [isBooting, setIsBooting] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [appState, setAppState] = useState<AppState | null>(null);
  const [isStandaloneWelcomeOpen, setIsStandaloneWelcomeOpen] = useState(false);
  const [isWelcomeGuideOpen, setIsWelcomeGuideOpen] = useState(false);
  /** An automatic snapshot offered because the device's data looks lost, and the pre-reset copy offered for undo. */
  const [restoreOffer, setRestoreOffer] = useState<Snapshot | null>(null);
  const [undoResetSnapshot, setUndoResetSnapshot] = useState<Snapshot | null>(null);
  const [deletedFood, setDeletedFood] = useState<FoodEntry | null>(null);
  const { cancel: cancelRestTimer } = useRestTimer();

  // Stored data that can't be read must reach the error screen (with its reset button), not leave the boot spinner up forever.
  const [bootError, setBootError] = useState<Error | null>(null);
  /** The last automatic save did not go through (storage full or refused): what was entered since is only in memory until it does. */
  const [saveFailed, setSaveFailed] = useState(false);
  if (bootError) throw bootError;

  useEffect(() => {
    (async () => {
      try {
        if (closedAfterUnrememberedSignIn()) {
          const previous = await getSessionUserId();
          if (previous) quietSession(previous);
          forgetCloudSignIn();
          await clearSession();
          setRememberMe(true);
        }
        let sessionUserId = await getSessionUserId();
        // A guest never lands on the sign-in screen after a refresh: if the session pointer is gone but the guest flag is set, reopen the guest.
        if (!sessionUserId && isGuestFlagSet()) sessionUserId = await ensureGuestSession();
        setUserId(sessionUserId);
        if (sessionUserId) {
          let loaded = await loadState(sessionUserId);
          // A guest whose data is missing or unreadable is recreated with defaults rather than sent through onboarding.
          if (!loaded && sessionUserId === GUEST_USER_ID) {
            await ensureGuestSession();
            loaded = await loadState(sessionUserId);
          }
          setAppState(loaded);
          if (!hasMeaningfulData(loaded)) setRestoreOffer(pickRestorableSnapshot(await snapshotStore.list(sessionUserId), sessionUserId));
        }
        else if ((await storageService.getUsers()).length === 0) {
          // No profile on the device: if automatic snapshots survived, offer them before anything else.
          const offer = pickRestorableSnapshot(await snapshotStore.list());
          if (offer) setRestoreOffer(offer);
          // First launch of the installed app on a device with no profile yet: offer to load a backup instead of showing an empty app.
          else if (isStandalone() && !hasSeenStandaloneWelcome()) setIsStandaloneWelcomeOpen(true);
          // A brand-new device in a browser: the short introduction (data stays on the device, install first, how to back up).
          else if (!hasSeenWelcomeGuide()) setIsWelcomeGuideOpen(true);
        }
      } catch (err) {
        setBootError(err instanceof Error ? err : new Error(String(err)));
      } finally {
        setIsBooting(false);
      }
    })();
  }, []);

  // Safety net: whatever happens to the storage reads above, the boot screen never stays up longer than this. A load that finishes
  // later still updates the app when it completes.
  useEffect(() => {
    const timer = setTimeout(() => setIsBooting(false), BOOT_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    // Best-effort and independent of the boot sequence above - never gates hydration.
    void requestPersistentStorage();
  }, []);

  useEffect(() => {
    // Fire-and-forget, but a failure is shown: new entries are only in memory until the write goes through, so the person must know to back up.
    if (!userId || !appState) return;
    storageService.saveAppState(userId, appState).then(
      () => setSaveFailed(false),
      () => setSaveFailed(true),
    );
  }, [userId, appState]);

  // Routine automatic copy of the data: a few seconds after the last change (the store itself limits how often it actually writes).
  useEffect(() => {
    if (!userId || !appState) return;
    const timer = setTimeout(() => void snapshotStore.saveDaily(userId, appState).catch(() => undefined), 15_000);
    return () => clearTimeout(timer);
  }, [userId, appState]);

  // Keeps the fixed week written ahead: fills the weeks that came into range, and a date whose hand-picked entry was cleared.
  useEffect(() => {
    if (!appState?.fixedWeek) return;
    const filled = fillFixedWeek(appState.workoutPlan, appState.schedule, appState.fixedWeek, today, appState.completedWorkoutDates);
    if (filled !== appState.schedule) setAppState((prev) => (prev ? { ...prev, schedule: filled } : prev));
  }, [appState, today]);

  // The dates the calorie target changed on are kept, so a change made today (an accepted correction, a new weight) does not rewrite how the days before it are
  // judged. The screens read the state with that history on its plan.
  const trackedTarget = appState?.nutritionPlan.targetCalories;
  const hasTargetHistory = !!appState?.targetHistory;
  useEffect(() => {
    if (!userId || trackedTarget === undefined) return;
    setAppState((prev) => (prev ? trackTargetHistory(prev, today) : prev));
  }, [userId, trackedTarget, hasTargetHistory, today]);
  const displayState = useMemo(() => (appState ? attachTargetHistory(appState) : appState), [appState]);

  // The profile weight follows the average of the last completed week once it is a kilo or more away (see profileWeightSync). Each finished week is looked
  // at once, the first time the app is open after it ends: a weight typed into the profile by hand is not overwritten later in the week, and a single
  // weigh-in never counts. The new targets are announced, and it can be turned off in the profile.
  const [weightSyncNote, setWeightSyncNote] = useState<string | null>(null);
  const weightSyncSeenWeek = useRef<string | null>(null);
  const weightSyncMetrics = appState?.profile.metrics;
  const weightSyncLogs = appState?.weightLogs;
  const weightSyncPlanKcal = appState?.nutritionPlan.targetCalories;
  useEffect(() => {
    if (!userId || !weightSyncMetrics || !weightSyncLogs || weightSyncMetrics.autoWeightUpdate === false) return;
    const week = getLatestSyncWeekStart(weightSyncLogs, today);
    if (!week) return;
    const storageKey = `macrolift-weight-sync-week-${userId}`;
    let seen = weightSyncSeenWeek.current;
    if (seen === null) {
      try {
        seen = localStorage.getItem(storageKey);
      } catch {
        // Storage blocked: the week is only remembered until the app is closed.
      }
    }
    if (seen === week) return;
    weightSyncSeenWeek.current = week;
    try {
      localStorage.setItem(storageKey, week);
    } catch {
      // See above.
    }
    const suggestion = getWeightSyncSuggestion({ metrics: weightSyncMetrics, weightLogs: weightSyncLogs, today });
    if (!suggestion) return;
    const kcalAfter = calculateNutritionPlan({ ...weightSyncMetrics, weightKg: suggestion.suggestedKg }).targetCalories;
    const delta = weightSyncPlanKcal === undefined ? 0 : kcalAfter - weightSyncPlanKcal;
    const kg = suggestion.suggestedKg.toLocaleString('he-IL', { maximumFractionDigits: 1 });
    handleUpdateProfileFull({ weightKg: suggestion.suggestedKg });
    setWeightSyncNote(
      `המשקל בפרופיל עודכן ל-${kg} ק״ג לפי הממוצע השבועי${Math.abs(delta) >= 5 ? `, והיעד ${delta > 0 ? 'עלה' : 'ירד'} בכ-${Math.abs(delta)} קק״ל` : ''}`,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- handleUpdateProfileFull is recreated every render and only reads state through setAppState.
  }, [userId, weightSyncMetrics, weightSyncLogs, weightSyncPlanKcal, today]);

  /** The guest's data moved to an account's own profile. Loaded first and switched in one step, so no save lands on the wrong profile. */
  const switchProfile = useCallback(async (newUserId: string) => {
    const loaded = await loadState(newUserId);
    setUserId(newUserId);
    setAppState(loaded);
  }, []);
  // A sign-in the server ended (a password change on another device) leads back to the opening screen. The data on the device stays.
  const cloud = useCloudSync(userId, appState, setAppState, switchProfile, () => void handleLogout());
  const [resetError, setResetError] = useState<string | null>(null);

  async function handleAuthenticated(newUserId: string) {
    setUserId(newUserId);
    const loaded = await loadState(newUserId);
    setAppState(loaded);
    if (!hasMeaningfulData(loaded)) setRestoreOffer(pickRestorableSnapshot(await snapshotStore.list(newUserId), newUserId));
  }

  /** Puts a snapshot's data back. The current data is copied first, so even a restore can be undone. Resolves false if it failed. */
  async function handleRestoreSnapshot(snapshot: Snapshot): Promise<boolean> {
    try {
      const restored = stateFromSnapshot(snapshot, appState);
      if (!restored) return false;
      if (userId && appState) await snapshotStore.saveSafety(userId, appState, 'before-restore').catch(() => undefined);
      if (userId) {
        await storageService.saveAppState(userId, restored);
      } else {
        await restoreProfileFromSnapshot(snapshot.userId, restored);
        setUserId(snapshot.userId);
      }
      setAppState(restored);
      setRestoreOffer(null);
      setUndoResetSnapshot(null);
      return true;
    } catch {
      return false;
    }
  }

  function declineRestoreOffer() {
    if (restoreOffer) markSnapshotsDismissed(restoreOffer.userId);
    setRestoreOffer(null);
  }

  /**
   * Pull-to-refresh: asks the service worker to check for a newer app version (the update prompt appears if one exists)
   * and re-reads the saved data from storage, so edits made in another tab or window show up.
   */
  async function handleRefresh() {
    try {
      const registration = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
      await registration?.update();
    } catch {
      // Offline or no service worker (dev): refreshing the data below still works.
    }
    if (userId) {
      const fresh = await loadState(userId);
      if (fresh) setAppState(fresh);
      await cloud.controls.syncNow();
    }
  }

  function handleOnboardingComplete(
    profile: UserProfile,
    _previewNutritionPlan: NutritionPlan,
    workoutPlan: WorkoutPlan,
  ) {
    setUndoResetSnapshot(null);
    // The calorie estimate reads how long the plan's sessions are, which the onboarding screen did not know yet.
    const metrics = withSessionMinutes(profile.metrics, workoutPlan);
    setAppState({
      profile: { ...profile, metrics },
      nutritionPlan: calculateNutritionPlan(metrics),
      workoutPlan,
      progress: [],
      weightLogs: [],
      progressPhotos: [],
      schedule: [],
      foodLog: [],
      stepLogs: [],
      circumferenceLogs: [],
      circumferenceGoals: {},
    });
  }

  function handleUndoDeleteFood() {
    const entry = deletedFood;
    setDeletedFood(null);
    if (!entry) return;
    setAppState((prev) => (prev && !prev.foodLog.some((f) => f.id === entry.id) ? { ...prev, foodLog: [...prev.foodLog, entry] } : prev));
  }

  async function handleReset(deleteCopies = false) {
    cancelRestTimer();
    setDeletedFood(null);
    try {
      await cloud.removeCloudCopy();
    } catch {
      setResetError(RESET_OFFLINE);
      return;
    }
    if (userId && deleteCopies) {
      await snapshotStore.removeAllFor(userId).catch(() => {});
      setUndoResetSnapshot(null);
      markSnapshotsDismissed(userId);
    } else if (userId && appState) {
      // Copy first, then delete: if the copy can't be written the reset still proceeds (the user confirmed it), just without undo.
      const copy = await snapshotStore.saveSafety(userId, appState, 'before-reset').catch(() => null);
      setUndoResetSnapshot(copy);
      markSnapshotsDismissed(userId);
    }
    if (userId) await storageService.deleteAppState(userId);
    setAppState(null);
  }

  async function handleLogout() {
    // The rest timer belongs to whoever started it, not to the next person on this device.
    cancelRestTimer();
    await cloud.signOut();
    setRememberMe(true);
    setDeletedFood(null);
    clearSession();
    setUserId(null);
    setAppState(null);
  }

  /** Ticks (or un-ticks) a set, storing the weight / reps typed for it. Logs to today unless a date is given. */
  function toggleSet(dayId: string, exercise: Pick<Exercise, 'id' | 'name'>, setIndex: number, log?: SetLog, date: string = todayIso()) {
    setAppState((prev) =>
      prev
        ? { ...prev, progress: toggleSetEntry(prev.progress, { dayId, exerciseId: exercise.id, exerciseName: exercise.name, date, setIndex, log }) }
        : prev,
    );
  }

  /** Corrects the weight / reps of a set that was already ticked (today, or on the date being logged). */
  function updateSetLog(dayId: string, exercise: Pick<Exercise, 'id' | 'name'>, setIndex: number, log: SetLog, date: string = todayIso()) {
    setAppState((prev) =>
      prev
        ? { ...prev, progress: updateSetLogEntry(prev.progress, { dayId, exerciseId: exercise.id, exerciseName: exercise.name, date, setIndex, log }) }
        : prev,
    );
  }

  function handleSaveWeightLog(date: string, weightKg: number, notes?: string) {
    setAppState((prev) => {
      if (!prev) return prev;
      const existing = prev.weightLogs.find((l) => l.date === date);
      const entry: WeightLog = { id: existing?.id ?? crypto.randomUUID(), date, weightKg, notes };
      const withoutEntry = prev.weightLogs.filter((l) => l.date !== date);
      return { ...prev, weightLogs: [...withoutEntry, entry] };
    });
  }

  /** Merges a bulk-pasted batch of weigh-ins into the existing history (same date -> update, new date -> add), then re-sorts chronologically. */
  function handleBulkImportWeightLogs(entries: BulkWeightEntry[]) {
    setAppState((prev) => {
      if (!prev) return prev;
      const byDate = new Map(prev.weightLogs.map((log) => [log.date, log]));
      for (const entry of entries) {
        const existing = byDate.get(entry.date);
        byDate.set(entry.date, {
          id: existing?.id ?? crypto.randomUUID(),
          date: entry.date,
          weightKg: entry.weightKg,
          notes: existing?.notes,
        });
      }
      const weightLogs = Array.from(byDate.values()).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
      return { ...prev, weightLogs };
    });
  }

  function handleDeleteWeightLog(id: string) {
    setAppState((prev) => (prev ? { ...prev, weightLogs: prev.weightLogs.filter((l) => l.id !== id) } : prev));
  }

  /**
   * Unlike other mutations (which go through the generic fire-and-forget autosave effect),
   * this persists eagerly and awaits the write before touching React state: a progress photo
   * is the mutation most likely to hit the localStorage quota, and the caller (ProgressPhotos)
   * needs to know synchronously whether it actually saved, so it can show a specific error
   * instead of the photo silently disappearing on the next reload.
   */
  async function handleAddPhoto(photo: Omit<ProgressPhoto, 'id'>): Promise<void> {
    if (!appState || !userId) return;
    const entry: ProgressPhoto = { ...photo, id: crypto.randomUUID() };
    const nextState = { ...appState, progressPhotos: [...appState.progressPhotos, entry] };
    await storageService.saveAppState(userId, nextState);
    setAppState(nextState);
  }

  /** Edits a progress photo's date and/or weight snapshot in place (the image itself is untouched, so this never risks the storage quota). */
  function handleUpdatePhoto(id: string, patch: Partial<Pick<ProgressPhoto, 'date' | 'weightKg'>>) {
    setAppState((prev) =>
      prev ? { ...prev, progressPhotos: prev.progressPhotos.map((p) => (p.id === id ? { ...p, ...patch } : p)) } : prev,
    );
  }

  function handleDeletePhoto(id: string) {
    setAppState((prev) =>
      prev ? { ...prev, progressPhotos: prev.progressPhotos.filter((p) => p.id !== id) } : prev,
    );
  }

  /** Applies an AI progress-review's suggested daily calorie delta, recomputing macros for the new target. */
  function handleApplyCalorieAdjustment(deltaKcal: number) {
    setAppState((prev) => {
      if (!prev) return prev;
      // A cut never takes the target under the minimum.
      const applied = clampPlanDelta(prev.nutritionPlan, deltaKcal);
      const targetCalories = prev.nutritionPlan.targetCalories + applied;
      const macros = calculateMacros(targetCalories, prev.profile.metrics.weightKg, prev.profile.metrics.gender);
      return {
        ...prev,
        nutritionPlan: {
          ...prev.nutritionPlan,
          targetCalories,
          macros,
          calorieDeficitOrSurplus: Math.round(targetCalories - prev.nutritionPlan.tdee),
          ...(prev.nutritionPlan.targetMin !== undefined ? { targetMin: Math.max(prev.nutritionPlan.targetMin + applied, 0) } : {}),
          ...(prev.nutritionPlan.targetMax !== undefined ? { targetMax: Math.max(prev.nutritionPlan.targetMax + applied, 0) } : {}),
        },
      };
    });
  }

  /** Accepts a calorie correction suggested by the weight-trend check: recalculates the target, range and macros, and restarts the check from today. */
  function handleApplyTargetAdjustment(deltaKcal: number) {
    setAppState((prev) => (prev ? applyTargetAdjustment(prev, deltaKcal, todayIso()) : prev));
  }

  /** Sets (or clears, with 0) the personal TDEE correction from the calibration card and recalculates the calorie and macro targets. */
  function handleSetTdeeAdjustment(adjustmentKcal: number) {
    setAppState((prev) => (prev ? applyTdeeAdjustment(prev, adjustmentKcal) : prev));
  }

  /** A finish waiting for the answer "with what was done, or mark everything?". */
  const [pendingFinish, setPendingFinish] = useState<{ dayId: string; date: string; done: number; total: number } | null>(null);

  /** Marks the date as trained. With `markAll`, the sets still open are ticked too; otherwise the sets stay exactly as logged. */
  function finishDay(dayId: string, date: string, markAll: boolean) {
    setPendingFinish(null);
    // The workout is over, so there is no next set to rest for.
    cancelRestTimer();
    setAppState((prev) => {
      if (!prev) return prev;
      const day = prev.workoutPlan.days.find((d) => d.id === dayId);
      if (!day) return prev;
      const completedWorkoutDates = prev.completedWorkoutDates?.includes(date)
        ? prev.completedWorkoutDates
        : [...(prev.completedWorkoutDates ?? []), date];
      return { ...prev, progress: markAll ? markAllSetsDone(prev.progress, day, date) : prev.progress, completedWorkoutDates };
    });
  }

  /** "Finish workout": asks first when sets are still open. */
  function handleQuickCompleteDay(dayId: string, date: string = todayIso()) {
    const day = appState?.workoutPlan.days.find((d) => d.id === dayId);
    if (!appState || !day) return;
    const { done, total } = countDaySets(appState.progress, day, date);
    if (done >= total) finishDay(dayId, date, false);
    else setPendingFinish({ dayId, date, done, total });
  }

  function handleSetSchedule(date: string, dayId: string, customLabel?: string) {
    setAppState((prev) => {
      if (!prev) return prev;
      const withoutDate = prev.schedule.filter((s) => s.date !== date);
      const entry: WorkoutScheduleEntry = { date, dayId, customLabel };
      return { ...prev, schedule: [...withoutDate, entry] };
    });
  }

  /** Sets the training weekdays that repeat every week (null: back to filling the calendar by hand). */
  function handleSetFixedWeek(weekdays: number[] | null) {
    setAppState((prev) => {
      if (!prev) return prev;
      const schedule = applyFixedWeek(prev.workoutPlan, prev.schedule, weekdays, todayIso(), prev.completedWorkoutDates);
      const { fixedWeek: _previous, ...rest } = prev;
      return weekdays ? { ...rest, schedule, fixedWeek: weekdays } : { ...rest, schedule };
    });
  }

  /** Clears both the day's scheduled workout AND any completed-set records for that date, so the calendar/dashboard stop showing it as done. */
  function handleClearSchedule(date: string) {
    setAppState((prev) =>
      prev
        ? {
            ...prev,
            schedule: prev.schedule.filter((s) => s.date !== date),
            progress: prev.progress.filter((p) => p.date !== date),
            completedWorkoutDates: prev.completedWorkoutDates?.filter((d) => d !== date),
          }
        : prev,
    );
  }

  /** Takes back "finish workout": only what the finish itself ticked is unticked. */
  function handleUndoCompleteDay(dayId: string, date: string = todayIso()) {
    setAppState((prev) =>
      prev
        ? {
            ...prev,
            progress: undoFinish(prev.progress, dayId, date),
            // Un-marking a date also drops it from the marked-dates list, otherwise it would keep counting as trained.
            completedWorkoutDates: prev.completedWorkoutDates?.filter((d) => d !== date),
          }
        : prev,
    );
  }

  function handleAddFood(entry: Omit<FoodEntry, 'id'>) {
    setAppState((prev) => {
      if (!prev) return prev;
      const newEntry: FoodEntry = {
        ...entry,
        id: crypto.randomUUID(),
        time: entry.time ?? new Date().toTimeString().slice(0, 5),
      };
      return { ...prev, foodLog: [...prev.foodLog, newEntry] };
    });
  }

  /** Stars a logged food (or un-stars it) so it can be added again in one tap. */
  function handleToggleFavorite(entry: FoodEntry | FoodTemplate) {
    setAppState((prev) => (prev ? { ...prev, favoriteFoods: toggleFavoriteFood(prev.favoriteFoods ?? [], entry) } : prev));
  }

  function handleSaveMeal(name: string, entries: FoodEntry[]) {
    setAppState((prev) => (prev ? { ...prev, savedMeals: addSavedMeal(prev.savedMeals ?? [], name, entries) } : prev));
  }

  function handleDeleteSavedMeal(id: string) {
    setAppState((prev) => (prev ? { ...prev, savedMeals: (prev.savedMeals ?? []).filter((m) => m.id !== id) } : prev));
  }

  function handleDeleteFood(id: string) {
    const entry = appState?.foodLog.find((f) => f.id === id);
    if (entry) setDeletedFood(entry);
    setAppState((prev) => (prev ? { ...prev, foodLog: prev.foodLog.filter((f) => f.id !== id) } : prev));
  }

  /** Applies an in-place edit to a logged food entry (e.g. correcting an AI-estimated value). */
  function handleUpdateFood(id: string, updates: Partial<Omit<FoodEntry, 'id' | 'date' | 'meal'>>) {
    setAppState((prev) =>
      prev
        ? { ...prev, foodLog: prev.foodLog.map((f) => (f.id === id ? { ...f, ...updates } : f)) }
        : prev,
    );
  }

  /** Upserts the step count for one date (replaces any existing entry for that date). */
  function handleSaveSteps(date: string, steps: number) {
    setAppState((prev) => {
      if (!prev) return prev;
      return { ...prev, stepLogs: saveStepsForDate(prev.stepLogs, date, steps) };
    });
  }

  function handleSaveStepGoal(goal: number, mode: 'weekly' | 'daily') {
    setAppState((prev) => (prev ? applyStepGoal(prev, goal, mode) : prev));
  }

  /** Upserts a circumference check-in for one date (replaces any existing entry for that date). */
  function handleSaveCircumferenceEntry(date: string, measurements: BodyMeasurements) {
    setAppState((prev) => {
      if (!prev) return prev;
      const existing = prev.circumferenceLogs.find((c) => c.date === date);
      const entry: CircumferenceEntry = { id: existing?.id ?? crypto.randomUUID(), date, ...measurements };
      const withoutDate = prev.circumferenceLogs.filter((c) => c.date !== date);
      return { ...prev, circumferenceLogs: [...withoutDate, entry] };
    });
  }

  function handleDeleteCircumferenceEntry(id: string) {
    setAppState((prev) =>
      prev ? { ...prev, circumferenceLogs: prev.circumferenceLogs.filter((c) => c.id !== id) } : prev,
    );
  }

  function handleSaveCircumferenceGoals(goals: CircumferenceGoals) {
    setAppState((prev) => (prev ? { ...prev, circumferenceGoals: goals } : prev));
  }

  /** Swaps one exercise in the active plan for a physiologically-equivalent alternative, keeping its sets/rest. */
  function handleSwapExercise(dayId: string, exerciseId: string, alternative: ExerciseAlternative) {
    setAppState((prev) => {
      if (!prev) return prev;
      const days = prev.workoutPlan.days.map((day) => {
        if (day.id !== dayId) return day;
        return {
          ...day,
          exercises: day.exercises.map((exercise) =>
            exercise.id === exerciseId ? buildSwappedExercise(exercise, alternative) : exercise,
          ),
        };
      });
      return { ...prev, workoutPlan: { ...prev.workoutPlan, days } };
    });
  }

  /** Restores a swapped exercise back to the one originally in the plan. */
  function handleRevertExercise(dayId: string, exerciseId: string) {
    setAppState((prev) => {
      if (!prev) return prev;
      const days = prev.workoutPlan.days.map((day) => {
        if (day.id !== dayId) return day;
        return {
          ...day,
          exercises: day.exercises.map((exercise) =>
            exercise.id === exerciseId ? revertSwappedExercise(exercise) : exercise,
          ),
        };
      });
      return { ...prev, workoutPlan: { ...prev.workoutPlan, days } };
    });
  }

  /** Full profile edit from the Profile tab - recalculates nutrition targets immediately, and regenerates the workout plan when the weekly training frequency changed. */
  function handleUpdateProfileFull(rawUpdates: Partial<UserMetrics>) {
    setAppState((current) => {
      if (!current) return current;
      const compute = (stored: AppState): AppState => {
        // Only what the saved correction really does carries over: a new weight or profile never brings a hidden part back.
        const prev = { ...stored, profile: { ...stored.profile, metrics: withAppliedCorrection(stored.profile.metrics) } };
        const updates = withTargetWeightBookkeeping(prev.profile.metrics, rawUpdates, prev.weightLogs, todayIso());
        const updatedMetrics = { ...prev.profile.metrics, ...updates };
        const newNutritionPlan = calculateNutritionPlan(updatedMetrics);

        // A plan the user built by hand is never regenerated behind their back: only the profile and the calorie targets change.
        if (prev.workoutPlan.isCustom) {
          return { ...prev, profile: { ...prev.profile, metrics: updatedMetrics }, nutritionPlan: newNutritionPlan };
        }

        // Another training place, equipment or level means a different program, even at the same frequency.
        if (trainingSetupChanged(prev.profile.metrics, updatedMetrics)) {
          return applyProgramToState(prev, suggestSplitType(updatedMetrics.trainingDaysPerWeek), updatedMetrics.trainingDaysPerWeek, updates);
        }

        if (updates.trainingDaysPerWeek && updates.trainingDaysPerWeek !== prev.profile.metrics.trainingDaysPerWeek) {
          return applyProgramToState(prev, suggestSplitType(updates.trainingDaysPerWeek), updates.trainingDaysPerWeek, updates);
        }

        // A new training experience reshapes the gym program (beginner swaps, advanced variations): same split and frequency, rebuilt.
        if (gymExperienceChanged(prev.profile.metrics, updatedMetrics)) {
          return applyProgramToState(prev, prev.workoutPlan.splitType, prev.workoutPlan.daysPerWeek, updates);
        }

        // A new muscle emphasis rebuilds the current program (same split and frequency) with the emphasis applied.
        if (updates.targetFocus !== undefined && updates.targetFocus !== (prev.profile.metrics.targetFocus ?? 'balanced')) {
          return applyProgramToState(prev, prev.workoutPlan.splitType, prev.workoutPlan.daysPerWeek, updates);
        }

        return {
          ...prev,
          profile: { ...prev.profile, metrics: updatedMetrics },
          nutritionPlan: newNutritionPlan,
        };
      };
      const next = compute(current);
      return followProfileSteps(current, trackGoalChange(current, next, todayIso()));
    });
  }

  /** Uses `kcal` of the day's remaining target against the week's overshoot (the day's target is lowered by it), or takes it back with 0. */
  function handleSetTodayOffset(date: string, kcal: number) {
    setAppState((prev) => {
      if (!prev) return prev;
      const current = getActiveAdjustment(prev.weeklyBalance, date) ?? { weekStart: getWeekStart(date) };
      const { todayOffset: _previous, ...rest } = current;
      return { ...prev, weeklyBalance: kcal > 0 ? { ...rest, todayOffset: { date, kcal: Math.round(kcal) } } : rest };
    });
  }

  // An offset belongs to the day it was made on: once that day is over, its numbers stand as the closed day counts them (what was not eaten is saved).
  const offsetDate = appState?.weeklyBalance?.todayOffset?.date;
  useEffect(() => {
    if (offsetDate && offsetDate < today) handleSetTodayOffset(offsetDate, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the handler only reads state through setAppState.
  }, [offsetDate, today]);

  /** Marks a day as done eating (its unspent target then counts as saved) or opens it again. Only the latest month is kept. */
  function handleSetFoodDayClosed(date: string, closed: boolean) {
    setAppState((prev) => {
      if (!prev) return prev;
      const rest = (prev.closedFoodDays ?? []).filter((d) => d !== date);
      const next = closed ? [...rest, date].slice(-31) : rest;
      return { ...prev, closedFoodDays: next.length > 0 ? next : undefined };
    });
  }

  /** Saves the periods (cut, bulk...) the user edited on the progress screen. */
  function handleSavePhases(phases: GoalPhase[]) {
    setAppState((prev) => (prev ? { ...prev, phases } : prev));
  }

  /** Replaces the entire app state with an imported backup, running it through the same normalization boot-time data goes through. */
  async function handleImportAppState(data: AppState): Promise<void> {
    if (!userId) return;
    const restored = sanitizeAppState(data);
    if (!restored) throw new Error('Backup data is not a valid app state');
    if (appState) await snapshotStore.saveSafety(userId, appState, 'before-import').catch(() => undefined);
    // Persist before touching React state, so a storage failure (e.g. quota) rejects here
    // and leaves the user's existing data fully intact instead of half-restored.
    await storageService.saveAppState(userId, restored);
    setAppState(restored);
  }

  /** Regenerates the workout plan and nutrition targets to match a new weekly training frequency. */

  /** Stores the user's pick from the weekly rebalance modal. Everything is scoped to the current week and lapses on its own after it. */
  function handleApplyRebalance(choice: RebalanceChoice) {
    setAppState((prev) => {
      if (!prev) return prev;
      const today = todayIso();
      const current = getActiveAdjustment(prev.weeklyBalance, today) ?? { weekStart: getWeekStart(today) };
      return { ...prev, weeklyBalance: applyRebalanceChoice(current, choice) };
    });
  }

  /** Removes the extra steps a calorie rebalance added to the week's step total (the "make up the overshoot by walking" choice). */
  function handleClearStepRebalance() {
    setAppState((prev) => {
      if (!prev?.weeklyBalance?.steps) return prev;
      const { steps: _removed, ...rest } = prev.weeklyBalance;
      return { ...prev, weeklyBalance: rest };
    });
  }

  /** What walking above the step goal does: lowers what the coming days need (calories untouched), or is added to that day's calories. */
  function handleSaveStepMode(mode: StepMode) {
    setAppState((prev) => (prev ? { ...prev, stepMode: mode } : prev));
  }

  /** The user's answer for the week of `weekStart` about steps beyond the week's total: turn them into calories, keep them as steps, or take the answer back (null). */
  function handleSetStepSurplus(weekStart: string, choice: StepSurplusChoice | null) {
    setAppState((prev) => {
      if (!prev) return prev;
      const { [weekStart]: _old, ...rest } = prev.stepSurplus ?? {};
      const next = sanitizeStepSurplus(choice ? { ...rest, [weekStart]: choice } : rest);
      const { stepSurplus: _prev, ...without } = prev;
      return next ? { ...without, stepSurplus: next } : without;
    });
  }

  function handleSaveCustomPlan(plan: WorkoutPlan) {
    setAppState((prev) => (prev ? applyCustomPlanToState(prev, plan) : prev));
  }

  function handleApplyProgram(splitType: WorkoutSplitType, daysPerWeek: TrainingDaysPerWeek) {
    setAppState((prev) => (prev ? applyProgramToState(prev, splitType, daysPerWeek) : prev));
  }

  if (isBooting) {
    return <BootScreen />;
  }

  const restorePrompt = restoreOffer ? (
    <SnapshotRestorePrompt
      snapshot={restoreOffer}
      onRestore={async () => {
        if (!(await handleRestoreSnapshot(restoreOffer))) throw new Error('restore failed');
      }}
      onDecline={declineRestoreOffer}
    />
  ) : null;

  if (!userId) {
    return (
      <>
        <UpdatePrompt />
        <Auth onAuthenticated={handleAuthenticated} />
        {restorePrompt}
        {isWelcomeGuideOpen && (
          <WelcomeGuide
            onClose={() => {
              markWelcomeGuideSeen();
              setIsWelcomeGuideOpen(false);
            }}
          />
        )}
        {isStandaloneWelcomeOpen && (
          <StandaloneRestorePrompt
            onRestored={(restoredUserId) => {
              markStandaloneWelcomeSeen();
              setIsStandaloneWelcomeOpen(false);
              void handleAuthenticated(restoredUserId);
            }}
            onStartFresh={() => {
              markStandaloneWelcomeSeen();
              setIsStandaloneWelcomeOpen(false);
            }}
          />
        )}
      </>
    );
  }

  if (!appState) {
    return (
      <>
        <UpdatePrompt />
        <Suspense fallback={<BootScreen />}>
          <Onboarding onComplete={handleOnboardingComplete} />
        </Suspense>
        {restorePrompt}
        {!restoreOffer && undoResetSnapshot && <UndoResetBar onUndo={async () => {
          await handleRestoreSnapshot(undoResetSnapshot);
        }} />}
      </>
    );
  }

  return (
    <PullToRefresh onRefresh={handleRefresh}>
      {pendingFinish && (
        <FinishWorkoutDialog
          done={pendingFinish.done}
          total={pendingFinish.total}
          onFinish={(markAll) => finishDay(pendingFinish.dayId, pendingFinish.date, markAll)}
          onClose={() => setPendingFinish(null)}
        />
      )}
      <UpdatePrompt />
      {deletedFood && <UndoDeleteBar key={deletedFood.id} name={deletedFood.name} onUndo={handleUndoDeleteFood} onDone={() => setDeletedFood(null)} />}
      {saveFailed && appState && (
        <div role="alert" className="fixed inset-x-0 top-0 z-[90] flex items-center justify-center gap-3 bg-red-600 px-3 py-2 text-center text-xs font-bold text-white">
          <span>לא ניתן לשמור את הנתונים במכשיר. מה שהוזן עכשיו עלול ללכת לאיבוד.</span>
          <button type="button" onClick={() => void exportBackup(appState)} className="shrink-0 rounded-lg bg-white px-2.5 py-1 text-red-700">
            גבה עכשיו
          </button>
        </div>
      )}
      {resetError && <Toast message={resetError} onDismiss={() => setResetError(null)} />}
      {cloud.conflict && <CloudConflictModal cloud={cloud.conflict.cloud} device={appState} onChoose={cloud.resolveConflict} />}
      {weightSyncNote && <Toast message={weightSyncNote} onDismiss={() => setWeightSyncNote(null)} />}
      <CloudContext.Provider value={cloud.controls}>
        <Dashboard
          appState={displayState ?? appState}
          onToggleSet={toggleSet}
          onUpdateSetLog={updateSetLog}
          onSwapExercise={handleSwapExercise}
          onRevertExercise={handleRevertExercise}
          onSaveWeightLog={handleSaveWeightLog}
          onBulkImportWeightLogs={handleBulkImportWeightLogs}
          onDeleteWeightLog={handleDeleteWeightLog}
          onAddPhoto={handleAddPhoto}
          onDeletePhoto={handleDeletePhoto}
          onUpdatePhoto={handleUpdatePhoto}
          onApplyCalorieAdjustment={handleApplyCalorieAdjustment}
          onSetTdeeAdjustment={handleSetTdeeAdjustment}
          onApplyTargetAdjustment={handleApplyTargetAdjustment}
          onQuickCompleteDay={handleQuickCompleteDay}
          onUndoCompleteDay={handleUndoCompleteDay}
          onSetSchedule={handleSetSchedule}
          onSetFixedWeek={handleSetFixedWeek}
          onClearSchedule={handleClearSchedule}
          onAddFood={handleAddFood}
          onToggleFavorite={handleToggleFavorite}
          onSaveMeal={handleSaveMeal}
          onDeleteSavedMeal={handleDeleteSavedMeal}
          onDeleteFood={handleDeleteFood}
          onUpdateFood={handleUpdateFood}
          onSaveSteps={handleSaveSteps}
          onSaveStepGoal={handleSaveStepGoal}
          onSaveCircumferenceEntry={handleSaveCircumferenceEntry}
          onDeleteCircumferenceEntry={handleDeleteCircumferenceEntry}
          onSaveCircumferenceGoals={handleSaveCircumferenceGoals}
          onApplyProgram={handleApplyProgram}
          onSaveCustomPlan={handleSaveCustomPlan}
          onApplyRebalance={handleApplyRebalance}
          onUpdateProfileFull={handleUpdateProfileFull}
          onSavePhases={handleSavePhases}
          onSetFoodDayClosed={handleSetFoodDayClosed}
          onSetTodayOffset={handleSetTodayOffset}
          onImportAppState={handleImportAppState}
          onSaveStepMode={handleSaveStepMode}
          onSetStepSurplus={handleSetStepSurplus}
          onClearStepRebalance={handleClearStepRebalance}
          userId={userId}
          onRestoreSnapshot={handleRestoreSnapshot}
          onReset={handleReset}
          onLogout={handleLogout}
        />
        <Suspense fallback={null}>
          <AICoachDrawer appState={displayState ?? appState} userId={userId} onAddFood={handleAddFood} />
        </Suspense>
      </CloudContext.Provider>
      {restorePrompt}
    </PullToRefresh>
  );
}

/** Brief boot-time placeholder while the session/app state loads from storage. */
function BootScreen() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-3 bg-zinc-50 dark:bg-zinc-950">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lime-400 text-zinc-950">
        <Dumbbell className="h-6 w-6" strokeWidth={2.5} />
      </div>
      <div className="h-1 w-24 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
        <div className="h-full w-1/2 animate-pulse rounded-full bg-lime-400" />
      </div>
    </div>
  );
}
