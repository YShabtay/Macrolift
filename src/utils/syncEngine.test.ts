import { describe, expect, it } from 'vitest';
import type { AppState } from '../types/fitness';
import { fingerprint, fromCloudData, syncOnce, type CloudRemote, type SyncMeta } from './syncEngine';
import { sanitizeAppState } from './dataMigration';

/** A one-row server with the same rules as the real one: a write names the version it replaces. */
function fakeServer() {
  let row: { data: unknown; updatedAt: string } | null = null;
  let writes = 0;
  let reads = 0;
  const remote: CloudRemote = {
    version: async () => row?.updatedAt ?? null,
    read: async () => {
      reads++;
      return row && { ...row };
    },
    write: async (data, expected) => {
      if ((row?.updatedAt ?? null) !== expected) return null;
      row = { data: JSON.parse(JSON.stringify(data)), updatedAt: `v${++writes}` };
      return row.updatedAt;
    },
    remove: async () => {
      row = null;
    },
  };
  return { remote, data: () => row?.data as AppState | undefined, reads: () => reads };
}

const empty = sanitizeAppState({ profile: { id: 'u', name: 'n' } })!;
const withWeight = (state: AppState, date: string, weightKg: number): AppState => ({
  ...state,
  weightLogs: [...state.weightLogs, { id: date, date, weightKg }],
});

/** A device: its data and what it remembers about the last match. */
function device(server: ReturnType<typeof fakeServer>, state: AppState | null) {
  const d = {
    state,
    meta: null as SyncMeta | null,
    async sync() {
      const result = await syncOnce(d.state, d.meta, server.remote, 'local-id');
      if (result.kind === 'pulled') d.state = result.state;
      if (result.kind === 'pulled' || result.kind === 'synced') d.meta = result.meta;
      return result.kind;
    },
  };
  return d;
}

const photo = { id: 'p', date: '2026-01-01', photoUrl: 'data:image/jpeg;base64,AAAA', weightKg: 80 };

describe('keeping a device and the cloud the same', () => {
  it('uploads existing data and a second device receives it', async () => {
    const server = fakeServer();
    const phone = device(server, withWeight(empty, '2026-01-01', 80));
    expect(await phone.sync()).toBe('synced');
    const laptop = device(server, null);
    expect(await laptop.sync()).toBe('pulled');
    expect(laptop.state!.weightLogs).toHaveLength(1);
    expect(laptop.state!.profile.id).toBe('local-id');
  });

  it('never uploads photos, and receiving data keeps the ones on the device', async () => {
    const server = fakeServer();
    const phone = device(server, withWeight({ ...empty, progressPhotos: [photo] }, '2026-01-01', 80));
    await phone.sync();
    expect(server.data()!.progressPhotos).toEqual([]);

    const laptop = device(server, null);
    await laptop.sync();
    laptop.state = withWeight(laptop.state!, '2026-01-02', 79);
    await laptop.sync();
    expect(await phone.sync()).toBe('pulled');
    expect(phone.state!.progressPhotos).toHaveLength(1);
    expect(phone.state!.weightLogs).toHaveLength(2);
  });

  it('does not download anything when nobody else changed the data', async () => {
    const server = fakeServer();
    const phone = device(server, withWeight(empty, '2026-01-01', 80));
    await phone.sync();
    phone.state = withWeight(phone.state!, '2026-01-02', 79);
    expect(await phone.sync()).toBe('synced');
    expect(await phone.sync()).toBe('synced');
    expect(server.reads()).toBe(0);
  });

  it('asks instead of overwriting when both devices changed', async () => {
    const server = fakeServer();
    const phone = device(server, withWeight(empty, '2026-01-01', 80));
    await phone.sync();
    const laptop = device(server, null);
    await laptop.sync();
    phone.state = withWeight(phone.state!, '2026-01-02', 79);
    laptop.state = withWeight(laptop.state!, '2026-01-03', 78);
    await phone.sync();
    expect(await laptop.sync()).toBe('conflict');
    expect(server.data()!.weightLogs.map((w) => w.date)).toEqual(['2026-01-01', '2026-01-02']);
  });

  it('asks when a device with its own data joins an account that has other data', async () => {
    const server = fakeServer();
    await device(server, withWeight(empty, '2026-01-01', 80)).sync();
    expect(await device(server, withWeight(empty, '2026-02-01', 90)).sync()).toBe('conflict');
  });

  it('takes the cloud data without asking on a device with nothing entered', async () => {
    const server = fakeServer();
    await device(server, withWeight(empty, '2026-01-01', 80)).sync();
    expect(await device(server, empty).sync()).toBe('pulled');
  });
});

describe('fingerprint', () => {
  it('survives the trip through the server', () => {
    const state = withWeight(empty, '2026-01-01', 80);
    expect(fingerprint(fromCloudData(JSON.parse(JSON.stringify(state)), null, 'other'))).toBe(fingerprint(state));
  });

  it('ignores what the app fills in by itself, and notices what the person enters', () => {
    const fixed = { ...empty, schedule: [{ date: '2026-01-04', dayId: 'd', fixed: true }] } as AppState;
    expect(fingerprint(fixed)).toBe(fingerprint(empty));
    expect(fingerprint(withWeight(empty, '2026-01-01', 80))).not.toBe(fingerprint(empty));
  });
});
