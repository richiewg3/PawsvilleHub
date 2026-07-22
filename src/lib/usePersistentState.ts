import { useCallback, useEffect, useRef, useState } from "react";
import { loadJSON, saveJSON } from "./storage";

/**
 * useState variant that mirrors its value into localStorage under a namespaced
 * key. Reads are validated/guarded by storage helpers, so corrupted data falls
 * back to `initial` rather than throwing.
 */
export function usePersistentState<T>(
  key: string,
  initial: T,
  validate?: (value: unknown) => value is T,
): [T, (value: T | ((prev: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => loadJSON(key, initial, validate));
  const keyRef = useRef(key);
  keyRef.current = key;

  useEffect(() => {
    saveJSON(keyRef.current, value);
  }, [value]);

  const set = useCallback((next: T | ((prev: T) => T)) => {
    setValue(next);
  }, []);

  return [value, set];
}
