import { countLabel } from '../utils/countLabel';
import { useDialog } from '../hooks/useDialog';
import { createPortal } from 'react-dom';
import { Footprints, Scale, Sparkles, TrendingDown, X } from 'lucide-react';
import type { RebalanceOptions } from '../utils/weeklyBalance';
import { parseIsoDate } from '../utils/weightCalculations';
import type { OvershootCoverage, WeekDayRow } from '../utils/overshoot';

export type RebalanceChoice =
  | { kind: 'taper'; reductionKcal: number; fromDate: string }
  | { kind: 'steps'; boost: number; days: number; fromDate: string; toDate?: string }
  | { kind: 'keep' };

interface RebalanceModalProps {
  options: RebalanceOptions;
  /** The same week accounting the food tab uses, so the screens never disagree about whether the overshoot is covered. */
  coverage: OvershootCoverage;
  /** Every logged day of the week with eaten against target, so it is clear where the number comes from. */
  weekDays: WeekDayRow[];
  /** The user's own daily step goal (without any rebalance boost). */
  baseStepGoal: number;
  /** Whether making it up by walking more is offered: not in the mode where steps above the goal become calories (the goal never changes there). */
  canWalkMore: boolean;
  /** Marks today as done eating (what was not eaten of its target then counts as saved) or opens it again. */
  onToggleDayClosed: () => void;
  /** Uses part of today's remaining target against the overshoot (the day's target is lowered by it), or takes it back with 0. */
  onSetTodayOffset: (kcal: number) => void;
  onChoose: (choice: RebalanceChoice) => void;
  onClose: () => void;
}

const WEEKDAY_SHORT = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];

