import type { AppState } from '../types/fitness';
import { sanitizeAppState } from './dataMigration';
import { hasTrackedData } from './backupExport';

/**
 * How one device and the cloud copy are kept the same. Pure logic: the server is whatever implements CloudRemote.
 *
 * Each device remembers the server's version it last matched and a fingerprint of its own data at that moment. From those two it knows who
 * changed since: only this device - send; only the server - take; both - ask the person, never guess. Progress photos never leave the device.
 */

export interface CloudRemote {
  /** When the row last changed, or null when there is no row. Cheap: no data is downloaded. */
  version(): Promise<string | null>;
  read(): Promise<{ data: unknown; updatedAt: string } | null>;
  /** Writes only if the row is still at `expected` (null: there must be no row). Returns the new version, or null if another device got there first. */
  write(data: object, expected: string | null): Promise<string | null>;
  remove(): Promise<void>;
}

export interface SyncMeta {
  version: string;
  print: string;
}

export type SyncResult =
  | { kind: 'synced'; meta: SyncMeta }
  | { kind: 'pulled'; state: AppState; meta: SyncMeta }
  | { kind: 'conflict'; cloud: AppState; version: string }
  /** Another device wrote in the middle: run again. */
  | { kind: 'retry' }
  | { kind: 'empty' };

export function toCloudData(state: AppState): AppState {
  return { ...state, progressPhotos: [] };
}

/** The cloud copy as this device should hold it: cleaned like any stored data, with this device's own photos and profile id. */
export function fromCloudData(data: unknown, local: AppState | null, localUserId: string): AppState {
  const clean = sanitizeAppState(data);
  if (!clean) throw new Error('unreadable cloud data');
  const { isGuest: _guest, ...profile } = clean.profile;
  return { ...clean, profile: { ...profile, id: localUserId }, progressPhotos: local?.progressPhotos ?? [] };
}

/** Key order and undefined values differ between the device and the server's JSON, so both are ignored. */
function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((v) => stable(v ?? null)).join(',')}]`;
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record).filter((k) => record[k] !== undefined).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${stable(record[k])}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

/** A short fingerprint of what the person entered. What the app works out by itself (and changes just by being opened) is left out. */
export function fingerprint(state: AppState): string {
  const clean = sanitizeAppState(state) ?? state;
  const { progressPhotos: _photos, targetHistory: _history, nutritionFormulaVersion: _formula, schedule, profile, ...rest } = clean;
  const { id: _id, isGuest: _guest, ...person } = profile;
  const text = stable({ ...rest, profile: person, schedule: schedule.filter((e) => !e.fixed) });
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x85ebca6b);
  }
  return `${text.length}-${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`;
}

async function send(remote: CloudRemote, local: AppState, expected: string | null): Promise<SyncResult> {
  const print = fingerprint(local);
  const version = await remote.write(toCloudData(local), expected);
  return version === null ? { kind: 'retry' } : { kind: 'synced', meta: { version, print } };
}

export async function syncOnce(local: AppState | null, meta: SyncMeta | null, remote: CloudRemote, localUserId: string): Promise<SyncResult> {
  const version = await remote.version();
  if (version === null) return local ? send(remote, local, null) : { kind: 'empty' };

  const localPrint = local ? fingerprint(local) : null;
  // Nobody else wrote since the last match: at most there is something to send, and nothing needs downloading.
  if (local && meta && meta.version === version) return localPrint === meta.print ? { kind: 'synced', meta } : send(remote, local, version);

  const row = await remote.read();
  if (!row) return { kind: 'retry' };
  const cloud = fromCloudData(row.data, local, localUserId);
  const pulled: SyncResult = { kind: 'pulled', state: cloud, meta: { version: row.updatedAt, print: fingerprint(cloud) } };
  if (!local) return pulled;
  if (localPrint === fingerprint(cloud)) return { kind: 'synced', meta: { version: row.updatedAt, print: localPrint } };
  if (meta && localPrint === meta.print) return pulled;
  // Both sides differ. A side with nothing entered in it loses without a question.
  if (!meta && !hasTrackedData(local)) return pulled;
  if (!meta && !hasTrackedData(cloud)) return send(remote, local, row.updatedAt);
  return { kind: 'conflict', cloud, version: row.updatedAt };
}
