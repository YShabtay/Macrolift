import { useDialog } from '../hooks/useDialog';
import { useMemo, useRef, useState } from 'react';
import { useToday } from '../hooks/useToday';
import { useIsMobile } from '../hooks/useIsMobile';
import CalorieAdjustControl from './CalorieAdjustControl';
import { createPortal } from 'react-dom';
import {
  Beef,
  BookmarkPlus,
  Camera,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Cookie,
  Copy,
  Droplet,
  List,
  Mic,
  Moon,
  Pencil,
  Plus,
  ScanBarcode,
  Star,
  Sun,
  Trash2,
  UtensilsCrossed,
  Wheat,
  X,
} from 'lucide-react';
import type { FavoriteFood, FoodEntry, FoodPer100g, FoodTemplate, Meal, NutritionPlan, SavedMeal, UserMetrics, WeeklyBalanceAdjustment } from '../types/fitness';
import QuickFoodShortcuts from './QuickFoodShortcuts';
import WeekStrip, { type WeekStripDay } from './WeekStrip';
import WeeklyCalorieCard from './WeeklyCalorieCard';
import DateField from './DateField';
import { getWeeklyCalorieBudget } from '../utils/calorieBudget';
import BarcodeScanner from './BarcodeScanner';
import BarcodeIntro from './BarcodeIntro';
import { hasSeenBarcodeIntro, markBarcodeIntroSeen } from '../utils/barcodeIntro';
import { copyMealEntries, findFavorite, getRecentFoods, templateToEntry } from '../utils/foodShortcuts';
import { getDailyTargets } from '../utils/weeklyBalance';
import { buildWeekLedger, getLedgerDayStatus, CARRY_KEY, SETTLED_TOLERANCE_KCAL, type DayLedger } from '../utils/weekLedger';
import { COVERAGE_TOLERANCE_KCAL, describeCoverage, describeRoom, getDebtAllowance, getOpenRebalanceDebtKcal, getOvershootCoverage, shouldOfferRebalance } from '../utils/overshoot';
import BalancedRing from './BalancedRing';
import { describeRangeShort, getCalorieRange } from '../utils/calorieRange';
import HeroCarousel from './HeroCarousel';
import MealScanModal from './MealScanModal';
import DailyMealsModal from './DailyMealsModal';
import { QUICK_FOODS } from '../data/commonFoods';
import { FoodSearch, ServingPanel } from './FoodSearch';
import PhotoSourceSheet from './PhotoSourceSheet';
import VoiceMealModal from './VoiceMealModal';
import Toast from './Toast';
import { getEntryError } from '../utils/foodLimits';
import DecimalInput from './DecimalInput';
import { getMacroMismatch, getQuantityError, gramsFromQuantity, parseStrictNumber } from '../utils/entryInput';
import EditMealModal from './EditMealModal';
import PwaInstallBanner from './PwaInstallBanner';
import { useInstallBanner } from '../hooks/useInstallBanner';
import { calculateRemaining, getEntriesForDate, getEntryTitle, getMealForCurrentTime, MEAL_LABELS, MEAL_ORDER, sumTotals } from '../utils/nutritionLog';
import { formatDateDisplay, getWeekStart, parseIsoDate } from '../utils/weightCalculations';
import { formatMacro } from '../utils/formatMacro';

// Nutrition-tab-only header photo (gym/workout imagery is reserved for the dashboard hero).

const MEAL_ICONS: Record<Meal, typeof Coffee> = {
  breakfast: Coffee,
  lunch: Sun,
  dinner: Moon,
  snacks: Cookie,
};

interface FoodTrackerProps {
  foodLog: FoodEntry[];
  nutritionPlan: NutritionPlan;
  /** Temporary weekly rebalance, which can lower the target on the days it covers. */
  /** The week's adjustment for a date: for the current week the saved rebalance with the step calories; for an earlier week only the step calories, derived again ('day' = as that day stood, 'week' = as the week ended). */
  adjustmentFor: (date: string, scope: 'day' | 'week') => WeeklyBalanceAdjustment | undefined;
  /** The profile, for the manual calorie adjustment, and what applies it (adds kcal to the daily target; negative removes). */
  metrics: UserMetrics;
  onApplyTargetAdjustment: (deltaKcal: number) => void;
  /** Opens the screen where an overshoot can be rebalanced. */
  onOpenRebalance: () => void;
  /** Days the person marked as done eating (their unspent target counts as saved in the week's overshoot). */
  closedFoodDays?: string[];
  /** Marks a day as done eating (its unspent target then counts as saved in the week) or opens it again. */
  onSetDayClosed: (date: string, closed: boolean) => void;
  /** Uses part of the day's remaining target against the week's overshoot (the day's target is lowered by it), or takes it back with 0. */
  onSetTodayOffset: (date: string, kcal: number) => void;
  onAddFood: (entry: Omit<FoodEntry, 'id'>) => void;
  favoriteFoods: FavoriteFood[];
  savedMeals: SavedMeal[];
  onToggleFavorite: (food: FoodEntry | FoodTemplate) => void;
  onSaveMeal: (name: string, entries: FoodEntry[]) => void;
  onDeleteSavedMeal: (id: string) => void;
  onDeleteFood: (id: string) => void;
  /** Saves changes to an already logged item (weight / amount, macros, name). */
  onUpdateFood: (id: string, updates: Partial<Omit<FoodEntry, 'id' | 'date' | 'meal'>>) => void;
  /** Opens the add-to-home-screen guide (shown from the "keep your data" banner). */
  onOpenInstallGuide: () => void;
}

const SETTLEMENT_WEEKDAYS = ['יום ראשון', 'יום שני', 'יום שלישי', 'יום רביעי', 'יום חמישי', 'יום שישי', 'שבת'];
/** A week over or under by less than this is rounding, not a real difference. */
const ROUNDING_KCAL = 10;
const settlementDayName = (date: string) => `${SETTLEMENT_WEEKDAYS[parseIsoDate(date).getDay()]} ${formatDateDisplay(date)}`;

