import { getCurrentWindow, LogicalSize } from "@tauri-apps/api/window";
import { createMemo, onCleanup, Show } from "solid-js";
import { createTimerStore } from "./timer";
import "./pill.css";

const FOCUS_LENGTH_SECS = 25 * 60;
const PILL_HEIGHT = 56;

// Floating pill — one surface, one job: glanceable time + one primary
// action (Apple HIG / Material M3 compact patterns). All styling is
// Tailwind utilities; pill.css only keeps the transparent Tauri shell.
//
// Fit-to-content: the window resizes itself to hug the pill element, so
// there is no invisible transparent frame to catch clicks or draw a
// compositor halo (the box you saw around the pill on Hyprland).
function Pill() {
  const timer = createTimerStore();

  // Ref callback: runs when the pill element mounts (Solid 2 has no
  // onMount export; a ref that observes once is the idiomatic equivalent).
  const attachBehaviors = (el: HTMLDivElement) => {
    // Fit-to-content: resize the window to hug the pill element, so there
    // is no invisible transparent frame to catch clicks or draw a
    // compositor halo. Re-runs whenever the pill width changes (e.g. the
    // end-session button mounting, time label widening past 1h).
    // Guarded so plain `vite dev` in a browser doesn't crash.
    if (!("__TAURI_INTERNALS__" in window)) return;
    const win = getCurrentWindow();
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.ceil(entry.contentRect.width) + 16; // #pill-root padding
        win
          .setSize(new LogicalSize(w, PILL_HEIGHT))
          .catch((e) => console.error("[pill] setSize failed:", e));
      }
    });
    ro.observe(el);
    onCleanup(() => ro.disconnect());

    // Click-through dead space: ignore cursor events everywhere except on
    // the pill itself, so transparent padding passes clicks to the window
    // below instead of swallowing them. Drag still works because
    // startDragging is initiated from the pill's own mousedown.
    win.setIgnoreCursorEvents(true).catch(() => {});
    const enable = () => win.setIgnoreCursorEvents(false).catch(() => {});
    const disable = () => win.setIgnoreCursorEvents(true).catch(() => {});
    el.addEventListener("mouseenter", enable);
    el.addEventListener("mouseleave", disable);
    onCleanup(() => {
      el.removeEventListener("mouseenter", enable);
      el.removeEventListener("mouseleave", disable);
    });
  };

  const state = createMemo(() => timer.status());
  const stateLabel = createMemo(() =>
    state() === "running" ? "Focus" : state() === "paused" ? "Paused" : "Ready",
  );
  const progress = createMemo(() =>
    Math.min(1, timer.elapsed() / FOCUS_LENGTH_SECS),
  );
  const primaryActionLabel = createMemo(() =>
    state() === "running" ? "Pause" : state() === "paused" ? "Resume" : "Start",
  );
  const dotColor = createMemo(() =>
    state() === "running"
      ? "bg-lime-600 dark:bg-lime-400"
      : state() === "paused"
        ? "bg-yellow-600 dark:bg-yellow-400"
        : "bg-zinc-400",
  );

  const primary = () => {
    if (state() === "running") void timer.pause();
    else void timer.start();
  };

  // Drag from anywhere on the pill except interactive controls.
  const beginDrag = (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    void getCurrentWindow().startDragging().catch(() => {});
  };

  return (
    <div
      ref={attachBehaviors}
      class="relative flex h-10 w-max cursor-grab items-center gap-2.5 overflow-hidden rounded-full border border-black/8 bg-white/92 py-0 pr-2 pl-3 text-zinc-900 shadow-[0_1px_2px_rgba(0,0,0,0.08),0_8px_24px_rgba(0,0,0,0.12)] antialiased active:cursor-grabbing dark:border-white/10 dark:bg-zinc-900/92 dark:text-zinc-50 dark:shadow-[0_1px_2px_rgba(0,0,0,0.3),0_8px_24px_rgba(0,0,0,0.45)]"
      onMouseDown={beginDrag}
      role="status"
      aria-live="off"
      aria-label={`Cadence timer, ${stateLabel()}, ${timer.label()}`}
    >
      <span
        class={`size-1.5 shrink-0 rounded-full transition-colors duration-200 ${dotColor()}`}
        aria-hidden="true"
      />

      <span class="flex min-w-0 items-baseline gap-1.5">
        <span class="text-sm leading-5 font-semibold whitespace-nowrap tabular-nums" aria-hidden="true">
          {timer.label()}
        </span>
        <Show when={!timer.taskName()}>
          <span class="text-xs leading-4 font-medium whitespace-nowrap text-zinc-900/60 dark:text-zinc-50/60">
            {stateLabel()}
          </span>
        </Show>
        <Show when={timer.taskName()}>
          <span
            class="max-w-[9rem] truncate text-xs leading-4 font-medium text-zinc-900/60 dark:text-zinc-50/60"
            title={timer.taskName() ?? undefined}
          >
            {timer.taskName()}
          </span>
        </Show>
      </span>

      <span class="h-5 w-px shrink-0 bg-black/10 dark:bg-white/12" aria-hidden="true" />

      <span class="ml-auto flex items-center gap-0.5">
        <button
          class="flex size-7 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-zinc-900/72 transition-colors duration-150 hover:bg-black/6 hover:text-zinc-900 active:bg-black/10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:text-zinc-50/80 dark:hover:bg-white/10 dark:hover:text-zinc-50 dark:active:bg-white/14"
          onClick={primary}
          title={primaryActionLabel()}
          aria-label={primaryActionLabel()}
        >
          <Show
            when={state() === "running"}
            fallback={
              <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor" aria-hidden="true">
                <path d="M4.8 2.9c0-.9.97-1.42 1.72-.94l6.5 4.2c.7.45.7 1.43 0 1.88l-6.5 4.2a1.1 1.1 0 0 1-1.72-.94V2.9z" />
              </svg>
            }
          >
            <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor" aria-hidden="true">
              <rect x="3.2" y="2.4" width="3.3" height="11.2" rx="1.1" />
              <rect x="9.5" y="2.4" width="3.3" height="11.2" rx="1.1" />
            </svg>
          </Show>
        </button>
        <Show when={state() !== "idle"}>
          <button
            class="flex size-7 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-zinc-900/72 transition-colors duration-150 hover:bg-black/6 hover:text-zinc-900 active:bg-black/10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:text-zinc-50/80 dark:hover:bg-white/10 dark:hover:text-zinc-50 dark:active:bg-white/14"
            onClick={() => void timer.stop()}
            title="End session"
            aria-label="End session"
          >
            <svg viewBox="0 0 16 16" width="11" height="11" fill="currentColor" aria-hidden="true">
              <rect x="3" y="3" width="10" height="10" rx="1.4" />
            </svg>
          </button>
        </Show>
      </span>

      <span
        class="absolute right-3.5 left-3.5 bottom-[5px] h-0.5 overflow-hidden rounded-full bg-black/8 dark:bg-white/10"
        aria-hidden="true"
      >
        <span
          class="pill-progress-fill block h-full rounded-full bg-lime-700 transition-[width] duration-300 dark:bg-lime-400"
          style={{ width: `${Math.round(progress() * 100)}%` }}
        />
      </span>
    </div>
  );
}

export default Pill;

