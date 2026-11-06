import { getCurrentWindow, LogicalSize } from "@tauri-apps/api/window";
import { Dynamic } from "@solidjs/web";
import IconPause from "~icons/lucide/pause";
import IconPlay from "~icons/lucide/play";
import IconStop from "~icons/lucide/square";
import { createMemo, onCleanup, Show } from "solid-js";
import { createTimerStore, timerView } from "./timer";
import "./pill.css";

const FOCUS_LENGTH_SECS = 25 * 60;
const PILL_HEIGHT = 56;

const dotFor = {
  idle: "bg-ink-3",
  running: "bg-accent",
  paused: "bg-accent/55",
} as const satisfies Record<keyof typeof timerView, string>;

const iconFor = { play: IconPlay, pause: IconPause } as const;

export default function Pill() {
  const timer = createTimerStore();

  const attachBehaviors = (el: HTMLDivElement) => {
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

  const view = createMemo(() => timerView[timer.status()]);
  const progress = createMemo(() =>
    Math.min(1, timer.elapsed() / FOCUS_LENGTH_SECS),
  );

  const primary = () => {
    if (timer.status() === "running") void timer.pause();
    else void timer.start();
  };

  const beginDrag = (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    void getCurrentWindow().startDragging().catch(() => {});
  };

  const pillBtn =
    "flex size-7 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-ink-3 transition-colors duration-150 hover:bg-white/8 hover:text-ink active:bg-white/14 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent-dim";

  return (
    <div
      ref={attachBehaviors}
      class="relative flex h-10 w-max cursor-grab items-center gap-2.5 overflow-hidden rounded-full border border-white/10 bg-raised/94 py-0 pr-2 pl-3 text-ink shadow-[0_1px_2px_rgba(0,0,0,0.4),0_8px_24px_rgba(0,0,0,0.5)] antialiased active:cursor-grabbing"
      onMouseDown={beginDrag}
      role="status"
      aria-live="off"
      aria-label={`Cadence timer, ${view().label}, ${timer.label()}`}
    >
      <span
        class={`size-1.5 shrink-0 rounded-full transition-colors duration-200 ${dotFor[timer.status()]} ${
          timer.status() === "running" ? "breathe" : ""
        }`}
        aria-hidden="true"
      />

      <span class="flex min-w-0 items-baseline gap-1.5">
        <span class="font-mono text-[13.5px] leading-5 font-medium whitespace-nowrap" aria-hidden="true">
          {timer.label()}
        </span>
        <Show when={!timer.taskName()}>
          <span class="text-xs leading-4 font-medium whitespace-nowrap text-ink-2">
            {view().label}
          </span>
        </Show>
        <Show when={timer.taskName()}>
          <span
            class="max-w-36 truncate text-xs leading-4 font-medium text-ink-2"
            title={timer.taskName() ?? undefined}
          >
            {timer.taskName()}
          </span>
        </Show>
      </span>

      <span class="h-5 w-px shrink-0 bg-white/12" aria-hidden="true" />

      <span class="ml-auto flex items-center gap-0.5">
        <button
          class={pillBtn}
          onClick={primary}
          title={view().primary}
          aria-label={view().primary}
        >
          <Dynamic
            component={iconFor[view().icon]}
            width={14}
            height={14}
            class="fill-current"
          />
        </button>
        <Show when={timer.status() !== "idle"}>
          <button
            class={pillBtn}
            onClick={() => void timer.stop()}
            title="End session"
            aria-label="End session"
          >
            <IconStop width={12} height={12} class="fill-current" />
          </button>
        </Show>
      </span>

      <span
        class="absolute right-3.5 left-3.5 bottom-1.25 h-0.5 overflow-hidden rounded-full bg-white/10"
        aria-hidden="true"
      >
        <span
          class="block h-full rounded-full bg-accent transition-[width] duration-300 motion-reduce:transition-none"
          style={{ width: `${Math.round(progress() * 100)}%` }}
        />
      </span>
    </div>
  );
}
