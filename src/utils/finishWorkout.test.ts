import { describe, expect, it } from 'vitest';
import type { DayWorkout, SetProgressEntry } from '../types/fitness';
import { canUndoFinish, countDaySets, markAllSetsDone, undoFinish } from './finishWorkout';
import { toggleSetEntry } from './setLogs';

const day = {
  id: 'a',
  exercises: [
    { id: 'squat', name: 'סקוואט', sets: 3 },
    { id: 'bench', name: 'לחיצת חזה', sets: 3 },
  ],
} as unknown as DayWorkout;
const date = '2026-12-26';
const oneSet = toggleSetEntry([], { dayId: 'a', exerciseId: 'squat', exerciseName: 'סקוואט', date, setIndex: 0, log: { weightKg: 50, reps: 10 } });

describe('finishing a workout', () => {
  it('counts what was really done', () => {
    expect(countDaySets(oneSet, day, date)).toEqual({ done: 1, total: 6 });
  });

  it('keeps the logged numbers when marking everything, and the added sets have none', () => {
    const all = markAllSetsDone(oneSet, day, date);
    expect(countDaySets(all, day, date)).toEqual({ done: 6, total: 6 });
    expect(all.find((p) => p.exerciseId === 'squat')?.sets).toEqual([{ weightKg: 50, reps: 10 }, {}, {}]);
  });

  it('goes back exactly to what was there before', () => {
    expect(undoFinish(markAllSetsDone(oneSet, day, date), 'a', date)).toEqual(oneSet);
  });

  it('keeps sets the person ticked when there is nothing to take back', () => {
    expect(undoFinish(oneSet, 'a', date)).toEqual(oneSet);
    expect(canUndoFinish(oneSet, [], ['a'], date)).toBe(false);
    expect(canUndoFinish(oneSet, [date], ['a'], date)).toBe(true);
  });

  it('still undoes a finish saved by the older version', () => {
    const old: SetProgressEntry[] = [{ dayId: 'a', exerciseId: 'squat', date, completedSets: 3 }];
    expect(undoFinish(old, 'a', date)).toEqual([]);
  });
});
