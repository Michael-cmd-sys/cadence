import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { createMemo, createSignal, onCleanup } from "solid-js";

export type TimerStatus = "idle" | "running" | "paused";

export const timerView = {
  idle: { label: "Ready", primary: "Start", icon: "play" },
  running: { label: "Focus", primary: "Pause", icon: "pause" },
  paused: { label: "Paused", primary: "Resume", icon: "play" },
} as const satisfies Record<
  TimerStatus,
  { label: string; primary: string; icon: "play" | "pause" }
>;

export interface TimerSnapshot {
  status: TimerStatus;
  elapsed_secs: number;
  task_id?: number | null;
  task_name?: string | null;
  break_due: boolean;
}

let sessionEventsStarted = false;

export function formatElapsed(totalSecs: number): string {
  const h = Math.floor(totalSecs / 3600);
  const m = Math.floor((totalSecs % 3600) / 60);
  const s = totalSecs % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function humanDuration(totalSecs: number): string {
  const m = Math.round(totalSecs / 60);
  const h = Math.floor(m / 60);
  if (m < 1) return "0m";
  return h > 0 ? `${h}h ${m % 60}m` : `${m}m`;
}

/** Shared timer store: Rust is the source of truth, events keep windows in sync. */
export function createTimerStore() {
  const [status, setStatus] = createSignal<TimerStatus>("idle");
  const [elapsed, setElapsed] = createSignal(0);
  const [taskId, setTaskId] = createSignal<number | null>(null);
  const [taskName, setTaskName] = createSignal<string | null>(null);
  const [breakDue, setBreakDue] = createSignal(false);
  const unlisten: Array<() => void> = [];
  let disposed = false;

  const apply = (snap: TimerSnapshot) => {
    setStatus(snap.status);
    setElapsed(snap.elapsed_secs);
    setTaskId(snap.task_id ?? null);
    setTaskName(snap.task_name ?? null);
    setBreakDue(snap.break_due);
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
  const deferBreak = async () =>
    apply(await invoke<TimerSnapshot>("timer_defer_break"));
  const takeBreak = async () =>
    apply(await invoke<TimerSnapshot>("timer_take_break"));

  // Live state changes and once-per-second ticks from Rust.
  // Guarded so plain `vite dev` in a browser doesn't crash.
  if ("__TAURI_INTERNALS__" in window) {
    for (const eventName of ["timer://state", "timer://tick"] as const) {
      void listen<TimerSnapshot>(eventName, (e) => apply(e.payload))
        .then((stop) => {
          if (disposed) stop();
          else unlisten.push(stop);
        })
        .catch(() => {});
    }
    if (!sessionEventsStarted) {
      sessionEventsStarted = true;
      listen("sessions://changed", () => window.dispatchEvent(new Event("cadence:sessions-changed"))).catch(() => {});
    }
    refresh().catch(() => {});
  }

  onCleanup(() => {
    disposed = true;
    for (const stop of unlisten) stop();
  });

  const label = createMemo(() => formatElapsed(elapsed()));

  return { status, elapsed, taskId, taskName, breakDue, label, refresh, start, pause, stop, deferBreak, takeBreak };
}

export type TimerStore = ReturnType<typeof createTimerStore>;
