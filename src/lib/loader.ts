"use client";

import { useSyncExternalStore } from "react";

/**
 * Initial-load progress, shared by the loading screen and the parts of the app that do the work.
 * Every entry is a real task the app reports finishing; the loading screen never invents progress.
 * A task is registered when the page knows it will happen (the Universe page registers its graph
 * work as it mounts) and is then marked done, failed, or skipped (not needed on this visit).
 */
export type TaskState = "pending" | "done" | "failed" | "skipped";
export type Stage = "init" | "data" | "graph" | "final";
export interface LoaderTask {
  id: string;
  label: string;
  stage: Stage;
  state: TaskState;
  /** Required tasks must finish before the site opens; optional ones never block it. */
  required: boolean;
  /** What actually happened, e.g. "141 projects". */
  detail?: string;
  at?: number;
}

export const STAGE_LABEL: Record<Stage, string> = {
  init: "Initializing multiverse database",
  data: "Loading the database",
  graph: "Preparing the multiverse map",
  final: "Finalizing",
};

type State = { tasks: LoaderTask[]; error: string | null };
let state: State = { tasks: [], error: null };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());
const set = (next: State) => {
  state = next;
  emit();
};

export const loader = {
  register(id: string, label: string, stage: Stage, required = true) {
    if (state.tasks.some((t) => t.id === id)) return;
    set({ ...state, tasks: [...state.tasks, { id, label, stage, state: "pending", required }] });
  },
  done(id: string, detail?: string) {
    update(id, { state: "done", detail, at: performance.now() });
  },
  skip(id: string, detail?: string) {
    update(id, { state: "skipped", detail, at: performance.now() });
  },
  fail(id: string, message: string) {
    update(id, { state: "failed", detail: message, at: performance.now() });
    set({ ...state, error: message });
  },
  get: () => state,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};

function update(id: string, patch: Partial<LoaderTask>) {
  const tasks = state.tasks.map((t) => (t.id === id && t.state === "pending" ? { ...t, ...patch } : t));
  if (tasks.some((t, i) => t !== state.tasks[i])) set({ ...state, tasks });
}

/**
 * Work a page is known to need, registered by the loading screen as soon as it starts, so the page
 * body (which streams in after the layout) cannot be "complete" before its own tasks exist. The page
 * marks each one done as it happens.
 */
export const PAGE_TASKS: Record<string, [id: string, label: string, stage: Stage][]> = {
  "/": [
    ["universes", "Loading universe records", "data"],
    ["projects", "Loading project records", "data"],
    ["characters", "Loading character database", "data"],
    ["clusters", "Mapping universe clusters", "graph"],
    ["relationships", "Calculating relationships", "graph"],
    ["renderer", "Preparing graph visualization", "graph"],
    ["thumbs", "Loading essential poster thumbnails", "graph"],
    ["interface", "Preparing interface", "final"],
  ],
};

const EMPTY: State = { tasks: [], error: null };
export const useLoader = () => useSyncExternalStore(loader.subscribe, loader.get, () => EMPTY);

/** Required tasks finished (done or not needed), and the share of all required work complete. */
export function progressOf(tasks: LoaderTask[]) {
  const required = tasks.filter((t) => t.required && t.state !== "skipped");
  const finished = required.filter((t) => t.state === "done").length;
  return { finished, total: required.length, complete: required.length > 0 && finished === required.length };
}
