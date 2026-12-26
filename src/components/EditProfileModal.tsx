import { useDialog } from '../hooks/useDialog';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Save, X } from 'lucide-react';
import type { ExerciseDifficulty, Goal, GoalIntensity, HomeEquipment, TargetFocus, TrainingDaysPerWeek, TrainingLocation, UserMetrics } from '../types/fitness';
import BulkingPlanEditor from './BulkingPlanEditor';
import TargetFocusPicker from './TargetFocusPicker';
import TrainingSetupPicker from './TrainingSetupPicker';
import { draftFromPlan, parseBulkingDraft } from '../utils/bulkingPlan';
import { getTargetBaseWeight, validateWeightTarget } from '../utils/weightTarget';
import { getLowIntakeWarning } from '../utils/calculations';

const AGE_MIN = 18;
const AGE_MAX = 99;
const HEIGHT_MIN = 120;
const HEIGHT_MAX = 230;
const WEIGHT_MIN = 35;
const WEIGHT_MAX = 250;
const STEPS_MIN = 1000;
const STEPS_MAX = 50000;

const TRAINING_DAYS_OPTIONS: TrainingDaysPerWeek[] = [2, 3, 4, 5, 6];

const GOAL_OPTIONS: { value: Goal; label: string }[] = [
  { value: 'lose_weight', label: 'חיטוב' },
  { value: 'maintain', label: 'שמירה' },
  { value: 'gain_muscle', label: 'מסה מבוקרת' },
  { value: 'recomp', label: 'שיפור הרכב גוף' },
];

const GOAL_INTENSITY_OPTIONS: { value: GoalIntensity; label: string }[] = [
  { value: 'moderate', label: 'מתון' },
  { value: 'aggressive', label: 'אגרסיבי' },
];

interface EditProfileModalProps {
  metrics: UserMetrics;
  /** The recent weekly average, which the target is judged against unless a different weight is typed in the form. */
  currentWeightKg?: number;
  onSave: (updates: Partial<UserMetrics>) => void;
  onClose: () => void;
}

