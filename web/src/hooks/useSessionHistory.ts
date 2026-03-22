import { useCallback, useSyncExternalStore } from "react";
import type { HistoryEntry } from "../lib/types";

const KEY = "pitchflux-history";
const MAX = 5;

// simple external-store so every component using the hook re-renders on writes
let listeners: Array<() => void> = [];
function subscribe(cb: () => void) {
  listeners.push(cb);
  return () => {
    listeners = listeners.filter((l) => l !== cb);
  };
}
function emit() {
  listeners.forEach((l) => l());
}

function read(): HistoryEntry[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
}

function write(entries: HistoryEntry[]) {
  localStorage.setItem(KEY, JSON.stringify(entries));
  emit();
}

let snapshot = read();

function getSnapshot() {
  const fresh = read();
  if (JSON.stringify(fresh) !== JSON.stringify(snapshot)) {
    snapshot = fresh;
  }
  return snapshot;
}

export function useSessionHistory() {
  const entries = useSyncExternalStore(subscribe, getSnapshot);

  const addEntry = useCallback((entry: HistoryEntry) => {
    const current = read();
    const next = [entry, ...current.filter((e) => e.jobId !== entry.jobId)].slice(0, MAX);
    write(next);
  }, []);

  const clearHistory = useCallback(() => {
    write([]);
  }, []);

  return { entries, addEntry, clearHistory };
}
