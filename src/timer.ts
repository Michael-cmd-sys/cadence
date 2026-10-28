import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { createMemo, createSignal } from "solid-js";

export type TimerStatus = "idle" | "running" | "paused";

export interface TimerSnapshot {
  status: TimerStatus;
  elapsed_secs: number;
  task_id?: number | null;
  task_name?: string | null;
}

export function formatElapsed(totalSecs: number): string {
  const h = Math.floor(totalSecs / 3600);
  const m = Math.floor((totalSecs % 3600) / 60);
  const s = totalSecs % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Shared timer store: Rust is the source of truth, events keep windows in sync. */
export function createTimerStore() {
  const [status, setStatus] = createSignal<TimerStatus>("idle");
  const [elapsed, setElapsed] = createSignal(0);
  const [taskName, setTaskName] = createSignal<string | null>(null);

  const apply = (snap: TimerSnapshot) => {
    setStatus(snap.status);
    setElapsed(snap.elapsed_secs);
    setTaskName(snap.task_name ?? null);
  };

  const refresh = async () => {
    try {
      apply(await invoke<TimerSnapshot>("timer_get_state"));
    } catch {
      /* backend not ready yet (browser preview) */
    }
  };

  /** Start (or resume) the timer; pass a task id to open a NEW session. */
  const start = async (taskId?: number) =>
    apply(await invoke<TimerSnapshot>("timer_start", { taskId: taskId ?? null }));
  const pause = async () =>
    apply(await invoke<TimerSnapshot>("timer_pause"));
  const stop = async () =>
    apply(await invoke<TimerSnapshot>("timer_stop"));
  const reset = async () =>
    apply(await invoke<TimerSnapshot>("timer_reset"));

  // Live updates from Rust (state changes + 4Hz tick while running).
  // Guarded so plain `vite dev` in a browser doesn't crash.
  if ("__TAURI_INTERNALS__" in window) {
    listen<TimerSnapshot>("timer://state", (e) => apply(e.payload)).catch(() => {});
    listen<TimerSnapshot>("timer://tick", (e) => apply(e.payload)).catch(() => {});
    refresh().catch(() => {});
  }

  const label = createMemo(() => formatElapsed(elapsed()));

  return { status, elapsed, taskName, label, refresh, start, pause, stop, reset };
}

export type TimerStore = ReturnType<typeof createTimerStore>;
