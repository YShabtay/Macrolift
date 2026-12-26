import { createPortal } from 'react-dom';
import { useDialog } from '../hooks/useDialog';

interface FinishWorkoutDialogProps {
  done: number;
  total: number;
  onFinish: (markAll: boolean) => void;
  onClose: () => void;
}

/** Asked when a workout is finished with sets still open, so sets that were not done are never counted without saying so. */
export default function FinishWorkoutDialog({ done, total, onFinish, onClose }: FinishWorkoutDialogProps) {
  const dialogRef = useDialog(onClose);
  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="סיום אימון"
      dir="rtl"
      onClick={onClose}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-zinc-950/80 p-4 backdrop-blur-sm animate-fade-in"
    >
      <div onClick={(e) => e.stopPropagation()} className="glass-card neon-border flex w-full max-w-sm flex-col gap-3 bg-white p-5 shadow-glow dark:bg-zinc-900">
        <h3 className="font-extrabold text-zinc-900 dark:text-zinc-100">לסיים את האימון?</h3>
        <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
          {done === 0 ? `לא סימנת אף סט מתוך ${total}.` : `סימנת ${done} מתוך ${total} סטים.`}
        </p>
        <button type="button" onClick={() => onFinish(false)} className="btn-primary justify-center">
          {done === 0 ? 'לסיים בלי לסמן סטים' : 'לסיים עם מה שבוצע'}
        </button>
        <button type="button" onClick={() => onFinish(true)} className="btn-secondary justify-center">
          לסמן את כל הסטים כבוצעו
        </button>
        <button type="button" onClick={onClose} className="py-1 text-sm font-semibold text-zinc-600 dark:text-zinc-400">
          ביטול
        </button>
      </div>
    </div>,
    document.body,
  );
}
