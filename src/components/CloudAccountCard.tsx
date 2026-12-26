import { useContext, useState } from 'react';
import { Cloud, Loader2 } from 'lucide-react';
import { CloudContext, type CloudStatus } from '../hooks/useCloudSync';
import { CloudError, PASSWORD_RESET_READY } from '../services/cloud';
import PasswordResetModal from './PasswordResetModal';
import { EMAIL_REGEX, PASSWORD_RULE_ERRORS, getPasswordRules } from '../utils/passwordRules';
import RememberMeCheckbox from './RememberMeCheckbox';
import { setRememberMe } from '../utils/rememberMe';

const STATUS_TEXT: Record<CloudStatus, string> = {
  unlinked: '',
  'signed-out': 'צריך להתחבר שוב',
  syncing: 'מסנכרן…',
  saved: 'הכול שמור בענן ✓',
  offline: 'אין חיבור. מה שהוזן יעלה כשיחזור.',
  error: 'השמירה בענן נכשלה. הנתונים שמורים במכשיר.',
};

const INPUT = 'w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-left text-zinc-900 outline-none focus:border-lime-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100';

/** The profile screen's card for saving to the cloud: connect an account, or see how the saving is going. */
export default function CloudAccountCard() {
  const cloud = useContext(CloudContext);
  const [mode, setMode] = useState<'register' | 'login' | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isWorking, setIsWorking] = useState(false);
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [remember, setRemember] = useState(true);
  if (!cloud) return null;

  const { status } = cloud;
  const isConnected = status !== 'unlinked' && status !== 'signed-out';
  const formMode = status === 'signed-out' ? 'login' : mode;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!cloud || !formMode) return;
    const address = email.trim().toLowerCase();
    const failedRule = formMode === 'register' ? getPasswordRules(password).find((r) => !r.isValid) : undefined;
    if (!EMAIL_REGEX.test(address)) return setError('כתובת המייל אינה תקינה');
    if (failedRule) return setError(PASSWORD_RULE_ERRORS[failedRule.key]);
    setError(null);
    setIsWorking(true);
    try {
      await cloud.connect(formMode, address, password);
      setRememberMe(remember);
      setPassword('');
      setMode(null);
    } catch (err) {
      setError(err instanceof CloudError ? err.message : 'הפעולה נכשלה, נסו שוב');
    } finally {
      setIsWorking(false);
    }
  }

  return (
    <div id="cloud-account" className="glass-card p-5">
      <h3 className="flex items-center gap-2 font-bold text-zinc-900 dark:text-zinc-100">
        <Cloud className="h-5 w-5 text-lime-700 dark:text-lime-400" />
        חשבון ושמירה בענן
      </h3>

      {isConnected ? (
        <div className="mt-3 flex flex-col gap-2 text-sm text-zinc-700 dark:text-zinc-300">
          {cloud.email && <p dir="ltr" className="break-all text-right font-semibold">{cloud.email}</p>}
          <p role="status">{STATUS_TEXT[status]}</p>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">תמונות ההתקדמות נשמרות רק בטלפון הזה.</p>
          {status !== 'syncing' && (
            <button type="button" onClick={() => void cloud.syncNow()} className="btn-secondary self-start">
              סנכרון עכשיו
            </button>
          )}
        </div>
      ) : (
        <div className="mt-3 flex flex-col gap-3">
          <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
            {status === 'signed-out'
              ? 'ההתחברות לחשבון פגה. התחברו שוב כדי להמשיך לשמור בענן.'
              : 'עם חשבון, הנתונים נשמרים גם בענן ועוברים בין מכשירים. תמונות ההתקדמות נשארות רק בטלפון הזה.'}
          </p>
          {!formMode ? (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setMode('register')} className="btn-primary">
                יצירת חשבון
              </button>
              <button type="button" onClick={() => setMode('login')} className="btn-secondary">
                יש לי חשבון
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-3" noValidate>
              <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                מייל
                <input type="email" dir="ltr" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value.trim())} className={`mt-1 ${INPUT}`} />
              </label>
              <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                {formMode === 'register' ? 'סיסמה (8 תווים לפחות, אות גדולה, קטנה, ספרה ותו מיוחד)' : 'סיסמה'}
                <input
                  type="password"
                  dir="ltr"
                  autoComplete={formMode === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`mt-1 ${INPUT}`}
                />
              </label>
              <RememberMeCheckbox checked={remember} onChange={setRemember} />
              {formMode === 'login' && PASSWORD_RESET_READY && (
                <button type="button" onClick={() => setIsResetOpen(true)} className="self-start text-xs font-semibold underline underline-offset-2">
                  שכחתי סיסמה
                </button>
              )}
              {error && <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">{error}</p>}
              <div className="flex flex-wrap gap-2">
                <button type="submit" disabled={isWorking} className="btn-primary">
                  {isWorking && <Loader2 className="h-4 w-4 animate-spin" />}
                  {formMode === 'register' ? 'יצירת חשבון' : 'התחברות'}
                </button>
                {status !== 'signed-out' && (
                  <button type="button" onClick={() => { setMode(null); setError(null); }} className="btn-secondary">
                    ביטול
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      )}
      {isResetOpen && (
        <PasswordResetModal initialEmail={email} onDone={(address, newPassword) => cloud.connect('login', address, newPassword)} onClose={() => setIsResetOpen(false)} />
      )}
    </div>
  );
}
