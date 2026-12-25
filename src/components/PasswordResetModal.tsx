import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, X } from 'lucide-react';
import { useDialog } from '../hooks/useDialog';
import { CloudError, cloudRequestPasswordReset, cloudResetPassword } from '../services/cloud';
import { EMAIL_REGEX, PASSWORD_RULE_ERRORS, getPasswordRules } from '../utils/passwordRules';

interface PasswordResetModalProps {
  initialEmail: string;
  /** The password was replaced: sign in with it. */
  onDone: (email: string, password: string) => Promise<void>;
  onClose: () => void;
}

const INPUT = 'mt-1 w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-left text-zinc-900 outline-none focus:border-lime-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100';
const LABEL = 'text-xs font-semibold text-zinc-600 dark:text-zinc-400';

/** Forgot password, inside the app (a link in the mail would open the browser, not the installed app): e-mail, then the code and a new password. */
export default function PasswordResetModal({ initialEmail, onDone, onClose }: PasswordResetModalProps) {
  const dialogRef = useDialog(onClose);
  const [email, setEmail] = useState(initialEmail.includes('@') ? initialEmail : '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [isCodeSent, setIsCodeSent] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    // The popup can sit inside another form (React passes events up through portals).
    e.stopPropagation();
    const address = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(address)) return setError('כתובת המייל אינה תקינה');
    if (isCodeSent) {
      if (!code) return setError('יש להזין את הקוד מהמייל');
      const failedRule = getPasswordRules(password).find((r) => !r.isValid);
      if (failedRule) return setError(PASSWORD_RULE_ERRORS[failedRule.key]);
    }
    setError(null);
    setIsWorking(true);
    try {
      if (isCodeSent) {
        await cloudResetPassword(address, code, password);
        await onDone(address, password);
        onClose();
      } else {
        await cloudRequestPasswordReset(address);
        setIsCodeSent(true);
      }
    } catch (err) {
      setError(err instanceof CloudError ? err.message : 'הפעולה נכשלה, נסו שוב');
    } finally {
      setIsWorking(false);
    }
  }

  return createPortal(
    <div ref={dialogRef} dir="rtl" className="fixed inset-0 z-[80] flex items-center justify-center bg-zinc-950/85 p-4 backdrop-blur-sm animate-fade-in">
      <form onSubmit={(e) => void submit(e)} noValidate className="glass-card neon-border flex w-full max-w-sm flex-col gap-3 p-5 shadow-glow">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold text-zinc-900 dark:text-zinc-100">שכחתי סיסמה</h3>
          <button type="button" onClick={onClose} aria-label="סגירה" className="tap text-zinc-600 dark:text-zinc-400">
            <X className="h-4 w-4" />
          </button>
        </div>
        <p role="status" className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
          {isCodeSent ? 'אם יש חשבון עם המייל הזה, נשלח אליו קוד. בדקו גם בתיקיית הספאם.' : 'נשלח לכם למייל קוד חד-פעמי, ואיתו תבחרו סיסמה חדשה.'}
        </p>
        <label className={LABEL}>
          מייל
          <input type="email" dir="ltr" autoComplete="email" value={email} disabled={isCodeSent} onChange={(e) => setEmail(e.target.value.trim())} className={INPUT} />
        </label>
        {isCodeSent && (
          <>
            <label className={LABEL}>
              הקוד מהמייל
              <input type="text" dir="ltr" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} className={INPUT} />
            </label>
            <label className={LABEL}>
              סיסמה חדשה (8 תווים לפחות, אות גדולה, קטנה, ספרה ותו מיוחד)
              <input type="password" dir="ltr" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={INPUT} />
            </label>
          </>
        )}
        {error && <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">{error}</p>}
        <button type="submit" disabled={isWorking} className="btn-primary justify-center">
          {isWorking && <Loader2 className="h-4 w-4 animate-spin" />}
          {isCodeSent ? 'שמירת הסיסמה החדשה' : 'שליחת קוד'}
        </button>
      </form>
    </div>,
    document.body,
  );
}