/** What happened to a day's calories in the week's balance: which later day used its savings, or which savings covered its overshoot, and what is still open. */
function DaySettlement({ day, selectedDate }: { day: DayLedger | undefined; selectedDate: string }) {
  if (!day || (Math.abs(day.devKcal) < SETTLED_TOLERANCE_KCAL && day.settledWith.length === 0)) return null;
  const n = (v: number) => Math.abs(Math.round(v)).toLocaleString('he-IL');
  const over = day.devKcal > 0;
  const parts: string[] = [];
  for (const l of day.settledWith) {
    const who = l.with === CARRY_KEY ? 'החוב משבוע שעבר' : settlementDayName(l.with);
    if (over) parts.push(`${n(l.kcal)} קק״ל מהחריגה כוסו מהחיסכון של ${who}`);
    else parts.push(l.with === CARRY_KEY ? `${n(l.kcal)} קק״ל מהחיסכון כיסו את ${who}` : `${n(l.kcal)} קק״ל מהחיסכון נוצלו ב${who}`);
  }
  const open = day.outstandingKcal;
  const status =
    Math.abs(open) <= SETTLED_TOLERANCE_KCAL
      ? 'היום סגור בחישוב השבועי: אין עליו עודף או חיסכון פתוח.'
      : open > 0
        ? `נשארו ${n(open)} קק״ל חריגה פתוחה, שעדיין נספרת בשבוע.`
        : `נשארו ${n(open)} קק״ל חיסכון פתוחים, שעדיין נספרים בשבוע.`;
  return (
    <div className="rounded-xl bg-lime-400/10 px-3 py-2.5">
      <p className="text-[11px] font-semibold leading-relaxed text-lime-800 dark:text-lime-300">
        {over ? `ב${settlementDayName(selectedDate)} עברת את היעד ב-${n(day.devKcal)} קק״ל.` : `ב${settlementDayName(selectedDate)} חסכת ${n(day.devKcal)} קק״ל מהיעד.`}
        {parts.length > 0 && ` ${parts.join('. ')}.`} {status}
      </p>
    </div>
  );
}

