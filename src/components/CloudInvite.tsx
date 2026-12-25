import { useContext, useEffect, useState } from 'react';
import { Cloud } from 'lucide-react';
import { CloudContext } from '../hooks/useCloudSync';
import { linkedCloudId } from '../utils/cloudAccount';
import { getSessionUserId } from '../utils/authStorage';
import { hasTrackedData } from '../utils/backupExport';
import { DEMO_USER_ID } from '../utils/demoData';
import type { AppState } from '../types/fitness';

const DISMISSED_KEY = 'macrolift-cloud-invite-dismissed';

function wasDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISSED_KEY) === 'true';
  } catch {
    return false;
  }
}

/**
 * Tells people who already have data here that it can be saved to an account. Only for a profile without one, only once it holds something worth
 * keeping, and never again after "not now".
 */
export default function CloudInvite({ appState, onOpenAccount }: { appState: AppState; onOpenAccount: () => void }) {
  const cloud = useContext(CloudContext);
  const [isDismissed, setIsDismissed] = useState(wasDismissed);
  // Null until looked up, so a profile that has an account never sees it flash by.
  const [canInvite, setCanInvite] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const userId = await getSessionUserId();
      const can = !!userId && userId !== DEMO_USER_ID && !(await linkedCloudId(userId));
      if (!cancelled) setCanInvite(can);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!cloud || cloud.status !== 'unlinked' || !canInvite || isDismissed || !hasTrackedData(appState)) return null;

  function dismiss() {
    try {
      localStorage.setItem(DISMISSED_KEY, 'true');
    } catch {
      // Storage blocked: it stays hidden until the app is opened again.
    }
    setIsDismissed(true);
  }

  return (
    <div role="status" className="glass-card flex flex-col gap-3 border-lime-400/30 bg-lime-400/10 p-4 sm:flex-row sm:items-center">
      <Cloud className="hidden h-6 w-6 shrink-0 text-lime-700 dark:text-lime-400 sm:block" />
      <p className="flex-1 text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
        <strong className="block">חדש: אפשר לשמור את הנתונים בענן</strong>
        כדי לא לאבד אותם אם הטלפון יוחלף או יימחק. ההרשמה לא חובה, ותמונות ההתקדמות נשארות בטלפון.
      </p>
      <div className="flex shrink-0 gap-2">
        <button type="button" onClick={onOpenAccount} className="btn-primary">
          להרשמה
        </button>
        <button type="button" onClick={dismiss} className="btn-secondary">
          לא עכשיו
        </button>
      </div>
    </div>
  );
}
