import { CalendarRange } from 'lucide-react';
import { shouldShowPace, type WeeklyCalorieBudget } from '../utils/calorieBudget';
import { formatDateDisplay } from '../utils/weightCalculations';
import { MAX_CARRY_KCAL } from '../utils/weekCarry';

/** The week's calorie budget at a glance, and (for the current week) a gentle pace for today. Information only: the daily target is unchanged. */
export default function WeeklyCalorieCard({ budget, isToday = true, carriedOutKcal = null, balanceKcal = null, hideCarryNote = false, dayClosed = false }: { budget: WeeklyCalorieBudget; /** Today was marked as done eating, so there is nothing to recommend any more. */ dayClosed?: boolean; /** Hides the line about what earlier weeks left, once it has been dealt with on an earlier day of this week. */ hideCarryNote?: boolean; /** False while looking at yesterday (still being filled in): the wording says "this day" instead of "today". */ isToday?: boolean; /** For a week that is over: what it left on the balance of the week after it (positive = not eaten, negative = owed). */ carriedOutKcal?: number | null; /** Eaten minus target for the week up to the day, with what the earlier weeks left taken into account (negative = under). */ balanceKcal?: number | null }) {
  const percent = budget.weeklyTarget > 0 ? Math.min(Math.round((budget.eaten / budget.weeklyTarget) * 100), 100) : 0;
  const isOver = budget.remaining < 0;

  return (
    <div className="glass-card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarRange className="h-4 w-4 text-lime-700 dark:text-lime-400" />
          <h3 className="font-bold text-zinc-900 dark:text-zinc-100">תקציב קלוריות שבועי</h3>
        </div>
        <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
          {formatDateDisplay(budget.weekStart)} - {formatDateDisplay(budget.weekEnd)}
        </span>
      </div>

      <div className="mb-1.5 flex items-end justify-between gap-2">
        <p className="text-sm font-bold tabular-nums text-zinc-900 dark:text-zinc-100">
          {budget.eaten.toLocaleString()}
          <span className="font-medium text-zinc-500 dark:text-zinc-400"> / {budget.weeklyTarget.toLocaleString()} קק״ל</span>
        </p>
        <p className={`text-xs font-bold tabular-nums ${isOver ? 'text-orange-700 dark:text-orange-400' : 'text-lime-700 dark:text-lime-400'}`}>
          {isOver ? `חריגה של ${Math.abs(budget.remaining).toLocaleString()}` : `נשארו ${budget.remaining.toLocaleString()}`}
        </p>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
        <div className={`h-full rounded-full transition-all duration-500 ${isOver ? 'bg-orange-400' : 'bg-lime-400'}`} style={{ width: `${percent}%` }} />
      </div>

      {budget.carryInKcal !== 0 && !hideCarryNote && (
        <p className={`mt-2 text-[11px] leading-relaxed ${budget.carryInKcal > 0 ? 'text-lime-700 dark:text-lime-400' : 'text-orange-700 dark:text-orange-400'}`}>
          {budget.carryInKcal > 0
            ? `כולל ${budget.carryInKcal.toLocaleString()} קק״ל שלא אכלת בשבועות הקודמים (נוספו לתקציב השבוע).`
            : `כולל ${Math.abs(budget.carryInKcal).toLocaleString()} קק״ל שאכלת מעל היעד בשבועות הקודמים (הורדו מתקציב השבוע).`}
          {balanceKcal !== null &&
            (balanceKcal > 0
              ? ` מאזן השבוע עד כה, אחרי זה: ${balanceKcal.toLocaleString()} קק״ל מעל היעד.`
              : balanceKcal < 0
                ? ` מאזן השבוע עד כה, אחרי זה: ${Math.abs(balanceKcal).toLocaleString()} קק״ל מתחת ליעד${budget.carryInKcal < 0 ? ', כלומר החוב כבר קוזז' : ''}.`
                : ' מאזן השבוע עד כה, אחרי זה: מאוזן.')}
        </p>
      )}
      {!budget.isCurrentWeek && carriedOutKcal !== null && (
        <p className="mt-2 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">
          {carriedOutKcal > 0
            ? `לשבוע שאחריו עברו ${carriedOutKcal.toLocaleString()} קק״ל שלא אכלת.`
            : carriedOutKcal < 0
              ? `לשבוע שאחריו עבר חוב של ${Math.abs(carriedOutKcal).toLocaleString()} קק״ל.`
              : 'לשבוע שאחריו לא עבר כלום.'}
          {budget.remaining - carriedOutKcal > 5 &&
            ` ${(budget.remaining - carriedOutKcal).toLocaleString()} קק״ל נוספים לא עברו הלאה: קלוריות מצעדים שלא נוצלו פגות בסוף השבוע, ומה שמעל ${MAX_CARRY_KCAL} קק״ל נחתך.`}
        </p>
      )}
      {!dayClosed && budget.pace && shouldShowPace(budget.pace) && (
        <p className="mt-3 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
          <span className="font-bold">{isToday ? 'מומלץ להיום' : 'מומלץ ליום הזה'}: {budget.pace.kcal.toLocaleString()} קק״ל</span>
          {budget.pace.kcal !== budget.pace.target && <span className="text-zinc-500 dark:text-zinc-400"> (היעד היומי {budget.pace.target.toLocaleString()})</span>}
          <br />
          <span className="text-zinc-600 dark:text-zinc-400">
            מה שנשאר מהתקציב אחרי הימים הקודמים, מחולק על {budget.pace.daysLeft} {budget.pace.daysLeft === 1 ? 'יום' : 'ימים'}.
            {budget.pace.stepBonusKcal > 0 && ` כולל ${budget.pace.stepBonusKcal.toLocaleString()} קק״ל מצעדים מעל היעד ${isToday ? 'היום' : 'ביום הזה'}.`}
            {budget.pace.clamped === 'up' && ' הוגבל ל-15% מעל היעד: לא כדאי "לפצות" על ימי אכילה קלה בבת אחת.'}
            {budget.pace.clamped === 'down' && ' הוגבל כדי לא לרדת מתחת למינימום, לחילוף החומרים הבסיסי או ל-85% מהיעד.'}
          </span>
        </p>
      )}
      {budget.unloggedDays > 0 && (
        <p className="mt-2 rounded-lg bg-amber-400/10 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
          {budget.unloggedDays} {budget.unloggedDays === 1 ? 'יום קודם לא תועד' : 'ימים קודמים לא תועדו'}. בהמלצה להיום הם נספרים כימים שעמדו ביעד, ובסיכום למעלה הם נספרים כאפס. אפשר להשלים אותם דרך הרצועה.
        </p>
      )}
    </div>
  );
}
