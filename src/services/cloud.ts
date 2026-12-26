import type { SupabaseClient } from '@supabase/supabase-js';
import type { CloudRemote } from '../utils/syncEngine';

/**
 * The single door to the cloud (Supabase). Both values are meant to be public: what protects the data is the row level security set up in
 * supabase/setup.sql, not secrecy of these. The environment variables only exist to point a test build somewhere else.
 */
export const CLOUD_URL: string = import.meta.env.VITE_SUPABASE_URL || 'https://gqevvxqgtvlvclboormg.supabase.co';
const CLOUD_KEY: string = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_dbVHCOa7t4fKIz_745raFw_f0T0p3hg';

/**
 * "Forgot password" needs the project to send e-mail to any address: its own SMTP server, and {{ .Token }} in the reset template (both set in the
 * Supabase dashboard). Turn off here if that sending ever breaks.
 */
export const PASSWORD_RESET_READY: boolean = true;

export interface CloudUser {
  id: string;
  email: string;
  fullName: string;
}

/** An error whose message is already the Hebrew sentence to show. */
export class CloudError extends Error {}

/** Where the sign-in is kept on this device. It stays until the person signs out, clears the browser, or the server ends it. */
const AUTH_STORAGE_KEY = 'macrolift-cloud-auth';

let clientPromise: Promise<SupabaseClient> | null = null;

/** Loaded only when somebody actually uses an account, so guests never download it at start-up. */
function client(): Promise<SupabaseClient> {
  clientPromise ??= import('@supabase/supabase-js')
    .then(({ createClient }) => createClient(CLOUD_URL, CLOUD_KEY, { auth: { storageKey: AUTH_STORAGE_KEY, detectSessionInUrl: false } }))
    .catch((error) => {
      clientPromise = null;
      throw error;
    });
  return clientPromise;
}

const AUTH_MESSAGES: Record<string, string> = {
  invalid_credentials: 'מייל או סיסמה שגויים',
  user_already_exists: 'כבר יש חשבון עם המייל הזה. אפשר להתחבר אליו.',
  email_exists: 'כבר יש חשבון עם המייל הזה. אפשר להתחבר אליו.',
  weak_password: 'הסיסמה חלשה מדי',
  email_address_invalid: 'כתובת המייל אינה תקינה',
  over_request_rate_limit: 'יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.',
  over_email_send_rate_limit: 'נשלחו יותר מדי מיילים. נסו שוב מאוחר יותר.',
  otp_expired: 'הקוד שגוי או שפג תוקפו',
  same_password: 'בחרו סיסמה שונה מהקודמת',
};
const UNREACHABLE = 'אין חיבור לשרת. בדקו את האינטרנט ונסו שוב.';

function authFailure(error: { code?: string; status?: number }): CloudError {
  return new CloudError(AUTH_MESSAGES[error.code ?? ''] ?? (error.status ? 'הפעולה נכשלה, נסו שוב' : UNREACHABLE));
}

function toCloudUser(user: { id: string; email?: string; user_metadata?: Record<string, unknown> }): CloudUser {
  const name = user.user_metadata?.full_name;
  return { id: user.id, email: user.email ?? '', fullName: typeof name === 'string' ? name : '' };
}

export async function cloudSignUp(email: string, password: string, fullName: string): Promise<CloudUser> {
  const { data, error } = await (await client()).auth.signUp({ email, password, options: { data: { full_name: fullName } } });
  if (error) throw authFailure(error);
  // With e-mail confirmation on there is a user but no session, and nothing could be saved.
  if (!data.session || !data.user) throw new CloudError('ההרשמה מחכה לאישור במייל');
  return toCloudUser(data.user);
}

export async function cloudSignIn(email: string, password: string): Promise<CloudUser> {
  const { data, error } = await (await client()).auth.signInWithPassword({ email, password });
  if (error) throw authFailure(error);
  return toCloudUser(data.user);
}

/** E-mails a one-time code. It answers the same whether or not the address has an account. */
export async function cloudRequestPasswordReset(email: string): Promise<void> {
  const { error } = await (await client()).auth.resetPasswordForEmail(email);
  if (error) throw authFailure(error);
}

/** The code proves the address is theirs; it signs them in, and only then can the password be replaced. */
export async function cloudResetPassword(email: string, code: string, password: string): Promise<void> {
  const { auth } = await client();
  // A second try after a refused password finds the code already used, and the sign-in it gave still open.
  const current = (await auth.getSession()).data.session?.user.email;
  if (current !== email) {
    const { error } = await auth.verifyOtp({ email, token: code, type: 'recovery' });
    if (error) throw authFailure(error);
  }
  const { error } = await auth.updateUser({ password });
  if (error) throw authFailure(error);
}

/** Who is signed in on this device (read from the stored session, so it also answers offline). */
export async function cloudCurrentUser(): Promise<CloudUser | null> {
  const { data } = await (await client()).auth.getSession();
  return data.session ? toCloudUser(data.session.user) : null;
}

/**
 * Whether the sign-in is really gone (ended by the server, e.g. after a password change), as opposed to one that could not be renewed for lack of
 * a connection, which stays stored. Ask after cloudCurrentUser() found nobody.
 */
export function cloudSessionEnded(): boolean {
  try {
    return localStorage.getItem(AUTH_STORAGE_KEY) === null;
  } catch {
    return false;
  }
}

/** Drops the stored sign-in without asking the server, for someone who chose not to be kept signed in. */
export function forgetCloudSignIn(): void {
  try {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // Nothing stored to drop.
  }
}

/** Signs out this device only. */
export async function cloudSignOut(): Promise<void> {
  await (await client()).auth.signOut({ scope: 'local' });
}

export async function cloudRole(userId: string): Promise<string | null> {
  const { data } = await (await client()).from('user_roles').select('role').eq('user_id', userId).maybeSingle();
  return (data?.role as string | undefined) ?? null;
}

/** The signed-in user's own row, in the shape the sync logic works with. */
export function cloudRemote(userId: string): CloudRemote {
  const table = async () => (await client()).from('user_states');
  return {
    async version() {
      const { data, error } = await (await table()).select('updated_at').eq('user_id', userId).maybeSingle();
      if (error) throw new CloudError(UNREACHABLE);
      return (data?.updated_at as string | undefined) ?? null;
    },
    async read() {
      const { data, error } = await (await table()).select('data, updated_at').eq('user_id', userId).maybeSingle();
      if (error) throw new CloudError(UNREACHABLE);
      return data ? { data: data.data as unknown, updatedAt: data.updated_at as string } : null;
    },
    async write(payload, expected) {
      if (expected === null) {
        const { data, error } = await (await table()).insert({ user_id: userId, data: payload }).select('updated_at').single();
        if (error?.code === '23505') return null; // Another device created the row first.
        if (error) throw new CloudError(UNREACHABLE);
        return data.updated_at as string;
      }
      const { data, error } = await (await table()).update({ data: payload }).eq('user_id', userId).eq('updated_at', expected).select('updated_at');
      if (error) throw new CloudError(UNREACHABLE);
      return (data?.[0]?.updated_at as string | undefined) ?? null;
    },
    async remove() {
      const { error } = await (await table()).delete().eq('user_id', userId);
      if (error) throw new CloudError(UNREACHABLE);
    },
  };
}
