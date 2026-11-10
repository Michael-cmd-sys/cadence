import { Dynamic } from "@solidjs/web";
import { Show } from "solid-js";
import IconPause from "~icons/lucide/pause";
import IconPlay from "~icons/lucide/play";
import IconStop from "~icons/lucide/square";
import { createTimerStore, timerView } from "../timer";

export default function ActiveSession() {
  const timer = createTimerStore();
  const toggle = () => timer.status() === "running" ? void timer.pause() : void timer.start();

  return (
    <Show when={timer.status() !== "idle"}>
      <section
        class="mb-6 flex min-h-14 items-center gap-4 border-y border-line bg-raised/55 px-3 py-2"
        aria-label="Live time tracking"
      >
        <span class={`size-2 shrink-0 rounded-full ${timer.status() === "running" ? "breathe bg-accent" : "bg-accent/55"}`} aria-hidden="true" />
        <div class="min-w-0 flex-1">
          <p class="truncate text-[12.5px] font-medium text-ink">{timer.taskName() ?? "Your session"}</p>
          <p class="text-[12px] text-ink-3">
            {timerView[timer.status()].label} · {timer.status() === "running" ? "tracking live" : "ready to resume"}
          </p>
        </div>
        <output class="font-mono text-[21px] leading-none text-ink" aria-live="off">{timer.label()}</output>
        <button
          class="inline-flex h-9 items-center gap-1.5 rounded-md bg-accent px-3 text-[13px] font-semibold text-on-accent transition-colors hover:bg-accent-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          onClick={toggle}
          aria-label={timerView[timer.status()].primary}
        >
          <Dynamic component={timer.status() === "running" ? IconPause : IconPlay} width={12} height={12} fill="currentColor" />
          {timerView[timer.status()].primary}
        </button>
        <button
          class="flex size-9 items-center justify-center rounded-md text-ink-2 transition-colors hover:bg-white/6 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
          onClick={() => void timer.stop()}
          aria-label="End session"
          title="End session"
        >
          <IconStop width={12} height={12} fill="currentColor" />
        </button>
      </section>
    </Show>
  );
}
