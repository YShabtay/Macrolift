import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

const VISIBLE_MS = 6000;

/** "Deleted - undo", for a few seconds after a food is removed. Sits above the bottom navigation and above open windows. */
export default function UndoDeleteBar({ name, onUndo, onDone }: { name: string; onUndo: () => void; onDone: () => void }) {
  // The latest callback, without restarting the countdown on every render of the app.
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const timer = setTimeout(() => done.current(), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, []);

  return createPortal(
    <div
      role="status"
      className="fixed inset-x-4 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-[80] mx-auto flex max-w-sm items-center justify-between gap-3 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-3 text-sm text-zinc-100 shadow-xl animate-slide-up md:bottom-6"
    >
      <span className="min-w-0 truncate">נמחק: {name}</span>
      <button type="button" onClick={onUndo} className="min-h-11 shrink-0 px-2 font-extrabold text-lime-400">
        ביטול
      </button>
    </div>,
    document.body,
  );
}
