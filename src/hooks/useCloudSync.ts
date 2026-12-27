import { createContext, useContext, useCallback, useEffect, useLayoutEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type { AppState } from '../types/fitness';
import { snapshotStore } from '../services/snapshotStore';
import { CloudError, cloudCurrentUser, cloudRemote, cloudRole, cloudSessionEnded, cloudSignIn, cloudSignOut, cloudSignUp } from '../services/cloud';
import { quietSession, confirmSession, noteSessionEnded, linkProfile, linkedCloudId, loadSyncMeta, saveSyncMeta } from '../utils/cloudAccount';
import { fingerprint, syncOnce, toCloudData } from '../utils/syncEngine';

export type CloudStatus = 'unlinked' | 'signed-out' | 'syncing' | 'saved' | 'offline' | 'error';

export interface CloudConflict {
  cloud: AppState;
  version: string;
}

export interface CloudControls {
  status: CloudStatus;
  /** True until it is known whether the open profile has an account. */
  isChecking: boolean;
  email: string;
  isAdmin: boolean;
  connect(mode: 'register' | 'login', email: string, password: string): Promise<void>;
  syncNow(): Promise<void>;
}

export const CloudContext = createContext<CloudControls | null>(null);

/**
 * Whether the open profile is kept in an account, so there is no need to nag about backups. 'offline' counts: it catches up later. So does the
 * moment before it is known, or the nag flashes at someone who has an account.
 */
export function useIsInCloud(): boolean {
  const cloud = useContext(CloudContext);
  if (!cloud) return false;
  return cloud.isChecking || cloud.status === 'saved' || cloud.status === 'syncing' || cloud.status === 'offline';
}

const DEBOUNCE_MS = 2500;
const LOGOUT_WAIT_MS = 4000;

/** Keeps the open profile and its cloud account the same, in the background. A profile without an account is never touched. */
export function useCloudSync(
  userId: string | null,
  appState: AppState | null,
  setAppState: Dispatch<SetStateAction<AppState | null>>,
  onProfileChanged: (userId: string) => Promise<void>,
  onSessionEnded: () => void,
) {
  const [status, setStatus] = useState<CloudStatus>('unlinked');
  const [email, setEmail] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkedUserId, setCheckedUserId] = useState<string | null>(null);
  const [conflict, setConflict] = useState<CloudConflict | null>(null);
  const [linkVersion, setLinkVersion] = useState(0);

  const latest = useRef({ userId, appState });
  useLayoutEffect(() => {
    latest.current = { userId, appState };
  }, [userId, appState]);
  const sessionEnded = useRef(onSessionEnded);
  useLayoutEffect(() => {
    sessionEnded.current = onSessionEnded;
  });
  /** The account of the open profile; set only after it was checked, so nothing is sent for the wrong profile. */
  const account = useRef<{ userId: string; cloudId: string } | null>(null);
  const running = useRef<Promise<void> | null>(null);
  const again = useRef(false);
  const asking = useRef(false);

  /** Nobody is signed in for a profile that has an account. */
  const lost = useCallback((id: string) => {
    setStatus(navigator.onLine ? 'signed-out' : 'offline');
    if (navigator.onLine && cloudSessionEnded() && noteSessionEnded(id)) sessionEnded.current();
  }, []);

  const run = useCallback(async () => {
    for (let attempt = 0; attempt < 4; attempt++) {
      again.current = false;
      const link = account.current;
      const { userId: id, appState: state } = latest.current;
      if (!link || !state || link.userId !== id || asking.current) return;
      const isStale = () => latest.current.userId !== id || account.current?.cloudId !== link.cloudId;
      try {
        if ((await cloudCurrentUser())?.id !== link.cloudId) {
          if (!isStale()) lost(id);
          return;
        }
        setStatus('syncing');
        const result = await syncOnce(state, loadSyncMeta(id), cloudRemote(link.cloudId), id);
        if (isStale()) return;
        if (result.kind === 'retry') continue;
        if (result.kind === 'conflict') {
          asking.current = true;
          setConflict({ cloud: result.cloud, version: result.version });
          return;
        }
        if (result.kind === 'pulled') {
          // Something was entered while downloading: compare again instead of replacing it.
          const now = latest.current.appState;
          if (!now || fingerprint(now) !== fingerprint(state)) continue;
          await snapshotStore.saveSafety(id, now, 'before-restore').catch(() => undefined);
          latest.current = { userId: id, appState: result.state };
          setAppState(result.state);
        }
        if (result.kind !== 'empty') saveSyncMeta(id, result.meta);
        confirmSession(id);
        setStatus('saved');
        if (!again.current) return;
      } catch {
        if (!isStale()) setStatus(navigator.onLine ? 'error' : 'offline');
        return;
      }
    }
  }, [setAppState, lost]);

  /** Asked again whenever the app comes back: a failed first try, or a role given while it was open, must not wait for a full restart. */
  const checkRole = useCallback(() => {
    const link = account.current;
    if (!link) return;
    cloudRole(link.cloudId).then(
      (role) => account.current?.cloudId === link.cloudId && role !== null && setIsAdmin(role === 'admin'),
      () => undefined,
    );
  }, []);

  /** One run at a time; a change that arrives during a run gets another look when it ends. */
  const sync = useCallback((): Promise<void> => {
    if (running.current) {
      again.current = true;
      return running.current;
    }
    running.current = run().finally(() => {
      running.current = null;
    });
    return running.current;
  }, [run]);

  useEffect(() => {
    let cancelled = false;
    account.current = null;
    asking.current = false;
    setConflict(null);
    setStatus('unlinked');
    setEmail('');
    setIsAdmin(false);
    // Forgotten between profiles, so signing back in to the same one is looked up again before anything is asked of it.
    setCheckedUserId(null);
    if (!userId) return;
    void (async () => {
      const cloudId = await linkedCloudId(userId).catch(() => null);
      if (cancelled) return;
      setCheckedUserId(userId);
      if (!cloudId) return;
      account.current = { userId, cloudId };
      setStatus('syncing');
      const user = await cloudCurrentUser().catch(() => null);
      if (cancelled) return;
      if (user?.id !== cloudId) {
        lost(userId);
        return;
      }
      setEmail(user.email);
      checkRole();
      void sync();
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, linkVersion, sync, checkRole, lost]);

  useEffect(() => {
    if (!appState) return;
    const timer = setTimeout(() => void sync(), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [appState, sync]);

  // Coming back to the app fetches what another device did; leaving it, or regaining a connection, sends what is waiting.
  useEffect(() => {
    const trigger = () => {
      if (document.visibilityState === 'visible') checkRole();
      void sync();
    };
    document.addEventListener('visibilitychange', trigger);
    window.addEventListener('online', trigger);
    return () => {
      document.removeEventListener('visibilitychange', trigger);
      window.removeEventListener('online', trigger);
    };
  }, [sync, checkRole]);

  const connect = useCallback<CloudControls['connect']>(
    async (mode, newEmail, password) => {
      const { userId: id, appState: state } = latest.current;
      if (!id || !state) return;
      const user = mode === 'register' ? await cloudSignUp(newEmail, password, state.profile.name) : await cloudSignIn(newEmail, password);
      let linkedId: string;
      try {
        linkedId = await linkProfile(id, user, state);
      } catch (error) {
        await cloudSignOut().catch(() => undefined);
        throw error instanceof CloudError ? error : new CloudError('לא ניתן היה לשמור את הנתונים במכשיר. נסו שוב.');
      }
      if (linkedId !== id) await onProfileChanged(linkedId);
      else setLinkVersion((v) => v + 1);
    },
    [onProfileChanged],
  );

  const resolveConflict = useCallback(
    async (keep: 'cloud' | 'device') => {
      const id = latest.current.userId;
      const state = latest.current.appState;
      const link = account.current;
      if (!conflict || !id || !state || !link) return;
      // Whichever side loses is kept as an automatic backup on this device.
      await snapshotStore.saveSafety(id, keep === 'cloud' ? state : conflict.cloud, 'before-restore').catch(() => undefined);
      if (keep === 'cloud') {
        const chosen = { ...conflict.cloud, progressPhotos: state.progressPhotos };
        saveSyncMeta(id, { version: conflict.version, print: fingerprint(chosen) });
        latest.current = { userId: id, appState: chosen };
        setAppState(chosen);
      } else {
        const version = await cloudRemote(link.cloudId).write(toCloudData(state), conflict.version);
        if (version !== null) saveSyncMeta(id, { version, print: fingerprint(state) });
      }
      asking.current = false;
      setConflict(null);
      void sync();
    },
    [conflict, setAppState, sync],
  );

  /** Before logging out: send what is waiting (not for long, the person is leaving), then forget the sign-in on this device. */
  const signOut = useCallback(async () => {
    if (!account.current) return;
    await Promise.race([sync(), new Promise((resolve) => setTimeout(resolve, LOGOUT_WAIT_MS))]);
    quietSession(account.current.userId);
    account.current = null;
    await cloudSignOut().catch(() => undefined);
  }, [sync]);

  /** For a reset: the cloud copy goes too. Throws when it cannot, so the reset does not happen by half. */
  const removeCloudCopy = useCallback(async () => {
    const link = account.current;
    if (!link || (await cloudCurrentUser())?.id !== link.cloudId) return;
    await running.current;
    await cloudRemote(link.cloudId).remove();
    saveSyncMeta(link.userId, null);
  }, []);

  const syncNow = useCallback(() => {
    checkRole();
    return sync();
  }, [checkRole, sync]);
  const controls: CloudControls = { status, isChecking: userId !== null && checkedUserId !== userId, email, isAdmin, connect, syncNow };
  return { controls, conflict, resolveConflict, signOut, removeCloudCopy };
}
