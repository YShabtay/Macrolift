import { countLabel } from '../utils/countLabel';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Cloud, Smartphone } from 'lucide-react';
import { useDialog } from '../hooks/useDialog';
import type { AppState } from '../types/fitness';
import { summarizeState } from '../services/snapshotStore';

interface CloudConflictModalProps {
  cloud: AppState;
  device: AppState;
  onChoose: (keep: 'cloud' | 'device') => Promise<void>;
}

function describe(state: AppState): string {
  const s = summarizeState(state);
  return `${countLabel(s.weightLogs, 'שקילה אחת', 'שקילות')} · ${countLabel(s.foodDays, 'יום תזונה אחד', 'ימי תזונה')} · ${countLabel(s.workoutDays, 'אימון אחד', 'אימונים')}`;
}

/** Both this device and another one changed the data. The person picks; it cannot be dismissed without picking. */
export default function CloudConflictModal({ cloud, device, onChoose }: CloudConflictModalProps) {
  const dialogRef = useDialog();
  const [isWorking, setIsWorking] = useState(false);
  const [failed, setFailed] = useState(false);

  async function choose(keep: 'cloud' | 'device') {
    setIsWorking(true);
    setFailed(false);
    try {
      await onChoose(keep);
    } catch {
      setFailed(true);
    } finally {
      setIsWorking(false);
    }
  }

  const options = [
    { keep: 'cloud' as const, icon: Cloud, title: 'הנתונים מהענן', detail: describe(cloud) },
    { keep: 'device' as const, icon: Smartphone, title: 'הנתונים שבמכשיר הזה', detail: describe(device) },
  ];

  return createPortal(
    <div ref={dialogRef} dir="rtl" className="fixed inset-0 z-[88] flex items-center justify-center bg-zinc-950/85 p-4 backdrop-blur-sm animate-fade-in">
      <div className="glass-card neon-border flex w-full max-w-sm flex-col gap-3 p-5 shadow-glow">
        <h3 className="font-bold text-zinc-900 dark:text-zinc-100">יש שתי גרסאות שונות</h3>
        <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
          הנתונים השתנו גם במכשיר הזה וגם בענן. איזו גרסה להשאיר? השנייה תישמר במכשיר כגיבוי אוטומטי. תמונות ההתקדמות נשארות בכל מקרה.
        </p>
        {options.map(({ keep, icon: Icon, title, detail }) => (
          <button
            key={keep}
            type="button"
            disabled={isWorking}
            onClick={() => void choose(keep)}
            className="flex items-center gap-3 rounded-xl border border-zinc-300 bg-white p-3.5 text-right transition hover:border-lime-400 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900"
          >
            <Icon className="h-5 w-5 shrink-0 text-lime-700 dark:text-lime-400" />
            <span>
              <span className="block text-sm font-bold text-zinc-900 dark:text-zinc-100">{title}</span>
              <span className="block text-xs text-zinc-600 dark:text-zinc-400">{detail}</span>
            </span>
          </button>
        ))}
        {failed && <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">לא הצלחנו. בדקו את החיבור ונסו שוב.</p>}
      </div>
    </div>,
    document.body,
  );
}
