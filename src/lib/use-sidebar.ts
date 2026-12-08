"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Whether the control sidebar on the Universe and Timeline pages is shown (wide screens). One
 * shared preference, remembered across pages and visits. Narrow screens use a drawer instead.
 */
const KEY = "mcu-explorer:sidebar";
const EVENT = "mcu-explorer:sidebar";
/** Fallback when storage is unavailable (private mode): remembered for this visit only. */
const memory = new Map<string, boolean>();

function read(key: string): boolean {
  try {
    const v = window.localStorage.getItem(key);
    return v === null ? (memory.get(key) ?? true) : v !== "closed";
  } catch {
    return memory.get(key) ?? true;
  }
}

function subscribe(fn: () => void) {
  window.addEventListener(EVENT, fn);
  window.addEventListener("storage", fn);
  return () => {
    window.removeEventListener(EVENT, fn);
    window.removeEventListener("storage", fn);
  };
}

/** `key` separates pages that keep their own preference (the Watch Guide); the map pages share the default. */
export function useSidebar(key = KEY) {
  const open = useSyncExternalStore(subscribe, () => read(key), () => true);
  const setOpen = useCallback((next: boolean) => {
    memory.set(key, next);
    try {
      window.localStorage.setItem(key, next ? "open" : "closed");
    } catch {
      // Storage unavailable: `memory` keeps the choice for this visit.
    }
    window.dispatchEvent(new Event(EVENT));
  }, [key]);
  return [open, setOpen] as const;
}
