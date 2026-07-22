/**
 * Safe localStorage helpers.
 *
 * Every read is defensive: missing keys, corrupted JSON, unavailable storage
 * (private mode / quota) and shape mismatches all fall back to the provided
 * default instead of throwing. This keeps the app from ever crashing on bad
 * persisted data, satisfying the "recover without breaking" requirement.
 */

const PREFIX = "nineportals:";

function available(): Storage | null {
  try {
    const s = window.localStorage;
    const probe = `${PREFIX}__probe`;
    s.setItem(probe, "1");
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

const store = typeof window !== "undefined" ? available() : null;

export function loadJSON<T>(key: string, fallback: T, validate?: (value: unknown) => value is T): T {
  if (!store) return fallback;
  try {
    const raw = store.getItem(PREFIX + key);
    if (raw == null) return fallback;
    const parsed = JSON.parse(raw) as unknown;
    if (validate && !validate(parsed)) return fallback;
    return parsed as T;
  } catch {
    // Corrupted value — remove it so we start clean next time.
    try {
      store.removeItem(PREFIX + key);
    } catch {
      /* ignore */
    }
    return fallback;
  }
}

export function saveJSON(key: string, value: unknown): boolean {
  if (!store) return false;
  try {
    store.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeKey(key: string): void {
  if (!store) return;
  try {
    store.removeItem(PREFIX + key);
  } catch {
    /* ignore */
  }
}

export function storageAvailable(): boolean {
  return store != null;
}