export default function EditProfileModal({ metrics, currentWeightKg, onSave, onClose }: EditProfileModalProps) {
  const dialogRef = useDialog(onClose);
  const [gender, setGender] = useState(metrics.gender);
  const [age, setAge] = useState(String(metrics.age));
  const [heightCm, setHeightCm] = useState(String(metrics.heightCm));
  const [weightKg, setWeightKg] = useState(String(metrics.weightKg));
  const [autoWeight, setAutoWeight] = useState(metrics.autoWeightUpdate !== false);
  const [averageDailySteps, setAverageDailySteps] = useState(String(metrics.averageDailySteps));
  const [trainingDaysPerWeek, setTrainingDaysPerWeek] = useState<TrainingDaysPerWeek>(metrics.trainingDaysPerWeek);
  const [targetFocus, setTargetFocus] = useState<TargetFocus>(metrics.targetFocus ?? 'balanced');
  const [setup, setSetup] = useState({
    location: (metrics.trainingLocation ?? 'gym') as TrainingLocation,
    equipment: (metrics.trainingLocation === 'home' ? (metrics.homeEquipment ?? 'none') : null) as HomeEquipment | null,
    level: (metrics.trainingLocation === 'home' ? (metrics.homeLevel ?? 'beginner') : null) as ExerciseDifficulty | null,
  });
  const [goal, setGoal] = useState<Goal>(metrics.goal);
  const [goalIntensity, setGoalIntensity] = useState<GoalIntensity>(metrics.goalIntensity ?? 'moderate');
  const [targetWeight, setTargetWeight] = useState(metrics.targetWeightKg ? String(metrics.targetWeightKg) : '');
  const [bulkingDraft, setBulkingDraft] = useState(() => draftFromPlan(metrics.bulkingPlan));

  const ageValue = Number(age);
  const heightValue = Number(heightCm);
  const weightValue = Number(weightKg);
  const stepsValue = Number(averageDailySteps);

  const isAgeValid = age.trim() !== '' && !Number.isNaN(ageValue) && ageValue >= AGE_MIN && ageValue <= AGE_MAX;
  const isHeightValid =
    heightCm.trim() !== '' && !Number.isNaN(heightValue) && heightValue >= HEIGHT_MIN && heightValue <= HEIGHT_MAX;
  const isWeightValid =
    weightKg.trim() !== '' && !Number.isNaN(weightValue) && weightValue >= WEIGHT_MIN && weightValue <= WEIGHT_MAX;
  const isStepsValid =
    averageDailySteps.trim() !== '' &&
    !Number.isNaN(stepsValue) &&
    stepsValue >= STEPS_MIN &&
    stepsValue <= STEPS_MAX;

  const bulkingResult = parseBulkingDraft(bulkingDraft, metrics.bulkingPlan);
  const isBulkingValid = goal !== 'gain_muscle' || bulkingResult.status !== 'invalid';

  const targetWeightValue = targetWeight.trim() === '' ? null : Number(targetWeight);
  const targetCheck =
    targetWeightValue === null || !isHeightValid
      ? null
      : validateWeightTarget({ targetKg: targetWeightValue, currentKg: getTargetBaseWeight(weightValue, metrics.weightKg, currentWeightKg), heightCm: heightValue, goal });
  const isTargetWeightValid = targetCheck === null || targetCheck.ok;

  const isValid = isAgeValid && isHeightValid && isWeightValid && isStepsValid && isBulkingValid && isTargetWeightValid;

  function handleSave() {
    if (!isValid) return;
    onSave({
      detailsConfirmed: true,
      gender,
      age: ageValue,
      heightCm: heightValue,
      weightKg: weightValue,
      autoWeightUpdate: autoWeight ? undefined : false,
      averageDailySteps: stepsValue,
      trainingDaysPerWeek,
      targetFocus,
      trainingLocation: setup.location,
      homeEquipment: setup.location === 'home' ? (setup.equipment ?? 'none') : undefined,
      homeLevel: setup.location === 'home' ? (setup.level ?? 'beginner') : undefined,
      goal,
      targetWeightKg: targetWeightValue ?? undefined,
      goalIntensity: goal === 'gain_muscle' ? goalIntensity : undefined,
      bulkingPlan: goal === 'gain_muscle' && bulkingResult.status === 'ok' ? bulkingResult.plan : undefined,
    });
  }

  return createPortal(
    <div ref={dialogRef}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-zinc-950/80 p-4 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="glass-card neon-border flex max-h-[90vh] w-full max-w-lg flex-col overflow-y-auto shadow-glow animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 p-4">
          <h3 className="font-bold text-zinc-900 dark:text-zinc-100">עריכת פרטים</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="סגירה"
            className="text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col gap-4 p-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-600 dark:text-zinc-400">מין</label>
            <div className="grid grid-cols-2 gap-2">
              {(['male', 'female'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGender(g)}
                  className={`rounded-xl border py-2.5 text-sm font-semibold transition ${
                    gender === g
                      ? 'border-lime-400/50 bg-lime-400/10 text-lime-700 dark:text-lime-400'
                      : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {g === 'male' ? 'זכר' : 'נקבה'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <NumberField
              label="גיל (שנים)"
              value={age}
              onChange={setAge}
              min={AGE_MIN}
              max={AGE_MAX}
              isValid={isAgeValid}
            />
            <NumberField
              label="גובה (ס״מ)"
              value={heightCm}
              onChange={setHeightCm}
              min={HEIGHT_MIN}
              max={HEIGHT_MAX}
              isValid={isHeightValid}
            />
            <NumberField
              label="משקל עדכני (ק״ג)"
              value={weightKg}
              onChange={setWeightKg}
              min={WEIGHT_MIN}
              max={WEIGHT_MAX}
              isValid={isWeightValid}
            />
            <NumberField
              label="ממוצע צעדים יומי"
              value={averageDailySteps}
              onChange={setAverageDailySteps}
              min={STEPS_MIN}
              max={STEPS_MAX}
              isValid={isStepsValid}
            />
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
            <input type="checkbox" checked={autoWeight} onChange={(e) => setAutoWeight(e.target.checked)} className="mt-0.5 h-4 w-4 accent-lime-500" />
            <span className="text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
              <span className="font-bold text-zinc-900 dark:text-zinc-100">עדכון אוטומטי של המשקל</span>
              <br />
              בתחילת כל שבוע, אם הממוצע השבועי של השקילות זז בקילו או יותר מהמשקל כאן, המשקל והיעדים מתעדכנים לפיו. שקילה בודדת לא משנה כלום.
            </span>
          </label>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-600 dark:text-zinc-400">ימי אימון בשבוע</label>
            <div className="grid grid-cols-5 gap-2">
              {TRAINING_DAYS_OPTIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setTrainingDaysPerWeek(d)}
                  className={`rounded-xl border py-2.5 text-sm font-bold transition ${
                    trainingDaysPerWeek === d
                      ? 'border-lime-400/50 bg-lime-400/10 text-lime-700 dark:text-lime-400'
                      : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <TrainingSetupPicker
            value={setup}
            onChange={(next) =>
              setSetup({
                location: next.location ?? 'gym',
                equipment: next.location === 'home' ? (next.equipment ?? 'none') : null,
                level: next.location === 'home' ? (next.level ?? 'beginner') : null,
              })
            }
          />
          {((setup.location === 'home') !== (metrics.trainingLocation === 'home') ||
            (setup.location === 'home' && (setup.equipment !== (metrics.homeEquipment ?? 'none') || setup.level !== (metrics.homeLevel ?? 'beginner')))) && (
            <p className="-mt-2 text-[11px] leading-relaxed text-orange-700 dark:text-orange-400">
              שינוי מקום האימון, הציוד או הרמה יבנה תוכנית אימונים חדשה (אימונים שכבר סימנת כהושלמו יישמרו).
            </p>
          )}

          <TargetFocusPicker value={targetFocus} onChange={setTargetFocus} compact />
          {targetFocus !== (metrics.targetFocus ?? 'balanced') && (
            <p className="-mt-2 text-[11px] leading-relaxed text-orange-700 dark:text-orange-400">
              שינוי המיקוד יבנה מחדש את תוכנית האימונים הנוכחית (אימונים שכבר סימנת כהושלמו יישמרו).
            </p>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-600 dark:text-zinc-400">מטרה ראשית</label>
            <div className="grid grid-cols-2 gap-2">
              {GOAL_OPTIONS.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setGoal(value)}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                    goal === value
                      ? 'border-lime-400/50 bg-lime-400/10 text-lime-700 dark:text-lime-400'
                      : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {(() => {
            const warning = isAgeValid && isHeightValid && isWeightValid && isStepsValid
              ? getLowIntakeWarning({ ...metrics, gender, age: ageValue, heightCm: heightValue, weightKg: weightValue, averageDailySteps: stepsValue, trainingDaysPerWeek, goal })
              : null;
            return warning ? (
              <p role="status" className="-mt-2 rounded-xl border border-orange-400/40 bg-orange-400/10 p-3 text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">
                {warning}
              </p>
            ) : null;
          })()}

          <div>
            <NumberField
              label="משקל יעד (ק״ג, אופציונלי)"
              value={targetWeight}
              onChange={setTargetWeight}
              min={35}
              max={250}
              isValid={isTargetWeightValid}
            />
            {targetCheck?.error && <p className="mt-1.5 text-[11px] leading-relaxed text-orange-700 dark:text-orange-400">{targetCheck.error}</p>}
            {targetCheck?.ok && targetCheck.warning && <p className="mt-1.5 text-[11px] leading-relaxed text-orange-700 dark:text-orange-400">{targetCheck.warning}</p>}
            {targetCheck === null && (
              <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                היעד נבדק על הממוצע השבועי, לא על שקילה בודדת. אפשר להשאיר ריק.
              </p>
            )}
          </div>

          {goal === 'gain_muscle' && (
            <div className="animate-fade-in">
              <label className="mb-1.5 block text-xs font-semibold text-zinc-600 dark:text-zinc-400">קצב</label>
              <div className="grid grid-cols-2 gap-2">
                {GOAL_INTENSITY_OPTIONS.map(({ value, label }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setGoalIntensity(value)}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                      goalIntensity === value
                        ? 'border-orange-400/50 bg-orange-400/10 text-orange-700 dark:text-orange-400'
                        : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {goal === 'gain_muscle' && (
            <BulkingPlanEditor
              draft={bulkingDraft}
              onChange={setBulkingDraft}
              experienceYears={metrics.experience?.experienceYears}
            />
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={!isValid}
              className="btn-primary flex-1 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Save className="h-4 w-4" />
              שמור שינויים
            </button>
            <button type="button" onClick={onClose} className="btn-secondary">
              ביטול
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  isValid,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  min: number;
  max: number;
  isValid: boolean;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold text-zinc-600 dark:text-zinc-400">{label}</label>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full rounded-xl border bg-white dark:bg-zinc-900 px-3 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 outline-none transition focus:ring-2 ${
          isValid
            ? 'border-zinc-300 dark:border-zinc-700 focus:border-lime-400 focus:ring-lime-400/20'
            : 'border-orange-400/60 focus:border-orange-400 focus:ring-orange-400/20'
        }`}
      />
      {!isValid && !(value.trim() !== '' && Number(value) >= min && Number(value) <= max) && (
        <p className="mt-1 flex items-center gap-1 text-[11px] text-orange-700 dark:text-orange-400">
          <AlertTriangle className="h-3 w-3 shrink-0" />
          ערך בין {min} ל-{max}
        </p>
      )}
    </div>
  );
}
