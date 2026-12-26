import { clearScreenToReturnTo, rememberScreen, screenToReturnTo } from '../utils/chunkRecovery';
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { canUndoFinish } from '../utils/finishWorkout';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  BookOpen,
  Calendar as CalendarIcon,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  Database,
  Download,
  Dumbbell,
  Maximize2,
  FileSpreadsheet,
  Flame,
  Footprints,
  HelpCircle,
  LayoutDashboard,
  List,
  LogOut,
  Moon,
  Pencil,
  Play,
  Rocket,
  Ruler,
  RotateCcw,
  Scale,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Target,
  TrendingUp,
  Upload,
  User as UserIcon,
  UtensilsCrossed,
  Weight,
} from 'lucide-react';
import BalancedRing from './BalancedRing';
import CalibrationCard from './CalibrationCard';
import TargetCheckCard from './TargetCheckCard';
import WeightTargetCard from './WeightTargetCard';
import CalorieAdjustControl from './CalorieAdjustControl';
import MobileTabBar from './MobileTabBar';
import ProfileWeightSyncCard from './ProfileWeightSyncCard';
import AppVersionCard from './AppVersionCard';
import CloudAccountCard from './CloudAccountCard';
import AdminBadge from './AdminBadge';
import CloudInvite from './CloudInvite';
import PhasePicker, { ALL_PHASES, PhasesEditorModal } from './PhasePicker';
import { PHASE_LABELS, filterLogsToPhase, getEffectivePhases, getPhaseStats, photosForPhase } from '../utils/phases';
import PrivacyTermsModal from './PrivacyTermsModal';
import WeeklyTrendNoteCard from './WeeklyTrendNoteCard';
import { getCurrentWeight, getWeightTargetProgress } from '../utils/weightTarget';
import { COVERAGE_TOLERANCE_KCAL, describeCoverage, describeRoom, getOpenRebalanceDebtKcal, getOvershootCoverage, getRebalanceDebtKcal, getWeekBreakdown, shouldOfferRebalance, type OvershootCoverage } from '../utils/overshoot';
import { useAdjustmentForDate, useEffectiveWeeklyBalance } from '../hooks/useEffectiveWeeklyBalance';
import { getStepBankDebtKcal, getStepMode, type StepMode, type StepSurplusChoice } from '../utils/weeklySteps';
import { describeRangeShort, getCalorieRange } from '../utils/calorieRange';
import DesktopSidebar from './DesktopSidebar';
import VideoModal from './VideoModal';
import ExerciseSwapModal from './ExerciseSwapModal';
import RestTimer from './RestTimer';
import WeightTracker from './WeightTracker';
import ProgressPhotos from './ProgressPhotos';
import TransparencyModal from './TransparencyModal';
import WorkoutCalendar from './WorkoutCalendar';
const Academy = lazy(() => import('./Academy'));
import FoodTracker from './FoodTracker';
import Settings from './Settings';
import { ThemeToggleButton } from './ThemeToggle';
import StepsTracker from './StepsTracker';
import { getBaseStepGoal } from '../utils/stepGoalSync';
import { formatMacro } from '../utils/formatMacro';
import RestTimerWidget from './RestTimerWidget';
import RestFinishedAlert from './RestFinishedAlert';
import RestTimerMiniBar from './RestTimerMiniBar';
import GuidedTour, { type TourStep } from './GuidedTour';
import HelpCenterModal from './HelpCenterModal';
import PwaInstallModal from './PwaInstallModal';
import SectionErrorBoundary from './SectionErrorBoundary';
import ExerciseSets from './ExerciseSets';
import WorkoutMode from './WorkoutMode';
import DateField from './DateField';
import WeeklySummaryCard from './WeeklySummaryCard';
import PlanBuilder from './PlanBuilder';
import WeeklyVolume from './WeeklyVolume';
import { getLastSessionLog, isPersonalRecord } from '../utils/setLogs';
import WelcomeGuide from './WelcomeGuide';
import { storageService } from '../services/storageService';
import { getFrequencyRecommendation } from '../data/workoutTemplates';
import PwaInstallBanner from './PwaInstallBanner';
import { useInstallBanner } from '../hooks/useInstallBanner';
import { daysSince as daysSinceTimestamp, exportBackup, getLastBackupAt, hasLoggedMealOrWorkout, shouldShowBackupReminder, snoozeBackupReminder } from '../utils/backupExport';
import BackupReminder from './BackupReminder';
import { hasSeenTour, markTourSeen } from '../utils/tourState';
import { DEMO_USER_ID } from '../utils/demoData';
import { useRestTimer } from '../context/restTimerContext';
import HeroCarousel, { type HeroSlide } from './HeroCarousel';
import TabBackdrop from './TabBackdrop';
import DailyMealsModal from './DailyMealsModal';
import CircumferenceTracker from './CircumferenceTracker';
import ResetConfirmModal from './ResetConfirmModal';
import ImportConfirmModal from './ImportConfirmModal';
import EditProfileModal from './EditProfileModal';
import { hasSampleDetails } from '../utils/localProfiles';
import Toast from './Toast';
import AutoBackupCard from './AutoBackupCard';
import type { Snapshot } from '../services/snapshotStore';
import { BODY_TYPE_OPTIONS } from '../data/bodyTypes';
import { buildWeeklySummaries, daysSince, formatDateDisplay, getWeekStart, todayIso } from '../utils/weightCalculations';
import { getWorkoutWeekProgress, getDefaultRestSeconds, getPreviousPerformances } from '../utils/workoutStats';
import { useToday } from '../hooks/useToday';
import { getWeeklyCoachInsight } from '../utils/coachInsights';
import {
  buildWeekGrid,
  CUSTOM_DAY_ID,
  getScheduleForDate,
  getTodaysPlanDay,
  isDayCompleted,
  REST_DAY_ID,
  SPLIT_SHORT_LABELS,
  workoutLetter,
  type CalendarDay,
} from '../utils/scheduleHelpers';
import ProgramSwitcherModal from './ProgramSwitcherModal';
import { useIsMobile } from '../hooks/useIsMobile';
import WorkoutDayBanner from './WorkoutDayBanner';
import RebalanceModal, { type RebalanceChoice } from './RebalanceModal';
import {
  buildRebalanceOptions,
  getDailyTargets,
  getStepAllowanceKcal,
  getStepAppliedKcal,
  getTomorrowAdjustments,
} from '../utils/weeklyBalance';
import QuickDayEditSheet from './QuickDayEditSheet';
import { sumTotals, type DailyTotals } from '../utils/nutritionLog';
import type { BulkWeightEntry } from '../utils/bulkWeightParser';
import { buildAppStateCsv } from '../utils/csvExport';
import { parseBackupFile, type RestoreSummary } from '../utils/backupValidation';
import RestoreResultModal, { type RestoreResult } from './RestoreResultModal';
import { useIsInCloud } from '../hooks/useCloudSync';
import type {
  AppState,
  DayWorkout,
  Exercise,
  ExerciseAlternative,
  FavoriteFood,
  FoodEntry,
  FoodPer100g,
  FoodTemplate,
  SavedMeal,
  ProgressPhoto,
  SetLog,
  SetProgressEntry,
  TrainingDaysPerWeek,
  WorkoutSplitType,
  WeightLog,
  WorkoutScheduleEntry,
} from '../types/fitness';
import type {
  BodyMeasurements,
  CircumferenceGoals,
  Goal,
  GoalIntensity,
  NutritionPlan,
  UserMetrics,
  WeeklyBalanceAdjustment,
  WorkoutPlan,
  GoalPhase,
} from '../types/fitness';

interface DashboardProps {
  appState: AppState;
  onToggleSet: (dayId: string, exercise: Pick<Exercise, 'id' | 'name'>, setIndex: number, log?: SetLog, date?: string) => void;
  onUpdateSetLog: (dayId: string, exercise: Pick<Exercise, 'id' | 'name'>, setIndex: number, log: SetLog, date?: string) => void;
  onSwapExercise: (dayId: string, exerciseId: string, alternative: ExerciseAlternative) => void;
  onRevertExercise: (dayId: string, exerciseId: string) => void;
  onSaveWeightLog: (date: string, weightKg: number, notes?: string) => void;
  onBulkImportWeightLogs: (entries: BulkWeightEntry[]) => void;
  onDeleteWeightLog: (id: string) => void;
  onAddPhoto: (photo: Omit<ProgressPhoto, 'id'>) => Promise<void>;
  onDeletePhoto: (id: string) => void;
  onUpdatePhoto: (id: string, patch: Partial<Pick<ProgressPhoto, 'date' | 'weightKg'>>) => void;
  onApplyCalorieAdjustment: (deltaKcal: number) => void;
  onSetTdeeAdjustment: (adjustmentKcal: number) => void;
  /** Adds (or removes, if negative) calories from the daily target after the weight trend showed it was off. */
  onApplyTargetAdjustment: (deltaKcal: number) => void;
  onQuickCompleteDay: (dayId: string, date?: string) => void;
  onUndoCompleteDay: (dayId: string, date?: string) => void;
  onSetSchedule: (date: string, dayId: string, customLabel?: string) => void;
  onClearSchedule: (date: string) => void;
  onSetFixedWeek: (weekdays: number[] | null) => void;
  onToggleFavorite: (entry: FoodEntry | FoodTemplate) => void;
  onSaveMeal: (name: string, entries: FoodEntry[]) => void;
  onDeleteSavedMeal: (id: string) => void;
  onAddFood: (entry: Omit<FoodEntry, 'id'>) => void;
  onDeleteFood: (id: string) => void;
  onUpdateFood: (id: string, updates: Partial<Omit<FoodEntry, 'id' | 'date' | 'meal'>>) => void;
  onSaveSteps: (date: string, steps: number) => void;
  onSaveStepGoal: (goal: number, mode: 'weekly' | 'daily') => void;
  onSaveCircumferenceEntry: (date: string, measurements: BodyMeasurements) => void;
  onDeleteCircumferenceEntry: (id: string) => void;
  onSaveCircumferenceGoals: (goals: CircumferenceGoals) => void;
  onApplyProgram: (split: WorkoutSplitType, days: TrainingDaysPerWeek) => void;
  onSaveCustomPlan: (plan: WorkoutPlan) => void;
  onApplyRebalance: (choice: RebalanceChoice) => void;
  onUpdateProfileFull: (updates: Partial<UserMetrics>) => void;
  onSavePhases: (phases: GoalPhase[]) => void;
  onSetFoodDayClosed: (date: string, closed: boolean) => void;
  onSetTodayOffset: (date: string, kcal: number) => void;
  onImportAppState: (data: AppState) => Promise<void>;
  onSaveStepMode: (mode: StepMode) => void;
  onSetStepSurplus: (weekStart: string, choice: StepSurplusChoice | null) => void;
  onClearStepRebalance: () => void;
  userId: string;
  onRestoreSnapshot: (snapshot: Snapshot) => Promise<boolean>;
  onReset: (deleteCopies: boolean) => void | Promise<void>;
  onLogout: () => void;
}

// ---------------------------------------------------------------------------
// Dashboard shell (nav + tabs)
// ---------------------------------------------------------------------------

// 'calendar' has no top-level tab anymore - it's nested inside the workout tab as a
// small sub-tab. 'academy' stays a valid render target (reachable from the profile
// shortcut card and the hero carousel's third slide) but isn't in the 5-item nav below.
type Tab = 'dashboard' | 'workout' | 'nutrition' | 'progress' | 'academy' | 'profile';

const NAV_ITEMS: { id: Tab; label: string; shortLabel: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'דשבורד', shortLabel: 'דשבורד', icon: LayoutDashboard },
  { id: 'workout', label: 'אימון', shortLabel: 'אימון', icon: Dumbbell },
  { id: 'nutrition', label: 'תזונה', shortLabel: 'תזונה', icon: UtensilsCrossed },
  { id: 'progress', label: 'התקדמות', shortLabel: 'התקדמות', icon: TrendingUp },
  { id: 'profile', label: 'פרופיל', shortLabel: 'פרופיל', icon: UserIcon },
];

const BANNER_DISMISSED_KEY = 'macrolift-workout-banner-dismissed';

function readDismissedBannerDate(): string | null {
  try {
    return localStorage.getItem(BANNER_DISMISSED_KEY);
  } catch {
    return null;
  }
}

/** Stable empty list so memo dependencies don't change on every render when no dates are stored. */
const NO_DATES: string[] = [];
const NO_FAVORITES: FavoriteFood[] = [];
const NO_SAVED_MEALS: SavedMeal[] = [];

const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    tab: 'dashboard',
    title: 'ברוכים הבאים ל-MacroLift! 👋',
    body: 'סיור קצר שיראה לכם את הכלים המרכזיים: שקילה, תזונה בהקלטה קולית, אימון וטיימר מנוחה, תמונות התקדמות וגיבוי הנתונים. אפשר לדלג בכל שלב, ולחזור לסיור דרך מסך הפרופיל.',
  },
  {
    id: 'weight',
    tab: 'progress',
    target: 'weight-entry',
    title: 'שקילת בוקר וגרף מגמה',
    body: 'מזינים כאן את המשקל כל בוקר. ככל שמצטברות שקילות מופיע גרף מגמה, ואפשר לסנן אותו לפי שבוע אחרון, חודש, 3 חודשים או כל הזמן, ולבחור בין קו חלק, נקודות או שטח מוצלל.',
  },
  {
    id: 'voice',
    tab: 'nutrition',
    target: 'voice-meal',
    title: 'הקלטה מהירה ב-AI 🎙️',
    body: 'לוחצים ומספרים בדיבור חופשי מה אכלתם, למשל "אכלתי 200 גרם חזה עוף וכוס אורז". ה-AI מזהה את המאכלים, מעריך גרמים וערכים תזונתיים, ואתם בודקים, מתקנים ומוסיפים ליומן.',
  },
  {
    id: 'workout',
    tab: 'workout',
    target: 'rest-timer',
    title: 'אימון וטיימר המנוחה הגלובלי',
    body: 'מסמנים סט שהושלם בתוכנית האימון וטיימר מנוחה מתחיל אוטומטית, או שמפעילים אותו ידנית כאן. הטיימר ממשיך לרוץ גם כשעוברים למסכים אחרים (סרגל קטן מעל התפריט מראה את הזמן), ובסיום תשמעו צפצופים ותראו הבהוב ירוק.',
  },
  {
    id: 'photos',
    tab: 'progress',
    target: 'progress-photos',
    title: 'תמונות התקדמות ומאמן ה-AI',
    body: 'מעלים תמונה עם תאריך. כשיש שתיים לפחות אפשר להשוות לפני / אחרי, ללחוץ על "ניתוח התקדמות עם AI", ולהמשיך בדיון עם המאמן על הממצאים ועל הצעדים הבאים.',
  },
  {
    id: 'backup',
    tab: 'profile',
    target: 'backup',
    title: 'גיבוי נתונים (JSON)',
    body: 'בלי חשבון המידע נשמר רק במכשיר הזה, ותמונות ההתקדמות נשארות בו גם עם חשבון. "גיבוי נתונים" יוצר קובץ JSON שאפשר להעביר למכשיר אחר ולשחזר שם, ובכך גם מגנים על המידע אם משנים טלפון או מנקים את הדפדפן.',
  },
];

