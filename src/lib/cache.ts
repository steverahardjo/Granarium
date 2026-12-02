const DB_NAME = "granarium-cache";
const DB_VERSION = 1;
const STORE_NAME = "responses";

const DEBUG = true;
const TAG = "[granarium-cache]";

function dbg(...args: any[]) {
  if (DEBUG) console.log(TAG, ...args);
}

interface CacheRecord {
  key: string;
  data: unknown;
  expiresAt: number;
  cachedAt?: number;
}

export type { CacheRecord };

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

let dbPromise: Promise<IDBDatabase> | null = null;
function getDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        dbg("upgrade: creating object store", STORE_NAME);
        db.createObjectStore(STORE_NAME, { keyPath: "key" });
      }
    };
    req.onsuccess = () => { dbg("DB opened:", DB_NAME); resolve(req.result); };
    req.onerror = () => { dbg("DB open error:", req.error); reject(req.error); };
    req.onblocked = () => { dbg("DB blocked"); reject(new Error("IndexedDB blocked")); };
  });
  return dbPromise;
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const db = await getDB();
  const record = await reqToPromise<CacheRecord | undefined>(
    db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(key),
  );

  if (!record) { dbg("MISS", key); return null; }
  if (Date.now() > record.expiresAt) {
    dbg("EXPIRED → delete", key);
    db.transaction(STORE_NAME, "readwrite").objectStore(STORE_NAME).delete(key);
    return null;
  }
  const expiresIn = ((record.expiresAt - Date.now()) / 1000).toFixed(1);
  dbg("HIT ", key, `(expires in ${expiresIn}s)`);
  return record.data as T;
}

export interface StaleResult<T> {
  data: T;
  stale: boolean;
  cachedAt?: number;
}

export async function cacheGetStale<T>(key: string): Promise<StaleResult<T> | null> {
  const db = await getDB();
  const record = await reqToPromise<CacheRecord | undefined>(
    db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(key),
  );

  if (!record) { dbg("MISS", key); return null; }
  if (Date.now() > record.expiresAt) {
    const expiresIn = ((Date.now() - record.expiresAt) / 1000).toFixed(1);
    dbg("STALE", key, `(expired ${expiresIn}s ago)`);
    return { data: record.data as T, stale: true, cachedAt: record.cachedAt };
  }
  const expiresIn = ((record.expiresAt - Date.now()) / 1000).toFixed(1);
  dbg("HIT ", key, `(expires in ${expiresIn}s)`);
  return { data: record.data as T, stale: false, cachedAt: record.cachedAt };
}

export async function cacheSet<T>(key: string, data: T, ttlMs: number): Promise<void> {
  const db = await getDB();
  const record: CacheRecord = {
    key,
    data,
    expiresAt: Date.now() + ttlMs,
    cachedAt: Date.now(),
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    store.put(record);
  });
  dbg("SET ", key, `(ttl: ${(ttlMs / 1000).toFixed(0)}s)`);
}

export async function cacheDelete(key: string): Promise<void> {
  const db = await getDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.objectStore(STORE_NAME).delete(key);
  });
  dbg("DELETE", key);
}

/**
 * Read every record, including expired ones, without mutating the store.
 *
 * Used by the repo index: it needs the repos this browser has *seen*, not only
 * the ones still inside their TTL, and must never trigger an eviction pass.
 */
export async function cacheListRecords(): Promise<CacheRecord[]> {
  const db = await getDB();
  const records = await new Promise<CacheRecord[]>((resolve, reject) => {
    const req = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve(req.result as CacheRecord[]);
    req.onerror = () => reject(req.error);
  });
  dbg("LIST", `${records.length} records`);
  return records;
}

export async function cacheClear(): Promise<void> {
  const db = await getDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.objectStore(STORE_NAME).clear();
  });
  dbg("CLEAR all entries");
}

const STALE_GRACE_MS = 24 * 60 * 60 * 1000;

export async function evictExpired(): Promise<number> {
  const db = await getDB();
  const now = Date.now();
  const all = await new Promise<CacheRecord[]>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

  const expired = all.filter((r) => now > r.expiresAt + STALE_GRACE_MS);
  if (expired.length === 0) return 0;

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    for (const r of expired) store.delete(r.key);
  });

  dbg("EVICT", `${expired.length} expired entries removed`);
  return expired.length;
}

export function setAuthFlag(authenticated: boolean): void {
  sessionStorage.setItem("granarium_authed", authenticated ? "1" : "0");
  dbg("AUTH", authenticated ? "authenticated" : "unauthenticated");
}

export function isAuthenticated(): boolean {
  return sessionStorage.getItem("granarium_authed") === "1";
}

const RATE_LIMIT_KEY = "__rate_limit__";

export async function getRateLimit(): Promise<{
  remaining: number;
  reset: number;
  limit: number;
} | null> {
  return cacheGet(RATE_LIMIT_KEY);
}

export async function setRateLimit(info: {
  remaining: number;
  reset: number;
  limit: number;
}): Promise<void> {
  await cacheSet(RATE_LIMIT_KEY, info, 2 * 60 * 60 * 1000);
}

if (typeof document !== "undefined") {
  evictExpired().catch(() => {});
  setInterval(() => evictExpired().catch(() => {}), 5 * 60 * 1000);
}
