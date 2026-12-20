/**
 * The app's data lives in IndexedDB, not localStorage. localStorage holds only about 5 MB per site (iOS Safari counts two bytes per character, so
 * roughly 2.5 million characters), and the data - above all the progress photos - was getting close to it: once a write no longer fit, every
 * new meal failed to save and was gone after leaving the app. IndexedDB's allowance is hundreds of times larger. The writes are queued so they
 * always land in the order they were made.
 */

const DB_NAME = 'macrolift-state';
const STORE = 'appState';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB unavailable'));
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => {
      const db = request.result;
      // Let the browser drop the connection (an upgrade elsewhere, a forced close) and open a fresh one next time.
      db.onversionchange = () => db.close();
      db.onclose = () => {
        dbPromise = null;
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
    request.onblocked = () => reject(new Error('IndexedDB blocked'));
  }).catch((error) => {
    dbPromise = null;
    throw error;
  });
  return dbPromise;
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = work(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

let writes: Promise<unknown> = Promise.resolve();

/** Runs a write after the ones before it, so a slow earlier save can never land on top of a newer one. */
function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const next = writes.then(job, job);
  writes = next.catch(() => undefined);
  return next;
}

export function isAppStateDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

export async function readAppStateRecord(userId: string): Promise<unknown | undefined> {
  return run<unknown>('readonly', (s) => s.get(userId));
}

export function writeAppStateRecord(userId: string, value: unknown): Promise<void> {
  return enqueue(async () => {
    await run('readwrite', (s) => s.put(value, userId));
  });
}

export function deleteAppStateRecord(userId: string): Promise<void> {
  return enqueue(async () => {
    await run('readwrite', (s) => s.delete(userId));
  });
}
