import { Show, createEffect, createMemo, createSignal, onCleanup } from "solid-js";
import { paths } from "../router";

type BreathPhase = "idle" | "inhale" | "exhale" | "done";

const TOTAL_MS = 60_000;
const CYCLE_MS = 10_000; // 4s in, 6s out — about six breaths per minute
const INHALE_MS = 4_000;

const view = {
  idle: { cue: "Ready when you are.", orb: "scale-[0.62]", dur: "700ms", tone: false },
  inhale: { cue: "breathe in", orb: "scale-100", dur: "4000ms", tone: true },
  exhale: { cue: "let it out", orb: "scale-[0.62]", dur: "6000ms", tone: true },
  done: { cue: "Done — carry the pace with you.", orb: "scale-100", dur: "700ms", tone: false },
} as const satisfies Record<
  BreathPhase,
  { cue: string; orb: string; dur: string; tone: boolean }
>;

const ghostBtn =
  "inline-flex h-8 cursor-pointer items-center rounded-lg px-2.5 text-[12.5px] font-medium text-ink-2 transition-colors duration-150 hover:bg-white/6 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dim";
const primaryBtn =
  "inline-flex h-8 cursor-pointer items-center rounded-lg bg-accent px-4 text-[13px] font-medium text-on-accent transition-colors duration-150 hover:bg-accent-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dim";

export default function Breathe() {
  const [elapsedMs, setElapsedMs] = createSignal(0);
  const [running, setRunning] = createSignal(false);
  let interval: ReturnType<typeof setInterval> | undefined;
  onCleanup(() => clearInterval(interval));

  const begin = () => {
    clearInterval(interval);
    setElapsedMs(0);
    setRunning(true);
    interval = setInterval(() => setElapsedMs((e) => e + 100), 100);
  };
  const endEarly = () => {
    clearInterval(interval);
    setRunning(false);
  };

  const phase = createMemo<BreathPhase>(() => {
    if (!running()) return "idle";
    const e = elapsedMs();
    if (e >= TOTAL_MS) return "done";
    return e % CYCLE_MS < INHALE_MS ? "inhale" : "exhale";
  });
  createEffect(
    () => phase(),
    (p) => {
      if (p === "done") {
        clearInterval(interval);
        setRunning(false);
      }
    },
  );

  const remaining = createMemo(() =>
    Math.max(0, Math.ceil((TOTAL_MS - elapsedMs()) / 1000)),
  );
  const breath = createMemo(() => Math.min(6, Math.floor(elapsedMs() / CYCLE_MS) + 1));

  return (
    <section class="flex h-[calc(100vh-64px)] flex-col items-center text-center">
      <p class="pt-1 text-[14px] text-ink-2">One minute. Six slow breaths.</p>

      <div class="flex flex-1 items-center justify-center py-6">
        <div
          class={`breath-orb size-[clamp(260px,52vh,460px)] rounded-full border bg-raised transition-[transform,box-shadow,border-color] ease-in-out ${
            view[phase()].tone
              ? "border-accent-dim shadow-[0_0_80px_rgb(122_131_238/0.14)]"
              : "border-line"
          } ${view[phase()].orb}`}
          style={{ "transition-duration": view[phase()].dur }}
          aria-hidden="true"
        />
      </div>

      <p class="h-10 text-[22px] font-semibold tracking-[-0.01em] text-ink" aria-live="polite">
        {view[phase()].cue}
      </p>

      <div class="mt-1 h-5">
        <Show when={phase() === "inhale" || phase() === "exhale"}>
          <p class="font-mono text-[13px] text-ink-3">
            {`${breath()} of 6, ${remaining()}s left`}
          </p>
        </Show>
      </div>

      <div class="mt-5 mb-1 flex items-center gap-3">
        <Show
          when={phase() === "idle" || phase() === "done"}
          fallback={
            <button class={ghostBtn} onClick={endEarly}>
              End early
            </button>
          }
        >
          <button class={primaryBtn} onClick={begin}>
            {phase() === "done" ? "Again" : "Begin"}
          </button>
        </Show>
        <a href={paths()} class={ghostBtn}>
          Back to Today
        </a>
      </div>
    </section>
  );
}
