/** A number as typed in a form: empty counts as 0, anything that is not a plain positive number (a minus, letters) is NaN. */
export function parseStrictNumber(text: string): number {
  const value = text.trim();
  if (value === '') return 0;
  return /^(\d+(\.\d*)?|\.\d+)$/.test(value) ? Number(value) : Number.NaN;
}

/** Why a typed amount ("150 גרם", "חצי", "2 כפות") can't be saved, or null. */
export function getQuantityError(text: string): string | null {
  const value = text.trim();
  if (value === '') return null;
  if (/(^|\s)-\s*\d/.test(value)) return 'כמות לא יכולה להיות שלילית';
  if (!/[\dא-ת]/.test(value)) return 'כמות: כתבו מספר או תיאור, למשל 150 גרם';
  return null;
}

/** The weight a quantity states: "150 גרם", "150 ג׳" or a bare number of 10 and up (smaller bare numbers are more likely servings). */
export function gramsFromQuantity(text: string): number | undefined {
  const match = /^(\d+(?:\.\d+)?)\s*(גרם|ג׳|ג'|g)?$/.exec(text.trim());
  if (!match) return undefined;
  const grams = Number(match[1]);
  return grams > 0 && (match[2] || grams >= 10) ? grams : undefined;
}

/** A warning (not an error) when the macros alone hold clearly more energy than the calories entered. */
export function getMacroMismatch(calories: number, proteinG: number, fatG: number, carbsG: number): string | null {
  const fromMacros = 4 * proteinG + 9 * fatG + 4 * carbsG;
  if (!Number.isFinite(fromMacros) || !Number.isFinite(calories) || fromMacros <= calories * 1.25 + 50) return null;
  return `שימו לב: לפי החלבון, השומן והפחמימה יוצאות בערך ${Math.round(fromMacros).toLocaleString('he-IL')} קק״ל, ולא ${Math.round(calories).toLocaleString('he-IL')}. אפשר לשמור כך.`;
}
