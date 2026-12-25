import type { AppState, FoodPer100g } from '../types/fitness';
import { safeGetJSON } from '../utils/safeStorage';
import { syncGuestFlag } from '../utils/guestSession';
import { deleteAppStateRecord, isAppStateDbAvailable, readAppStateRecord, writeAppStateRecord } from './appStateDb';

export interface AuthUser {
  id: string;
  fullName: string;
  username: string;
  email: string;
  passwordHash: string;
  createdAt: string;
  /** The cloud account this device profile is saved to, when there is one. */
  cloudId?: string;
}

/**
 * Every persistence operation MacroLift needs (profile/workouts/nutrition/weigh-ins -
 * all bundled inside AppState - plus the auth user list and session pointer), behind
 * one interface. Every read/write in the app goes through `storageService` below
 * instead of touching `localStorage` directly, so swapping the backend (e.g. to
 * Supabase) later is a matter of writing one new class that implements this same
 * interface and pointing `storageService` at it - no other file needs to change.
 *
 * The methods are async even though the current implementation is a synchronous
 * localStorage read - that's deliberate, so call sites already look like they're
 * talking to a real network API.
 */
export interface StorageService {
  getAppState(userId: string): Promise<AppState | null>;
  saveAppState(userId: string, state: AppState): Promise<void>;
  deleteAppState(userId: string): Promise<void>;

  getUsers(): Promise<AuthUser[]>;
  saveUsers(users: AuthUser[]): Promise<void>;

  getSessionUserId(): Promise<string | null>;
  setSessionUserId(userId: string): Promise<void>;
  clearSession(): Promise<void>;

  /** Foods looked up through AI, cached on the device so repeat searches never hit the network. */
  getCustomFoods(): Promise<FoodPer100g[]>;
  saveCustomFoods(foods: FoodPer100g[]): Promise<void>;

  /** Video links the user chose for specific exercises, keyed by the exercise's Hebrew name: { name: youtubeId }. */
  getCustomExerciseVideos(): Promise<Record<string, string>>;
  saveCustomExerciseVideos(videos: Record<string, string>): Promise<void>;
}

const APP_STATE_KEY_PREFIX = 'macrolift-app-state-';
const USERS_KEY = 'macrolift-users';
const SESSION_KEY = 'macrolift-session';
const CUSTOM_FOODS_KEY = 'macrolift-custom-foods';
const CUSTOM_EXERCISE_VIDEOS_KEY = 'macrolift-custom-exercise-videos';

function appStateKey(userId: string): string {
  return `${APP_STATE_KEY_PREFIX}${userId}`;
}

class LocalStorageService implements StorageService {
  async getAppState(userId: string): Promise<AppState | null> {
    // IndexedDB first (where the data lives now); the localStorage copy is what an older version saved, read once and moved on the next save.
    if (isAppStateDbAvailable()) {
      try {
        const stored = await readAppStateRecord(userId);
        if (stored && typeof stored === 'object') return stored as AppState;
      } catch {
        // Fall through to the older copy.
      }
    }
    try {
      return safeGetJSON<AppState | null>(appStateKey(userId), null);
    } catch {
      return null;
    }
  }

  async saveAppState(userId: string, state: AppState): Promise<void> {
    // IndexedDB has room for the whole state with photos; localStorage (about 5 MB) did not, and a failed write there lost new entries.
    // The write errors propagate to the caller so it can warn the user instead of the data silently vanishing.
    if (isAppStateDbAvailable()) {
      try {
        await writeAppStateRecord(userId, state);
        try {
          localStorage.removeItem(appStateKey(userId)); // The older copy is stale now and only takes space.
        } catch {
          // Nothing to do.
        }
        return;
      } catch {
        // IndexedDB refused (blocked, private mode): fall back to localStorage below.
      }
    }
    localStorage.setItem(appStateKey(userId), JSON.stringify(state));
  }

  async deleteAppState(userId: string): Promise<void> {
    localStorage.removeItem(appStateKey(userId));
    if (isAppStateDbAvailable()) await deleteAppStateRecord(userId).catch(() => undefined);
  }

  async getUsers(): Promise<AuthUser[]> {
    try {
      const users = safeGetJSON<unknown>(USERS_KEY, []);
      return Array.isArray(users) ? (users as AuthUser[]) : [];
    } catch {
      return [];
    }
  }

  async saveUsers(users: AuthUser[]): Promise<void> {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  async getSessionUserId(): Promise<string | null> {
    try {
      return localStorage.getItem(SESSION_KEY);
    } catch {
      return null;
    }
  }

  async setSessionUserId(userId: string): Promise<void> {
    localStorage.setItem(SESSION_KEY, userId);
    syncGuestFlag(userId);
  }

  async clearSession(): Promise<void> {
    localStorage.removeItem(SESSION_KEY);
    syncGuestFlag(null);
  }

  async getCustomExerciseVideos(): Promise<Record<string, string>> {
    try {
      const parsed = safeGetJSON<unknown>(CUSTOM_EXERCISE_VIDEOS_KEY, {});
      return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? (parsed as Record<string, string>) : {};
    } catch {
      return {};
    }
  }

  async saveCustomExerciseVideos(videos: Record<string, string>): Promise<void> {
    localStorage.setItem(CUSTOM_EXERCISE_VIDEOS_KEY, JSON.stringify(videos));
  }

  async getCustomFoods(): Promise<FoodPer100g[]> {
    try {
      const foods = safeGetJSON<unknown>(CUSTOM_FOODS_KEY, []);
      return Array.isArray(foods) ? (foods as FoodPer100g[]) : [];
    } catch {
      return [];
    }
  }

  async saveCustomFoods(foods: FoodPer100g[]): Promise<void> {
    localStorage.setItem(CUSTOM_FOODS_KEY, JSON.stringify(foods));
  }
}

/** The single place the rest of the app imports from - swap the implementation here to change backends. */
export const storageService: StorageService = new LocalStorageService();
