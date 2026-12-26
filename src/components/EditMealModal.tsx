import { useDialog } from '../hooks/useDialog';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calculator, Save, X } from 'lucide-react';
import type { FoodEntry, FoodPer100g } from '../types/fitness';
import { COMMON_FOODS } from '../data/commonFoods';
import { storageService } from '../services/storageService';
import { getEntryError } from '../utils/foodLimits';
import DecimalInput from './DecimalInput';
import { getMacroMismatch, gramsFromQuantity, parseStrictNumber } from '../utils/entryInput';
import { scaleEntryToWeight } from '../utils/entryScaling';
import { findServingUnitsByName, formatServingQuantity, formatUnitCount, unitsToGrams } from '../utils/servingUnits';

interface EditMealModalProps {
  entry: FoodEntry;
  onSave: (id: string, updates: Partial<Omit<FoodEntry, 'id' | 'date' | 'meal'>>) => void;
  onClose: () => void;
}

export default function EditMealModal({ entry, onSave, onClose }: EditMealModalProps) {
  const dialogRef = useDialog(onClose);
  const [name, setName] = useState(entry.name);
  // An entry saved with only an amount text ("100") still opens with its weight.
  const originalWeight = entry.weightGrams ?? gramsFromQuantity(entry.quantity);
  const [weightGrams, setWeightGrams] = useState(originalWeight != null ? String(originalWeight) : '');
  const [calories, setCalories] = useState(String(entry.calories));
  const [proteinG, setProteinG] = useState(String(entry.proteinG));
  const [carbsG, setCarbsG] = useState(String(entry.carbsG));
  const [fatG, setFatG] = useState(String(entry.fatG));
  // Until a value is typed by hand, the numbers follow the weight: changing 150 g to 120 g must change the calories and macros too.
  const [valuesEditedByHand, setValuesEditedByHand] = useState(false);

  function followWeight(grams: number) {
    if (valuesEditedByHand) return;
    const scaled = scaleEntryToWeight({ ...entry, weightGrams: originalWeight }, grams);
    if (!scaled) return;
    setCalories(String(scaled.calories));
    setProteinG(String(scaled.proteinG));
    setCarbsG(String(scaled.carbsG));
    setFatG(String(scaled.fatG));
  }

  function changeWeight(text: string) {
    setWeightGrams(text);
    followWeight(Number(text));
  }

  function changeValue(set: (v: string) => void) {
    return (v: string) => {
      setValuesEditedByHand(true);
      set(v);
    };
  }

  // Units come from the food database by name, so an entry logged in grams can still be edited as "2 eggs".
  const [customFoods, setCustomFoods] = useState<FoodPer100g[]>([]);
  useEffect(() => {
    let cancelled = false;
    storageService.getCustomFoods().then((foods) => {
      if (!cancelled) setCustomFoods(foods);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  const units = useMemo(() => findServingUnitsByName(entry.name, [...customFoods, ...COMMON_FOODS]), [entry.name, customFoods]);
  const [unitName, setUnitName] = useState('');
  const [unitQtyText, setUnitQtyText] = useState('1');
  const selectedUnit = units?.find((u) => u.name === unitName);
  const [error, setError] = useState<string | null>(null);
  const unitQty = Number(unitQtyText);
  const unitQtyValid = selectedUnit !== undefined && Number.isFinite(unitQty) && unitQty > 0;

  function selectUnit(next: string) {
    setUnitName(next);
    const unit = units?.find((u) => u.name === next);
    if (!unit) return;
    // Start from the current weight expressed in this unit (rounded to the nearest half), so the switch doesn't jump.
    const current = Number(weightGrams);
    const qty = Number.isFinite(current) && current > 0 ? Math.max(Math.round((current / unit.grams) * 2) / 2, 0.5) : 1;
    setUnitQtyText(String(qty));
    changeWeight(String(unitsToGrams(qty, unit)));
  }

  function handleUnitQtyChange(text: string) {
    setUnitQtyText(text);
    const q = Number(text);
    if (selectedUnit && Number.isFinite(q) && q > 0) changeWeight(String(unitsToGrams(q, selectedUnit)));
  }

  const currentWeight = Number(weightGrams);
  const canRecalculateByWeight =
    originalWeight !== undefined &&
    originalWeight > 0 &&
    weightGrams.trim() !== '' &&
    Number.isFinite(currentWeight) &&
    currentWeight > 0 &&
    currentWeight !== originalWeight;

  /** For values the user changed by hand: put them back to the weight's ratio. */
  function handleRecalculateByWeight() {
    const scaled = scaleEntryToWeight({ ...entry, weightGrams: originalWeight }, currentWeight);
    if (!canRecalculateByWeight || !scaled) return;
    setCalories(String(scaled.calories));
    setProteinG(String(scaled.proteinG));
    setCarbsG(String(scaled.carbsG));
    setFatG(String(scaled.fatG));
    setValuesEditedByHand(false);
  }

  function handleSave() {
    const cal = parseStrictNumber(calories);
    const macros = { proteinG: parseStrictNumber(proteinG), fatG: parseStrictNumber(fatG), carbsG: parseStrictNumber(carbsG) };
    const invalid = !name.trim()
      ? 'יש להזין שם מזון'
      : getEntryError({ calories: cal, ...macros, weightGrams: weightGrams.trim() ? parseStrictNumber(weightGrams) : undefined });
    setError(invalid);
    if (invalid) return;

    onSave(entry.id, {
      name: name.trim(),
      quantity:
        selectedUnit && unitQtyValid
          ? formatServingQuantity(unitQty, selectedUnit)
          : weightGrams.trim()
            ? `${weightGrams.trim()} גרם`
            : entry.quantity,
      weightGrams: weightGrams.trim() ? Number(weightGrams) : undefined,
      // The spoken amount ("3 ביצים") only stays valid while the name and weight it described are untouched.
      unitLabel:
        name.trim() === entry.name && !(selectedUnit && unitQtyValid) && weightGrams.trim() !== '' && Number(weightGrams) === entry.weightGrams
          ? entry.unitLabel
          : undefined,
      calories: cal,
      ...macros,
    });
    onClose();
  }

  return createPortal(
    <div ref={dialogRef}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-zinc-950/80 p-4 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="glass-card neon-border flex max-h-[90vh] w-full max-w-md flex-col overflow-y-auto shadow-glow animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 p-4">
          <h3 className="font-bold text-zinc-900 dark:text-zinc-100">עריכת ארוחה</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="סגירה"
            className="text-zinc-600 dark:text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col gap-4 p-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-500">שם המנה</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 outline-none focus:border-lime-400"
            />
          </div>

          {units && (
            <div role="group" aria-label="יחידת מידה" className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-500">הזנה לפי:</span>
              {[{ name: '' }, ...units].map((u) => (
                <button
                  key={u.name || 'grams'}
                  type="button"
                  aria-pressed={unitName === u.name}
                  onClick={() => selectUnit(u.name)}
                  className={`rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                    unitName === u.name
                      ? 'border-lime-400/60 bg-lime-400/10 text-lime-700 dark:text-lime-400'
                      : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {u.name || 'גרם'}
                </button>
              ))}
            </div>
          )}

          {selectedUnit ? (
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-500">כמות ({selectedUnit.name})</label>
              <DecimalInput
                value={unitQtyText}
                onValueChange={handleUnitQtyChange}
                className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 outline-none focus:border-lime-400"
              />
              {unitQtyValid && (
                <p className="mt-1 text-xs font-semibold text-lime-700 dark:text-lime-400">
                  {formatUnitCount(unitQty, selectedUnit)} (~{unitsToGrams(unitQty, selectedUnit)} גרם)
                </p>
              )}
            </div>
          ) : (
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-500">משקל (גר׳)</label>
              <DecimalInput
                value={weightGrams}
                onValueChange={changeWeight}
                allowInvalid
                placeholder="לא צויין"
                className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 outline-none focus:border-lime-400"
              />
            </div>
          )}

          {canRecalculateByWeight && !valuesEditedByHand && (
            <p className="-mt-2 text-[11px] text-zinc-600 dark:text-zinc-400">הקלוריות והמאקרו מתעדכנים לפי המשקל ({originalWeight} ← {currentWeight} גר׳).</p>
          )}
          {canRecalculateByWeight && valuesEditedByHand && (
            <button
              type="button"
              onClick={handleRecalculateByWeight}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-lime-400/40 bg-lime-400/10 px-3 py-2 text-xs font-semibold text-lime-700 dark:text-lime-400 transition hover:border-lime-400/70 hover:bg-lime-400/20"
            >
              <Calculator className="h-3.5 w-3.5" />
              החזר את הערכים לפי יחס המשקל ({originalWeight}g ← {weightGrams}g)
            </button>
          )}

          <div className="grid grid-cols-2 gap-3">
            <NumberField label="קלוריות" value={calories} onChange={changeValue(setCalories)} valueClassName="text-lime-700 dark:text-lime-400" />
            <NumberField label="חלבון (גר׳)" value={proteinG} onChange={changeValue(setProteinG)} valueClassName="text-sky-700 dark:text-sky-400" />
            <NumberField label="פחמימה (גר׳)" value={carbsG} onChange={changeValue(setCarbsG)} valueClassName="text-amber-700 dark:text-amber-400" />
            <NumberField label="שומן (גר׳)" value={fatG} onChange={changeValue(setFatG)} valueClassName="text-yellow-700 dark:text-yellow-400" />
          </div>

          {getMacroMismatch(parseStrictNumber(calories), parseStrictNumber(proteinG), parseStrictNumber(fatG), parseStrictNumber(carbsG)) && (
            <p role="status" className="text-[11px] leading-relaxed text-amber-700 dark:text-amber-400">
              {getMacroMismatch(parseStrictNumber(calories), parseStrictNumber(proteinG), parseStrictNumber(fatG), parseStrictNumber(carbsG))}
            </p>
          )}
          {error && (
            <p role="alert" className="text-[11px] font-semibold text-orange-700 dark:text-orange-400">
              {error}
            </p>
          )}
          <button type="button" onClick={handleSave} className="btn-primary">
            <Save className="h-4 w-4" />
            שמור שינויים
          </button>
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
  valueClassName,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  valueClassName: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-500">{label}</label>
      <DecimalInput
        value={value}
        onValueChange={onChange}
        allowInvalid
        className={`w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2.5 text-center text-sm font-bold outline-none focus:border-lime-400 ${valueClassName}`}
      />
    </div>
  );
}