/** Calm, evidence-framed ways to deal with a day over target, based on the weekly average rather than the single day. */
export default function RebalanceModal({ options, coverage, weekDays, baseStepGoal, canWalkMore, onToggleDayClosed, onSetTodayOffset, onChoose, onClose }: RebalanceModalProps) {
  const dialogRef = useDialog(onClose);
  const { taper, stepsOneDay, stepsSpread, daysRemaining, excessKcal, fatEquivalentG } = options;

  function choose(choice: RebalanceChoice) {
    onChoose(choice);
    onClose();
  }

  return createPortal(
    <div ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="איזון שבועי חכם"
      className="fixed inset-0 z-[70] flex items-end justify-center bg-zinc-950/75 backdrop-blur-sm animate-fade-in sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="glass-card neon-border flex max-h-[92vh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-b-none p-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] shadow-glow animate-slide-up sm:rounded-b-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-lime-400/10 text-lime-700 dark:text-lime-400">
              <Scale className="h-5 w-5" />
            </span>
            <h3 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">איזון שבועי חכם ⚖️</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="סגירה" className="text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="rounded-xl border border-lime-400/30 bg-lime-400/5 p-3.5">
          <p className="flex items-start gap-2 text-sm font-semibold leading-relaxed text-zinc-800 dark:text-zinc-200">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-lime-700 dark:text-lime-400" />
            חריגה נקודתית היא חלק טבעי מהחיים. הגוף מגיב לממוצע השבועי ולא ליום בודד!
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/60 p-3.5 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
          <p className="mb-1 text-sm font-bold text-zinc-900 dark:text-zinc-100">איך חישבנו כמה לאזן</p>
          {weekDays.length > 0 && (
            <table className="mt-1 w-full text-[11px] tabular-nums">
              <thead>
                <tr className="text-zinc-500 dark:text-zinc-400">
                  <th className="py-0.5 text-start font-semibold">יום</th>
                  <th className="py-0.5 text-start font-semibold">אכלת</th>
                  <th className="py-0.5 text-start font-semibold">יעד</th>
                  <th className="py-0.5 text-start font-semibold">הפרש</th>
                </tr>
              </thead>
              <tbody>
                {weekDays.map((d) => (
                  <tr key={d.date} className="border-t border-zinc-200 dark:border-zinc-800">
                    <td className="py-0.5">
                      {WEEKDAY_SHORT[parseIsoDate(d.date).getDay()]}
                      {d.isToday ? ' (היום)' : ''}
                    </td>
                    <td className="py-0.5">{d.eatenKcal.toLocaleString()}</td>
                    <td className="py-0.5">{d.targetKcal.toLocaleString()}</td>
                    <td className={`py-0.5 font-semibold ${d.diffKcal > 0 ? 'text-orange-700 dark:text-orange-400' : 'text-lime-700 dark:text-lime-400'}`}>
                      {d.diffKcal > 0 ? '+' : ''}
                      {d.diffKcal.toLocaleString()}
                      {d.isToday && d.diffKcal < 0 ? (coverage.isDayClosed ? ' (נספר)' : ' (לא נספר)') : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {coverage.carryInKcal !== 0 && (
            <p className={`mt-1 font-semibold ${coverage.carryInKcal > 0 ? 'text-lime-700 dark:text-lime-400' : 'text-orange-700 dark:text-orange-400'}`}>
              {coverage.carryInKcal > 0
                ? `יתרה משבועות קודמים: −${coverage.carryInKcal.toLocaleString()} קק״ל (קלוריות שלא אכלת, והן מקזזות את העודף)`
                : `חוב משבועות קודמים: +${Math.abs(coverage.carryInKcal).toLocaleString()} קק״ל (קלוריות שאכלת מעל היעד, והן נספרות על השבוע הזה)`}
            </p>
          )}
          {coverage.stepsAppliedKcal > 0 && (
            <p className="mt-1 font-semibold text-lime-700 dark:text-lime-400">
              קלוריות מצעדים שכבר קיזזו את העודף: −{coverage.stepsAppliedKcal.toLocaleString()} קק״ל (הן לא נוספו ליעד של אף יום)
            </p>
          )}
          {coverage.unspentBankKcal > 0 && (
            <p className="mt-1 font-semibold text-lime-700 dark:text-lime-400">
              בנק קלוריות מצעדים שלא נוצל היום: −{coverage.unspentBankKcal.toLocaleString()} קק״ל (אם תאכל אותו, הוא יחזור לעודף)
            </p>
          )}
          <p className="mt-1">
            סך הכול: {coverage.weekOverSoFarKcal > 0 ? '+' : ''}
            {coverage.weekOverSoFarKcal.toLocaleString()} קק״ל. ימים מתחת ליעד מקזזים ימים מעליו. היום עצמו נספר כשהוא נגמר (בחצות), או כשאתה מסמן שסיימת לאכול, כי כל עוד אפשר לאכול עוד, מה שנשאר מהיעד עדיין לא "חיסכון".
          </p>
          {coverage.todayOffsetKcal > 0 ? (
            <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-lime-400/10 px-3 py-2">
              <p className="text-[11px] font-semibold text-lime-800 dark:text-lime-300">קוזזו {coverage.todayOffsetKcal.toLocaleString()} קק״ל מהיעד של היום מול העודף.{coverage.blockedByMinimumKcal >= 10 ? ` היעד לא יורד מתחת ל-${coverage.minimumKcal.toLocaleString()}, ולכן ${coverage.blockedByMinimumKcal.toLocaleString()} קק״ל מהעודף השבועי נשארו לא מקוזזים.` : ''}</p>
              <button type="button" onClick={() => onSetTodayOffset(0)} className="shrink-0 text-[11px] font-bold underline underline-offset-2">
                בטל קיזוז
              </button>
            </div>
          ) : !coverage.isDayClosed && coverage.offsettableKcal > 0 ? (
            <div className="mt-2 flex flex-col gap-2 rounded-lg bg-zinc-100 px-3 py-2 dark:bg-zinc-800/60">
              <p className="text-[11px] text-zinc-700 dark:text-zinc-300">
                נשארו לך {coverage.closableKcal.toLocaleString()} קק״ל מהיעד של היום. אפשר לקזז מהם את העודף כבר עכשיו: היעד של היום יירד, והעודף השבועי יירד ל-{Math.max(coverage.weekOverSoFarKcal - coverage.offsettableKcal, 0).toLocaleString()} קק״ל.
                {coverage.blockedByMinimumKcal >= 10 && ` היעד לא יורד מתחת ל-${coverage.minimumKcal.toLocaleString()} קק״ל, ולכן אי אפשר לקזז היום יותר מזה.`}
              </p>
              <button type="button" onClick={() => onSetTodayOffset(coverage.offsettableKcal)} className="btn-secondary self-start px-3 py-1.5 text-xs">
                קזז {coverage.offsettableKcal.toLocaleString()} קק״ל מהיום
              </button>
            </div>
          ) : (
            !coverage.isDayClosed &&
            coverage.blockedByMinimumKcal >= 10 && (
              <p className="mt-2 rounded-lg bg-zinc-100 px-3 py-2 text-[11px] text-zinc-700 dark:bg-zinc-800/60 dark:text-zinc-300">
                העודף לא קוזז מהיעד של היום: היעד כבר ב-{coverage.minimumKcal.toLocaleString()} קק״ל, {coverage.floorIsBmr ? 'חילוף החומרים הבסיסי שלך' : 'המינימום'}, ולא יורדים ממנו.
              </p>
            )
          )}
          {coverage.isDayClosed ? (
            <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-lime-400/10 px-3 py-2">
              <p className="text-[11px] font-semibold text-lime-800 dark:text-lime-300">היום סגור: מה שלא אכלת מהיעד נספר כחיסכון.</p>
              <button type="button" onClick={onToggleDayClosed} className="shrink-0 text-[11px] font-bold underline underline-offset-2">
                פתח מחדש
              </button>
            </div>
          ) : (
            coverage.closableKcal > 0 && (
              <div className="mt-2 flex flex-col gap-2 rounded-lg bg-zinc-100 px-3 py-2 dark:bg-zinc-800/60">
                <p className="text-[11px] text-zinc-700 dark:text-zinc-300">
                  {coverage.closableKcal > coverage.targetKcal - coverage.minimumKcal + 10
                    ? `אכלת היום פחות מ-${coverage.minimumKcal.toLocaleString()} קק״ל. אם זה עוד לא הכל, כדאי להשלים לפחות עד שם לפני שמסיימים את היום.`
                    : `נשארו מהיעד של היום ${coverage.closableKcal.toLocaleString()} קק״ל שלא אכלת. אם סיימת לאכול להיום, הם יקוזזו מהעודף (${(coverage.weekOverSoFarKcal - coverage.closableKcal).toLocaleString()} קק״ל במקום ${coverage.weekOverSoFarKcal.toLocaleString()}).`}
                </p>
                <button type="button" onClick={onToggleDayClosed} className="btn-secondary self-start px-3 py-1.5 text-xs">
                  סיימתי לאכול היום
                </button>
              </div>
            )
          )}
          {coverage.plannedCompensationKcal > 0 && <p className="mt-1">כבר תוכנן איזון של כ-{coverage.plannedCompensationKcal.toLocaleString()} קק״ל (יעדים מופחתים בשאר השבוע או הליכה נוספת).</p>}
          <p className="mt-1 font-bold text-zinc-900 dark:text-zinc-100">נותרו לאזן: {excessKcal.toLocaleString()} קק״ל.</p>
        </div>

        {/* Option 1: gentle taper */}
        <div className="flex flex-col gap-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/60 p-3.5">
          <p className="flex items-center gap-2 text-sm font-bold text-zinc-900 dark:text-zinc-100">
            <TrendingDown className="h-4 w-4 text-lime-700 dark:text-lime-400" />
            קיזוז קלורי עדין בשאר השבוע
          </p>
          {taper.available ? (
            <>
              <p className="text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                {`החריגה של ${excessKcal.toLocaleString('he-IL')} קק״ל`}{' '}
                {daysRemaining === 1 ? 'לפיזור על היום שנותר בשבוע' : `מתחלקת על פני ${daysRemaining} הימים שנותרו בשבוע`}.{' '}
                {daysRemaining === 1 ? (
                  <>
                    הפחתה של <b>{taper.perDayKcal} קק״ל</b> מהיעד של מחר (היום האחרון בשבוע).
                  </>
                ) : (
                  <>
                    הפחתה מתונה של <b>{taper.perDayKcal} קק״ל ליום</b> ב-{daysRemaining} הימים שנותרו בשבוע.
                  </>
                )}{' '}
                היעד חוזר לרגיל ביום ראשון.
                {taper.capped && ' ההפחתה הוגבלה כדי לשמור על יעד בטוח, ולכן החריגה תאוזן חלקית.'}
              </p>
              <button
                type="button"
                onClick={() => choose({ kind: 'taper', reductionKcal: taper.perDayKcal, fromDate: taper.fromDate })}
                className="btn-primary text-sm"
              >
                קזז {taper.perDayKcal} קק״ל ליום עד סוף השבוע ✓
              </button>
            </>
          ) : (
            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              {canWalkMore ? 'השבוע מסתיים היום, ולכן אין ימים לפזר עליהם. אפשר לאזן בתנועה או להמשיך כרגיל.' : 'השבוע מסתיים היום, ולכן אין ימים לפזר עליהם. אפשר להמשיך כרגיל.'}
            </p>
          )}
        </div>

        {/* Option 2: steps (NEAT) - one day, or spread */}
        {canWalkMore && (
        <div className="flex flex-col gap-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/60 p-3.5">
          <p className="flex items-center gap-2 text-sm font-bold text-zinc-900 dark:text-zinc-100">
            <Footprints className="h-4 w-4 text-lime-700 dark:text-lime-400" />
            השלמת תנועה (צעדים)
          </p>
          <p className="text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
            {excessKcal.toLocaleString('he-IL')} קק״ל שווים לכ-{Math.round((excessKcal / 40) * 1000).toLocaleString()} צעדים בסך הכל (כ-40 קק״ל ל-1,000 צעדים)
            .
          </p>
          {(
            <>
              <button
                type="button"
                onClick={() => choose({ kind: 'steps', boost: stepsOneDay.storedBoost, days: 1, fromDate: stepsOneDay.date, toDate: stepsOneDay.date })}
                className="btn-secondary flex-col gap-0.5 py-2.5 text-sm"
              >
                <span>
                  הוסף {stepsOneDay.steps.toLocaleString()} צעדים {stepsOneDay.isToday ? 'היום' : 'למחר'} בלבד (יעד מעודכן:{' '}
                  {(baseStepGoal + stepsOneDay.goalIncrease).toLocaleString()}) 👟
                </span>
                <span className="text-[11px] font-normal text-zinc-600 dark:text-zinc-400">
                  הליכה מתונה חד-פעמית, כ-{stepsOneDay.minutes} דקות{stepsOneDay.capped && ' - הוגבל לתוספת סבירה'}
                </span>
              </button>
              {stepsSpread.available && (
                <button
                  type="button"
                  onClick={() => choose({ kind: 'steps', boost: stepsSpread.storedPerDay, days: stepsSpread.days, fromDate: stepsSpread.fromDate })}
                  className="btn-secondary flex-col gap-0.5 py-2.5 text-sm"
                >
                  <span>פיזור: יעד צעדים {(baseStepGoal + stepsSpread.perDay).toLocaleString()} בכל יום 👟</span>
                  <span className="text-[11px] font-normal text-zinc-600 dark:text-zinc-400">
                    הוסף {stepsSpread.perDay.toLocaleString()} צעדים בכל יום עד סוף השבוע ({countLabel(stepsSpread.days, 'יום אחד', 'ימים')}, כ-{stepsSpread.minutes} דקות ביום)
                    {stepsSpread.capped && ' - הוגבל, האיזון יהיה חלקי'}
                  </span>
                </button>
              )}
            </>
          )}
        </div>
        )}

        {/* Option 3: keep going */}
        <div className="flex flex-col gap-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/60 p-3.5">
          <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100">המשך כרגיל</p>
          <p className="text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
            {excessKcal <= 1000
              ? `${excessKcal <= 300 ? `חריגה של ${excessKcal.toLocaleString('he-IL')} קק״ל היא זניחה` : `חריגה של ${excessKcal.toLocaleString('he-IL')} קק״ל קטנה ביחס לשבוע שלם`} (כ-${fatEquivalentG} גרם שומן בלבד). הגוף מאזן זאת טבעית, אין צורך בשינוי - פשוט חזרו ליעד הרגיל מחר.`
              : `חריגה של ${excessKcal.toLocaleString('he-IL')} קק״ל היא בערך ${fatEquivalentG.toLocaleString('he-IL')} גרם שומן. ההתקדמות תתעכב קצת, ולא צריך לפצות בבת אחת - פשוט חזרו ליעד הרגיל מחר.`}
          </p>
          <button type="button" onClick={() => choose({ kind: 'keep' })} className="btn-secondary text-sm">
            השאר הכל כרגיל 👍
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