/** With an account the data is kept already, so the tour has no backup stop. */
const ACCOUNT_TOUR_STEPS = TOUR_STEPS.filter((step) => step.id !== 'backup').map((step) => ({ ...step, body: step.body.replace('תמונות התקדמות וגיבוי הנתונים', 'ותמונות התקדמות') }));

export default function Dashboard({
  appState,
  onToggleSet,
  onUpdateSetLog,
  onSwapExercise,
  onRevertExercise,
  onSaveWeightLog,
  onBulkImportWeightLogs,
  onDeleteWeightLog,
  onAddPhoto,
  onDeletePhoto,
  onUpdatePhoto,
  onApplyCalorieAdjustment,
  onSetTdeeAdjustment,
  onApplyTargetAdjustment,
  onQuickCompleteDay,
  onUndoCompleteDay,
  onSetSchedule,
  onClearSchedule,
  onSetFixedWeek,
  onAddFood,
  onToggleFavorite,
  onSaveMeal,
  onDeleteSavedMeal,
  onDeleteFood,
  onUpdateFood,
  onSaveSteps,
  onSaveStepGoal,
  onSaveCircumferenceEntry,
  onDeleteCircumferenceEntry,
  onSaveCircumferenceGoals,
  onApplyProgram,
  onSaveCustomPlan,
  onApplyRebalance,
  onUpdateProfileFull,
  onSavePhases,
  onSetFoodDayClosed,
  onSetTodayOffset,
  onImportAppState,
  onSaveStepMode,
  onSetStepSurplus,
  onClearStepRebalance,
  userId,
  onRestoreSnapshot,
  onReset,
  onLogout,
}: DashboardProps) {
  // Normally the dashboard; after reloading for a new version, the screen that was being opened.
  const [tab, setTab] = useState<Tab>(() => (screenToReturnTo() as Tab | null) ?? 'dashboard');
  const [isUpdatedNoticeOpen, setIsUpdatedNoticeOpen] = useState(() => screenToReturnTo() !== null);
  useEffect(() => clearScreenToReturnTo(), []);
  // Which workout sub-view the workout screen opens on. Plain navigation always lands on "today's workout"; only the
  const effectiveWeeklyBalance = useEffectiveWeeklyBalance(appState);
  const adjustmentForDate = useAdjustmentForDate(appState);
  // dashboard's "full calendar" link asks for the calendar.
  const [workoutEntryView, setWorkoutEntryView] = useState<WorkoutView>('today');
  // Opening a screen starts it from the top (the page scroll would otherwise carry over from the previous screen); tapping the
  // tab you are already on scrolls back to its top instead.
  const goToTab = (next: Tab) => {
    rememberScreen(next);
    window.scrollTo({ top: 0, behavior: next === tab ? 'smooth' : 'instant' });
    setTab(next);
  };
  const selectTab = (next: Tab) => {
    setWorkoutEntryView('today');
    goToTab(next);
  };
  const openWorkoutCalendar = () => {
    setWorkoutEntryView('calendar');
    goToTab('workout');
  };
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [isInstallGuideOpen, setIsInstallGuideOpen] = useState(false);
  const [isFoodRebalanceOpen, setIsFoodRebalanceOpen] = useState(false);
  const restTimerStatus = useRestTimer().status;
  const [isTourOpen, setIsTourOpen] = useState(false);
  const isInCloud = useIsInCloud();
  const profileId = appState.profile.id;

  // First launch for a new profile: start the tour once (the demo account is a showcase, so it skips it).
  useEffect(() => {
    if (profileId === DEMO_USER_ID || hasSeenTour()) return;
    const id = setTimeout(() => {
      markTourSeen();
      setIsTourOpen(true);
    }, 900);
    return () => clearTimeout(id);
  }, [profileId]);

  return (
    <div className="flex min-h-svh bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
      {/* Ambient background glows - fixed to the viewport so they read as soft, persistent lighting */}
      <div className="pointer-events-none fixed -top-24 -right-24 -z-10 h-[420px] w-[420px] rounded-full bg-lime-500/5 blur-[120px] dark:bg-lime-500/10" />
      <div className="pointer-events-none fixed -bottom-24 -left-24 -z-10 h-[420px] w-[420px] rounded-full bg-emerald-500/5 blur-[120px] dark:bg-emerald-500/10" />

      <RestFinishedAlert />

      {isTourOpen && <GuidedTour steps={isInCloud ? ACCOUNT_TOUR_STEPS : TOUR_STEPS} onNavigate={(t) => selectTab(t as Tab)} onClose={() => { setIsTourOpen(false); selectTab('dashboard'); }} />}

      {/* App-wide rest timer: the full card on the workout screen, a compact bar above the nav everywhere else */}
      {restTimerStatus !== 'idle' &&
        (tab === 'workout' ? <RestTimer /> : <RestTimerMiniBar onOpenWorkout={() => selectTab('workout')} />)}

      {/* A very light shade behind the iPhone status bar, only so the clock and battery stay readable over scrolled content; the hero photo itself
          runs to the top edge untouched. */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-30 h-[env(safe-area-inset-top)] bg-gradient-to-b from-black/25 to-transparent md:hidden" />

      {/* Sidebar - desktop / tablet: an icon rail that opens on hover, or stays open when pinned */}
      <DesktopSidebar
        items={NAV_ITEMS}
        active={tab === 'academy' ? 'profile' : tab}
        homeId="dashboard"
        onSelect={selectTab}
        onReset={() => setIsResetConfirmOpen(true)}
        onLogout={onLogout}
      />

      {/* Main content */}
      <main className="relative flex-1 overflow-y-auto px-4 pb-[calc(9rem+env(safe-area-inset-bottom))] pt-[max(calc(env(safe-area-inset-top)+1rem),3rem)] sm:px-6 md:pb-10 md:pt-6 lg:px-10 lg:pt-10">
        {/* Theme toggle for phones (they have no header): part of the page, so it scrolls away instead of floating over what is being read. */}
        <div className="absolute left-4 top-[max(env(safe-area-inset-top),1rem)] z-30 md:hidden">
          <ThemeToggleButton />
        </div>
        {TAB_BACKDROPS[tab] && (
          <TabBackdrop key={`backdrop-${tab}`} src={TAB_BACKDROPS[tab].src} focus={TAB_BACKDROPS[tab].focus} compact={TAB_BACKDROPS[tab].compact} />
        )}
        <div key={`screen-${tab}`} className="relative mx-auto max-w-5xl animate-tab-in motion-reduce:animate-none">
          {/* One boundary per screen (keyed by tab): a crash stays on that screen while the navigation and the other tabs keep working. */}
          <SectionErrorBoundary key={tab} section={tab}>
          {tab === 'dashboard' && (
            <DashboardTab
              appState={appState}
              onApplyTargetAdjustment={onApplyTargetAdjustment}
              onUpdateProfileFull={onUpdateProfileFull}
              onSetFoodDayClosed={onSetFoodDayClosed}
              onSetTodayOffset={onSetTodayOffset}
              onApplyProgram={onApplyProgram}
              onApplyRebalance={onApplyRebalance}
              onQuickCompleteDay={onQuickCompleteDay}
              onUndoCompleteDay={onUndoCompleteDay}
              onSetSchedule={onSetSchedule}
              onSaveWeightLog={onSaveWeightLog}
              onSaveSteps={onSaveSteps}
              onSaveStepGoal={onSaveStepGoal}
              onSaveStepMode={onSaveStepMode}
              onSetStepSurplus={onSetStepSurplus}
              onClearStepRebalance={onClearStepRebalance}
              onDeleteFood={onDeleteFood}
              onUpdateFood={onUpdateFood}
              onNavigate={selectTab}
              onOpenWorkoutCalendar={openWorkoutCalendar}
              onOpenInstallGuide={() => setIsInstallGuideOpen(true)}
            />
          )}
          {tab === 'workout' && workoutEntryView !== 'calendar' && <h1 className="sr-only">אימון</h1>}
          {tab === 'workout' && (
            <WorkoutPlanTab
              initialView={workoutEntryView}
              workoutPlan={appState.workoutPlan}
              schedule={appState.schedule}
              progress={appState.progress}
              completedDates={appState.completedWorkoutDates ?? NO_DATES}
              onToggleSet={onToggleSet}
              onUpdateSetLog={onUpdateSetLog}
              onSaveCustomPlan={onSaveCustomPlan}
              onSwapExercise={onSwapExercise}
              onRevertExercise={onRevertExercise}
              onQuickCompleteDay={onQuickCompleteDay}
              onUndoCompleteDay={onUndoCompleteDay}
              onSetSchedule={onSetSchedule}
              onClearSchedule={onClearSchedule}
              onSetFixedWeek={onSetFixedWeek}
              fixedWeek={appState.fixedWeek}
              daysPerWeek={appState.profile.metrics.trainingDaysPerWeek}
              trainingLocation={appState.profile.metrics.trainingLocation}
              onApplyProgram={onApplyProgram}
            />
          )}
          {tab === 'nutrition' && <h1 className="sr-only">תזונה</h1>}
          {tab === 'nutrition' && (
            <FoodTracker
              closedFoodDays={appState.closedFoodDays}
              onSetDayClosed={onSetFoodDayClosed}
              onSetTodayOffset={onSetTodayOffset}
              foodLog={appState.foodLog}
              nutritionPlan={appState.nutritionPlan}
              adjustmentFor={adjustmentForDate}
              metrics={appState.profile.metrics}
              onApplyTargetAdjustment={onApplyTargetAdjustment}
              onOpenRebalance={() => setIsFoodRebalanceOpen(true)}
              onAddFood={onAddFood}
              favoriteFoods={appState.favoriteFoods ?? NO_FAVORITES}
              savedMeals={appState.savedMeals ?? NO_SAVED_MEALS}
              onToggleFavorite={onToggleFavorite}
              onSaveMeal={onSaveMeal}
              onDeleteSavedMeal={onDeleteSavedMeal}
              onDeleteFood={onDeleteFood}
              onUpdateFood={onUpdateFood}
              onOpenInstallGuide={() => setIsInstallGuideOpen(true)}
            />
          )}
          {tab === 'nutrition' && (
            <RebalanceHost isOpen={isFoodRebalanceOpen} appState={appState} weeklyBalance={effectiveWeeklyBalance} onApply={onApplyRebalance} onSetDayClosed={onSetFoodDayClosed} onSetTodayOffset={onSetTodayOffset} onClose={() => setIsFoodRebalanceOpen(false)} />
          )}
          {tab === 'progress' && <h1 className="sr-only">התקדמות</h1>}
          {tab === 'progress' && (
            <ProgressTab
              weightLogs={appState.weightLogs}
              progressPhotos={appState.progressPhotos}
              goal={appState.profile.metrics.goal}
              goalIntensity={appState.profile.metrics.goalIntensity}
              onSaveWeightLog={onSaveWeightLog}
              onBulkImportWeightLogs={onBulkImportWeightLogs}
              onDeleteWeightLog={onDeleteWeightLog}
              onAddPhoto={onAddPhoto}
              onDeletePhoto={onDeletePhoto}
              onUpdatePhoto={onUpdatePhoto}
              appState={appState}
              onApplyCalorieAdjustment={onApplyCalorieAdjustment}
              onSetTdeeAdjustment={onSetTdeeAdjustment}
              onApplyTargetAdjustment={onApplyTargetAdjustment}
              onUpdateProfileFull={onUpdateProfileFull}
              onSavePhases={onSavePhases}
            />
          )}
          {tab === 'academy' && (
            <Suspense fallback={null}>
              <Academy />
            </Suspense>
          )}
          {tab === 'profile' && <h1 className="sr-only">פרופיל</h1>}
          {tab === 'profile' && (
            <ProfileTab
              appState={appState}
              onApplyProgram={onApplyProgram}
              onUpdateProfileFull={onUpdateProfileFull}
              onSaveCircumferenceEntry={onSaveCircumferenceEntry}
              onDeleteCircumferenceEntry={onDeleteCircumferenceEntry}
              onSaveCircumferenceGoals={onSaveCircumferenceGoals}
              onImportAppState={onImportAppState}
              userId={userId}
              onRestoreSnapshot={onRestoreSnapshot}
              onBulkImportWeightLogs={onBulkImportWeightLogs}
              onNavigate={selectTab}
              onRequestReset={() => setIsResetConfirmOpen(true)}
              onLogout={onLogout}
              onStartTour={() => setIsTourOpen(true)}
              onOpenInstallGuide={() => setIsInstallGuideOpen(true)}
            />
          )}
          </SectionErrorBoundary>
        </div>
      </main>

      {/* Bottom nav - mobile */}
      {isUpdatedNoticeOpen && <Toast message="יש גרסה חדשה של MacroLift. טענו אותה והחזרנו אותך לאותו מסך." onDismiss={() => setIsUpdatedNoticeOpen(false)} />}
      <MobileTabBar items={NAV_ITEMS} current={tab} highlight={tab === 'academy' ? 'profile' : undefined} onSelect={selectTab} />

      {isInstallGuideOpen && <PwaInstallModal appState={appState} onClose={() => setIsInstallGuideOpen(false)} />}

      {isResetConfirmOpen && (
        <ResetConfirmModal onConfirm={onReset} onClose={() => setIsResetConfirmOpen(false)} />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Dashboard tab
// ---------------------------------------------------------------------------

function DashboardTab({
  appState,
  onApplyTargetAdjustment,
  onUpdateProfileFull,
  onApplyProgram,
  onSetFoodDayClosed,
  onSetTodayOffset,
  onApplyRebalance,
  onQuickCompleteDay,
  onUndoCompleteDay,
  onSetSchedule,
  onSaveWeightLog,
  onSaveSteps,
  onSaveStepGoal,
  onSaveStepMode,
  onSetStepSurplus,
  onClearStepRebalance,
  onDeleteFood,
  onUpdateFood,
  onNavigate,
  onOpenWorkoutCalendar,
  onOpenInstallGuide,
}: {
  onApplyTargetAdjustment: (deltaKcal: number) => void;
  onUpdateProfileFull: (updates: Partial<UserMetrics>) => void;
  onSetFoodDayClosed: (date: string, closed: boolean) => void;
  onSetTodayOffset: (date: string, kcal: number) => void;
  onApplyProgram: (split: WorkoutSplitType, days: TrainingDaysPerWeek) => void;
  appState: AppState;
  onApplyRebalance: (choice: RebalanceChoice) => void;
  onQuickCompleteDay: (dayId: string, date?: string) => void;
  onUndoCompleteDay: (dayId: string, date?: string) => void;
  onSetSchedule: (date: string, dayId: string, customLabel?: string) => void;
  onSaveWeightLog: (date: string, weightKg: number, notes?: string) => void;
  onSaveSteps: (date: string, steps: number) => void;
  onSaveStepGoal: (goal: number, mode: 'weekly' | 'daily') => void;
  /** Removes the extra steps a calorie rebalance added to the week. */
  onSaveStepMode: (mode: StepMode) => void;
  onSetStepSurplus: (weekStart: string, choice: StepSurplusChoice | null) => void;
  onClearStepRebalance: () => void;
  onDeleteFood: (id: string) => void;
  onUpdateFood: (id: string, updates: Partial<Omit<FoodEntry, 'id' | 'date' | 'meal'>>) => void;
  onNavigate: (tab: Tab) => void;
  /** Opens the workout screen directly on its calendar view. */
  onOpenWorkoutCalendar: () => void;
  /** Opens the add-to-home-screen guide. */
  onOpenInstallGuide: () => void;
}) {
  const today = useToday();
  const targetProgress = useMemo(
    () => getWeightTargetProgress({ metrics: appState.profile.metrics, weightLogs: appState.weightLogs, today }),
    [appState.profile.metrics, appState.weightLogs, today],
  );
  // Once the target weight is reached the calorie check would still compare the trend with the old goal's pace, so it waits for the switch to maintenance.
  const targetReached = targetProgress?.status === 'reached' && appState.profile.metrics.goal !== 'maintain';
  const [isDailyMealsOpen, setIsDailyMealsOpen] = useState(false);
  const [editingDay, setEditingDay] = useState<string | null>(null);
  const isMobile = useIsMobile();
  const [isProgramModalOpen, setIsProgramModalOpen] = useState(false);
  const { profile, nutritionPlan, workoutPlan, weightLogs, progressPhotos, schedule, progress, stepLogs, foodLog } = appState;
  const completedDates = appState.completedWorkoutDates ?? NO_DATES;
  const [isRebalanceOpen, setIsRebalanceOpen] = useState(false);
  const [bannerDismissedDate, setBannerDismissedDate] = useState(readDismissedBannerDate);
  const [isCompletingDetails, setIsCompletingDetails] = useState(false);
  const installBanner = useInstallBanner();
  const [isBackupReminderVisible, setIsBackupReminderVisible] = useState(() => shouldShowBackupReminder(appState));
  // One message per visit: backup first, then installing, then the account invitation.
  const [hadBackupReminder] = useState(isBackupReminderVisible);
  const [hadInstallBanner] = useState(installBanner.isVisible);
  // A brand-new, still-empty profile in a browser tab: the moment to suggest installing first, so tracking starts inside the installed app.
  const isStorageFresh =
    appState.weightLogs.length === 0 &&
    appState.foodLog.length === 0 &&
    appState.progress.length === 0 &&
    appState.progressPhotos.length === 0 &&
    appState.stepLogs.length === 0;
  const todaysFoodEntries = useMemo(() => foodLog.filter((f) => f.date === today), [foodLog, today]);
  const eatenToday = useMemo(() => sumTotals(todaysFoodEntries), [todaysFoodEntries]);
  const weeklyBalance = useEffectiveWeeklyBalance(appState);
  const stepMode = getStepMode(appState);
  const baseStepGoal = getBaseStepGoal(appState);
  const tomorrowAdjustments = getTomorrowAdjustments(nutritionPlan, weeklyBalance, baseStepGoal, today, stepLogs);
  const todayTargets = useMemo(() => getDailyTargets(nutritionPlan, weeklyBalance, today), [nutritionPlan, weeklyBalance, today]);
  // Any surplus at all (even a few kcal over) offers the rebalance options, and it stays available after a choice so it can be revisited.
  const overshootCoverage = useMemo(
    () => getOvershootCoverage({ foodLog, plan: nutritionPlan, adjustment: weeklyBalance, today: today, todayClosed: (appState.closedFoodDays ?? []).includes(today) }),
    [foodLog, nutritionPlan, weeklyBalance, today, appState.closedFoodDays],
  );
  // An overshoot that the week's steps or its calorie balance already cover needs no action, so it is shown as covered and no rebalance is offered.
  // The rebalance is offered for the week's overshoot so far - earlier days included - not only when today is over, and stays available once chosen.
  const showRebalanceButton = shouldOfferRebalance(overshootCoverage);
  const openRebalanceKcal = getOpenRebalanceDebtKcal(overshootCoverage);
  // The week's walking against the step average the target assumes: more steps than planned means more to eat to keep the planned pace.
  // The rebalance options work from what is really left to make up (the week after the net step credit), so they agree with the coverage verdict.
  const todaysDay = useMemo(() => getTodaysPlanDay(workoutPlan, schedule, today), [workoutPlan, schedule, today]);
  const todaysDayCompleted = useMemo(
    () => completedDates.includes(today) || isDayCompleted(workoutPlan, progress, today, todaysDay.id),
    [workoutPlan, progress, todaysDay, completedDates, today],
  );

  // A workout the user planned for today (not rest/custom) and hasn't finished: remind them in-app.
  const plannedToday = useMemo(() => {
    const entry = getScheduleForDate(schedule, today);
    if (!entry || entry.dayId === REST_DAY_ID || entry.dayId === CUSTOM_DAY_ID) return undefined;
    const index = workoutPlan.days.findIndex((d) => d.id === entry.dayId);
    return index >= 0 ? { day: workoutPlan.days[index], letter: workoutLetter(workoutPlan.splitType, index) } : undefined;
  }, [schedule, workoutPlan, today]);
  const showWorkoutBanner = !!plannedToday && !todaysDayCompleted && bannerDismissedDate !== today;

  const latestPhotoDaysAgo = useMemo(() => {
    if (progressPhotos.length === 0) return null;
    const latest = [...progressPhotos].sort((a, b) => (a.date > b.date ? -1 : 1))[0];
    return daysSince(latest.date);
  }, [progressPhotos]);

  const showPhotoReminder = latestPhotoDaysAgo === null || latestPhotoDaysAgo >= 30;

  // The dashboard hero: one photo and the "start workout" action (today's focus is shown in the banner below it).
  // Its headline follows the calendar: done, planned, a rest day, or nothing planned.
  const isRestToday = getScheduleForDate(schedule, today)?.dayId === REST_DAY_ID;
  const heroSlides: HeroSlide[] = useMemo(() => {
    const hero = todaysDayCompleted
      ? { eyebrow: plannedToday?.day.dayLabel ?? '', headline: 'אימון היום הושלם 🎉', ctaLabel: 'לתוכנית האימונים' }
      : plannedToday
        ? { eyebrow: plannedToday.day.dayLabel, headline: 'אימון היום מחכה לך', ctaLabel: 'התחל אימון' }
        : isRestToday
          ? { eyebrow: '', headline: 'היום יום מנוחה', ctaLabel: 'לתוכנית האימונים' }
          : { eyebrow: '', headline: 'אין אימון משובץ להיום', ctaLabel: 'לתוכנית האימונים' };
    return [{ id: 'today', ...hero, onCta: () => onNavigate('workout') }];
  }, [plannedToday, todaysDayCompleted, isRestToday, onNavigate]);

  return (
    <div className="flex flex-col gap-6">
      <HeroCarousel slides={heroSlides} />

      <div>
        <h1 className="text-2xl font-extrabold text-zinc-900 dark:text-zinc-100">שלום, {profile.name} 👋</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">הנה סיכום היעדים והאימון שלך להיום</p>
      </div>

      {!hadBackupReminder && !hadInstallBanner && (
        <CloudInvite
          appState={appState}
          onOpenAccount={() => {
            onNavigate('profile');
            // The card is there once the profile screen has drawn.
            setTimeout(() => document.getElementById('cloud-account')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 400);
          }}
        />
      )}

      {hasSampleDetails(profile) && (
        <div role="status" className="glass-card flex flex-col gap-3 border-orange-400/30 bg-orange-400/10 p-4 sm:flex-row sm:items-center">
          <p className="flex-1 text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
            <strong>היעדים כאן הם דוגמה בלבד.</strong> הם מחושבים לפי אדם לדוגמה (גבר בן 25, 175 ס״מ, 70 ק״ג), לא לפיך.
          </p>
          <button type="button" onClick={() => setIsCompletingDetails(true)} className="btn-primary shrink-0">
            השלמת פרטים
          </button>
        </div>
      )}
      {isCompletingDetails && (
        <EditProfileModal
          metrics={profile.metrics}
          currentWeightKg={getCurrentWeight(weightLogs, profile.metrics.weightKg, todayIso()).kg}
          onSave={(updates) => {
            onUpdateProfileFull(updates);
            setIsCompletingDetails(false);
          }}
          onClose={() => setIsCompletingDetails(false)}
        />
      )}

      {isBackupReminderVisible && (
        <BackupReminder
          daysSinceBackup={getLastBackupAt() === null ? null : daysSinceTimestamp(getLastBackupAt() ?? 0)}
          onBackup={async () => {
            const result = await exportBackup(appState);
            if (result !== 'cancelled') setIsBackupReminderVisible(false);
            return result !== 'cancelled';
          }}
          onLater={() => {
            snoozeBackupReminder();
            setIsBackupReminderVisible(false);
          }}
        />
      )}

      {installBanner.isVisible && !hadBackupReminder && (
        <PwaInstallBanner
          variant={hasLoggedMealOrWorkout(appState) ? 'has-data' : isStorageFresh ? 'first-install' : 'default'}
          onOpen={onOpenInstallGuide}
          onDismiss={installBanner.dismiss}
        />
      )}

      {showWorkoutBanner && plannedToday && (
        <WorkoutDayBanner
          letter={plannedToday.letter}
          focus={plannedToday.day.focus}
          onStart={() => onNavigate('workout')}
          onDismiss={() => {
            setBannerDismissedDate(todayIso());
            try {
              localStorage.setItem(BANNER_DISMISSED_KEY, todayIso());
            } catch {
              // Not remembered across reloads; fine.
            }
          }}
        />
      )}

      <QuickCompleteButton
        day={todaysDay}
        isCompleted={todaysDayCompleted}
        canUndo={canUndoFinish(progress, completedDates, [todaysDay.id], today)}
        onQuickCompleteDay={onQuickCompleteDay}
        onUndoCompleteDay={onUndoCompleteDay}
      />

      {isMobile ? (
        <CollapsibleCard title="תובנת השבוע ורצפים" icon={Sparkles}>
          <CoachInsightCard goal={profile.metrics.goal} weightLogs={weightLogs} workoutPlan={workoutPlan} progress={progress} />
          <StreaksCard
            weightLogs={weightLogs}
            workoutPlan={workoutPlan}
            progress={progress}
            completedDates={completedDates}
            trainingDaysPerWeek={profile.metrics.trainingDaysPerWeek}
          />
        </CollapsibleCard>
      ) : (
        <CoachInsightCard goal={profile.metrics.goal} weightLogs={weightLogs} workoutPlan={workoutPlan} progress={progress} />
      )}

      {showPhotoReminder && progressPhotos.length > 0 && (
        <div className="glass-card flex items-center gap-3 border-orange-400/20 bg-orange-400/5 p-4">
          <AlertCircle className="h-5 w-5 shrink-0 text-orange-700 dark:text-orange-400" />
          <p className="flex-1 text-sm text-zinc-700 dark:text-zinc-300">
            עברו {latestPhotoDaysAgo} ימים מאז תמונת ההתקדמות האחרונה. זה הזמן לצלם עדכון בטאב "התקדמות".
          </p>
        </div>
      )}

      {!isMobile && (
        <ProgramCard
          splitType={workoutPlan.splitType}
          daysPerWeek={profile.metrics.trainingDaysPerWeek}
          onChangeProgram={() => setIsProgramModalOpen(true)}
        />
      )}

      <WeeklyCalendarWidget
        workoutPlan={workoutPlan}
        progress={progress}
        schedule={schedule}
        completedDates={completedDates}
        onSelectDay={setEditingDay}
        onNavigate={onOpenWorkoutCalendar}
      />

      {/* With the automatic update on (the default) the profile weight follows the weekly average by itself; this card is for those who turned it off. */}
      {profile.metrics.autoWeightUpdate === false && (
        <ProfileWeightSyncCard
          metrics={profile.metrics}
          weightLogs={weightLogs}
          nutritionPlan={nutritionPlan}
          onApply={(weightKg) => onUpdateProfileFull({ weightKg })}
        />
      )}

      <WeightTargetCard
        variant="banner"
        weightLogs={weightLogs}
        metrics={profile.metrics}
        onSetTarget={(targetKg) => onUpdateProfileFull({ targetWeightKg: targetKg ?? undefined })}
        onSwitchToMaintain={() => onUpdateProfileFull({ goal: 'maintain', goalIntensity: undefined, bulkingPlan: undefined })}
      />

      {!targetReached && (
        <WeeklyTrendNoteCard
          weightLogs={weightLogs}
          foodLog={foodLog}
          metrics={profile.metrics}
          profileCreatedAt={profile.createdAt}
          nutritionPlan={nutritionPlan}
          onApply={onApplyTargetAdjustment}
        />
      )}

      {!targetReached && (
        <TargetCheckCard
          variant="banner"
          weightLogs={weightLogs}
          foodLog={foodLog}
          metrics={profile.metrics}
          profileCreatedAt={profile.createdAt}
          nutritionPlan={nutritionPlan}
          onApply={onApplyTargetAdjustment}
        />
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <WeightTracker logs={weightLogs} onSave={onSaveWeightLog} compact />
        <NutritionCard
          metrics={profile.metrics}
          nutritionPlan={nutritionPlan}
          targets={todayTargets}
          rebalance={{ offered: showRebalanceButton, openKcal: openRebalanceKcal }}
          coverage={overshootCoverage}
          tomorrowReductionKcal={tomorrowAdjustments.calorieReductionKcal}
          onOpenRebalance={() => setIsRebalanceOpen(true)}
          onApplyTargetAdjustment={onApplyTargetAdjustment}
          eaten={eatenToday}
          onOpenDailyMeals={() => setIsDailyMealsOpen(true)}
        />
        {!isMobile && (
          <StreaksCard
            weightLogs={weightLogs}
            workoutPlan={workoutPlan}
            progress={progress}
            completedDates={completedDates}
            trainingDaysPerWeek={profile.metrics.trainingDaysPerWeek}
          />
        )}
      </div>

      <StepsTracker
        stepLogs={stepLogs}
        baseGoalSteps={baseStepGoal}
        goalMode={appState.stepGoalMode ?? 'weekly'}
        weeklyBalance={appState.weeklyBalance}
        weightKg={profile.metrics.weightKg}
        onSaveSteps={onSaveSteps}
        onSaveGoal={onSaveStepGoal}
        stepMode={stepMode}
        onSaveStepMode={onSaveStepMode}
        surplusChoice={appState.stepSurplus?.[getWeekStart(today)]}
        onSetSurplusChoice={(choice) => onSetStepSurplus(getWeekStart(today), choice)}
        bankKcal={stepMode === 'add_calories' ? getStepAllowanceKcal(weeklyBalance, today) : 0}
        bankDebtKcal={
          stepMode === 'add_calories'
            ? getStepBankDebtKcal({
                baseAdjustment: appState.weeklyBalance ? (({ stepAllowance: _a, stepAppliedToOvershoot: _b, carryInKcal: _c, ...rest }) => rest)(appState.weeklyBalance) : undefined,
                plan: nutritionPlan,
                stepLogs,
                foodLog,
                targetDailySteps: baseStepGoal,
                weightKg: profile.metrics.weightKg,
                today,
                carryInKcal: weeklyBalance?.carryInKcal ?? 0,
              })
            : 0
        }
        appliedKcal={stepMode === 'add_calories' ? getStepAppliedKcal(weeklyBalance, today) : 0}
        onClearRebalanceSteps={onClearStepRebalance}
      />

      <WeeklySummaryCard appState={appState} />

      {isDailyMealsOpen && (
        <DailyMealsModal
          entries={todaysFoodEntries}
          onUpdate={onUpdateFood}
          onDelete={onDeleteFood}
          onClose={() => setIsDailyMealsOpen(false)}
        />
      )}

      {editingDay && (
        <QuickDayEditSheet
          date={editingDay}
          workoutPlan={workoutPlan}
          progress={progress}
          schedule={schedule}
          completedDates={completedDates}
          onQuickCompleteDay={onQuickCompleteDay}
          onUndoCompleteDay={onUndoCompleteDay}
          onSetSchedule={onSetSchedule}
          onOpenFull={() => onNavigate('workout')}
          onClose={() => setEditingDay(null)}
        />
      )}

      <RebalanceHost isOpen={isRebalanceOpen} appState={appState} weeklyBalance={weeklyBalance} onApply={onApplyRebalance} onSetDayClosed={onSetFoodDayClosed} onSetTodayOffset={onSetTodayOffset} onClose={() => setIsRebalanceOpen(false)} />

      {isProgramModalOpen && (
        <ProgramSwitcherModal
          isCustomPlan={!!workoutPlan.isCustom}
          currentSplit={workoutPlan.splitType}
          currentDays={profile.metrics.trainingDaysPerWeek}
          location={profile.metrics.trainingLocation}
          onApply={onApplyProgram}
          onClose={() => setIsProgramModalOpen(false)}
        />
      )}
    </div>
  );
}

/**
 * The weekly balance screen ("the week is over by X, here is how to make it up") and the confirmation after a choice. One place for it, opened from the
 * home screen and from the food tab, so the overshoot can be dealt with where it is seen.
 */
function RebalanceHost({
  isOpen,
  appState,
  weeklyBalance,
  onApply,
  onSetDayClosed,
  onSetTodayOffset,
  onClose,
}: {
  isOpen: boolean;
  appState: AppState;
  /** Marks today as done eating (its unspent target then counts as saved), or opens it again. */
  onSetDayClosed: (date: string, closed: boolean) => void;
  onSetTodayOffset: (date: string, kcal: number) => void;
  /** The adjustment with the step mode applied (what every calorie screen reads). */
  weeklyBalance: WeeklyBalanceAdjustment | undefined;
  onApply: (choice: RebalanceChoice) => void;
  onClose: () => void;
}) {
  const today = useToday();
  const [toast, setToast] = useState<string | null>(null);
  const { foodLog, nutritionPlan } = appState;
  const todayClosed = (appState.closedFoodDays ?? []).includes(today);
  const coverage = useMemo(() => getOvershootCoverage({ foodLog, plan: nutritionPlan, adjustment: weeklyBalance, today, todayClosed }), [foodLog, nutritionPlan, weeklyBalance, today, todayClosed]);
  const weekDays = useMemo(() => (isOpen ? getWeekBreakdown({ foodLog, plan: nutritionPlan, adjustment: weeklyBalance, today }) : []), [isOpen, foodLog, nutritionPlan, weeklyBalance, today]);
  const options = useMemo(() => (isOpen ? buildRebalanceOptions(getRebalanceDebtKcal(coverage), nutritionPlan, today) : null), [isOpen, coverage, nutritionPlan, today]);
  return (
    <>
      {isOpen && options && (
        <RebalanceModal
          options={options}
          coverage={coverage}
          weekDays={weekDays}
          canWalkMore={getStepMode(appState) === 'balance_steps'}
          baseStepGoal={getBaseStepGoal(appState)}
          onToggleDayClosed={() => onSetDayClosed(today, !todayClosed)}
          onSetTodayOffset={(kcal) => onSetTodayOffset(today, kcal)}
          onChoose={(choice) => {
            onApply(choice);
            if (choice.kind !== 'keep') setToast('היעדים עודכנו וסונכרנו בהצלחה!');
          }}
          onClose={onClose}
        />
      )}
      {toast && <Toast message={toast} onDismiss={() => setToast(null)} />}
    </>
  );
}

/** Compact "current program" line on the home screen with a shortcut to switch it. */
function ProgramCard({
  splitType,
  daysPerWeek,
  onChangeProgram,
}: {
  splitType: WorkoutSplitType;
  daysPerWeek: number;
  onChangeProgram: () => void;
}) {
  return (
    <div className="glass-card flex items-center justify-between gap-3 p-3.5 sm:p-4">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-lime-400/10 text-lime-700 dark:text-lime-400">
          <Dumbbell className="h-5 w-5" />
        </span>
        <p className="text-sm font-bold leading-snug text-zinc-900 dark:text-zinc-100">
          תוכנית: <span className="text-lime-700 dark:text-lime-400">{SPLIT_SHORT_LABELS[splitType]}</span> • {daysPerWeek} ימים בשבוע
        </p>
      </div>
      <button
        type="button"
        onClick={onChangeProgram}
        className="shrink-0 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 transition hover:border-lime-400/50 hover:text-lime-700 dark:hover:text-lime-400"
      >
        שנה תוכנית ⚙️
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Hero banner
// ---------------------------------------------------------------------------

// The dashboard hero: one photo, with today's workout on top of it.
const TAB_BACKDROPS: Partial<Record<Tab, { src: string; focus: string; compact: boolean }>> = {
  dashboard: { src: '/images/dashboard-hero.webp', focus: '50% 18%', compact: false },
  workout: { src: '/images/hero-workout.webp', focus: '55% 14%', compact: true },
  nutrition: { src: '/images/hero-nutrition.webp', focus: '58% 40%', compact: true },
  progress: { src: '/images/hero-progress.webp', focus: '72% 35%', compact: true },
  profile: { src: '/images/hero-profile.webp', focus: '50% 8%', compact: true },
};

// ---------------------------------------------------------------------------
// Quick-complete "סיימתי אימון היום!" button
// ---------------------------------------------------------------------------

function QuickCompleteButton({
  day,
  isCompleted,
  canUndo,
  onQuickCompleteDay,
  onUndoCompleteDay,
}: {
  day: DayWorkout;
  isCompleted: boolean;
  canUndo: boolean;
  onQuickCompleteDay: (dayId: string, date?: string) => void;
  onUndoCompleteDay: (dayId: string, date?: string) => void;
}) {
  if (isCompleted) {
    return (
      <div className="flex items-center gap-2">
        <div className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-lime-400/40 bg-lime-400/10 px-4 py-3.5 text-sm font-bold text-lime-700 dark:text-lime-400">
          <Check className="h-4 w-4" />
          אימון היום הושלם! כל הכבוד 🎉
        </div>
        {canUndo && (
          <button
            type="button"
            onClick={() => onUndoCompleteDay(day.id)}
            aria-label="ביטול סימון הושלם"
            title="ביטול סימון הושלם"
            className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 transition hover:border-orange-400/40 hover:text-orange-700 dark:hover:text-orange-400 active:scale-95"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        )}
      </div>
    );
  }

  return (
    <button type="button" onClick={() => onQuickCompleteDay(day.id)} className="btn-primary justify-center py-3.5 text-sm">
      💪 סיימתי אימון היום!
    </button>
  );
}

// ---------------------------------------------------------------------------
// Weekly calendar widget (compact)
// ---------------------------------------------------------------------------

function WeeklyCalendarWidget({
  workoutPlan,
  progress,
  schedule,
  completedDates,
  onSelectDay,
  onNavigate,
}: {
  workoutPlan: WorkoutPlan;
  progress: SetProgressEntry[];
  schedule: WorkoutScheduleEntry[];
  completedDates: readonly string[];
  onSelectDay: (date: string) => void;
  onNavigate: () => void;
}) {
  const today = useToday();
  const days = useMemo(
    () => buildWeekGrid(today, workoutPlan, progress, schedule, completedDates),
    [today, workoutPlan, progress, schedule, completedDates],
  );
  const weekdayLetters = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'];

  return (
    <div className="glass-card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CalendarIcon className="h-4 w-4 text-lime-700 dark:text-lime-400" />
          <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">לוח השבוע</h2>
        </div>
        <button type="button" onClick={onNavigate} className="tap text-xs text-zinc-600 transition hover:text-lime-700 dark:text-zinc-400 dark:hover:text-lime-400">
          לצפייה בלוח המלא ←
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {days.map((day: CalendarDay, i) => (
          <button
            key={day.date}
            type="button"
            onClick={() => onSelectDay(day.date)}
            aria-label={`עריכת היום ${day.dayOfMonth}`}
            className={`flex flex-col items-center gap-1 rounded-lg border p-1.5 transition active:scale-95 sm:p-2 ${
              day.isToday
                ? 'border-lime-400/50 bg-lime-400/5 hover:bg-lime-400/10'
                : 'border-zinc-200 dark:border-zinc-800 bg-white/40 dark:bg-zinc-900/40 hover:border-lime-400/40'
            }`}
          >
            <span className="text-[11px] text-zinc-600 dark:text-zinc-400">{weekdayLetters[i]}</span>
            <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">{day.dayOfMonth}</span>
            {day.isCompleted ? (
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-lime-400 text-zinc-950">
                <Dumbbell className="h-2.5 w-2.5" />
              </span>
            ) : day.scheduled?.dayId === REST_DAY_ID ? (
              <span className="flex h-4 w-4 items-center justify-center text-zinc-500 dark:text-zinc-400">
                <Moon className="h-3 w-3" />
              </span>
            ) : day.scheduled ? (
              <span className="h-1.5 w-1.5 rounded-full bg-lime-400/70" />
            ) : (
              <span className="h-4 w-4" />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Smart coach insight card
// ---------------------------------------------------------------------------

/** A one-row card that opens on tap: the home screen stays short on a phone, and what is inside is a look-back more than something to act on. */
function CollapsibleCard({ title, icon: Icon, children }: { title: string; icon: typeof Sparkles; children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        className="glass-card flex w-full items-center justify-between gap-3 p-4 text-right transition hover:border-lime-400/30 sm:p-5"
      >
        <span className="flex items-center gap-2">
          <Icon className="h-4 w-4 text-lime-700 dark:text-lime-400" />
          <span className="font-bold text-zinc-900 dark:text-zinc-100">{title}</span>
        </span>
        <span className="flex items-center gap-1 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
          {isOpen ? 'הסתר' : 'הצג'}
          <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </span>
      </button>
      {isOpen && <div className="flex flex-col gap-3 animate-fade-in">{children}</div>}
    </div>
  );
}

function CoachInsightCard({
  goal,
  weightLogs,
  workoutPlan,
  progress,
}: {
  goal: UserMetrics['goal'];
  weightLogs: WeightLog[];
  workoutPlan: WorkoutPlan;
  progress: SetProgressEntry[];
}) {
  const insight = useMemo(
    () => getWeeklyCoachInsight({ goal, weightLogs, workoutPlan, progress }),
    [goal, weightLogs, workoutPlan, progress],
  );

  return (
    <div className="glass-card flex items-start gap-3 border-lime-400/20 bg-lime-400/5 p-4 sm:p-5">
      <span className="text-2xl leading-none">{insight.emoji}</span>
      <div className="min-w-0 flex-1">
        <p className="mb-0.5 flex items-center gap-1.5 text-xs font-bold text-lime-700 dark:text-lime-400">
          <Sparkles className="h-3.5 w-3.5" />
          תובנת השבוע מהמאמן
        </p>
        <p className="text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">{insight.message}</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Consistency / streaks card
// ---------------------------------------------------------------------------

function StreaksCard({
  weightLogs,
  workoutPlan,
  progress,
  completedDates,
  trainingDaysPerWeek,
}: {
  weightLogs: WeightLog[];
  workoutPlan: WorkoutPlan;
  progress: SetProgressEntry[];
  completedDates: readonly string[];
  trainingDaysPerWeek: number;
}) {
  const today = useToday();

  const weighInsThisWeek = useMemo(() => {
    const weekStart = getWeekStart(today);
    return buildWeeklySummaries(weightLogs).find((s) => s.weekStart === weekStart)?.daysLogged ?? 0;
  }, [weightLogs, today]);

  const workoutsThisWeek = useMemo(
    () => getWorkoutWeekProgress(workoutPlan, progress, trainingDaysPerWeek, today, completedDates).count,
    [workoutPlan, progress, trainingDaysPerWeek, today, completedDates],
  );

  const progressRatio = Math.min(
    (weighInsThisWeek / 7 + workoutsThisWeek / Math.max(trainingDaysPerWeek, 1)) / 2,
    1,
  );
  const message =
    progressRatio >= 0.8 ? '🏆 שבוע מנצח, כל הכבוד!' : progressRatio >= 0.4 ? '🔥 ממשיכים חזק, קדימה!' : '💪 בואו נניע את השבוע!';

  return (
    <div className="glass-card flex flex-col gap-4 p-5 transition hover:border-lime-400/30 hover:shadow-glow sm:p-6">
      <div className="flex items-center gap-2">
        <Flame className="h-5 w-5 text-orange-700 dark:text-orange-400" />
        <h2 className="font-bold text-zinc-900 dark:text-zinc-100">עקביות השבוע</h2>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/60 p-3 text-center">
          <p className="text-xl">🔥</p>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-white">{weighInsThisWeek}</p>
          <p className="text-[11px] leading-snug text-zinc-600 dark:text-zinc-400">ימי שקילה השבוע</p>
        </div>
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/60 p-3 text-center">
          <p className="text-xl">💪</p>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
            {workoutsThisWeek}/{trainingDaysPerWeek}
          </p>
          <p className="text-[11px] leading-snug text-zinc-600 dark:text-zinc-400">אימונים בשבוע האימונים</p>
        </div>
      </div>

      <p className="rounded-xl border border-lime-400/20 bg-lime-400/5 px-3 py-2 text-center text-sm font-semibold text-lime-700 dark:text-lime-300">
        {message}
      </p>
    </div>
  );
}

function NutritionCard({
  metrics,
  nutritionPlan,
  targets,
  rebalance,
  coverage,
  tomorrowReductionKcal,
  onOpenRebalance,
  onApplyTargetAdjustment,
  eaten,
  onOpenDailyMeals,
}: {
  metrics: UserMetrics;
  nutritionPlan: NutritionPlan;
  /** Today's targets - the base plan, or lower while a weekly rebalance reduction is active. */
  targets: { calories: number; macros: NutritionPlan['macros']; reductionKcal: number; allowanceKcal: number };
  /** Whether to offer the weekly rebalance, and how much of the week's overshoot is still open after what the user already planned. */
  rebalance: { offered: boolean; openKcal: number };
  /** Whether today's overshoot is already covered by the week's steps or its calorie balance (then it is shown as covered). */
  coverage: OvershootCoverage;
  /** Calories the weekly rebalance will take off tomorrow's target (0 if none). */
  tomorrowReductionKcal: number;
  onOpenRebalance: () => void;
  onApplyTargetAdjustment: (deltaKcal: number) => void;
  eaten: DailyTotals;
  onOpenDailyMeals: () => void;
}) {
  const isMobile = useIsMobile();
  const targetCalories = targets.calories;
  const macros = targets.macros;
  const remainingCalories = targetCalories - eaten.calories;
  const isOver = remainingCalories < 0;
  const isCovered = isOver && coverage.isCovered;
  const isClosed = !isOver && coverage.isDayClosed;
  const progressPercent = targetCalories > 0 ? Math.min((eaten.calories / targetCalories) * 100, 100) : 0;

  return (
    <div className="glass-card flex flex-col p-5 transition hover:border-lime-400/30 hover:shadow-glow sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <Flame className="h-5 w-5 text-orange-700 dark:text-orange-400" />
        <h2 className="font-bold text-zinc-900 dark:text-zinc-100">{isCovered ? 'היעד היומי' : isOver ? 'חריגה מהיעד' : isClosed ? 'היום סגור' : 'נשארו להיום'}</h2>
      </div>

      {isCovered ? (
        <div className="flex items-center gap-4">
          <BalancedRing eaten={eaten.calories} target={targetCalories} className="h-28 w-28" />
          <div className="text-xs leading-relaxed text-lime-700 dark:text-lime-400">
            <p>
              עברת את היעד היומי ב-{formatMacro(Math.abs(remainingCalories))} קק״ל, אבל {describeCoverage(coverage)}.
            </p>
            {describeRoom(coverage) && <p className="mt-1 font-bold">{describeRoom(coverage)}</p>}
          </div>
        </div>
      ) : (
        <>
          <p className={`text-5xl font-extrabold tracking-tight ${isOver ? 'text-orange-700 dark:text-orange-400' : 'text-lime-700 dark:text-lime-400'}`}>
            {formatMacro(Math.abs(remainingCalories))}
          </p>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            {isOver ? 'קק״ל מעל היעד' : isClosed ? 'קק״ל נחסכו' : 'קק״ל שנותרו'} · נצרכו {formatMacro(eaten.calories)} מתוך {formatMacro(targetCalories)} קק״ל
          </p>

        </>
      )}
      <div className="mb-3 mt-1.5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <TransparencyModal metrics={metrics} nutritionPlan={nutritionPlan} variant="link" />
          <CalorieAdjustControl metrics={metrics} onApply={onApplyTargetAdjustment} />
        </div>
        {targets.allowanceKcal > 0 && (
          <p className="mt-1 text-[11px] font-semibold text-lime-700 dark:text-lime-400">
            {isMobile ? 'בסיס' : 'יעד בסיס'} {(targets.calories - targets.allowanceKcal).toLocaleString('he-IL')} + {targets.allowanceKcal.toLocaleString('he-IL')} קק״ל מצעדים (כולל יתרה {isMobile ? 'מהשבוע' : 'שנשארה מימים קודמים השבוע'})
          </p>
        )}
        {targets.reductionKcal > 0 && (
          <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">יעד מותאם השבוע: -{targets.reductionKcal} קק״ל (איזון שבועי)</p>
        )}
        {targets.reductionKcal === 0 && getCalorieRange(nutritionPlan) && (
          <p className="mt-1 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">{describeRangeShort(getCalorieRange(nutritionPlan)!)}</p>
        )}
        {targets.reductionKcal === 0 && tomorrowReductionKcal > 0 && (
          <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">מחר: יעד מותאם -{tomorrowReductionKcal} קק״ל (איזון שבועי) ⚖️</p>
        )}
        {rebalance.offered && (
          <button
            type="button"
            onClick={onOpenRebalance}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-500/50 bg-amber-500/15 px-3 py-2.5 text-center text-xs font-bold leading-snug text-amber-800 shadow-sm transition hover:bg-amber-500/25 active:scale-[0.98] dark:border-amber-400/40 dark:bg-amber-400/10 dark:text-amber-300 dark:hover:bg-amber-400/20"
          >
            {rebalance.openKcal > COVERAGE_TOLERANCE_KCAL
              ? `⚖️ עודף של ${rebalance.openKcal.toLocaleString('he-IL')} קק״ל השבוע • לאפשרויות האיזון`
              : '⚖️ איזון שבועי פעיל • לשינוי או לביטול'}
          </button>
        )}
      </div>

      {!isCovered && (
        <div className="mb-3 h-3 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${isOver ? 100 : progressPercent}%`, backgroundColor: isOver ? '#fb923c' : '#a3e635' }}
          />
        </div>
      )}

      <div className="mb-3 grid grid-cols-3 gap-2 text-center">
        <MacroStat color="#a3e635" label="חלבון" eatenG={eaten.proteinG} targetG={macros.proteinG} calm={isCovered} />
        <MacroStat color="#fb923c" label="שומן" eatenG={eaten.fatG} targetG={macros.fatG} calm={isCovered} />
        <MacroStat color="#a1a1aa" label="פחמימה" eatenG={eaten.carbsG} targetG={macros.carbsG} calm={isCovered} />
      </div>

      <button
        type="button"
        onClick={onOpenDailyMeals}
        className="mt-auto flex items-center justify-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 transition hover:border-lime-400/50 hover:text-lime-700 dark:hover:text-lime-400"
      >
        <List className="h-3.5 w-3.5" />
        פירוט ארוחות היום 📝
      </button>
    </div>
  );
}

function MacroStat({
  color,
  label,
  eatenG,
  targetG,
  calm = false,
}: {
  color: string;
  label: string;
  eatenG: number;
  targetG: number;
  /** When today's overshoot is covered, a macro that went over is not flagged in orange. */
  calm?: boolean;
}) {
  const progressPercent = targetG > 0 ? Math.min((eatenG / targetG) * 100, 100) : 0;
  const isOver = !calm && formatMacro(eatenG) > formatMacro(targetG);

  return (
    <div className="relative flex min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/60 p-2 min-[360px]:p-2.5">
      <div className="mb-1 flex min-w-0 items-center justify-center gap-1.5">
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
        <span className="truncate text-[11px] text-zinc-600 dark:text-zinc-400">{label}</span>
      </div>
      <div className="mb-1.5">
        <p className="truncate whitespace-nowrap text-xs font-semibold tabular-nums text-zinc-900 dark:text-zinc-100 min-[360px]:text-sm">
          {formatMacro(eatenG)}
          <span className="mx-0.5 font-normal text-zinc-500 dark:text-zinc-400">/</span>
          {formatMacro(targetG)}
        </p>
        <span className="block text-[11px] font-normal leading-none text-zinc-600 dark:text-zinc-400">גר׳</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${isOver ? 100 : progressPercent}%`, backgroundColor: isOver ? '#fb923c' : color }}
        />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Workout plan tab
// ---------------------------------------------------------------------------

type WorkoutView = 'today' | 'calendar';

function WorkoutPlanTab({
  initialView,
  workoutPlan,
  schedule,
  progress,
  completedDates,
  onToggleSet,
  onUpdateSetLog,
  onSwapExercise,
  onRevertExercise,
  onQuickCompleteDay,
  onUndoCompleteDay,
  onSetSchedule,
  onClearSchedule,
  onSetFixedWeek,
  fixedWeek,
  onSaveCustomPlan,
  daysPerWeek,
  trainingLocation,
  onApplyProgram,
}: {
  /** The sub-view to open on; the screen remounts on each visit, so this only matters on arrival. */
  initialView: WorkoutView;
  onSaveCustomPlan: (plan: WorkoutPlan) => void;
  workoutPlan: WorkoutPlan;
  schedule: WorkoutScheduleEntry[];
  progress: SetProgressEntry[];
  completedDates: readonly string[];
  onToggleSet: (dayId: string, exercise: Pick<Exercise, 'id' | 'name'>, setIndex: number, log?: SetLog, date?: string) => void;
  onUpdateSetLog: (dayId: string, exercise: Pick<Exercise, 'id' | 'name'>, setIndex: number, log: SetLog, date?: string) => void;
  onSwapExercise: (dayId: string, exerciseId: string, alternative: ExerciseAlternative) => void;
  onRevertExercise: (dayId: string, exerciseId: string) => void;
  onQuickCompleteDay: (dayId: string, date?: string) => void;
  onUndoCompleteDay: (dayId: string, date?: string) => void;
  onSetSchedule: (date: string, dayId: string, customLabel?: string) => void;
  onClearSchedule: (date: string) => void;
  onSetFixedWeek: (weekdays: number[] | null) => void;
  fixedWeek?: number[];
  daysPerWeek: TrainingDaysPerWeek;
  trainingLocation: UserMetrics['trainingLocation'];
  onApplyProgram: (split: WorkoutSplitType, days: TrainingDaysPerWeek) => void;
}) {
  const [view, setView] = useState<WorkoutView>(initialView);
  const isMobile = useIsMobile();
  const [isProgramModalOpen, setIsProgramModalOpen] = useState(false);
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [isVolumeOpen, setIsVolumeOpen] = useState(false);
  const todaysDay = useMemo(() => getTodaysPlanDay(workoutPlan, schedule), [workoutPlan, schedule]);
  const [selectedDayId, setSelectedDayId] = useState<string>(todaysDay.id);
  const selectedDay = workoutPlan.days.find((d) => d.id === selectedDayId) ?? workoutPlan.days[0];
  const todaysDayCompleted = useMemo(
    () => completedDates.includes(todayIso()) || isDayCompleted(workoutPlan, progress, todayIso(), todaysDay.id),
    [workoutPlan, progress, todaysDay, completedDates],
  );

  return (
    <div className="flex flex-col gap-5">
      <HeroCarousel
        compact
        slides={[
          {
            id: 'workout-header',
            eyebrow: 'תוכנית אימונים',
            headline: 'זמן לתת עבודה',
            body: workoutPlan.title,
          },
        ]}
      />

      {isMobile && <ProgramCard splitType={workoutPlan.splitType} daysPerWeek={daysPerWeek} onChangeProgram={() => setIsProgramModalOpen(true)} />}

      {isMobile && isProgramModalOpen && (
        <ProgramSwitcherModal
          isCustomPlan={!!workoutPlan.isCustom}
          currentSplit={workoutPlan.splitType}
          currentDays={daysPerWeek}
          location={trainingLocation}
          onApply={onApplyProgram}
          onClose={() => setIsProgramModalOpen(false)}
        />
      )}

      <p className="-mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
        {getFrequencyRecommendation(workoutPlan)} אפשר לשבץ כל אימון ליום שנוח לך דרך לוח השנה.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setIsBuilderOpen(true)} className="btn-secondary px-3 py-2 text-xs">
          <Pencil className="h-3.5 w-3.5" />
          {workoutPlan.isCustom ? 'עריכת התוכנית שלי' : 'בנה או ערוך תוכנית משלך'}
        </button>
        <button
          type="button"
          onClick={() => setIsVolumeOpen((v) => !v)}
          aria-expanded={isVolumeOpen}
          className="text-xs font-bold text-lime-700 underline underline-offset-2 dark:text-lime-400"
        >
          {isVolumeOpen ? 'הסתר' : 'הצג'} סטים שבועיים לכל שריר
        </button>
      </div>
      {isVolumeOpen && <WeeklyVolume plan={workoutPlan} className="glass-card p-4" />}
      {isBuilderOpen && (
        <PlanBuilder
          plan={workoutPlan}
          onSave={(plan) => {
            onSaveCustomPlan(plan);
            setIsBuilderOpen(false);
          }}
          onClose={() => setIsBuilderOpen(false)}
        />
      )}

      <div className="inline-flex self-end rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-1">
        <button
          type="button"
          onClick={() => setView('today')}
          className={`tap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
            view === 'today' ? 'bg-lime-400 text-zinc-950' : 'text-zinc-600 dark:text-zinc-400'
          }`}
        >
          אימון היום
        </button>
        <button
          type="button"
          onClick={() => setView('calendar')}
          className={`tap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
            view === 'calendar' ? 'bg-lime-400 text-zinc-950' : 'text-zinc-600 dark:text-zinc-400'
          }`}
        >
          לוח שנה
        </button>
      </div>

      {view === 'today' ? (
        <>
          <QuickCompleteButton
            day={todaysDay}
            isCompleted={todaysDayCompleted}
            canUndo={canUndoFinish(progress, completedDates, [todaysDay.id], todayIso())}
            onQuickCompleteDay={onQuickCompleteDay}
            onUndoCompleteDay={onUndoCompleteDay}
          />

          <RestTimerWidget />

          <WorkoutCard
            workoutPlan={workoutPlan}
            selectedDay={selectedDay}
            onSelectDay={setSelectedDayId}
            onToggleSet={onToggleSet}
            onUpdateSetLog={onUpdateSetLog}
            onSwapExercise={onSwapExercise}
            onRevertExercise={onRevertExercise}
            progress={progress}
          />
        </>
      ) : (
        <WorkoutCalendar
          workoutPlan={workoutPlan}
          progress={progress}
          schedule={schedule}
          completedDates={completedDates}
          onSetSchedule={onSetSchedule}
          onClearSchedule={onClearSchedule}
          onSetFixedWeek={onSetFixedWeek}
          fixedWeek={fixedWeek}
          onQuickCompleteDay={onQuickCompleteDay}
          onUndoCompleteDay={onUndoCompleteDay}
        />
      )}
    </div>
  );
}

function WorkoutCard({
  workoutPlan,
  selectedDay,
  onSelectDay,
  onToggleSet,
  onUpdateSetLog,
  onSwapExercise,
  onRevertExercise,
  progress,
}: {
  workoutPlan: WorkoutPlan;
  selectedDay: DayWorkout;
  onSelectDay: (dayId: string) => void;
  onToggleSet: (dayId: string, exercise: Pick<Exercise, 'id' | 'name'>, setIndex: number, log?: SetLog, date?: string) => void;
  onUpdateSetLog: (dayId: string, exercise: Pick<Exercise, 'id' | 'name'>, setIndex: number, log: SetLog, date?: string) => void;
  onSwapExercise: (dayId: string, exerciseId: string, alternative: ExerciseAlternative) => void;
  onRevertExercise: (dayId: string, exerciseId: string) => void;
  progress: SetProgressEntry[];
}) {
  const today = todayIso();
  // The day being logged: today by default, or an earlier date to fill in a workout that was done but not written down.
  const [logDate, setLogDate] = useState(today);
  const date = logDate;
  const isPastDate = date !== today;
  const [activeExercise, setActiveExercise] = useState<Exercise | null>(null);
  const [swapExercise, setSwapExercise] = useState<Exercise | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isWorkoutModeOpen, setIsWorkoutModeOpen] = useState(false);
  const restTimer = useRestTimer();
  const previousByExercise = useMemo(() => getPreviousPerformances(progress, date), [progress, date]);

  const totalSets = selectedDay.exercises.reduce((sum, e) => sum + e.sets, 0);
  const doneSets = selectedDay.exercises.reduce((sum, e) => {
    const entry = progress.find(
      (p) => p.dayId === selectedDay.id && p.exerciseId === e.id && p.date === date,
    );
    return sum + (entry?.completedSets ?? 0);
  }, 0);

  /** Ticks (or un-ticks) one set: records the numbers, flags a personal record, and starts / cancels the rest timer. */
  function tickSet(exercise: Exercise, setIndex: number, log?: SetLog) {
    const completedSets = progress.find((p) => p.dayId === selectedDay.id && p.exerciseId === exercise.id && p.date === date)?.completedSets ?? 0;
    const isCompletingNewSet = setIndex >= completedSets;
    if (isCompletingNewSet && log && isPersonalRecord(progress, exercise.name, date, log)) {
      setToastMessage(`🏆 שיא אישי חדש ב${exercise.name}!`);
    }
    onToggleSet(selectedDay.id, exercise, setIndex, log, date);
    // No rest timer for a workout that already happened.
    if (isCompletingNewSet && !isPastDate) {
      // start() unlocks Web Audio and asks for notification permission, which both must
      // happen synchronously inside this click - iOS only allows them within a user gesture.
      restTimer.start(getDefaultRestSeconds(exercise), exercise.name);
    } else if (restTimer.status !== 'idle' && restTimer.label === exercise.name) {
      // Unchecking a set cancels the rest it started (a rest from a different exercise is left alone).
      restTimer.cancel();
    }
  }

  return (
    <div className="glass-card flex h-full flex-col p-5 sm:p-6">
      <div className="mb-1 flex items-center gap-2">
        <Dumbbell className="h-5 w-5 text-lime-700 dark:text-lime-400" />
        <h2 className="font-bold text-zinc-900 dark:text-zinc-100">{workoutPlan.title}</h2>
      </div>
      <p className="mb-4 text-xs text-zinc-600 dark:text-zinc-400">{workoutPlan.description}</p>

      {workoutPlan.adaptationNotes && workoutPlan.adaptationNotes.length > 0 && (
        <details className="mb-4 rounded-xl border border-lime-400/20 bg-lime-400/5 p-3">
          <summary className="cursor-pointer text-xs font-bold text-lime-700 dark:text-lime-400">🎯 התאמות אישיות לתוכנית</summary>
          <ul className="mt-2 flex flex-col gap-1.5">
            {workoutPlan.adaptationNotes.map((note) => (
              <li key={note} className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                {note}
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        {workoutPlan.days.map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => onSelectDay(d.id)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              d.id === selectedDay.id
                ? 'border-lime-400/50 bg-lime-400/10 text-lime-700 dark:text-lime-400'
                : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:border-zinc-300 dark:hover:border-zinc-700'
            }`}
          >
            {d.dayLabel}
          </button>
        ))}
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/50 dark:bg-zinc-900/50 px-3 py-2">
        <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">תיעוד אימון ליום:</span>
        <div className="flex items-center gap-2">
          <DateField
            value={date}
            max={today}
            onChange={setLogDate}
            ariaLabel="תאריך האימון לתיעוד"
            className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200"
          />
          {isPastDate && (
            <button type="button" onClick={() => setLogDate(today)} className="text-xs font-bold text-lime-700 underline underline-offset-2 dark:text-lime-400">
              חזרה להיום
            </button>
          )}
        </div>
        {isPastDate && <p className="w-full text-[11px] text-amber-700 dark:text-amber-400">מתעד אימון מ-{formatDateDisplay(date)}. הסטים יישמרו בתאריך הזה.</p>}
      </div>

      <button type="button" onClick={() => setIsWorkoutModeOpen(true)} className="btn-primary mb-4 w-full py-3">
        <Maximize2 className="h-4 w-4" />
        מצב אימון: תרגיל אחד במסך מלא
      </button>

      <div className="mb-4">
        <div className="mb-1.5 flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400">
          <span>{selectedDay.focus}</span>
          <span>
            {doneSets}/{totalSets} סטים הושלמו
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
          <div
            className="h-full rounded-full bg-lime-400 transition-all duration-300"
            style={{ width: totalSets > 0 ? `${(doneSets / totalSets) * 100}%` : '0%' }}
          />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {selectedDay.exercises.map((exercise) => {
          const entry = progress.find(
            (p) => p.dayId === selectedDay.id && p.exerciseId === exercise.id && p.date === date,
          );
          const completedSets = entry?.completedSets ?? 0;
          const isComplete = completedSets >= exercise.sets;

          return (
            <div
              key={exercise.id}
              className={`rounded-xl border p-3.5 transition sm:p-4 ${
                isComplete ? 'border-lime-500/30 bg-lime-400/5' : 'border-zinc-200 dark:border-zinc-800 bg-white/40 dark:bg-zinc-900/40'
              }`}
            >
              <div className="mb-2.5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className={`font-semibold ${isComplete ? 'text-lime-700 dark:text-lime-300' : 'text-zinc-900 dark:text-zinc-100'}`}>
                    {exercise.name}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                    {exercise.repsRange} חזרות &middot; מנוחה {getDefaultRestSeconds(exercise)} שנ׳
                    {!getLastSessionLog(progress, exercise.name, date) && previousByExercise.get(exercise.id) && (
                      <span className="text-zinc-400 dark:text-zinc-400">
                        {' '}
                        &middot; קודם: {previousByExercise.get(exercise.id)?.completedSets}/{exercise.sets} סטים (
                        {formatDateDisplay(previousByExercise.get(exercise.id)?.date ?? date)})
                      </span>
                    )}
                  </p>
                  {exercise.notes && <p className="mt-1 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">{exercise.notes}</p>}
                  {exercise.replacedFrom && (
                    <span className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-orange-400/10 px-1.5 py-0.5 text-[11px] font-medium text-orange-700 dark:text-orange-400">
                      <Sparkles className="h-3 w-3" />
                      תרגיל מותאם אישית
                    </span>
                  )}
                </div>
                <ExerciseThumbnail exercise={exercise} onClick={() => setActiveExercise(exercise)} />
              </div>

              <div className="mb-2.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSwapExercise(exercise)}
                  className="tap flex items-center gap-1 rounded-lg border border-lime-400/40 bg-lime-400/10 px-2.5 py-1 text-[11px] font-semibold text-lime-700 dark:text-lime-400 transition hover:border-lime-400/70 hover:bg-lime-400/20"
                >
                  <ArrowLeftRight className="h-3 w-3" />
                  החלף תרגיל
                </button>
                {exercise.replacedFrom && (
                  <button
                    type="button"
                    onClick={() => onRevertExercise(selectedDay.id, exercise.id)}
                    className="flex items-center gap-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 transition hover:border-zinc-400 dark:hover:border-zinc-600"
                  >
                    <RotateCcw className="h-3 w-3" />
                    חזרה לתרגיל המקורי
                  </button>
                )}
              </div>

              <ExerciseSets
                exercise={exercise}
                entry={entry}
                lastSession={getLastSessionLog(progress, exercise.name, date)}
                onToggle={(i, log) => tickSet(exercise, i, log)}
                onUpdateLog={(i, log) => onUpdateSetLog(selectedDay.id, exercise, i, log, date)}
              />
            </div>
          );
        })}
      </div>

      {isWorkoutModeOpen && (
        <WorkoutMode
          day={selectedDay}
          progress={progress}
          date={date}
          onCompleteSet={tickSet}
          onUndoSet={(exercise, completedSets) => tickSet(exercise, completedSets - 1)}
          onOpenVideo={setActiveExercise}
          onClose={() => setIsWorkoutModeOpen(false)}
        />
      )}
      {toastMessage && <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />}
      <VideoModal exercise={activeExercise} onClose={() => setActiveExercise(null)} />
      <ExerciseSwapModal
        exercise={swapExercise}
        onClose={() => setSwapExercise(null)}
        onSwap={(alternative) => {
          if (swapExercise) onSwapExercise(selectedDay.id, swapExercise.id, alternative);
          setSwapExercise(null);
        }}
      />
    </div>
  );
}

function ExerciseThumbnail({ exercise, onClick }: { exercise: Exercise; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`הדגמת וידאו: ${exercise.name}`}
      className="group relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 transition hover:border-lime-400/50 active:scale-95 sm:h-20 sm:w-20"
    >
      {exercise.youtubeId ? (
        <>
          <img
            src={`https://img.youtube.com/vi/${exercise.youtubeId}/mqdefault.jpg`}
            alt={exercise.name}
            loading="lazy"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-black/40 transition group-hover:bg-black/20" />
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-lime-400 text-zinc-950 shadow-glow transition group-hover:scale-110 sm:h-8 sm:w-8">
              <Play className="h-3.5 w-3.5 fill-current" />
            </span>
          </div>
        </>
      ) : (
        <div className="flex h-full w-full items-center justify-center text-zinc-500 dark:text-zinc-400">
          <Dumbbell className="h-6 w-6" />
        </div>
      )}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Progress tab (weight tracking + photos)
// ---------------------------------------------------------------------------

function ProgressTab({
  weightLogs,
  progressPhotos,
  goal,
  goalIntensity,
  onSaveWeightLog,
  onBulkImportWeightLogs,
  onDeleteWeightLog,
  onAddPhoto,
  onDeletePhoto,
  onUpdatePhoto,
  onApplyCalorieAdjustment,
  onSetTdeeAdjustment,
  onApplyTargetAdjustment,
  onUpdateProfileFull,
  onSavePhases,
  appState,
}: {
  weightLogs: WeightLog[];
  progressPhotos: ProgressPhoto[];
  goal: Goal;
  goalIntensity?: GoalIntensity;
  onSaveWeightLog: (date: string, weightKg: number, notes?: string) => void;
  onBulkImportWeightLogs: (entries: BulkWeightEntry[]) => void;
  onDeleteWeightLog: (id: string) => void;
  onAddPhoto: (photo: Omit<ProgressPhoto, 'id'>) => Promise<void>;
  onDeletePhoto: (id: string) => void;
  onUpdatePhoto: (id: string, patch: Partial<Pick<ProgressPhoto, 'date' | 'weightKg'>>) => void;
  onApplyCalorieAdjustment: (deltaKcal: number) => void;
  onSetTdeeAdjustment: (adjustmentKcal: number) => void;
  onApplyTargetAdjustment: (deltaKcal: number) => void;
  onUpdateProfileFull: (updates: Partial<UserMetrics>) => void;
  onSavePhases: (phases: GoalPhase[]) => void;
  appState: AppState;
}) {
  const progressMetrics = appState.profile.metrics;
  const today = useToday();
  const phases = useMemo(() => getEffectivePhases(appState, today), [appState, today]);
  // With a past period behind them the person starts on the current one; otherwise there is only "everything" to see.
  const [pickedPhaseId, setPickedPhaseId] = useState<string | null>(null);
  const [isPhasesEditorOpen, setIsPhasesEditorOpen] = useState(false);
  const selectedPhaseId = pickedPhaseId ?? (phases.length > 1 ? phases[phases.length - 1].id : ALL_PHASES);
  const selectedPhase = phases.find((p) => p.id === selectedPhaseId);
  const phaseLogs = useMemo(() => (selectedPhase ? filterLogsToPhase(weightLogs, selectedPhase, today) : weightLogs), [selectedPhase, weightLogs, today]);
  const phasePhotos = useMemo(
    () => (selectedPhase ? photosForPhase(progressPhotos, selectedPhase, today) : { photos: progressPhotos, baselineId: null }),
    [selectedPhase, progressPhotos, today],
  );
  const targetReached =
    getWeightTargetProgress({ metrics: progressMetrics, weightLogs, today: todayIso() })?.status === 'reached' && progressMetrics.goal !== 'maintain';
  return (
    <div className="flex flex-col gap-6">
      <HeroCarousel
        compact
        slides={[
          {
            id: 'progress-header',
            eyebrow: 'מעקב התקדמות',
            headline: 'עקביות מנצחת הכל',
            body: 'שקילות, ממוצעים שבועיים ותמונות התקדמות במקום אחד',
          },
        ]}
      />

      <PhasePicker
        phases={phases}
        selectedId={selectedPhaseId}
        onSelect={setPickedPhaseId}
        stats={selectedPhase ? getPhaseStats(phaseLogs) : null}
        hasBaselinePhoto={phasePhotos.baselineId !== null}
        onEdit={() => setIsPhasesEditorOpen(true)}
      />
      {isPhasesEditorOpen && <PhasesEditorModal phases={phases} onSave={onSavePhases} onClose={() => setIsPhasesEditorOpen(false)} />}

      <div className="flex items-center gap-2">
        <Scale className="h-4 w-4 text-lime-700 dark:text-lime-400" />
        <h2 className="font-bold text-zinc-900 dark:text-zinc-100">משקל</h2>
      </div>
      <WeightTracker
        logs={weightLogs}
        onSave={onSaveWeightLog}
        onDelete={onDeleteWeightLog}
        onBulkImport={onBulkImportWeightLogs}
        period={selectedPhase ? { logs: phaseLogs, title: `מגמת משקל · ${PHASE_LABELS[selectedPhase.goal]}` } : undefined}
      />

      <WeightTargetCard
        variant="card"
        weightLogs={weightLogs}
        metrics={progressMetrics}
        onSetTarget={(targetKg) => onUpdateProfileFull({ targetWeightKg: targetKg ?? undefined })}
        onSwitchToMaintain={() => onUpdateProfileFull({ goal: 'maintain', goalIntensity: undefined, bulkingPlan: undefined })}
      />

      <div className="flex justify-center">
        <CalorieAdjustControl metrics={progressMetrics} onApply={onApplyTargetAdjustment} />
      </div>

      {!targetReached && (
        <WeeklyTrendNoteCard
          weightLogs={weightLogs}
          foodLog={appState.foodLog}
          metrics={appState.profile.metrics}
          profileCreatedAt={appState.profile.createdAt}
          nutritionPlan={appState.nutritionPlan}
          onApply={onApplyTargetAdjustment}
        />
      )}

      {!targetReached && (
        <TargetCheckCard
          variant="card"
          weightLogs={weightLogs}
          foodLog={appState.foodLog}
          metrics={appState.profile.metrics}
          profileCreatedAt={appState.profile.createdAt}
          nutritionPlan={appState.nutritionPlan}
          onApply={onApplyTargetAdjustment}
        />
      )}

      <CalibrationCard
        foodLog={appState.foodLog}
        weightLogs={weightLogs}
        metrics={appState.profile.metrics}
        nutritionPlan={appState.nutritionPlan}
        onSetAdjustment={onSetTdeeAdjustment}
      />

      <div className="mt-2 flex items-center gap-2">
        <Camera className="h-4 w-4 text-lime-700 dark:text-lime-400" />
        <h2 className="font-bold text-zinc-900 dark:text-zinc-100">תמונות</h2>
      </div>
      <ProgressPhotos
        photos={phasePhotos.photos}
        weightLogs={weightLogs}
        goal={goal}
        goalIntensity={goalIntensity}
        onAdd={onAddPhoto}
        onDelete={onDeletePhoto}
        onUpdate={onUpdatePhoto}
        onSaveWeightLog={onSaveWeightLog}
        appState={appState}
        onApplyCalorieAdjustment={onApplyCalorieAdjustment}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Profile tab
// ---------------------------------------------------------------------------

const GOAL_LABELS: Record<string, string> = {
  lose_weight: 'ירידה במשקל',
  maintain: 'שמירה על המשקל',
  gain_muscle: 'מסה מבוקרת (Lean Bulk)',
  recomp: 'שיפור הרכב גוף',
};

const GOAL_INTENSITY_LABELS: Record<string, string> = {
  moderate: 'קצב מתון',
  aggressive: 'קצב אגרסיבי',
};

const EXPERIENCE_YEARS_LABELS: Record<string, string> = {
  under_1y: 'פחות משנה',
  '1_3y': '1-3 שנים',
  over_3y: 'מעל 3 שנים',
};

const CURRENT_SPLIT_LABELS: Record<string, string> = {
  fbw: 'Full Body (FBW)',
  upper_lower: 'Upper / Lower',
  ppl: 'Push / Pull / Legs',
  custom: 'תוכנית אישית',
};

const FOCUS_AREA_DISPLAY_LABELS: Record<string, string> = {
  upper_chest: 'חזה עליון',
  back_width: 'גב ורוחב',
  shoulders: 'כתפיים',
  legs_glutes: 'רגליים/ישבן',
  arms: 'זרועות',
};

const INJURY_DISPLAY_LABELS: Record<string, string> = {
  shoulder: 'כתף',
  lower_back: 'גב תחתון',
  knees: 'ברכיים',
};

/** The parts of a backup file that live outside the app state: the user's own foods and exercise-video links. */
interface BackupExtras {
  customFoods: FoodPer100g[];
  customExerciseVideos: Record<string, string>;
}

/** Reads the optional extras from a backup file's text; anything missing or malformed is ignored. */
function readBackupExtras(text: string): BackupExtras {
  const extras: BackupExtras = { customFoods: [], customExerciseVideos: {} };
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed !== 'object' || parsed === null) return extras;
    const { customFoods, customExerciseVideos } = parsed as { customFoods?: unknown; customExerciseVideos?: unknown };
    if (Array.isArray(customFoods)) {
      extras.customFoods = customFoods.filter(
        (f): f is FoodPer100g => typeof f === 'object' && f !== null && typeof (f as FoodPer100g).id === 'string' && typeof (f as FoodPer100g).name === 'string',
      );
    }
    if (typeof customExerciseVideos === 'object' && customExerciseVideos !== null && !Array.isArray(customExerciseVideos)) {
      for (const [name, value] of Object.entries(customExerciseVideos)) {
        if (typeof value === 'string') extras.customExerciseVideos[name] = value;
      }
    }
  } catch {
    // Not JSON: parseBackupFile already reported that.
  }
  return extras;
}

/** Merges restored custom foods / video links into what's already on the device (the backup wins on a clash). */
async function restoreBackupExtras(extras: BackupExtras): Promise<void> {
  if (extras.customFoods.length > 0) {
    const current = await storageService.getCustomFoods();
    const restoredIds = new Set(extras.customFoods.map((f) => f.id));
    await storageService.saveCustomFoods([...current.filter((f) => !restoredIds.has(f.id)), ...extras.customFoods]);
  }
  if (Object.keys(extras.customExerciseVideos).length > 0) {
    await storageService.saveCustomExerciseVideos({ ...(await storageService.getCustomExerciseVideos()), ...extras.customExerciseVideos });
  }
}

function ProfileTab({
  appState,
  onApplyProgram,
  onUpdateProfileFull,
  onSaveCircumferenceEntry,
  onDeleteCircumferenceEntry,
  onSaveCircumferenceGoals,
  onImportAppState,
  userId,
  onRestoreSnapshot,
  onBulkImportWeightLogs,
  onNavigate,
  onRequestReset,
  onLogout,
  onStartTour,
  onOpenInstallGuide,
}: {
  appState: AppState;
  onApplyProgram: (split: WorkoutSplitType, days: TrainingDaysPerWeek) => void;
  onUpdateProfileFull: (updates: Partial<UserMetrics>) => void;
  onSaveCircumferenceEntry: (date: string, measurements: BodyMeasurements) => void;
  onDeleteCircumferenceEntry: (id: string) => void;
  onSaveCircumferenceGoals: (goals: CircumferenceGoals) => void;
  onImportAppState: (data: AppState) => Promise<void>;
  userId: string;
  onRestoreSnapshot: (snapshot: Snapshot) => Promise<boolean>;
  onBulkImportWeightLogs: (entries: BulkWeightEntry[]) => void;
  onNavigate: (tab: Tab) => void;
  onRequestReset: () => void;
  onLogout: () => void;
  onStartTour: () => void;
  onOpenInstallGuide: () => void;
}) {
  const { profile, nutritionPlan } = appState;
  const { metrics } = profile;
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isWelcomeGuideOpen, setIsWelcomeGuideOpen] = useState(false);
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(() => getLastBackupAt());
  const isInCloud = useIsInCloud();
  const [isBackupOpen, setIsBackupOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [restoreResult, setRestoreResult] = useState<RestoreResult | null>(null);
  const [pendingImport, setPendingImport] = useState<
    | { kind: 'full'; state: AppState; skipped: number; summary: RestoreSummary; extras: BackupExtras }
    | { kind: 'weights'; entries: BulkWeightEntry[]; skipped: number; summary: RestoreSummary }
    | null
  >(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  function handleSaveProfile(updates: Partial<UserMetrics>) {
    onUpdateProfileFull(updates);
    setIsEditProfileOpen(false);
    setToastMessage('הפרופיל והיעדים עודכנו בהצלחה');
  }

  async function handleExportData() {
    const result = await exportBackup(appState);
    if (result !== 'cancelled') {
      setLastBackupAt(getLastBackupAt());
      setToastMessage(result === 'shared' ? 'הגיבוי נשלח' : 'הנתונים יוצאו בהצלחה');
    }
  }

  function handleExportCsv() {
    const csv = buildAppStateCsv(appState);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'macrolift-export.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setToastMessage('קובץ ה-CSV יוצא בהצלחה');
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const result = parseBackupFile(text, appState);
      if (!result.ok) {
        setRestoreResult({ kind: 'error', message: result.error });
        return;
      }
      setPendingImport(
        result.kind === 'full'
          ? { kind: 'full', state: result.state, skipped: result.skippedEntries, summary: result.summary, extras: readBackupExtras(text) }
          : { kind: 'weights', entries: result.entries, skipped: result.skippedEntries, summary: result.summary },
      );
    } catch {
      setRestoreResult({ kind: 'error', message: 'לא ניתן לקרוא את הקובץ שנבחר.' });
    }
  }

  async function confirmImport() {
    if (!pendingImport) return;
    const pending = pendingImport;
    setPendingImport(null);
    try {
      if (pending.kind === 'weights') onBulkImportWeightLogs(pending.entries);
      else {
        await onImportAppState(pending.state);
        await restoreBackupExtras(pending.extras);
      }
      setRestoreResult({ kind: 'success', summary: pending.summary, skipped: pending.skipped });
    } catch {
      setRestoreResult({ kind: 'error', message: 'האחסון המקומי במכשיר מלא, ולכן השחזור לא הושלם.' });
    }
  }

  const rows = useMemo(
    () => [
      { icon: UserIcon, label: 'מין', value: metrics.gender === 'male' ? 'זכר' : 'נקבה' },
      { icon: Flame, label: 'גיל', value: `${metrics.age} שנים` },
      { icon: Ruler, label: 'גובה', value: `${metrics.heightCm} ס״מ` },
      { icon: Weight, label: 'משקל', value: `${metrics.weightKg} ק״ג` },
      { icon: Footprints, label: 'ממוצע צעדים', value: `${metrics.averageDailySteps}` },
      { icon: Dumbbell, label: 'ימי אימון בשבוע', value: `${metrics.trainingDaysPerWeek}` },
    ],
    [metrics],
  );

  return (
    <div className="flex flex-col gap-6">
      <HeroCarousel
        compact
        slides={[
          {
            id: 'profile-header',
            eyebrow: profile.name,
            headline: 'הפרופיל שלי',
          },
        ]}
      />

      <div className="glass-card p-5 sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <AdminBadge />
            <span className="rounded-lg border border-lime-400/30 bg-lime-400/10 px-3 py-1.5 text-xs font-semibold text-lime-700 dark:text-lime-400">
              {GOAL_LABELS[metrics.goal]}
            </span>
            <span className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              {BODY_TYPE_OPTIONS.find((o) => o.value === metrics.bodyState)?.label}
            </span>
            {metrics.goal === 'gain_muscle' && (
              <span className="rounded-lg border border-orange-400/30 bg-orange-400/10 px-3 py-1.5 text-xs font-semibold text-orange-700 dark:text-orange-400">
                {GOAL_INTENSITY_LABELS[metrics.goalIntensity ?? 'moderate']}
              </span>
            )}
            {metrics.goal === 'gain_muscle' && metrics.bulkingPlan && (
              <span className="rounded-lg border border-orange-400/30 bg-orange-400/10 px-3 py-1.5 text-xs font-semibold text-orange-700 dark:text-orange-400">
                תקופת מסה: {metrics.bulkingPlan.durationMonths} חודשים
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setIsEditProfileOpen(true)}
            className="flex shrink-0 items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300 transition hover:border-lime-400/50 hover:text-lime-700 dark:hover:text-lime-400"
          >
            <Pencil className="h-3.5 w-3.5" />
            עריכת פרטים
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {rows.map(({ icon: Icon, label, value }) => (
            <div key={label} className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/60 p-3.5">
              <div className="mb-1.5 flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
                <Icon className="h-3.5 w-3.5" />
                <span className="text-[11px]">{label}</span>
              </div>
              <p className="font-bold text-zinc-900 dark:text-zinc-100">{value}</p>
            </div>
          ))}
        </div>
      </div>

      {userId !== DEMO_USER_ID && <CloudAccountCard />}

      <button
        type="button"
        onClick={() => onNavigate('academy')}
        className="glass-card flex items-center gap-4 p-5 text-right transition hover:border-lime-400/30 hover:shadow-glow sm:p-6"
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-lime-400/10 text-lime-700 dark:text-lime-400">
          <BookOpen className="h-6 w-6" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-bold text-zinc-900 dark:text-zinc-100">מדריכים</h2>
          <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">טיפים והסברים מקצועיים לתזונה, אימון והתאוששות</p>
        </div>
        <ChevronLeft className="h-5 w-5 shrink-0 text-zinc-400" />
      </button>

      <Settings metrics={metrics} currentSplit={appState.workoutPlan.splitType} onApplyProgram={onApplyProgram} isCustomPlan={!!appState.workoutPlan.isCustom} />

      <div className="glass-card p-5 sm:p-6">
        <h2 className="mb-3 font-bold text-zinc-900 dark:text-zinc-100">חישוב קלורי</h2>
        <div className="mb-4 grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/60 p-3">
            <p className="text-xs text-zinc-600 dark:text-zinc-400">BMR</p>
            <p className="text-lg font-bold text-zinc-900 dark:text-zinc-100">{nutritionPlan.bmr}</p>
          </div>
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/60 p-3">
            <p className="text-xs text-zinc-600 dark:text-zinc-400">TDEE</p>
            <p className="text-lg font-bold text-zinc-900 dark:text-zinc-100">{nutritionPlan.tdee}</p>
          </div>
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/60 p-3">
            <p className="text-xs text-zinc-600 dark:text-zinc-400">יעד</p>
            <p className="text-lg font-bold text-lime-700 dark:text-lime-400">{nutritionPlan.targetCalories}</p>
          </div>
        </div>
        <TransparencyModal metrics={metrics} nutritionPlan={nutritionPlan} variant="button" />
      </div>

      <CircumferenceTracker
        logs={appState.circumferenceLogs}
        goals={appState.circumferenceGoals}
        goal={metrics.goal}
        experienceYears={metrics.experience?.experienceYears}
        bulkingPlan={metrics.bulkingPlan}
        onSaveEntry={onSaveCircumferenceEntry}
        onDeleteEntry={onDeleteCircumferenceEntry}
        onSaveGoals={onSaveCircumferenceGoals}
      />

      {metrics.experience?.isCurrentlyTraining && (
        <div className="glass-card p-5 sm:p-6">
          <div className="mb-3 flex items-center gap-2">
            <Target className="h-4 w-4 text-lime-700 dark:text-lime-400" />
            <h2 className="font-bold text-zinc-900 dark:text-zinc-100">ניסיון אימונים</h2>
          </div>

          <div className="mb-4 flex flex-wrap gap-2">
            {metrics.experience.experienceYears && (
              <span className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                ותק: {EXPERIENCE_YEARS_LABELS[metrics.experience.experienceYears]}
              </span>
            )}
            {metrics.experience.currentSplit && (
              <span className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Split: {CURRENT_SPLIT_LABELS[metrics.experience.currentSplit]}
              </span>
            )}
            {metrics.experience.hasPlateau && (
              <span className="rounded-lg border border-orange-400/30 bg-orange-400/10 px-3 py-1.5 text-xs font-semibold text-orange-700 dark:text-orange-400">
                מדווח על פלאטו
              </span>
            )}
          </div>

          {metrics.experience.focusAreas && metrics.experience.focusAreas.length > 0 && (
            <div className="mb-3">
              <p className="mb-1.5 text-xs text-zinc-600 dark:text-zinc-400">נקודות לחיזוק</p>
              <div className="flex flex-wrap gap-1.5">
                {metrics.experience.focusAreas.map((area) => (
                  <span key={area} className="rounded-md bg-white/60 dark:bg-zinc-900/60 px-2 py-1 text-[11px] text-zinc-700 dark:text-zinc-300">
                    {FOCUS_AREA_DISPLAY_LABELS[area]}
                  </span>
                ))}
              </div>
            </div>
          )}

          {metrics.experience.injuries && metrics.experience.injuries.length > 0 && (
            <div>
              <p className="mb-1.5 flex items-center gap-1 text-xs text-zinc-600 dark:text-zinc-400">
                <AlertTriangle className="h-3 w-3" />
                מגבלות / פציעות
              </p>
              <div className="flex flex-wrap gap-1.5">
                {metrics.experience.injuries.map((injury) => (
                  <span key={injury} className="rounded-md bg-orange-400/10 px-2 py-1 text-[11px] text-orange-700 dark:text-orange-300">
                    {INJURY_DISPLAY_LABELS[injury]}
                  </span>
                ))}
              </div>
              {metrics.experience.injuryNotes && (
                <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">{metrics.experience.injuryNotes}</p>
              )}
            </div>
          )}
        </div>
      )}

      {metrics.measurements && Object.keys(metrics.measurements).length > 0 && (
        <div className="glass-card p-5 sm:p-6">
          <h2 className="mb-3 font-bold text-zinc-900 dark:text-zinc-100">היקפי גוף</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {metrics.measurements.waistCm !== undefined && (
              <MeasurementStat label="מותן" value={metrics.measurements.waistCm} />
            )}
            {metrics.measurements.armCm !== undefined && (
              <MeasurementStat label="זרוע" value={metrics.measurements.armCm} />
            )}
            {metrics.measurements.chestCm !== undefined && (
              <MeasurementStat label="חזה" value={metrics.measurements.chestCm} />
            )}
            {metrics.measurements.hipCm !== undefined && (
              <MeasurementStat label="ירך" value={metrics.measurements.hipCm} />
            )}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={onOpenInstallGuide}
        className="glass-card flex w-full items-center gap-3 border-lime-400/30 p-4 text-right transition hover:border-lime-400/60 sm:p-5"
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-lime-400 text-zinc-950">
          <Smartphone className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-extrabold text-zinc-900 dark:text-zinc-100">התקנת האפליקציה במסך הבית 📲</span>
          <span className="block text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">מדריך קצר לאייפון ולאנדרואיד, עם הדגמה שלב אחר שלב</span>
        </span>
        <ChevronLeft className="h-5 w-5 shrink-0 text-zinc-500 dark:text-zinc-400" />
      </button>

      <div className="glass-card p-5 sm:p-6">
        <div className="mb-2 flex items-center gap-2">
          <HelpCircle className="h-4 w-4 text-lime-700 dark:text-lime-400" />
          <h2 className="font-bold text-zinc-900 dark:text-zinc-100">מדריך ועזרה</h2>
        </div>
        <p className="mb-4 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
          סיור קצר בכלים המרכזיים, והדרכה להתקנה על אייפון ומחשב, העברת נתונים בין מכשירים ושאלות נפוצות.
        </p>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={onStartTour} className="btn-primary">
            <Rocket className="h-4 w-4" />
            סיור מודרך באפליקציה 🚀
          </button>
          {!isInCloud && (
            <button type="button" onClick={() => setIsWelcomeGuideOpen(true)} className="btn-secondary">
              <Sparkles className="h-4 w-4" />
              הכרות קצרה: איפה המידע נשמר וגיבוי
            </button>
          )}
          <button type="button" onClick={() => setIsHelpOpen(true)} className="btn-secondary">
            <HelpCircle className="h-4 w-4" />
            מרכז עזרה ומדריך מכשירים
          </button>
        </div>
      </div>

      {/* An account keeps the data, so backups are tucked away there: still needed for progress photos, which never leave the device. */}
      {isInCloud && !isBackupOpen ? (
        <button type="button" onClick={() => setIsBackupOpen(true)} className="btn-secondary self-start">
          <Database className="h-4 w-4" />
          גיבוי לקובץ ושחזור
        </button>
      ) : (
        <>
          <div data-tour="backup" className="glass-card p-5 sm:p-6">
            <div className="mb-2 flex items-center gap-2">
              <Database className="h-4 w-4 text-lime-700 dark:text-lime-400" />
              <h2 className="font-bold text-zinc-900 dark:text-zinc-100">גיבוי ושחזור נתונים 💾</h2>
            </div>
            <p className="mb-4 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              הגיבוי הוא קובץ אחד שמכיל הכול: פרופיל, תזונה, אימונים, שקילות, תמונות התקדמות וצעדים. אפשר לשחזר אותו במכשיר או בדפדפן אחר.
              לניתוח באקסל אפשר גם לייצא היסטוריה לקובץ CSV.
            </p>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={() => void handleExportData()} className="btn-primary">
                <Download className="h-4 w-4" />
                ייצוא גיבוי נתונים לקובץ 📤
              </button>
              <button type="button" onClick={() => importInputRef.current?.click()} className="btn-secondary">
                <Upload className="h-4 w-4" />
                שחזור נתונים מגיבוי 📥
              </button>
              <button type="button" onClick={handleExportCsv} className="btn-secondary">
                <FileSpreadsheet className="h-4 w-4" />
                ייצוא לאקסל (CSV)
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileSelected}
                className="hidden"
              />
            </div>
            {!isInCloud && (
              <>
                <p className="mt-3 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                  {lastBackupAt === null ? 'עדיין לא גיבית ממכשיר זה.' : `הגיבוי האחרון: ${daysSinceTimestamp(lastBackupAt) === 0 ? 'היום' : daysSinceTimestamp(lastBackupAt) === 1 ? 'אתמול' : `לפני ${daysSinceTimestamp(lastBackupAt)} ימים`}.`}
                </p>
                <p className="mt-4 rounded-xl border border-lime-400/25 bg-lime-400/5 p-3.5 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                  💡 שים לב: בלי חשבון, המידע נשמר רק על המכשיר שלך, ותמונות ההתקדמות נשארות במכשיר גם עם חשבון. אם התחלת להשתמש בדפדפן (ספארי) ואתה עובר לאפליקציה במסך הבית, ייצא גיבוי מכאן ושחזר אותו
                  במסך הבית בלחיצה אחת.
                </p>
              </>
            )}
          </div>

          <AutoBackupCard userId={userId} refreshKey={appState} onRestore={onRestoreSnapshot} />
        </>
      )}

      <AppVersionCard />

      <button type="button" onClick={() => setIsPrivacyOpen(true)} className="btn-secondary self-start">
        <ShieldCheck className="h-4 w-4" />
        פרטיות ותנאי שימוש
      </button>
      {isPrivacyOpen && <PrivacyTermsModal onClose={() => setIsPrivacyOpen(false)} />}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onRequestReset}
          className="btn-secondary text-red-700 hover:border-red-500/40 hover:bg-red-500/5 dark:text-red-400"
        >
          <RotateCcw className="h-4 w-4" />
          איפוס נתונים והתחלה מחדש
        </button>
        <button type="button" onClick={onLogout} className="btn-secondary md:hidden">
          <LogOut className="h-4 w-4" />
          התנתקות
        </button>
      </div>

      {isEditProfileOpen && (
        <EditProfileModal metrics={metrics} currentWeightKg={getCurrentWeight(appState.weightLogs, metrics.weightKg, todayIso()).kg} onSave={handleSaveProfile} onClose={() => setIsEditProfileOpen(false)} />
      )}

      {pendingImport && (
        <ImportConfirmModal
          weightsOnlyCount={pendingImport.kind === 'weights' ? pendingImport.entries.length : undefined}
          onConfirm={confirmImport}
          onClose={() => setPendingImport(null)}
        />
      )}

      {isHelpOpen && <HelpCenterModal onClose={() => setIsHelpOpen(false)} />}
      {isWelcomeGuideOpen && <WelcomeGuide onClose={() => setIsWelcomeGuideOpen(false)} />}
      {restoreResult && <RestoreResultModal result={restoreResult} onClose={() => setRestoreResult(null)} />}

      {toastMessage && <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />}
    </div>
  );
}

function MeasurementStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/60 p-3 text-center">
      <p className="text-xs text-zinc-600 dark:text-zinc-400">{label}</p>
      <p className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
        {value}
        <span className="mr-1 text-xs font-normal text-zinc-600 dark:text-zinc-400">ס״מ</span>
      </p>
    </div>
  );
}
