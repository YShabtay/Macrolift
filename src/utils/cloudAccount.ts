import type { AppState } from '../types/fitness';
import { storageService, type AuthUser } from '../services/storageService';
import { CloudError, cloudRemote, type CloudUser } from '../services/cloud';
import { fingerprint, fromCloudData, type SyncMeta } from './syncEngine';
import { GUEST_USER_ID } from './guestSession';

/** Joins device profiles and cloud accounts. A profile keeps its local id (backups and history hang on it) and only remembers the account. */

const metaKey = (userId: string) => `macrolift-cloud-sync-${userId}`;
const chatKey = (userId: string) => `macrolift-ai-chat-${userId}`;
/** Marks a profile that opens through its cloud account: it matches no typed password, and unlike '' it is not listed for one-tap entry. */
const CLOUD_ONLY = 'cloud';

export function loadSyncMeta(userId: string): SyncMeta | null {
  try {
    const meta = JSON.parse(localStorage.getItem(metaKey(userId)) ?? 'null') as SyncMeta | null;
    return meta && typeof meta.version === 'string' && typeof meta.print === 'string' ? meta : null;
  } catch {
    return null;
  }
}

export function saveSyncMeta(userId: string, meta: SyncMeta | null): void {
  try {
    if (meta) localStorage.setItem(metaKey(userId), JSON.stringify(meta));
    else localStorage.removeItem(metaKey(userId));
  } catch {
    // Without it the next comparison asks the person, which is safe.
  }
}

const NOTICE_KEY = 'macrolift-cloud-session-ended';
/** A profile whose missing sign-in needs no announcing: it was announced already, or the person chose it. */
const quietKey = (userId: string) => `macrolift-cloud-quiet-${userId}`;

export function quietSession(userId: string): void {
  try {
    localStorage.setItem(quietKey(userId), 'true');
  } catch {
    // At worst the opening screen shows once more.
  }
}

/** True the first time a sign-in is found ended without the person asking, so they are sent to the opening screen once and never kept out. */
export function noteSessionEnded(userId: string): boolean {
  try {
    if (localStorage.getItem(quietKey(userId))) return false;
    localStorage.setItem(quietKey(userId), 'true');
    localStorage.setItem(NOTICE_KEY, 'true');
    return true;
  } catch {
    return false;
  }
}

/** Whether the opening screen should explain why the person is there. */
export function sessionEndedNoticeDue(): boolean {
  try {
    return localStorage.getItem(NOTICE_KEY) !== null;
  } catch {
    return false;
  }
}

/** Signed in and saving again: a later loss is news once more. */
export function confirmSession(userId: string): void {
  try {
    localStorage.removeItem(quietKey(userId));
    localStorage.removeItem(NOTICE_KEY);
  } catch {
    // Nothing to forget.
  }
}

export async function linkedCloudId(userId: string): Promise<string | null> {
  return (await storageService.getUsers()).find((u) => u.id === userId)?.cloudId ?? null;
}

function newRecord(id: string, user: CloudUser, passwordHash: string): AuthUser {
  return {
    id,
    fullName: user.fullName || user.email,
    username: `cloud-${id.slice(0, 8)}`,
    email: user.email,
    passwordHash,
    createdAt: new Date().toISOString(),
    cloudId: user.id,
  };
}

/**
 * Signed in from the welcome screen: opens this device's profile for the account, or makes one and fills it from the cloud. The download comes
 * first, so a failure leaves the device as it was. An account with nothing saved yet continues to the onboarding questions.
 */
export async function openCloudProfile(user: CloudUser): Promise<string> {
  const users = await storageService.getUsers();
  const record = users.find((u) => u.cloudId === user.id);
  const id = record?.id ?? user.id;
  if (!(await storageService.getAppState(id))) {
    const row = await cloudRemote(user.id).read();
    if (row) {
      const state = fromCloudData(row.data, null, id);
      await storageService.saveAppState(id, state);
      saveSyncMeta(id, { version: row.updatedAt, print: fingerprint(state) });
    } else {
      saveSyncMeta(id, null);
    }
  }
  if (!record) await storageService.saveUsers([...users, newRecord(id, user, CLOUD_ONLY)]);
  await storageService.setSessionUserId(id);
  return id;
}

/**
 * Connects the profile that is open to an account. Returns the profile's id, which changes only for the guest: the guest slot is shared by
 * whoever taps "guest", so its data moves to a profile of the account's own.
 */
export async function linkProfile(userId: string, user: CloudUser, state: AppState): Promise<string> {
  const users = await storageService.getUsers();
  if (users.some((u) => u.id !== userId && u.cloudId === user.id)) {
    throw new CloudError('החשבון הזה כבר מחובר לפרופיל אחר במכשיר. התנתקו והתחברו אליו.');
  }
  const record = users.find((u) => u.id === userId);
  if (record?.cloudId && record.cloudId !== user.id) throw new CloudError('הפרופיל הזה כבר מחובר לחשבון אחר');

  if (userId !== GUEST_USER_ID) {
    const linked: AuthUser = record
      ? { ...record, cloudId: user.id, email: user.email, passwordHash: record.passwordHash || CLOUD_ONLY }
      : newRecord(userId, user, CLOUD_ONLY);
    // Signing in again to the same account keeps the memory of the last match; a new link starts without one.
    if (record?.cloudId !== user.id) saveSyncMeta(userId, null);
    await storageService.saveUsers([...users.filter((u) => u.id !== userId), linked]);
    return userId;
  }

  const id = user.id;
  const { isGuest: _guest, ...profile } = state.profile;
  const name = profile.name === 'אורח' && user.fullName ? user.fullName : profile.name;
  await storageService.saveAppState(id, { ...state, profile: { ...profile, id, name } });
  saveSyncMeta(id, null);
  try {
    const chat = localStorage.getItem(chatKey(userId));
    if (chat) localStorage.setItem(chatKey(id), chat);
    localStorage.removeItem(chatKey(userId));
  } catch {
    // The conversation is a convenience; the data above is what matters.
  }
  await storageService.saveUsers([...users.filter((u) => u.id !== userId), newRecord(id, { ...user, fullName: name }, CLOUD_ONLY)]);
  await storageService.setSessionUserId(id);
  await storageService.deleteAppState(userId);
  return id;
}
