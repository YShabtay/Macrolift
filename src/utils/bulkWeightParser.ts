import { MAX_WEIGHT_KG, MIN_WEIGHT_KG } from './weightInput';

/** A date anywhere in a line: 15/12/2026, 18.12.26, 15-12-2026 or 2026-12-15. */
const DATE_REGEX = /(?<![\d./-])(?:(\d{4})-(\d{1,2})-(\d{1,2})|(\d{1,2})([./-])(\d{1,2})\5(\d{4}|\d{2}))(?![\d/-]|\.\d)/;
/** A comma used as the decimal point ("84,3"). Looked for only after the date was taken out, so a comma between date and weight stays a separator. */
const DECIMAL_COMMA_REGEX = /(?<![\d.])(\d{2,3}),(\d{1,2})(?![\d.])/g;
const WEIGHT_TOKEN_REGEX = /^\d{1,3}(?:\.\d{1,2})?$/;

export interface BulkWeightEntry {
  date: string; // YYYY-MM-DD
  weightKg: number;
}

export interface SkippedLine {
  line: string;
  reason: string;
}

export interface BulkWeightParseResult {
  entries: BulkWeightEntry[];
  skippedCount: number;
  skipped: SkippedLine[];
}

function toIsoDate(y: number, m: number, d: number): string | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(y, m - 1, d);
  // A calendar-impossible date (e.g. 31/02) rolls over to the next month instead of throwing - catch that here.
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (date.getTime() > today.getTime()) return null; // no future weigh-ins

  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** The line's date and what is left of the line, or why there is no usable date. */
function takeDate(line: string): { date: string; rest: string } | { reason: string } {
  const match = DATE_REGEX.exec(line);
  if (!match) return { reason: 'לא נמצא תאריך' };
  const [text, isoY, isoM, isoD, d, , m, y] = match;
  const date = isoY ? toIsoDate(Number(isoY), Number(isoM), Number(isoD)) : toIsoDate(y.length === 2 ? 2000 + Number(y) : Number(y), Number(m), Number(d));
  if (date === null) return { reason: 'תאריך לא תקין או בעתיד' };
  return { date, rest: `${line.slice(0, match.index)} ${line.slice(match.index + text.length)}` };
}

function takeWeight(rest: string): { weightKg: number } | { reason: string } {
  const tokens = rest.replace(DECIMAL_COMMA_REGEX, '$1.$2').split(/[\s,;]+/);
  const numbers = tokens.filter((t) => WEIGHT_TOKEN_REGEX.test(t)).map(Number);
  const weightKg = numbers.find((n) => n >= MIN_WEIGHT_KG && n <= MAX_WEIGHT_KG);
  if (weightKg !== undefined) return { weightKg };
  return { reason: numbers.length > 0 ? `משקל מחוץ לטווח ${MIN_WEIGHT_KG}-${MAX_WEIGHT_KG}` : 'לא נמצא משקל' };
}

/**
 * Parses free-form pasted text (typed, or copied from Excel/Google Sheets) into weigh-in entries - one per line, tolerant of day-first or
 * year-first dates, a decimal point or comma, tab/comma/space separated fields and blank lines. Lines that can't be read are returned with the
 * reason. When the same date appears more than once, the last occurrence wins.
 */
export function parseBulkWeightInput(raw: string): BulkWeightParseResult {
  const byDate = new Map<string, number>();
  const skipped: SkippedLine[] = [];

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    const found = takeDate(line);
    if ('reason' in found) {
      skipped.push({ line, reason: found.reason });
      continue;
    }
    const weight = takeWeight(found.rest);
    if ('reason' in weight) skipped.push({ line, reason: weight.reason });
    else byDate.set(found.date, weight.weightKg);
  }

  const entries = Array.from(byDate.entries())
    .map(([date, weightKg]) => ({ date, weightKg }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  return { entries, skippedCount: skipped.length, skipped };
}
