"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * The reader's streaming region, shared by every Where to Watch section and the Watch Guide.
 * Kept in this browser only (mcu-explorer:region). Until the reader picks one, the database's
 * default (India) is used, or the country an older Watch Guide plan saved.
 */
const KEY = "mcu-explorer:region";
const EVENT = "mcu-explorer:region";
let memory: string | null = null;

const read = (): string | null => {
  try {
    return window.localStorage.getItem(KEY) ?? memory;
  } catch {
    return memory;
  }
};
const subscribe = (fn: () => void) => {
  window.addEventListener(EVENT, fn);
  window.addEventListener("storage", fn);
  return () => {
    window.removeEventListener(EVENT, fn);
    window.removeEventListener("storage", fn);
  };
};

export function setRegion(code: string) {
  memory = code;
  try {
    window.localStorage.setItem(KEY, code);
  } catch {
    // Storage unavailable (private mode): kept for this visit.
  }
  window.dispatchEvent(new Event(EVENT));
}

/** [region, setRegion]. `fallback` applies until the reader chooses; the server renders it too. */
export function useRegion(fallback: string, valid?: string[]): [string, (code: string) => void] {
  const stored = useSyncExternalStore(subscribe, read, () => null);
  const region = stored && /^[A-Z]{2}$/.test(stored) && (!valid || valid.includes(stored)) ? stored : fallback;
  return [region, useCallback((c: string) => setRegion(c), [])];
}
