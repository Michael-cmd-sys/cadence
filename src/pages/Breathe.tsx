import { Show, createEffect, createMemo, createSignal, onCleanup } from "solid-js";
import IconArrowLeft from "~icons/lucide/arrow-left";
import { paths } from "../paths";

type BreathPhase = "idle" | "inhale" | "exhale" | "done";

const TOTAL_MS = 60_000;
const CYCLE_MS = 10_000;
const INHALE_MS = 4_000;

const view = {
  idle: { cue: "Ready when you are.", orb: "scale-[0.62]", dur: "700ms", tone: false },
  inhale: { cue: "Breathe in", orb: "scale-100", dur: "4000ms", tone: true },
  exhale: { cue: "Let it out", orb: "scale-[0.62]", dur: "6000ms", tone: true },
  done: { cue: "That’s enough. Carry on at your pace.", orb: "scale-100", dur: "700ms", tone: false },
} as const satisfies Record<BreathPhase, { cue: string; orb: string; dur: string; tone: boolean }>;

const quietButton =
  "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-[12px] font-medium text-ink-2 transition-colors hover:bg-white/6 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dim";
const primaryButton =
  "inline-flex h-9 items-center justify-center rounded-md bg-accent px-4 text-[12px] font-semibold text-on-accent transition-colors hover:bg-accent-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dim";

export default function Breathe() {
  const [elapsedMs, setElapsedMs] = createSignal(0);
  const [running, setRunning] = createSignal(false);
  let interval: ReturnType<typeof setInterval> | undefined;
  onCleanup(() => clearInterval(interval));

  const begin = () => {
    clearInterval(interval);
    setElapsedMs(0);
    setRunning(true);
    interval = setInterval(() => setElapsedMs((elapsed) => elapsed + 100), 100);
  };

  const endEarly = () => {
    clearInterval(interval);
    setRunning(false);
    setElapsedMs(0);
  };

  const phase = createMemo<BreathPhase>(() => {
    if (!running()) return "idle";
    const elapsed = elapsedMs();
    if (elapsed >= TOTAL_MS) return "done";
    return elapsed % CYCLE_MS < INHALE_MS ? "inhale" : "exhale";
  });

  createEffect(
    () => phase(),
    (currentPhase) => {
      if (currentPhase === "done") clearInterval(interval);
    },
  );

  const remaining = createMemo(() => Math.max(0, Math.ceil((TOTAL_MS - elapsedMs()) / 1000)));
  const breath = createMemo(() => Math.min(6, Math.floor(elapsedMs() / CYCLE_MS) + 1));

  return (
    <section class="mx-auto max-w-5xl">
      <header>
        <a href={paths.activities} class="inline-flex items-center gap-1.5 text-[11.5px] text-ink-3 transition-colors hover:text-ink-2">
          <IconArrowLeft width={13} height={13} />
          Activities
        </a>
        <p class="mt-6 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3">A small pause</p>
        <h1 class="mt-1 text-[25px] font-semibold tracking-[-0.025em] text-ink">Take a minute.</h1>
        <p class="mt-1.5 max-w-[54ch] text-[12.5px] leading-relaxed text-ink-2">
          Six slow breaths. Follow the circle; there is nothing to get right.
        </p>
      </header>

      <div class="mt-8 grid min-h-[min(62vh,540px)] items-center gap-4 border-y border-line py-5 md:grid-cols-[minmax(0,1fr)_200px] md:gap-5">
        <div class="flex items-center justify-center py-5">
          <div
            class={`breath-orb size-[clamp(180px,29vw,320px)] rounded-full border bg-raised transition-[transform,box-shadow,border-color] ease-in-out ${
              view[phase()].tone
                ? "border-accent-dim shadow-[0_0_64px_rgb(214_141_46/0.12)]"
                : "border-line"
            } ${view[phase()].orb}`}
            style={{ "transition-duration": view[phase()].dur }}
            aria-hidden="true"
          />
        </div>

        <div class="flex flex-col items-start">
          <p class="text-[19px] font-medium tracking-[-0.015em] text-ink" aria-live="polite">
            {view[phase()].cue}
          </p>
          <Show when={phase() === "inhale" || phase() === "exhale"}>
            <p class="mt-2 font-mono text-[12px] text-ink-3">
              {breath()} of 6 <span class="px-1 text-line-strong">·</span> {remaining()}s left
            </p>
          </Show>
          <div class="mt-5 flex flex-wrap items-center gap-2">
            <Show when={phase() === "idle" || phase() === "done"} fallback={
              <button class={quietButton} onClick={endEarly}>Finish early</button>
            }>
              <button class={primaryButton} onClick={begin}>
                {phase() === "done" ? "Take another minute" : "Begin"}
              </button>
            </Show>
            <Show when={phase() === "idle" || phase() === "done"}>
              <a href={paths.activities} class={quietButton}>That’s enough for now</a>
            </Show>
          </div>
          <p class="mt-5 max-w-[32ch] text-[11px] leading-relaxed text-ink-3">
            A brief breathing pause can help you feel more settled. Stop whenever you like.
          </p>
        </div>
      </div>
    </section>
  );
}
