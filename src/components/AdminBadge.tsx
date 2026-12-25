import { useContext } from 'react';
import { ShieldCheck } from 'lucide-react';
import { CloudContext } from '../hooks/useCloudSync';

/** Shown only to the account the database marks as admin. */
export default function AdminBadge() {
  if (!useContext(CloudContext)?.isAdmin) return null;
  return (
    <span className="flex items-center gap-1 rounded-lg bg-lime-400 px-3 py-1.5 text-xs font-bold text-zinc-950">
      <ShieldCheck className="h-3.5 w-3.5" />
      מנהל
    </span>
  );
}
