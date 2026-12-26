import { useEffect, useRef, useState, useId } from 'react';
import { ArrowRight, Check, ChevronLeft, Dumbbell, Eye, EyeOff, FileUp, Loader2, Lock, LogIn, Mail, Smartphone, Sparkles, User, X, Zap } from 'lucide-react';
import { hashPassword, loadUsers, setSessionUserId } from '../utils/authStorage';
import type { AuthUser } from '../utils/authStorage';
import { ThemeToggleButton } from './ThemeToggle';
import Toast from './Toast';
import { startDemoSession } from '../utils/demoData';
import MedicalDisclaimerModal from './MedicalDisclaimerModal';
import { hasGuestProfile, isLocalProfile, openLocalProfile, restoreProfileFromBackup, startGuestSession } from '../utils/localProfiles';
import RestoreResultModal, { type RestoreResult } from './RestoreResultModal';
import WelcomeScreen from './WelcomeScreen';
import { cloudSignIn, cloudSignUp, CloudError, PASSWORD_RESET_READY } from '../services/cloud';
import PasswordResetModal from './PasswordResetModal';
import { sessionEndedNoticeDue, openCloudProfile } from '../utils/cloudAccount';
import { EMAIL_REGEX, PASSWORD_RULE_ERRORS, getPasswordRules, getPasswordStrength, type PasswordStrength } from '../utils/passwordRules';
import RememberMeCheckbox from './RememberMeCheckbox';
import { setRememberMe } from '../utils/rememberMe';

// ---------------------------------------------------------------------------
// Validation helpers
// ---------------------------------------------------------------------------


// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

type Mode = 'login' | 'register';

const SESSION_ENDED_NOTICE = 'התנתקתם מהחשבון, למשל בגלל החלפת סיסמה. התחברו שוב עם המייל והסיסמה. הנתונים שלכם שמורים.';
/** The photo welcome screen comes first; sign-in and sign-up open from it. */
type View = 'welcome' | 'form';

interface AuthProps {
  onAuthenticated: (userId: string) => void;
}