function shiftDate(dateStr: string, days: number): string {
  const d = parseIsoDate(dateStr);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

export default function FoodTracker({ closedFoodDays, onSetDayClosed, onSetTodayOffset, foodLog, nutritionPlan, adjustmentFor, metrics, onApplyTargetAdjustment, onOpenRebalance, onAddFood, favoriteFoods, savedMeals, onToggleFavorite, onSaveMeal, onDeleteSavedMeal, onDeleteFood, onUpdateFood, onOpenInstallGuide }: FoodTrackerProps) {
  const installBanner = useInstallBanner();
  const isMobile = useIsMobile();
  const [editingEntry, setEditingEntry] = useState<FoodEntry | null>(null);
  const today = useToday();
  // Following "today" (null) rather than a fixed date: a screen left open past midnight moves on to the new day by itself instead of
  // staying on yesterday, which would be judged as a finished day.
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const selectedDate = pickedDate ?? today;
  const [isMealsOpen, setIsMealsOpen] = useState(false);
  const setSelectedDate = (next: string | ((current: string) => string)) => {
    const date = typeof next === 'function' ? next(selectedDate) : next;
    setPickedDate(date >= today ? null : date);
  };
  const [addingMeal, setAddingMeal] = useState<Meal | null>(null);
  const [scanRequest, setScanRequest] = useState<{ meal: Meal; file: File } | null>(null);
  const [scanSourceMeal, setScanSourceMeal] = useState<Meal | null>(null);
  const [isVoiceOpen, setIsVoiceOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const entriesForDate = useMemo(() => getEntriesForDate(foodLog, selectedDate), [foodLog, selectedDate]);
  const recentFoods = useMemo(() => getRecentFoods(foodLog), [foodLog]);
  // The week's walking against the step goal, in calories: the same number the coverage check uses, so every card moves together.
  // Today, and yesterday while it is still being filled in (a late-night entry, or the morning after): both are "live" days that get the room left, the
  // step-credit choice and the weekly pace, computed as of that day. Older days stay plain history.
  const isToday = selectedDate === today;
  const isLiveDay = isToday || (selectedDate === shiftDate(today, -1) && getWeekStart(selectedDate) === getWeekStart(today));
  const liveDate = isLiveDay ? selectedDate : today;
  const calorieBudget = useMemo(
    () => getWeeklyCalorieBudget(foodLog, nutritionPlan, adjustmentFor(selectedDate, 'week'), selectedDate, liveDate),
    [foodLog, nutritionPlan, adjustmentFor, selectedDate, liveDate],
  );
  // The week as a ledger: each day over holds a debt and each day under holds savings until a later day uses them. A day's dot is its own colour only while
  // something is still open on it; once the days after it have settled it, it is green. Derived from the log, so a forgotten meal added to a day updates it.
  const weekLedger = useMemo(() => {
    const weekStart = getWeekStart(selectedDate);
    const weekAdjustment = adjustmentFor(selectedDate, 'week');
    const weekEnd = shiftDate(weekStart, 6);
    return buildWeekLedger({
      weekStart,
      throughDate: weekEnd < today ? weekEnd : today,
      foodLog,
      targetOf: (date) => getDailyTargets(nutritionPlan, weekAdjustment, date).calories,
      isClosed: (date) => date < today || (closedFoodDays ?? []).includes(date),
      carryInKcal: weekAdjustment?.carryInKcal ?? 0,
    });
  }, [selectedDate, today, foodLog, nutritionPlan, adjustmentFor, closedFoodDays]);
  const stripDay = (date: string): WeekStripDay => {
    const entries = getEntriesForDate(foodLog, date);
    if (entries.length === 0) return { kcal: null, status: 'none' };
    const kcal = Math.round(sumTotals(entries).calories);
    const target = getDailyTargets(nutritionPlan, adjustmentFor(date, 'week'), date).calories;
    const own = kcal > target * 1.1 ? 'over' : kcal < target * 0.9 ? 'under' : 'on-target';
    // A day that was on target stays green; a day that was off keeps its colour only while something of it is still open.
    return { kcal, status: own === 'on-target' ? own : getLedgerDayStatus(weekLedger.days[date]) };
  };
  const eaten = useMemo(() => sumTotals(entriesForDate), [entriesForDate]);
  const dayAdjustment = useMemo(() => adjustmentFor(selectedDate, 'day'), [adjustmentFor, selectedDate]);
  const targets = useMemo(() => getDailyTargets(nutritionPlan, dayAdjustment, selectedDate), [nutritionPlan, dayAdjustment, selectedDate]);
  const remaining = useMemo(() => calculateRemaining(targets.calories, targets.macros, eaten), [targets, eaten]);
  // A day is judged against its week as it stood at the end of that day, so yesterday still reads "balanced" after midnight if it was
  // covered. Only today can be rebalanced and gets the "room left" line, because both look forward.
  // A day that is over is closed by definition: what it did not eat of its target is saved (the same way the later days count it), with no need to mark it.
  const isDayClosed = selectedDate < today || (closedFoodDays ?? []).includes(selectedDate);
  const coverage = useMemo(
    () => getOvershootCoverage({ foodLog, plan: nutritionPlan, adjustment: dayAdjustment, today: selectedDate, todayClosed: isDayClosed }),
    [selectedDate, foodLog, nutritionPlan, dayAdjustment, isDayClosed],
  );
  const isCovered = remaining.calories < 0 && !!coverage?.isCovered;
  // What the day starts with: the week's running balance after the days before it (positive = owed). Yesterday's unspent calories are already part of it:
  // they pay what the week was over by first (earlier days, and what the previous week left), and only what is left over is room.
  const entering = useMemo(() => {
    if (!isToday) return null;
    const weekStart = getWeekStart(selectedDate);
    const yesterday = shiftDate(selectedDate, -1);
    if (getWeekStart(yesterday) !== weekStart) return { owedKcal: Math.round(-coverage.carryInKcal), savedYesterdayKcal: 0, beforeYesterdayKcal: 0 };
    const adjustment = adjustmentFor(yesterday, 'day');
    const closed = getOvershootCoverage({ foodLog, plan: nutritionPlan, adjustment, today: yesterday, todayClosed: true });
    const ate = getEntriesForDate(foodLog, yesterday);
    const base = getDailyTargets(nutritionPlan, adjustment, yesterday).calories;
    const savedYesterdayKcal = ate.length > 0 ? Math.max(0, Math.round(base - sumTotals(ate).calories)) : 0;
    return { owedKcal: closed.weekOverSoFarKcal, savedYesterdayKcal, beforeYesterdayKcal: closed.weekOverSoFarKcal + savedYesterdayKcal };
  }, [isToday, selectedDate, coverage.carryInKcal, adjustmentFor, foodLog, nutritionPlan]);
  // A debt carried in from earlier weeks is explained on the days it is being paid and no further: once an earlier day of the week ended with the week at or under
  // its target, the debt is settled, and repeating it on the days after (when the week may be over for other reasons) only confuses.
  const carryDebtSettled = useMemo(() => {
    if (calorieBudget.carryInKcal >= 0) return false;
    const weekStart = calorieBudget.weekStart;
    for (let i = 0; i < 7; i++) {
      const day = shiftDate(weekStart, i);
      if (day >= selectedDate) return false;
      if (getEntriesForDate(foodLog, day).length === 0) continue;
      const settled = getOvershootCoverage({ foodLog, plan: nutritionPlan, adjustment: adjustmentFor(day, 'day'), today: day, todayClosed: true });
      if (settled.weekOverSoFarKcal <= 0) return true;
    }
    return false;
  }, [calorieBudget, selectedDate, foodLog, nutritionPlan, adjustmentFor]);

  // How much of what is left today may be left uneaten without going under the minimum.
  const skippableKcal = Math.max(0, Math.min(coverage.closableKcal, Math.round(targets.calories - coverage.minimumKcal)));

  return (
    <div className="flex flex-col gap-5">
      <HeroCarousel
        compact
        slides={[
          {
            id: 'nutrition-header',
            eyebrow: 'יומן תזונה',
            headline: 'הדלק של הגוף שלך',
            body: 'תיעוד ארוחות ומעקב יתרת קלוריות ומאקרו בזמן אמת',
          },
        ]}
      />

      {installBanner.isVisible && foodLog.length > 0 && (
        <PwaInstallBanner variant="has-data" onOpen={onOpenInstallGuide} onDismiss={installBanner.dismiss} />
      )}

      <div className="glass-card flex items-center justify-between p-3">
        <button
          type="button"
          onClick={() => setSelectedDate((d) => shiftDate(d, -1))}
          aria-label="יום קודם"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 transition hover:border-lime-400/50 hover:text-lime-700 dark:hover:text-lime-400"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        <div className="text-center">
          <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
            {selectedDate === today ? 'היום' : formatDateDisplay(selectedDate)}
          </p>
          {selectedDate !== today && (
            <button type="button" onClick={() => setSelectedDate(today)} className="text-[11px] text-lime-700 dark:text-lime-400">
              חזרה להיום
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setSelectedDate((d) => shiftDate(d, 1))}
          disabled={selectedDate >= today}
          aria-label="יום הבא"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 transition hover:border-lime-400/50 hover:text-lime-700 dark:hover:text-lime-400 disabled:opacity-30"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>

      <div className="glass-card flex flex-col gap-2 p-3">
        <WeekStrip selectedDate={selectedDate} today={today} getDay={stripDay} onSelect={setSelectedDate} />
        <div className="flex items-center justify-between gap-2 border-t border-zinc-200 dark:border-zinc-800 pt-2">
          <span className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">לקפוץ לתאריך אחר:</span>
          <DateField
            value={selectedDate}
            max={today}
            onChange={setSelectedDate}
            ariaLabel="בחירת תאריך ביומן התזונה"
            className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200"
          />
        </div>
      </div>

      {targets.allowanceKcal > 0 && (
        <p className="-mb-2 text-center text-[11px] font-semibold text-lime-700 dark:text-lime-400">
          {isMobile ? 'בסיס' : 'יעד בסיס'} {(targets.calories - targets.allowanceKcal).toLocaleString('he-IL')} + {targets.allowanceKcal.toLocaleString('he-IL')} קק״ל מצעדים (כולל יתרה {isMobile ? 'מהשבוע' : 'שנשארה מימים קודמים השבוע'})
        </p>
      )}
      {getCalorieRange(nutritionPlan) && targets.reductionKcal === 0 && selectedDate === today && (
        <p className="-mb-2 text-center text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">{describeRangeShort(getCalorieRange(nutritionPlan)!)}</p>
      )}
      {isToday && (
        <div className="-mb-2 flex justify-center">
          <CalorieAdjustControl metrics={metrics} onApply={onApplyTargetAdjustment} />
        </div>
      )}
      <SummaryCard
        targetCalories={targets.calories}
        targetMacros={targets.macros}
        eaten={eaten}
        remaining={remaining}
        covered={isCovered}
        dayClosed={coverage.isDayClosed && remaining.calories > 0 && entriesForDate.length > 0}
        onOpenMeals={() => setIsMealsOpen(true)}
        mealsLabel={isToday ? 'פירוט ארוחות היום 📝' : 'פירוט הארוחות של היום שנבחר 📝'}
      />
      {isMealsOpen && <DailyMealsModal entries={entriesForDate} onUpdate={onUpdateFood} onDelete={onDeleteFood} onClose={() => setIsMealsOpen(false)} />}

      {isCovered && coverage && (
        <p className="rounded-xl border border-lime-400/30 bg-lime-400/5 px-4 py-3 text-xs font-semibold leading-relaxed text-lime-700 dark:text-lime-400">
          מאוזן: עברת את היעד ב-{Math.abs(Math.round(remaining.calories))} קק״ל, אבל {describeCoverage(coverage)}. {isLiveDay && describeRoom(coverage)} {isToday && 'אין צורך באיזון.'}
        </p>
      )}
      {entering && !coverage.isDayClosed && Math.abs(entering.owedKcal) >= 10 && (() => {
        const n = (v: number) => v.toLocaleString('he-IL');
        // What today's offset already paid is not asked for a second time.
        const debt = entering.owedKcal > 0 ? getDebtAllowance({ owedKcal: entering.owedKcal, offsetKcal: coverage.todayOffsetKcal, targetKcal: targets.calories, minimumKcal: coverage.minimumKcal }) : null;
        if (debt && debt.debtKcal < 10) return null;
        const openKcal = debt ? debt.debtKcal : entering.owedKcal;
        return (
          <p className="-mt-2 rounded-xl border border-zinc-200 bg-white/60 px-3 py-2.5 text-[11px] leading-relaxed text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-300">
            {debt
              ? debt.notTodayKcal >= 10
                ? `נכנסת להיום עם חוב של ${n(debt.debtKcal)} קק״ל מהימים הקודמים. לא יורדים מתחת ל-${n(coverage.minimumKcal)} קק״ל ביום, ולכן היום אפשר לאכול עד ${n(debt.canEatKcal)}, ו-${n(debt.notTodayKcal)} קק״ל מהחוב נשארים לאחר כך.`
                : `נכנסת להיום עם חוב של ${n(debt.debtKcal)} קק״ל מהימים הקודמים, כלומר היום אפשר לאכול עד ${n(debt.canEatKcal)} קק״ל בלי להגדיל את החוב השבועי.`
              : `נכנסת להיום עם ${n(Math.abs(entering.owedKcal))} קק״ל שלא אכלת בימים הקודמים: אפשר לאכול עד ${n(targets.calories + Math.abs(entering.owedKcal))} קק״ל היום בלי חריגה שבועית.`}
            {entering.savedYesterdayKcal >= 10 &&
              entering.beforeYesterdayKcal > entering.savedYesterdayKcal &&
              ` אתמול חסכת ${n(entering.savedYesterdayKcal)} קק״ל, אבל הם כיסו חוב קודם של ${n(entering.beforeYesterdayKcal)} קק״ל (ימים שעברו על היעד או שבוע שעבר), ולכן נשאר ${openKcal > 0 ? `חוב של ${n(openKcal)}` : 'הכל מכוסה'}.`}
          </p>
        );
      })()}
      {isToday && shouldOfferRebalance(coverage) && (
        <button
          type="button"
          onClick={onOpenRebalance}
          className="flex w-full flex-col items-center justify-center gap-0.5 rounded-xl border border-amber-500/50 bg-amber-500/15 px-3 py-2.5 text-center text-xs font-bold leading-snug text-amber-800 shadow-sm transition hover:bg-amber-500/25 active:scale-[0.98] dark:border-amber-400/40 dark:bg-amber-400/10 dark:text-amber-300 dark:hover:bg-amber-400/20"
        >
          <span>
            {getOpenRebalanceDebtKcal(coverage) > COVERAGE_TOLERANCE_KCAL
              ? `⚖️ עודף של ${getOpenRebalanceDebtKcal(coverage).toLocaleString('he-IL')} קק״ל השבוע • לאפשרויות האיזון`
              : '⚖️ איזון שבועי פעיל • לשינוי בדשבורד'}
          </span>
          {!coverage.isDayClosed && skippableKcal >= 10 && (
            <span className="text-[11px] font-semibold opacity-90">
              עוד לא אכלת {coverage.closableKcal.toLocaleString('he-IL')} קק״ל מהיעד של היום, והם עדיין לא נספרים כחיסכון.{' '}
              {skippableKcal < coverage.closableKcal ? `אם תשאיר ${skippableKcal.toLocaleString('he-IL')} מהם` : 'אם לא תאכל אותם'}
              {coverage.weekOverSoFarKcal - skippableKcal > 0
                ? `, העודף יירד ל-${(coverage.weekOverSoFarKcal - skippableKcal).toLocaleString('he-IL')} קק״ל.`
                : `, השבוע ייסגר ${Math.abs(coverage.weekOverSoFarKcal - skippableKcal).toLocaleString('he-IL')} קק״ל מתחת ליעד.`}
            </span>
          )}
        </button>
      )}
      {isToday && !coverage.isDayClosed && coverage.todayOffsetKcal > 0 && (
        <div className="-mt-2 flex items-center justify-between gap-3 rounded-xl bg-lime-400/10 px-3 py-2.5">
          <p className="min-w-0 flex-1 text-[11px] font-semibold leading-snug text-lime-800 dark:text-lime-300">
            קוזזו {coverage.todayOffsetKcal.toLocaleString('he-IL')} קק״ל מהיעד של היום מול העודף השבועי, והיעד של היום ירד בהתאם. אפשר לאכול עוד, אבל מה שמעל היעד החדש יחזור לעודף.
            {coverage.blockedByMinimumKcal >= 10 && ` היעד לא יורד מתחת ל-${coverage.minimumKcal.toLocaleString('he-IL')} קק״ל, ולכן ${coverage.blockedByMinimumKcal.toLocaleString('he-IL')} קק״ל מהעודף השבועי נשארו לא מקוזזים.`}
          </p>
          <button type="button" onClick={() => onSetTodayOffset(selectedDate, 0)} className="shrink-0 text-[11px] font-bold underline underline-offset-2">
            בטל קיזוז
          </button>
        </div>
      )}
      {isToday && !coverage.isDayClosed && coverage.todayOffsetKcal === 0 && coverage.offsettableKcal > 0 && (
        <div className="-mt-2 flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white/60 px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/60">
          <p className="min-w-0 flex-1 text-[11px] leading-snug text-zinc-700 dark:text-zinc-300">
            אפשר לקזז את העודף השבועי ({coverage.weekOverSoFarKcal.toLocaleString('he-IL')} קק״ל) ממה שנשאר לך לאכול היום ({coverage.closableKcal.toLocaleString('he-IL')} קק״ל). היעד של היום יירד, ועדיין אפשר לאכול עוד או לסמן שסיימת.
            {coverage.blockedByMinimumKcal >= 10 && ` היעד לא יורד מתחת ל-${coverage.minimumKcal.toLocaleString('he-IL')} קק״ל, ולכן ${coverage.blockedByMinimumKcal.toLocaleString('he-IL')} קק״ל מהעודף השבועי לא יקוזזו היום.`}
          </p>
          <button type="button" onClick={() => onSetTodayOffset(selectedDate, coverage.offsettableKcal)} className="btn-secondary shrink-0 px-3 py-1.5 text-xs">
            קזז {coverage.offsettableKcal.toLocaleString('he-IL')} קק״ל
          </button>
        </div>
      )}
      {isToday && !coverage.isDayClosed && coverage.todayOffsetKcal === 0 && coverage.offsettableKcal === 0 && coverage.blockedByMinimumKcal >= 10 && (
        <p className="-mt-2 rounded-xl border border-zinc-200 bg-white/60 px-3 py-2.5 text-[11px] leading-relaxed text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-300">
          העודף השבועי לא קוזז מהיעד של היום: היעד כבר ב-{coverage.minimumKcal.toLocaleString('he-IL')} קק״ל, {coverage.floorIsBmr ? 'חילוף החומרים הבסיסי שלך' : 'המינימום'}, ולא יורדים ממנו.
        </p>
      )}
      {isToday && !coverage.isDayClosed && coverage.closableKcal > 0 && entriesForDate.length > 0 && (
        <div className="-mt-2 flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white/60 px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/60">
          <p className="min-w-0 flex-1 text-[11px] leading-snug text-zinc-700 dark:text-zinc-300">סיימת לאכול להיום? כך {coverage.closableKcal.toLocaleString('he-IL')} הקק״ל שנשארו מהיעד ייספרו כחיסכון בשבוע (גם בלי לסמן, זה קורה בחצות).</p>
          <button type="button" onClick={() => onSetDayClosed(selectedDate, true)} className="btn-secondary shrink-0 px-3 py-1.5 text-xs">
            סיימתי לאכול היום
          </button>
        </div>
      )}
      {/* A day that is over is closed too: what it did to the week's overshoot (the offset a person made on it included) stays visible when it is opened from the calendar. */}
      {coverage.isDayClosed && isToday && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-lime-400/10 px-3 py-2.5">
          <p className="text-[11px] font-semibold leading-snug text-lime-800 dark:text-lime-300">
            {(() => {
              // The week's overshoot after the day was closed, and what it was before (the day's saved calories are part of the closed number).
              const after = coverage.weekOverSoFarKcal;
              const before = after + coverage.closableKcal;
              const n = (v: number) => Math.abs(v).toLocaleString('he-IL');
              const dayWord = isToday ? 'היום סגור' : 'היום הזה נסגר';
              if (coverage.closableKcal <= 0) return `${dayWord}.`;
              if (before >= ROUNDING_KCAL && after < ROUNDING_KCAL) return `${dayWord}: ${n(coverage.closableKcal)} קק״ל שלא אכלת קוזזו מהעודף (שהיה ${n(before)}), והשבוע ${after > -ROUNDING_KCAL ? 'מאוזן' : `${n(after)} קק״ל מתחת ליעד`}.`;
              if (before >= ROUNDING_KCAL) return `${dayWord}: ${n(coverage.closableKcal)} קק״ל שלא אכלת קוזזו מהעודף. העודף השבועי ירד מ-${n(before)} ל-${n(after)} קק״ל.`;
              return `${dayWord}: ${n(coverage.closableKcal)} קק״ל שלא אכלת נספרו כחיסכון בשבוע.`;
            })()}
          </p>
          {isToday && (
            <button type="button" onClick={() => onSetDayClosed(selectedDate, false)} className="shrink-0 text-[11px] font-bold underline underline-offset-2">
              פתח מחדש
            </button>
          )}
        </div>
      )}

      {!isToday && coverage.isDayClosed && <DaySettlement day={weekLedger.days[selectedDate]} selectedDate={selectedDate} />}

      <WeeklyCalorieCard budget={calorieBudget} isToday={isToday} dayClosed={isToday && coverage.isDayClosed} hideCarryNote={carryDebtSettled} balanceKcal={coverage.carryInKcal !== 0 ? coverage.weekOverSoFarKcal : null} carriedOutKcal={calorieBudget.isCurrentWeek ? null : (adjustmentFor(shiftDate(calorieBudget.weekEnd, 1), 'day')?.carryInKcal ?? 0)} />


      <button
        type="button"
        data-tour="voice-meal"
        onClick={() => setIsVoiceOpen(true)}
        className="group flex w-full items-center gap-3 rounded-2xl border border-lime-400/40 bg-gradient-to-l from-lime-400/15 to-lime-400/5 p-4 text-right shadow-glow transition active:scale-[0.98]"
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-lime-400 text-zinc-950">
          <Mic className="h-6 w-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-extrabold text-zinc-900 dark:text-zinc-100">הקלטה מהירה ב-AI 🎙️</span>
          <span className="block text-xs text-zinc-600 dark:text-zinc-400">ספרו מה אכלתם, ה-AI יחשב קלוריות ומאקרו</span>
        </span>
      </button>

      <div className="flex flex-col gap-4">
        {MEAL_ORDER.map((meal) => (
          <MealSection
            key={meal}
            meal={meal}
            entries={entriesForDate.filter((e) => e.meal === meal)}
            onAdd={() => setAddingMeal(meal)}
            onScan={() => setScanSourceMeal(meal)}
            onDelete={onDeleteFood}
            onEdit={setEditingEntry}
            favoriteFoods={favoriteFoods}
            onToggleFavorite={onToggleFavorite}
            yesterdayEntries={copyMealEntries(foodLog, shiftDate(selectedDate, -1), selectedDate, meal)}
            onCopyYesterday={(entries) => {
              entries.forEach(onAddFood);
              setToastMessage(`הועתקו ${entries.length} פריטים מאתמול`);
            }}
            onSaveMeal={(name, entries) => {
              onSaveMeal(name, entries);
              setToastMessage(`הארוחה "${name}" נשמרה`);
            }}
          />
        ))}
      </div>

      {editingEntry && (
        <EditMealModal
          entry={editingEntry}
          onSave={(id, updates) => {
            onUpdateFood(id, updates);
            setToastMessage('הפריט עודכן בהצלחה ✓');
          }}
          onClose={() => setEditingEntry(null)}
        />
      )}

      {isVoiceOpen && (
        <VoiceMealModal
          meal={getMealForCurrentTime()}
          date={selectedDate}
          onConfirm={(entries) => {
            entries.forEach(onAddFood);
            setToastMessage(entries.length === 1 ? 'הארוחה נוספה ליומן' : `${entries.length} פריטים נוספו ליומן`);
          }}
          onClose={() => setIsVoiceOpen(false)}
        />
      )}

      {toastMessage && <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />}

      {scanSourceMeal && (
        <PhotoSourceSheet
          onFile={(file) => setScanRequest({ meal: scanSourceMeal, file })}
          onClose={() => setScanSourceMeal(null)}
        />
      )}

      {addingMeal &&
        createPortal(
          <AddFoodModal
            meal={addingMeal}
            date={selectedDate}
            onAdd={onAddFood}
            favorites={favoriteFoods}
            recents={recentFoods}
            savedMeals={savedMeals}
            onRemoveFavorite={(food) => onToggleFavorite(food)}
            onDeleteSavedMeal={(meal) => onDeleteSavedMeal(meal.id)}
            onClose={() => setAddingMeal(null)}
          />,
          document.body,
        )}

      {scanRequest &&
        createPortal(
          <MealScanModal
            meal={scanRequest.meal}
            file={scanRequest.file}
            date={selectedDate}
            onConfirm={onAddFood}
            onClose={() => setScanRequest(null)}
          />,
          document.body,
        )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Summary card
// ---------------------------------------------------------------------------

function SummaryCard({
  targetCalories,
  targetMacros,
  eaten,
  remaining,
  covered,
  dayClosed,
  onOpenMeals,
  mealsLabel,
}: {
  onOpenMeals: () => void;
  mealsLabel: string;
  targetCalories: number;
  targetMacros: { proteinG: number; fatG: number; carbsG: number };
  eaten: { calories: number; proteinG: number; fatG: number; carbsG: number };
  remaining: { calories: number; proteinG: number; fatG: number; carbsG: number };
  /** Today's overshoot is already covered: shown calmly, not as a problem. */
  covered: boolean;
  /** The day was marked as done eating: what is left of its target is not "left to eat" any more, it was counted as saved in the week. */
  dayClosed: boolean;
}) {
  return (
    <div className="glass-card flex flex-col items-center gap-5 p-5 sm:flex-row sm:items-center sm:gap-8 sm:p-6">
      <CalorieRing target={targetCalories} eaten={eaten.calories} remaining={remaining.calories} covered={covered} dayClosed={dayClosed} />
      <div className="flex w-full flex-1 flex-col gap-3">
        <MacroRemainingBar
          icon={Beef}
          label="חלבון"
          color="#a3e635"
          targetG={targetMacros.proteinG}
          remainingG={remaining.proteinG}
          calm={covered}
        />
        <MacroRemainingBar
          icon={Droplet}
          label="שומן"
          color="#fb923c"
          targetG={targetMacros.fatG}
          remainingG={remaining.fatG}
          calm={covered}
        />
        <MacroRemainingBar
          icon={Wheat}
          label="פחמימה"
          color="#a1a1aa"
          targetG={targetMacros.carbsG}
          remainingG={remaining.carbsG}
          calm={covered}
        />
        <button
          type="button"
          onClick={onOpenMeals}
          className="mt-1 flex items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 transition hover:border-lime-400/50 hover:text-lime-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-lime-400"
        >
          <List className="h-3.5 w-3.5" />
          {mealsLabel}
        </button>
      </div>
    </div>
  );
}

function CalorieRing({ target, eaten, remaining, covered, dayClosed }: { target: number; eaten: number; remaining: number; covered: boolean; dayClosed: boolean }) {
  if (covered) return <BalancedRing eaten={eaten} target={target} />;
  const progress = target > 0 ? Math.min(eaten / target, 1) : 0;
  const isOver = remaining < 0;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - progress);

  return (
    <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
      <svg viewBox="0 0 120 120" className="h-36 w-36 -rotate-90">
        <circle cx="60" cy="60" r={radius} fill="none" className="stroke-zinc-200 dark:stroke-zinc-800" strokeWidth="10" />
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke={isOver ? '#fb923c' : '#a3e635'}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-500 ease-out"
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className={`text-2xl font-extrabold ${isOver ? 'text-orange-700 dark:text-orange-400' : 'text-lime-700 dark:text-lime-400'}`}>
          {formatMacro(Math.abs(remaining))}
        </span>
        <span className="text-[11px] leading-tight text-zinc-600 dark:text-zinc-400">{isOver ? 'חריגה קק״ל' : dayClosed ? 'נחסכו קק״ל' : 'נשארו קק״ל'}</span>
        <span className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
          {formatMacro(eaten)}/{formatMacro(target)}
        </span>
      </div>
    </div>
  );
}

function MacroRemainingBar({
  icon: Icon,
  label,
  color,
  targetG,
  remainingG,
  calm = false,
}: {
  icon: typeof Beef;
  label: string;
  color: string;
  targetG: number;
  remainingG: number;
  /** Today's overshoot is covered: a macro over its target is noted, not flagged in orange. */
  calm?: boolean;
}) {
  const isOver = remainingG < 0;
  const eatenG = targetG - remainingG;
  const progressPercent = targetG > 0 ? Math.min((eatenG / targetG) * 100, 100) : 0;

  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
          <Icon className="h-3.5 w-3.5" style={{ color }} />
          {label}
        </span>
        <span className={`truncate whitespace-nowrap font-semibold tabular-nums ${isOver && !calm ? 'text-orange-700 dark:text-orange-400' : 'text-zinc-900 dark:text-zinc-100'}`}>
          {isOver ? `${calm ? 'מעל היעד' : 'חריגה'} ${formatMacro(Math.abs(remainingG))} גר׳` : `נותרו ${formatMacro(remainingG)} גר׳`}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${isOver ? 100 : progressPercent}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Meal section
// ---------------------------------------------------------------------------

function MealSection({
  meal,
  entries,
  onAdd,
  onScan,
  onDelete,
  onEdit,
  favoriteFoods,
  onToggleFavorite,
  yesterdayEntries,
  onCopyYesterday,
  onSaveMeal,
}: {
  meal: Meal;
  entries: FoodEntry[];
  onAdd: () => void;
  onScan: () => void;
  onDelete: (id: string) => void;
  onEdit: (entry: FoodEntry) => void;
  favoriteFoods: FavoriteFood[];
  onToggleFavorite: (food: FoodEntry) => void;
  /** The same meal as eaten the day before, ready to copy (empty when there was none). */
  yesterdayEntries: Omit<FoodEntry, 'id'>[];
  onCopyYesterday: (entries: Omit<FoodEntry, 'id'>[]) => void;
  onSaveMeal: (name: string, entries: FoodEntry[]) => void;
}) {
  const [isNamingMeal, setIsNamingMeal] = useState(false);
  const [mealName, setMealName] = useState('');
  // Recomputed from the entries on every add / delete / edit.
  const mealTotals = useMemo(() => sumTotals(entries), [entries]);
  const mealCalories = mealTotals.calories;
  const MealIcon = MEAL_ICONS[meal];

  return (
    <div className="glass-card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-lime-400/10 text-lime-700 dark:text-lime-400">
            <MealIcon className="h-4 w-4" />
          </span>
          <h3 className="font-bold text-zinc-900 dark:text-zinc-100">{MEAL_LABELS[meal]}</h3>
          {mealCalories > 0 && <span className="text-xs text-zinc-600 dark:text-zinc-400">{mealCalories} קק״ל</span>}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onScan}
            aria-label="סרוק ארוחה מתמונה"
            title="סרוק ארוחה מתמונה (מצלמה או גלריה)"
            className="flex min-h-10 min-w-11 items-center justify-center gap-1 rounded-lg border border-lime-400/40 bg-lime-400/10 px-2.5 py-1.5 text-xs font-semibold text-lime-700 dark:text-lime-400 transition hover:border-lime-400/70 hover:bg-lime-400/20"
          >
            <Camera className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">סריקת AI</span>
          </button>
          <button
            type="button"
            onClick={onAdd}
            className="flex items-center gap-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300 transition hover:border-lime-400/50 hover:text-lime-700 dark:hover:text-lime-400"
          >
            <Plus className="h-3.5 w-3.5" />
            הוספה
          </button>
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">לא נרשמו פריטים</p>
          {yesterdayEntries.length > 0 && (
            <button
              type="button"
              onClick={() => onCopyYesterday(yesterdayEntries)}
              className="flex items-center gap-1 rounded-lg border border-lime-400/40 bg-lime-400/10 px-2.5 py-1.5 text-xs font-semibold text-lime-700 transition hover:bg-lime-400/20 dark:text-lime-400"
            >
              <Copy className="h-3.5 w-3.5" />
              העתק מאתמול ({yesterdayEntries.length})
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          {entries.map((entry) => (
            <div key={entry.id} className="flex items-center justify-between rounded-lg bg-white/60 dark:bg-zinc-900/60 px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 break-words text-sm font-medium text-zinc-800 dark:text-zinc-200">{getEntryTitle(entry)}</p>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                  {entry.quantity} &bull; {formatMacro(entry.calories)} קק״ל &bull; {formatMacro(entry.proteinG)}ח׳ {formatMacro(entry.fatG)}ש׳{' '}
                  {formatMacro(entry.carbsG)}פ׳
                </p>
              </div>
              <div className="flex shrink-0 items-center">
                <button
                  type="button"
                  onClick={() => onToggleFavorite(entry)}
                  aria-label={findFavorite(favoriteFoods, entry) ? `הסרת ${getEntryTitle(entry)} מהמועדפים` : `הוספת ${getEntryTitle(entry)} למועדפים`}
                  aria-pressed={!!findFavorite(favoriteFoods, entry)}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg transition hover:bg-amber-500/10 ${
                    findFavorite(favoriteFoods, entry) ? 'text-amber-500' : 'text-zinc-600 dark:text-zinc-400 hover:text-amber-500'
                  }`}
                >
                  <Star className={`h-3.5 w-3.5 ${findFavorite(favoriteFoods, entry) ? 'fill-current' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => onEdit(entry)}
                  aria-label={`עריכת ${getEntryTitle(entry)}`}
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-400 transition hover:bg-lime-400/10 hover:text-lime-600 dark:hover:text-lime-400"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(entry.id)}
                  aria-label={`מחיקת ${getEntryTitle(entry)}`}
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-400 transition hover:bg-red-500/10 hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {entries.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-zinc-200 dark:border-zinc-800 pt-2.5 text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
          <span className="font-bold text-zinc-900 dark:text-zinc-100">
            סה״כ לארוחה: {formatMacro(mealTotals.calories)} קק״ל
          </span>
          <MacroTotal dotClass="bg-lime-400" label="חלבון" grams={mealTotals.proteinG} />
          <MacroTotal dotClass="bg-zinc-400 dark:bg-zinc-200" label="פחמימה" grams={mealTotals.carbsG} />
          <MacroTotal dotClass="bg-orange-400" label="שומן" grams={mealTotals.fatG} />
        </div>
      )}

      {entries.length > 0 && (
        <div className="mt-2.5">
          {isNamingMeal ? (
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!mealName.trim()) return;
                onSaveMeal(mealName.trim(), entries);
                setMealName('');
                setIsNamingMeal(false);
              }}
            >
              <input
                autoFocus
                value={mealName}
                onChange={(e) => setMealName(e.target.value)}
                maxLength={40}
                placeholder="שם לארוחה, למשל: ארוחת בוקר רגילה"
                aria-label="שם הארוחה השמורה"
                className="min-w-0 flex-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 outline-none focus:border-lime-400"
              />
              <button type="submit" disabled={!mealName.trim()} className="btn-primary px-3 py-2 text-xs disabled:opacity-40">
                שמירה
              </button>
              <button type="button" onClick={() => setIsNamingMeal(false)} className="btn-secondary px-3 py-2 text-xs">
                ביטול
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setIsNamingMeal(true)}
              className="flex items-center gap-1 text-[11px] font-semibold text-zinc-600 transition hover:text-lime-700 dark:text-zinc-400 dark:hover:text-lime-400"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              שמור כארוחה קבועה
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function MacroTotal({ dotClass, label, grams }: { dotClass: string; label: string; grams: number }) {
  return (
    <span className="flex items-center gap-1">
      <span aria-hidden="true" className="text-zinc-400 dark:text-zinc-400">&bull;</span>
      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${dotClass}`} />
      {formatMacro(grams)}ג׳ {label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Add food modal
// ---------------------------------------------------------------------------

function AddFoodModal({
  meal,
  date,
  onAdd,
  favorites,
  recents,
  savedMeals,
  onRemoveFavorite,
  onDeleteSavedMeal,
  onClose,
}: {
  meal: Meal;
  date: string;
  onAdd: (entry: Omit<FoodEntry, 'id'>) => void;
  favorites: FavoriteFood[];
  recents: FoodTemplate[];
  savedMeals: SavedMeal[];
  onRemoveFavorite: (food: FavoriteFood) => void;
  onDeleteSavedMeal: (meal: SavedMeal) => void;
  onClose: () => void;
}) {
  const dialogRef = useDialog(onClose);
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [calories, setCalories] = useState('');
  const [proteinG, setProteinG] = useState('');
  const [fatG, setFatG] = useState('');
  const [carbsG, setCarbsG] = useState('');
  const [manualError, setManualError] = useState<string | null>(null);
  const manualNameRef = useRef<HTMLInputElement>(null);
  const [pickedFood, setPickedFood] = useState<FoodPer100g | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [isBarcodeIntroOpen, setIsBarcodeIntroOpen] = useState(false);
  // A scanned product opens with a ready amount; a searched one still starts empty.
  const [pickedFromScan, setPickedFromScan] = useState(false);
  // The window stays open after each add, so several foods go in one visit; this is what was added so far (shown above the "done" button).
  const [addedNames, setAddedNames] = useState<string[]>([]);
  // Raised when a food chosen from the search was added, so the search box is empty and ready for the next one.
  const [searchClearSignal, setSearchClearSignal] = useState(0);

  function addAndStay(entry: Omit<FoodEntry, 'id'>) {
    onAdd(entry);
    setAddedNames((names) => [...names, entry.name]);
  }

  function handleQuickAdd(item: (typeof QUICK_FOODS)[number]) {
    addAndStay({
      date,
      meal,
      name: item.name,
      quantity: item.quantity,
      calories: item.calories,
      proteinG: item.proteinG,
      fatG: item.fatG,
      carbsG: item.carbsG,
    });
  }

  function handleManualAdd() {
    const values = { calories: parseStrictNumber(calories), proteinG: parseStrictNumber(proteinG), fatG: parseStrictNumber(fatG), carbsG: parseStrictNumber(carbsG) };
    const error = !name.trim() ? 'יש להזין שם מזון' : (getQuantityError(quantity) ?? getEntryError(values));
    setManualError(error);
    if (error) return;
    const grams = gramsFromQuantity(quantity);
    addAndStay({
      date,
      meal,
      name: name.trim(),
      quantity: grams !== undefined ? `${grams} גרם` : quantity.trim() || '1 מנה',
      ...(grams !== undefined ? { weightGrams: grams } : {}),
      ...values,
    });
    setName('');
    setQuantity('');
    setCalories('');
    setProteinG('');
    setFatG('');
    setCarbsG('');
  }

  return (
    <div ref={dialogRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/80 p-4 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="glass-card neon-border flex max-h-[85vh] w-full max-w-md flex-col overflow-y-auto shadow-glow animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 p-4">
          <h3 className="font-bold text-zinc-900 dark:text-zinc-100">הוספת מזון - {MEAL_LABELS[meal]}</h3>
          <button type="button" onClick={onClose} aria-label="סגירה" className="text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        {isBarcodeIntroOpen && (
          <BarcodeIntro
            onContinue={() => {
              markBarcodeIntroSeen();
              setIsBarcodeIntroOpen(false);
              setIsScanning(true);
            }}
            onCancel={() => setIsBarcodeIntroOpen(false)}
          />
        )}

        {isScanning && (
          <BarcodeScanner
            onFound={(food) => {
              setIsScanning(false);
              setPickedFromScan(true);
              setPickedFood(food);
            }}
            onClose={() => setIsScanning(false)}
          />
        )}

        {pickedFood && (
          <div className="p-4">
            <ServingPanel
              food={pickedFood}
              meal={meal}
              date={date}
              onBack={() => setPickedFood(null)}
              onAdd={(entry) => {
                addAndStay(entry);
                setSearchClearSignal((n) => n + 1);
              }}
              onDone={() => setPickedFood(null)}
              prefillAmount={pickedFromScan}
            />
          </div>
        )}

        {/* Kept mounted (just hidden) while a food is picked, so the search text and results survive "back to search". */}
        <div className={`flex-col gap-4 p-4 ${pickedFood ? 'hidden' : 'flex'}`}>
          <button
            type="button"
            onClick={() => {
              manualNameRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
              manualNameRef.current?.focus({ preventScroll: true });
            }}
            className="tap flex items-center gap-1.5 self-start text-xs font-semibold text-lime-700 dark:text-lime-400"
          >
            <Pencil className="h-3.5 w-3.5" />
            הזנה ידנית
          </button>
          <QuickFoodShortcuts
            favorites={favorites}
            recents={recents}
            savedMeals={savedMeals}
            onAddFood={(food) => addAndStay(templateToEntry(food, date, meal))}
            onAddMeal={(saved) => saved.items.forEach((item) => addAndStay(templateToEntry(item, date, meal)))}
            onRemoveFavorite={onRemoveFavorite}
            onDeleteSavedMeal={onDeleteSavedMeal}
          />

          <button
            type="button"
            onClick={() => (hasSeenBarcodeIntro() ? setIsScanning(true) : setIsBarcodeIntroOpen(true))}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-lime-400/40 bg-lime-400/10 py-3 text-sm font-bold text-lime-700 transition hover:bg-lime-400/20 dark:text-lime-400"
          >
            <ScanBarcode className="h-4 w-4" />
            סרוק ברקוד של מוצר
          </button>

          <FoodSearch
            clearSignal={searchClearSignal}
            onPick={(food) => {
              setPickedFromScan(false);
              setPickedFood(food);
            }}
          />

          <div className="border-t border-zinc-200 dark:border-zinc-800 pt-4">
            <p className="mb-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400">פריטים נפוצים</p>
            <div className="grid grid-cols-2 gap-2">
              {QUICK_FOODS.map((item) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => handleQuickAdd(item)}
                  className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/60 p-2.5 text-right transition hover:border-lime-400/50"
                >
                  <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">{item.name}</p>
                  <p className="mt-0.5 text-[11px] text-zinc-600 dark:text-zinc-400">
                    {item.quantity} &middot; {item.calories} קק״ל
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-zinc-200 dark:border-zinc-800 pt-4">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
              <UtensilsCrossed className="h-3.5 w-3.5" />
              הזנה ידנית
            </p>
            <div className="flex flex-col gap-2.5">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  ref={manualNameRef}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="שם המזון"
                  className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-600 outline-none focus:border-lime-400"
                />
                <input
                  type="text"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="כמות (100 ג׳)"
                  className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-600 outline-none focus:border-lime-400"
                />
              </div>
              <div className="grid grid-cols-4 gap-2">
                <DecimalInput
                  value={calories}
                  onValueChange={setCalories}
                  allowInvalid
                  placeholder="קק״ל"
                  className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-2 text-center text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-600 outline-none focus:border-lime-400"
                />
                <DecimalInput
                  value={proteinG}
                  onValueChange={setProteinG}
                  allowInvalid
                  placeholder="חלבון"
                  className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-2 text-center text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-600 outline-none focus:border-lime-400"
                />
                <DecimalInput
                  value={fatG}
                  onValueChange={setFatG}
                  allowInvalid
                  placeholder="שומן"
                  className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-2 text-center text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-600 outline-none focus:border-lime-400"
                />
                <DecimalInput
                  value={carbsG}
                  onValueChange={setCarbsG}
                  allowInvalid
                  placeholder="פחמימה"
                  className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-2 text-center text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-600 outline-none focus:border-lime-400"
                />
              </div>
              {getMacroMismatch(parseStrictNumber(calories), parseStrictNumber(proteinG), parseStrictNumber(fatG), parseStrictNumber(carbsG)) && (
                <p role="status" className="text-[11px] leading-relaxed text-amber-700 dark:text-amber-400">
                  {getMacroMismatch(parseStrictNumber(calories), parseStrictNumber(proteinG), parseStrictNumber(fatG), parseStrictNumber(carbsG))}
                </p>
              )}
              {manualError && (
                <p role="alert" className="text-[11px] font-semibold text-orange-700 dark:text-orange-400">
                  {manualError}
                </p>
              )}
              <button type="button" onClick={handleManualAdd} className="btn-primary">
                <Plus className="h-4 w-4" />
                הוספה ליומן
              </button>
            </div>
          </div>
        </div>

        {addedNames.length > 0 && (
          <div className="sticky bottom-0 mt-auto flex items-center gap-3 border-t border-zinc-200 bg-white/95 p-3 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95">
            <p className="min-w-0 flex-1 truncate text-xs text-zinc-700 dark:text-zinc-300" aria-live="polite">
              <span className="font-bold text-lime-700 dark:text-lime-400">נוספו ({addedNames.length}): </span>
              {addedNames.join(', ')}
            </p>
            <button type="button" onClick={onClose} className="btn-primary shrink-0 px-5 py-2 text-sm">
              סיום
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
