import type { DayWorkout, SetProgressEntry } from '../types/fitness';

const entryFor = (progress: SetProgressEntry[], dayId: string, exerciseId: string, date: string) =>
  progress.find((p) => p.dayId === dayId && p.exerciseId === exerciseId && p.date === date);

/** How many of the day's prescribed sets are ticked on that date. */
export function countDaySets(progress: SetProgressEntry[], day: DayWorkout, date: string): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const exercise of day.exercises) {
    total += exercise.sets;
    done += Math.min(entryFor(progress, day.id, exercise.id, date)?.completedSets ?? 0, exercise.sets);
  }
  return { done, total };
}

/**
 * Ticks every set of the day. What was already written down (weights and reps) stays, the added sets have no numbers, and each entry remembers
 * how far it really got, so the finish can be undone exactly.
 */
export function markAllSetsDone(progress: SetProgressEntry[], day: DayWorkout, date: string): SetProgressEntry[] {
  let next = progress;
  for (const exercise of day.exercises) {
    const existing = entryFor(next, day.id, exercise.id, date);
    const done = existing?.completedSets ?? 0;
    if (done >= exercise.sets) continue;
    const sets = Array.from({ length: exercise.sets }, (_, i) => (i < done ? (existing?.sets?.[i] ?? {}) : {}));
    const entry: SetProgressEntry = {
      ...existing,
      dayId: day.id,
      exerciseId: exercise.id,
      date,
      exerciseName: exercise.name,
      completedSets: exercise.sets,
      sets,
      doneBeforeFinish: done,
    };
    next = existing ? next.map((p) => (p === existing ? entry : p)) : [...next, entry];
  }
  return next;
}

/** Entries written by the finish button before it kept the logged numbers: no sets and no name. There is nothing in them to lose. */
const isOldBulkEntry = (p: SetProgressEntry) => !p.sets && !p.exerciseName;

/** Takes back a finish: sets the finish ticked are unticked again; everything the person ticked or wrote stays. */
export function undoFinish(progress: SetProgressEntry[], dayId: string, date: string): SetProgressEntry[] {
  return progress.flatMap((p) => {
    if (p.dayId !== dayId || p.date !== date) return [p];
    if (p.doneBeforeFinish === undefined) return isOldBulkEntry(p) ? [] : [p];
    const { doneBeforeFinish, sets, ...rest } = p;
    if (doneBeforeFinish <= 0) return [];
    return [{ ...rest, completedSets: doneBeforeFinish, sets: sets?.slice(0, doneBeforeFinish) }];
  });
}

/** Whether undoing would change anything: a day completed set by set is undone by unticking a set, not by this button. */
export function canUndoFinish(progress: SetProgressEntry[], completedDates: readonly string[], dayIds: readonly string[], date: string): boolean {
  if (completedDates.includes(date)) return true;
  return progress.some((p) => p.date === date && dayIds.includes(p.dayId) && (p.doneBeforeFinish !== undefined || isOldBulkEntry(p)));
}
