import { Show, createEffect, createMemo, createSignal, onCleanup } from "solid-js";
import IconArrowLeft from "~icons/lucide/arrow-left";
import { paths } from "../paths";

type BreathPhase = "idle" | "inhale" | "exhale" | "done";

const TOTAL_MS = 60_000;
const CYCLE_MS = 10_000;
const INHALE_MS = 4_000;
const ARC_LENGTH = 2 * Math.PI * 136;

const view = {
  idle: { cue: "Ready when you are.", scale: "scale-[0.92]", duration: "700ms", tone: false },
  inhale: { cue: "Breathe in", scale: "scale-100", duration: "4000ms", tone: true },
  exhale: { cue: "Breathe out", scale: "scale-[0.9]", duration: "6000ms", tone: true },
  done: { cue: "That’s enough. Carry on at your pace.", scale: "scale-100", duration: "700ms", tone: false },
} as const satisfies Record<BreathPhase, { cue: string; scale: string; duration: string; tone: boolean }>;

const quietButton =
  "inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-[13px] font-medium text-ink-2 transition-colors hover:bg-white/6 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const primaryButton =
  "inline-flex min-h-11 items-center justify-center rounded-md bg-accent px-5 text-[14px] font-semibold text-on-accent transition-colors hover:bg-accent-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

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
  const phaseSeconds = createMemo(() => {
    const phaseElapsed = elapsedMs() % CYCLE_MS;
    const duration = phase() === "inhale" ? INHALE_MS : CYCLE_MS - INHALE_MS;
    const elapsed = phase() === "inhale" ? phaseElapsed : phaseElapsed - INHALE_MS;
    return Math.max(0, Math.ceil((duration - elapsed) / 1000));
  });
  const ringOffset = createMemo(() => ARC_LENGTH * (1 - (elapsedMs() % CYCLE_MS) / CYCLE_MS));

  return (
    <section class="w-full">
      <p class="sr-only" aria-live="polite" aria-atomic="true">
        {phase() === "inhale" || phase() === "exhale"
          ? `${view[phase()].cue}. Breath ${breath()} of 6.`
          : view[phase()].cue}
      </p>
      <header class="border-b border-line pb-5">
        <a href={paths.activities} class="inline-flex min-h-9 items-center gap-2 text-[13px] text-ink-3 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-accent">
          <IconArrowLeft width={15} height={15} />
          Activities
        </a>
        <h1 class="mt-4 text-[30px] font-semibold tracking-[-0.03em] text-ink">Take a minute.</h1>
        <p class="mt-2 max-w-[62ch] text-[14px] leading-relaxed text-ink-2">
          Follow the ring: breathe in for four seconds, then out for six. Six rounds make one quiet minute.
        </p>
      </header>

      <div class="mt-6 grid min-h-[min(68vh,620px)] items-center gap-8 border-b border-line py-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12">
        <div class="flex items-center justify-center py-4">
          <div
            class="relative size-[clamp(280px,38vw,440px)]"
            role="img"
            aria-label={view[phase()].cue}
          >
            <svg class="size-full" viewBox="0 0 360 360" fill="none" aria-hidden="true">
              <circle cx="180" cy="180" r="136" stroke="#343a43" stroke-width="1.5" />
              <circle
                cx="180"
                cy="180"
                r="136"
                stroke="#d68d2e"
                stroke-width="2.5"
                stroke-linecap="round"
                stroke-dasharray={`${ARC_LENGTH}`}
                stroke-dashoffset={ringOffset()}
                transform="rotate(-90 180 180)"
                class="transition-[stroke-dashoffset] duration-100 ease-linear motion-reduce:transition-none"
              />
              <circle cx="180" cy="44" r="3" fill="#d68d2e" />
              <circle cx="316" cy="180" r="2" fill="#505761" />
              <circle cx="180" cy="316" r="2" fill="#505761" />
              <circle cx="44" cy="180" r="2" fill="#505761" />
            </svg>
            <div
              class={`absolute inset-[17%] flex flex-col items-center justify-center rounded-full border bg-raised text-center transition-[transform,border-color,box-shadow] ease-in-out motion-reduce:transition-none ${view[phase()].tone ? "border-accent-dim shadow-[0_0_56px_rgb(214_141_46/0.1)]" : "border-line-strong"} ${view[phase()].scale}`}
              style={{ "transition-duration": view[phase()].duration }}
              aria-hidden="true"
            >
              <Show when={phase() === "inhale" || phase() === "exhale"} fallback={
                <p class="max-w-[13ch] px-4 text-[17px] font-medium leading-snug text-ink-2">{view[phase()].cue}</p>
              }>
                <span class="font-mono text-[52px] leading-none text-ink">{phaseSeconds()}</span>
                <span class="mt-3 text-[14px] font-medium text-accent">{view[phase()].cue}</span>
                <span class="mt-1 font-mono text-[12px] text-ink-3">{breath()} / 6</span>
              </Show>
            </div>
          </div>
        </div>

        <div class="flex flex-col items-start border-t border-line pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <p class="text-[13px] text-ink-3">One minute · 6 breaths</p>
          <h2 class="mt-2 text-[20px] font-semibold text-ink">Nothing to get right.</h2>
          <p class="mt-3 max-w-[36ch] text-[14px] leading-relaxed text-ink-2">
            Let the circle guide the pace. You can stop at any point; the timer stays paused until you choose to resume it.
          </p>
          <Show when={phase() === "inhale" || phase() === "exhale"}>
            <p class="mt-5 font-mono text-[14px] text-ink-2" aria-live="off">{remaining()} seconds left in this minute</p>
          </Show>
          <div class="mt-7 flex flex-wrap items-center gap-3">
            <Show when={phase() === "idle" || phase() === "done"} fallback={
              <button class={quietButton} onClick={endEarly}>Finish early</button>
            }>
              <button class={primaryButton} onClick={begin}>
                {phase() === "done" ? "Begin again" : "Begin the minute"}
              </button>
            </Show>
            <Show when={phase() === "idle" || phase() === "done"}>
              <a href={paths.activities} class={quietButton}>Back to activities</a>
            </Show>
          </div>
        </div>
      </div>
    </section>
  );
}