export default function Auth({ onAuthenticated }: AuthProps) {
  const [mode, setMode] = useState<Mode>('login');
  const [view, setView] = useState<View>('welcome');

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [confirmTouched, setConfirmTouched] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isDemoLoading, setIsDemoLoading] = useState(false);
  const [isGuestLoading, setIsGuestLoading] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [restoreOutcome, setRestoreOutcome] = useState<{ result: RestoreResult; userId: string | null } | null>(null);
  const [usersLoaded, setUsersLoaded] = useState(false);
  const [accountCount, setAccountCount] = useState(0);
  const [localProfiles, setLocalProfiles] = useState<AuthUser[]>([]);
  const restoreInputRef = useRef<HTMLInputElement>(null);

  // A browser or device with nothing stored (e.g. regular Safari, which doesn't share storage with the installed
  // PWA) has no account to log into - so open on sign-up instead of a dead-end login form.
  useEffect(() => {
    let cancelled = false;
    loadUsers().then((users) => {
      if (cancelled) return;
      setAccountCount(users.length);
      setLocalProfiles(users.filter(isLocalProfile));
      if (users.length === 0) setMode('register');
      setUsersLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const isFreshDevice = usersLoaded && accountCount === 0;

  const passwordRules = getPasswordRules(password);
  const isPasswordValid = passwordRules.every((r) => r.isValid);
  const passwordStrength = getPasswordStrength(passwordRules);
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const isEmailValid = EMAIL_REGEX.test(email.trim());
  const isRegisterFormValid = fullName.trim().length >= 2 && isEmailValid && isPasswordValid && passwordsMatch;

  function resetFields() {
    setFullName('');
    setUsername('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setConfirmTouched(false);
    setError(null);
  }

  function switchMode(next: Mode) {
    setMode(next);
    resetFields();
  }

  async function handleDemoLogin() {
    setIsDemoLoading(true);
    try {
      const demoUserId = await startDemoSession();
      onAuthenticated(demoUserId);
    } catch {
      setToastMessage('טעינת מצב הדמו נכשלה, נסה/י שוב');
    } finally {
      setIsDemoLoading(false);
    }
  }

  const [isGuestDisclaimerOpen, setIsGuestDisclaimerOpen] = useState(false);

  async function handleGuestStart(confirmed = false) {
    // A new guest sees the same health notice and age confirmation as the questionnaire ends with.
    if (!confirmed && !(await hasGuestProfile())) {
      setIsGuestDisclaimerOpen(true);
      return;
    }
    setIsGuestDisclaimerOpen(false);
    setIsGuestLoading(true);
    try {
      onAuthenticated(await startGuestSession());
    } catch {
      setToastMessage('יצירת הפרופיל נכשלה, ייתכן שהאחסון חסום או מלא');
    } finally {
      setIsGuestLoading(false);
    }
  }

  async function handleOpenLocalProfile(userId: string) {
    onAuthenticated(await openLocalProfile(userId));
  }

  async function handleRestoreFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsRestoring(true);
    try {
      const outcome = await restoreProfileFromBackup(await file.text());
      setRestoreOutcome(
        outcome.ok
          ? { result: { kind: 'success', summary: outcome.summary, skipped: outcome.skipped }, userId: outcome.userId }
          : { result: { kind: 'error', message: outcome.error }, userId: null },
      );
    } catch {
      setRestoreOutcome({ result: { kind: 'error', message: 'לא ניתן היה לקרוא את הקובץ שנבחר' }, userId: null });
    } finally {
      setIsRestoring(false);
    }
  }

  /** Signs in (or up) with a cloud account and opens its profile on this device. */
  async function enterWithAccount(signIn: () => Promise<Parameters<typeof openCloudProfile>[0]>) {
    setIsSubmitting(true);
    try {
      const userId = await openCloudProfile(await signIn());
      setRememberMe(remember);
      onAuthenticated(userId);
    } catch (err) {
      setError(err instanceof CloudError ? err.message : 'הפעולה נכשלה, נסו שוב');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === 'login') {
      const identifier = username.trim().toLowerCase();
      if (identifier.length < 3) {
        setError('יש להזין מייל');
        return;
      }
      if (password.length < 1) {
        setError('יש להזין סיסמה');
        return;
      }
      if (identifier.includes('@')) {
        await enterWithAccount(() => cloudSignIn(identifier, password));
        return;
      }
      // A username: an account from before the cloud, which exists on this device only.
      setIsSubmitting(true);
      try {
        const users = await loadUsers();
        const passwordHash = await hashPassword(password);
        const existing = users.find((u) => u.username === identifier);
        if (!existing || existing.passwordHash !== passwordHash) {
          setError('שם משתמש או סיסמה שגויים');
          return;
        }
        await setSessionUserId(existing.id);
        setRememberMe(remember);
        onAuthenticated(existing.id);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    const failedRule = passwordRules.find((r) => !r.isValid);
    if (fullName.trim().length < 2) {
      setError('יש להזין שם מלא תקין');
      return;
    }
    if (!isEmailValid) {
      setError('כתובת המייל אינה תקינה');
      return;
    }
    if (failedRule) {
      setError(PASSWORD_RULE_ERRORS[failedRule.key]);
      return;
    }
    if (password !== confirmPassword) {
      setError('הסיסמאות אינן תואמות');
      return;
    }
    await enterWithAccount(() => cloudSignUp(email.trim().toLowerCase(), password, fullName.trim()));
  }

  // Shared by both views: the hidden file picker for restoring a backup, the result dialog and the toast.
  const overlays = (
    <>
      {isGuestDisclaimerOpen && <MedicalDisclaimerModal onConfirm={() => void handleGuestStart(true)} onCancel={() => setIsGuestDisclaimerOpen(false)} />}
      <input ref={restoreInputRef} type="file" accept="application/json,.json" className="hidden" onChange={handleRestoreFile} />
      {restoreOutcome && (
        <RestoreResultModal
          result={restoreOutcome.result}
          onClose={() => {
            const outcome = restoreOutcome;
            setRestoreOutcome(null);
            // Closing the success summary is the "continue": the restored profile is already saved and active.
            if (outcome.userId) onAuthenticated(outcome.userId);
          }}
        />
      )}
      {toastMessage && <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />}
    </>
  );

  if (view === 'welcome') {
    return (
      <>
        <WelcomeScreen
          profiles={localProfiles}
          notice={sessionEndedNoticeDue() ? SESSION_ENDED_NOTICE : null}
          isGuestLoading={isGuestLoading}
          isRestoring={isRestoring}
          isDemoLoading={isDemoLoading}
          onGuest={() => void handleGuestStart()}
          onLogin={() => {
            switchMode('login');
            setView('form');
          }}
          onRegister={() => {
            switchMode('register');
            setView('form');
          }}
          onRestore={() => restoreInputRef.current?.click()}
          onDemo={() => void handleDemoLogin()}
          onOpenProfile={(id) => void handleOpenLocalProfile(id)}
        />
        {overlays}
      </>
    );
  }

  return (
    <div className="relative flex min-h-svh items-center justify-center bg-zinc-50 dark:bg-zinc-950 px-4 pb-[max(env(safe-area-inset-bottom),2.5rem)] pt-[max(env(safe-area-inset-top),3.5rem)] text-zinc-900 dark:text-zinc-100">
      <div className="absolute left-4 top-[max(env(safe-area-inset-top),1rem)] z-30">
        <ThemeToggleButton />
      </div>
      <div className="w-full max-w-sm animate-slide-up">
        <button
          type="button"
          onClick={() => setView('welcome')}
          className="mb-4 flex items-center gap-1 text-sm font-semibold text-zinc-600 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
        >
          <ArrowRight className="h-4 w-4" />
          חזרה
        </button>
        <button
          type="button"
          onClick={() => setView('welcome')}
          aria-label="MacroLift - חזרה למסך הפתיחה"
          className="mb-8 flex w-full flex-col items-center gap-3 text-center"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-lime-400 text-zinc-950 shadow-glow">
            <Dumbbell className="h-7 w-7" strokeWidth={2.5} />
          </span>
          <span>
            <span className="block text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100">MacroLift</span>
            <span className="mt-1 block text-sm text-zinc-600 dark:text-zinc-400">כושר ותזונה אישית, בנוי בשבילך</span>
          </span>
        </button>

        {sessionEndedNoticeDue() && mode === 'login' && (
          <p role="status" className="mb-4 rounded-2xl border border-orange-400/40 bg-orange-400/10 p-4 text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
            {SESSION_ENDED_NOTICE}
          </p>
        )}

        {isFreshDevice && (
          <div className="mb-4 flex items-start gap-3 rounded-2xl border border-lime-400/30 bg-lime-400/5 p-4">
            <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-lime-700 dark:text-lime-400" />
            <div>
              <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100">ברוכים הבאים! 👋</p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                אין עדיין נתונים שמורים במכשיר או בדפדפן הזה. יש לכם חשבון? התחברו. אפשר גם להירשם, לשחזר מקובץ גיבוי, או להתנסות מיד כאורח.
              </p>
            </div>
          </div>
        )}

        {localProfiles.length > 0 && (
          <div className="mb-4 flex flex-col gap-2">
            <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">פרופילים שמורים במכשיר</p>
            {localProfiles.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => void handleOpenLocalProfile(p.id)}
                className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 py-3 text-right transition hover:border-lime-400/50"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lime-400/15 text-sm font-bold text-lime-700 dark:text-lime-400">
                    {p.fullName.slice(0, 1) || '?'}
                  </span>
                  <span className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">{p.fullName}</span>
                </span>
                <ChevronLeft className="h-4 w-4 shrink-0 text-zinc-500 dark:text-zinc-400" />
              </button>
            ))}
          </div>
        )}

        <div className="glass-card p-6 sm:p-7">
              <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-1">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`rounded-lg py-2.5 text-sm font-bold transition ${
                    mode === 'login' ? 'bg-lime-400 text-zinc-950' : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  התחברות
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`rounded-lg py-2.5 text-sm font-bold transition ${
                    mode === 'register' ? 'bg-lime-400 text-zinc-950' : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  הרשמה חדשה
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                {mode === 'register' && (
                  <Field icon={User} label="שם מלא" htmlFor="auth-name">
                    <input
                      id="auth-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="לדוגמה: דני כהן"
                      className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 py-3 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-600 outline-none transition focus:border-lime-400 focus:ring-2 focus:ring-lime-400/20"
                    />
                  </Field>
                )}

                {mode === 'login' && (
                  <Field icon={Mail} label="מייל (או שם משתמש ישן)" htmlFor="auth-username">
                    <input
                      id="auth-username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="name@example.com"
                      dir="ltr"
                      autoComplete="username"
                      autoCapitalize="none"
                      className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 py-3 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-600 outline-none transition focus:border-lime-400 focus:ring-2 focus:ring-lime-400/20"
                    />
                  </Field>
                )}

                {mode === 'register' && (
                  <div>
                    <Field icon={Mail} label="כתובת מייל" htmlFor="auth-email">
                      <input
                      id="auth-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value.replace(/\s/g, ''))}
                        placeholder="name@example.com"
                        dir="ltr"
                        autoComplete="email"
                        className={`w-full rounded-xl border bg-white dark:bg-zinc-900 px-4 py-3 text-left text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-600 outline-none transition focus:ring-2 ${
                          email && !isEmailValid
                            ? 'border-red-400/60 focus:border-red-400 focus:ring-red-400/20'
                            : 'border-zinc-300 dark:border-zinc-700 focus:border-lime-400 focus:ring-lime-400/20'
                        }`}
                      />
                    </Field>
                    {email && !isEmailValid && (
                      <p className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-red-600 dark:text-red-400">
                        <X className="h-3 w-3 shrink-0" />
                        כתובת המייל אינה תקינה
                      </p>
                    )}
                  </div>
                )}

                <PasswordField
                  label="סיסמה"
                  value={password}
                  onChange={setPassword}
                  show={showPassword}
                  onToggleShow={() => setShowPassword((s) => !s)}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                />

                {mode === 'login' && <RememberMeCheckbox checked={remember} onChange={setRemember} />}

                {mode === 'login' && PASSWORD_RESET_READY && (
                  <button type="button" onClick={() => setIsResetOpen(true)} className="-mt-2 self-start text-xs font-semibold text-zinc-600 underline underline-offset-2 dark:text-zinc-400">
                    שכחתי סיסמה
                  </button>
                )}
                {isResetOpen && (
                  <PasswordResetModal
                    initialEmail={username}
                    onDone={(address, newPassword) => enterWithAccount(() => cloudSignIn(address, newPassword))}
                    onClose={() => setIsResetOpen(false)}
                  />
                )}

                {mode === 'register' && password && (
                  <div className="-mt-2">
                    <PasswordStrengthBar strength={passwordStrength} />
                    <ul className="mt-2.5 grid grid-cols-2 gap-1.5">
                      {passwordRules.map((rule) => (
                        <li
                          key={rule.key}
                          className={`flex items-center gap-1 text-[11px] font-medium transition-colors ${
                            rule.isValid ? 'text-lime-700 dark:text-lime-400' : 'text-zinc-500 dark:text-zinc-400'
                          }`}
                        >
                          {rule.isValid ? (
                            <Check className="h-3 w-3 shrink-0" />
                          ) : (
                            <span className="h-2.5 w-2.5 shrink-0 rounded-full border border-current" />
                          )}
                          {rule.label}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {mode === 'register' && (
                  <div>
                    <PasswordField
                      label="אימות סיסמה"
                      value={confirmPassword}
                      onChange={(v) => {
                        setConfirmPassword(v);
                        setConfirmTouched(true);
                      }}
                      show={showConfirmPassword}
                      onToggleShow={() => setShowConfirmPassword((s) => !s)}
                      autoComplete="new-password"
                    />
                    {confirmTouched && confirmPassword && (
                      <p
                        className={`mt-1.5 flex items-center gap-1 text-[11px] font-medium ${
                          passwordsMatch ? 'text-lime-700 dark:text-lime-400' : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {passwordsMatch ? <Check className="h-3 w-3 shrink-0" /> : <X className="h-3 w-3 shrink-0" />}
                        {passwordsMatch ? 'הסיסמאות תואמות' : 'הסיסמאות אינן תואמות'}
                      </p>
                    )}
                  </div>
                )}

                {mode === 'register' && <RememberMeCheckbox checked={remember} onChange={setRemember} />}

                {error && <p className="text-sm font-medium text-red-600 dark:text-red-400">{error}</p>}

                <button
                  type="submit"
                  disabled={isSubmitting || (mode === 'register' && !isRegisterFormValid)}
                  className="btn-primary mt-1 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <LogIn className="h-4 w-4" />
                  {mode === 'login' ? 'התחברות' : 'יצירת חשבון'}
                </button>

                <div className="my-1 flex items-center gap-3">
                  <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">או</span>
                  <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
                </div>

                <button
                  type="button"
                  disabled
                  className="flex cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 py-3 text-sm font-semibold text-zinc-500 dark:text-zinc-400 opacity-60"
                >
                  <GoogleIcon />
                  המשך עם Google
                  <span className="mr-1 rounded-full bg-zinc-200 dark:bg-zinc-800 px-2 py-0.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-400">
                    בקרוב
                  </span>
                </button>
              </form>
        </div>

        <div className="mt-4 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => restoreInputRef.current?.click()}
            disabled={isRestoring}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-lime-400/60 bg-lime-400/10 py-3.5 text-sm font-bold text-lime-700 transition hover:bg-lime-400/20 disabled:cursor-not-allowed disabled:opacity-60 dark:text-lime-400"
          >
            {isRestoring ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
            {isRestoring ? 'טוען את הגיבוי...' : 'כניסה באמצעות קובץ גיבוי (Restore JSON) 📥'}
          </button>

          <button
            type="button"
            onClick={() => void handleGuestStart()}
            disabled={isGuestLoading}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 py-3.5 text-sm font-bold text-zinc-800 transition hover:border-lime-400/50 disabled:cursor-not-allowed disabled:opacity-60 dark:text-zinc-200"
          >
            {isGuestLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4 text-lime-700 dark:text-lime-400" />}
            {isGuestLoading ? 'יוצר פרופיל...' : 'המשך כאורח (התחלה מהירה)'}
          </button>

          <button
            type="button"
            onClick={handleDemoLogin}
            disabled={isDemoLoading}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-lime-400/50 bg-lime-400/5 py-3.5 text-sm font-bold text-lime-700 transition hover:bg-lime-400/10 disabled:cursor-not-allowed disabled:opacity-60 dark:text-lime-400"
          >
            {isDemoLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                טוען נתוני דמו...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                כניסה מיידית כמשתמש דמו (התרשמות מהירה)
              </>
            )}
          </button>
          <p className="text-center text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
            אורח ושחזור מגיבוי נשמרים על המכשיר בלבד, ללא שרת וללא סיסמה.
          </p>
        </div>

        <p className="mt-5 text-center text-sm text-zinc-600 dark:text-zinc-400">
          {mode === 'login' ? (
            <>
              אין לך חשבון עדיין?{' '}
              <button type="button" onClick={() => switchMode('register')} className="font-semibold text-lime-700 dark:text-lime-400">
                הירשם/י עכשיו
              </button>
            </>
          ) : (
            <>
              כבר יש לך חשבון?{' '}
              <button type="button" onClick={() => switchMode('login')} className="font-semibold text-lime-700 dark:text-lime-400">
                התחבר/י
              </button>
            </>
          )}
        </p>
      </div>

      {overlays}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function Field({
  icon: Icon,
  label,
  htmlFor,
  children,
}: {
  icon: typeof User;
  label: string;
  /** The id of the input this names. */
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-2 flex items-center gap-2 text-sm font-medium text-zinc-600 dark:text-zinc-400">
        <Icon className="h-4 w-4 text-lime-700 dark:text-lime-400" />
        {label}
      </label>
      {children}
    </div>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  show,
  onToggleShow,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  show: boolean;
  onToggleShow: () => void;
  autoComplete?: string;
}) {
  const id = useId();
  return (
    <Field icon={Lock} label={label} htmlFor={id}>
      <div className="relative">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="••••••••"
          autoComplete={autoComplete}
          className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 py-3 pl-11 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-600 outline-none transition focus:border-lime-400 focus:ring-2 focus:ring-lime-400/20"
        />
        <button
          type="button"
          onClick={onToggleShow}
          tabIndex={-1}
          aria-label={show ? 'הסתר סיסמה' : 'הצג סיסמה'}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200"
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </Field>
  );
}

const STRENGTH_CONFIG: Record<PasswordStrength, { label: string; barColor: string; textColor: string; segments: number }> = {
  weak: { label: 'חלשה', barColor: 'bg-red-500', textColor: 'text-red-600 dark:text-red-400', segments: 1 },
  medium: { label: 'בינונית', barColor: 'bg-yellow-500', textColor: 'text-yellow-700 dark:text-yellow-400', segments: 2 },
  strong: { label: 'חזקה', barColor: 'bg-lime-400', textColor: 'text-lime-700 dark:text-lime-400', segments: 3 },
};

function PasswordStrengthBar({ strength }: { strength: PasswordStrength }) {
  const config = STRENGTH_CONFIG[strength];
  return (
    <div>
      <div className="flex gap-1.5">
        {[1, 2, 3].map((seg) => (
          <div
            key={seg}
            className={`h-1.5 flex-1 rounded-full transition-colors ${seg <= config.segments ? config.barColor : 'bg-zinc-200 dark:bg-zinc-800'}`}
          />
        ))}
      </div>
      <p className={`mt-1 text-[11px] font-semibold ${config.textColor}`}>חוזק סיסמה: {config.label}</p>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 18 18" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84c-.21 1.13-.84 2.09-1.8 2.73v2.27h2.92c1.71-1.57 2.68-3.88 2.68-6.64z" />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.17l-2.92-2.27c-.81.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.71H.96v2.34C2.44 15.98 5.48 18 9 18z"
      />
      <path fill="#FBBC05" d="M3.97 10.71c-.18-.54-.28-1.11-.28-1.71s.1-1.17.28-1.71V4.95H.96A8.996 8.996 0 000 9c0 1.45.35 2.83.96 4.05l3.01-2.34z" />
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0 5.48 0 2.44 2.02.96 4.95l3.01 2.34C4.68 5.16 6.66 3.58 9 3.58z" />
    </svg>
  );
}
