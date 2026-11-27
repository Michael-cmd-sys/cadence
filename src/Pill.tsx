import { currentMonitor, getCurrentWindow, LogicalSize } from "@tauri-apps/api/window";
import { PhysicalPosition } from "@tauri-apps/api/dpi";
import { listen } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { Dynamic } from "@solidjs/web";
import IconPause from "~icons/lucide/pause";
import IconPlay from "~icons/lucide/play";
import IconStop from "~icons/lucide/square";
import {
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  Show,
} from "solid-js";
import { createTimerStore, timerView, type TimerStatus } from "./timer";
import "./pill.css";

/* Dynamic island: click-through capsule idle, opens on hover or whenever
   the timer state changes; closes when the cursor leaves. */

const PILL_HEIGHT = 56;
const LEAVE_LAG_MS = 140;
const ATTENTION_MS = 2200;
const EASE = "ease-[cubic-bezier(0.32,0.72,0,1)]";

const dotFor = {
  idle: "bg-ink-3",
  running: "bg-accent",
  paused: "bg-accent/55",
} as const satisfies Record<keyof typeof timerView, string>;

const iconFor = { play: IconPlay, pause: IconPause } as const;

const inApp = () => "__TAURI_INTERNALS__" in window;

export default function Pill() {
  const timer = createTimerStore();
  const [hover, setHover] = createSignal(false);
  const [attn, setAttn] = createSignal(false);
  let leaveTimer: ReturnType<typeof setTimeout> | undefined;
  let attnTimer: ReturnType<typeof setTimeout> | undefined;
  let resizeObserver: ResizeObserver | undefined;
  let disposed = false;
  const unlisten: Array<() => void> = [];
  const clearPending = () => {
    clearTimeout(leaveTimer);
    clearTimeout(attnTimer);
  };
  onCleanup(() => {
    disposed = true;
    clearPending();
    resizeObserver?.disconnect();
    for (const stop of unlisten) stop();
  });
  const rememberListener = (stop: () => void) => {
    if (disposed) stop();
    else unlisten.push(stop);
  };

  const expanded = createMemo(() => hover() || attn() || timer.breakDue());

  const pulse = () => {
    clearTimeout(attnTimer);
    setAttn(true);
    attnTimer = setTimeout(() => setAttn(false), ATTENTION_MS);
  };

  let prevStatus: TimerStatus | undefined;
  createEffect(
    () => timer.status(),
    (status) => {
      if (prevStatus !== undefined && prevStatus !== status) pulse();
      prevStatus = status;
    },
  );

  const setClickThrough = (ignored: boolean) => {
    if (!inApp()) return;
    void getCurrentWindow().setIgnoreCursorEvents(ignored).catch(() => {});
  };
  createEffect(
    () => ({ due: timer.breakDue(), hovering: hover() }),
    ({ due, hovering }) => {
      if (due) {
        clearTimeout(leaveTimer);
        setClickThrough(false);
      } else {
        setClickThrough(!hovering);
      }
    },
  );
  const applyHover = (on: boolean) => {
    clearTimeout(leaveTimer);
    if (on) setClickThrough(false);
    else leaveTimer = setTimeout(() => setHover(false), LEAVE_LAG_MS);
    if (on) setHover(true);
  };

  const attachBehaviors = (el: HTMLDivElement) => {
    if (inApp()) {
      const win = getCurrentWindow();
      let lastWidth = 0;
      resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const w = Math.ceil(entry.contentRect.width) + 16; // #pill-root padding
          if (w === lastWidth) continue;
          lastWidth = w;
          void (async () => {
            await win.setSize(new LogicalSize(w, PILL_HEIGHT));
            const monitor = await currentMonitor();
            const position = await win.outerPosition();
            if (!monitor) return;
            const x = monitor.position.x + Math.round((monitor.size.width - w * monitor.scaleFactor) / 2);
            await win.setPosition(new PhysicalPosition(x, position.y));
          })().catch((e) => console.error("[pill] resize failed:", e));
        }
      });
      resizeObserver.observe(el);

      win.setIgnoreCursorEvents(true).catch(() => {});
      void listen<boolean>("pill://hover", (e) => applyHover(e.payload))
        .then(rememberListener)
        .catch(() => {});
      void listen("break://due", pulse)
        .then(rememberListener)
        .catch(() => {});
    }
    el.addEventListener("mouseenter", () => applyHover(true));
    el.addEventListener("mouseleave", () => {
      setClickThrough(true);
      applyHover(false);
    });
  };

  const view = createMemo(() => timerView[timer.status()]);
  const primary = () => {
    if (timer.status() === "running") void timer.pause();
    else if (timer.status() === "paused") void timer.start();
  };

  const openCadence = () => void invoke("pill_open_main");

  const beginDrag = (e: MouseEvent) => {
    if (!inApp()) return;
    if ((e.target as HTMLElement).closest("button")) return;
    void getCurrentWindow().startDragging().catch(() => {});
  };

  const pillBtn =
    "flex size-7 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-ink-3 transition-colors duration-150 hover:bg-white/8 hover:text-ink active:bg-white/14 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent-dim";

  const revealBase = `${EASE} transition-[max-width,opacity] duration-300 overflow-hidden motion-reduce:transition-none`;

  return (
    <div
      ref={attachBehaviors}
      class="relative flex h-10 w-max cursor-grab items-center gap-2.5 overflow-hidden rounded-full border border-white/10 bg-raised/94 py-0 pr-2 pl-3 text-ink shadow-[0_1px_2px_rgba(0,0,0,0.4),0_8px_24px_rgba(0,0,0,0.5)] antialiased active:cursor-grabbing"
      onMouseDown={beginDrag}
      role={timer.breakDue() ? "group" : "status"}
      aria-live="off"
      aria-label={timer.breakDue() ? "Break reminder" : `Cadence timer, ${view().label}, ${timer.label()}`}
    >
      <span
        class={`size-1.5 shrink-0 rounded-full transition-colors duration-200 ${dotFor[timer.status()]} ${
          timer.status() === "running" ? "breathe" : ""
        }`}
        aria-hidden="true"
      />

      <span class="flex min-w-0 shrink-0 items-baseline gap-1.5">
        <span class="font-mono text-[13.5px] leading-5 font-medium whitespace-nowrap" aria-hidden="true">
          {timer.label()}
        </span>
      </span>

      <Show when={timer.breakDue()} fallback={
        <>
          <span
            class={`flex min-w-0 shrink-0 items-baseline gap-1.5 ${revealBase} ${expanded() ? "opacity-100 max-w-48" : "opacity-0 max-w-0"}`}
            aria-hidden={expanded() ? "false" : "true"}
          >
            <button class="max-w-44 truncate rounded px-1 text-left text-xs leading-5 font-medium text-ink-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent" onClick={openCadence} title={`Open Cadence · ${timer.taskName() ?? "No task selected"}`} tabindex={expanded() ? 0 : -1}>
              {timer.taskName() ?? "Choose a task in Cadence"}
            </button>
          </span>
          <span class={`flex items-center ${revealBase} ${expanded() ? "opacity-100 max-w-24" : "opacity-0 max-w-0"}`} aria-hidden={expanded() ? "false" : "true"}>
            <span class="mr-1.5 h-5 w-px bg-white/12" aria-hidden="true" />
            <Show when={timer.status() !== "idle"}>
              <button class={pillBtn} onClick={primary} title={view().primary} aria-label={view().primary} tabindex={expanded() ? 0 : -1}>
                <Dynamic component={iconFor[view().icon]} width={14} height={14} class="fill-current" />
              </button>
            </Show>
            <Show when={timer.status() !== "idle"}>
              <button class={pillBtn} onClick={() => void timer.stop()} title="End session" aria-label="End session" tabindex={expanded() ? 0 : -1}>
                <IconStop width={12} height={12} class="fill-current" />
              </button>
            </Show>
          </span>
        </>
      }>
        <span class="h-5 w-px shrink-0 bg-white/12" aria-hidden="true" />
        <span class="shrink-0 text-[11.5px] font-medium text-ink-2">A short pause?</span>
        <button
          class="h-7 shrink-0 rounded-full bg-accent px-2.5 text-[10.5px] font-semibold text-on-accent transition-colors hover:bg-accent-strong focus-visible:outline-2 focus-visible:outline-accent-dim"
          onClick={() => void timer.takeBreak().catch(() => {})}
        >
          Breathe
        </button>
        <button
          class="h-7 shrink-0 rounded-full px-2 text-[10.5px] font-medium text-ink-3 transition-colors hover:bg-white/8 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent-dim"
          onClick={() => void timer.deferBreak().catch(() => {})}
        >
          Later · 30m
        </button>
        <button
          class={pillBtn}
          onClick={() => void timer.stop()}
          title="End session"
          aria-label="End session"
        >
          <IconStop width={12} height={12} class="fill-current" />
        </button>
      </Show>

    </div>
  );
}
