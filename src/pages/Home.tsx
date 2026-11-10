import { Dynamic } from "@solidjs/web";
import IconPause from "~icons/lucide/pause";
import IconPlay from "~icons/lucide/play";
import IconPlus from "~icons/lucide/plus";
import IconStop from "~icons/lucide/square";
import IconX from "~icons/lucide/x";
import { For, Show, createEffect, createMemo, createSignal, onCleanup } from "solid-js";
import { paths } from "../router";
import { createTimerStore, formatElapsed, humanDuration, timerView } from "../timer";
import { archiveTask, clockFromEpoch, createTask, listTasks, todaySessions } from "../tasks";
import type { SessionRow, TaskRow } from "../tasks";

const dotFor = {
  idle: "bg-ink-3",
  running: "bg-accent",
  paused: "bg-accent/55",
} as const satisfies Record<keyof typeof timerView, string>;

const iconFor = { play: IconPlay, pause: IconPause } as const;

const stripBtn =
  "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dim disabled:cursor-default disabled:opacity-40";
const stripPrimary = `${stripBtn} bg-accent text-on-accent enabled:hover:bg-accent-strong`;
const stripGhost = `${stripBtn} text-ink-2 enabled:hover:bg-white/6 enabled:hover:text-ink`;

const rowPlay =
  "flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink-3 transition-colors duration-100 hover:bg-white/8 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dim";

const newTaskField =
  "h-9 w-full rounded-lg border border-transparent bg-transparent pl-2.5 text-[13.5px] text-ink transition-colors duration-150 placeholder:text-ink-3 hover:border-line focus:border-accent-dim focus:bg-inset focus:outline-none";

const label = "text-[11px] font-medium uppercase tracking-[0.08em] text-ink-3";
const sectionLabel = `px-2 ${label}`;

function Home() {
  const timer = createTimerStore();
  const [tasks, setTasks] = createSignal<TaskRow[]>([]);
  const [newName, setNewName] = createSignal("");
  const [sessions, setSessions] = createSignal<SessionRow[]>([]);
  const [error, setError] = createSignal("");
  const [clock, setClock] = createSignal(Date.now() / 1000);
  const [selectedId, setSelectedId] = createSignal<number | null>(null);
  const [confirmingArchive, setConfirmingArchive] = createSignal(false);
  let taskInput: HTMLInputElement | undefined;

  const selected = createMemo(
    () => tasks().find((t) => t.id === selectedId()) ?? null,
  );

  createEffect(
    () => selectedId(),
    () => {
      setConfirmingArchive(false);
    },
  );

  const selectedSessions = createMemo(() =>
    selectedId() == null
      ? []
      : sessions().filter((s) => s.task_id === selectedId()),
  );

  {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedId(null);
        return;
      }
      if (e.key !== "c" || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = document.activeElement;
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)
        return;
      taskInput?.focus();
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    onCleanup(() => window.removeEventListener("keydown", onKey));
  }

  {
    const i = setInterval(() => setClock(Date.now() / 1000), 1000);
    onCleanup(() => clearInterval(i));
  }

  const report = (e: unknown) => {
    if ("__TAURI_INTERNALS__" in window) {
      setError(String(e instanceof Error ? e.message : e));
    }
  };

  const refreshTasks = async () => {
    try {
      setTasks(await listTasks());
    } catch (e) {
      report(e);
    }
  };

  const refreshSessions = async () => {
    try {
      setSessions(await todaySessions());
    } catch (e) {
      report(e);
    }
  };

  void refreshTasks();
  void refreshSessions();

  const addTask = async (e: Event) => {
    e.preventDefault();
    const name = newName();
    if (!name.trim()) return;
    try {
      setError("");
      await createTask(name);
      setNewName("");
      await refreshTasks();
    } catch (err) {
      report(err);
    }
  };

  const startTask = async (taskId: number) => {
    try {
      setError("");
      await timer.start(taskId);
      await refreshSessions();
    } catch (err) {
      report(err);
    }
  };

  const onPrimary = () => {
    if (timer.status() === "running") void timer.pause();
    else void timer.start();
  };

  const endSession = async () => {
    try {
      setError("");
      await timer.stop();
      await refreshSessions();
    } catch (err) {
      report(err);
    }
  };

  const archiveSelected = async () => {
    const t = selected();
    if (!t) return;
    try {
      setError("");
      await archiveTask(t.id);
      setSelectedId(null);
      await refreshTasks();
      void refreshSessions();
    } catch (err) {
      report(err);
    }
  };

  const view = () => timerView[timer.status()];

  /* Today's per-task totals; the open session contributes its live elapsed. */
  const totals = createMemo(() => {
    const m = new Map<number, number>();
    for (const s of sessions()) {
      const secs = s.ended_at == null ? timer.elapsed() : s.duration_secs;
      m.set(s.task_id, (m.get(s.task_id) ?? 0) + secs);
    }
    return m;
  });

  const dayTotal = createMemo(() =>
    [...totals().values()].reduce((a, b) => a + b, 0),
  );

  const today = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const band = createMemo(() => {
    const rows = sessions();
    if (rows.length === 0) return null;
    const now = clock();
    const start = Math.min(...rows.map((s) => s.started_at));
    const end = Math.max(now, ...rows.map((s) => s.ended_at ?? now));
    const span = Math.max(end - start, 900);
    return { start, end, span, rows, now };
  });

  return (
    <div class="flex min-h-full gap-8">
      <div class="flex min-w-0 flex-1 flex-col">
      <header class="flex items-baseline justify-between px-2">
        <h1 class="text-[20px] font-semibold tracking-[-0.01em] text-ink">Today</h1>
        <div class="flex items-baseline gap-5">
          <a
            href={paths.breathe}
            class="text-[12.5px] font-medium text-ink-3 transition-colors duration-150 hover:text-ink-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dim"
          >
            Breathe
          </a>
          <p class="font-mono text-[11.5px] text-ink-3">{today}</p>
        </div>
      </header>

      <div class="mt-5 flex items-end justify-between border-b border-line px-2 pb-4">
        <div>
          <p class={label}>Focused today</p>
          <p class="mt-1 font-mono text-[32px] leading-none font-medium tracking-[-0.03em] text-ink">
            {humanDuration(dayTotal())}
          </p>
        </div>
        <p class="pb-0.5 text-[12px] text-ink-3">
          {sessions().length} {sessions().length === 1 ? "session" : "sessions"}
        </p>
      </div>

      <Show when={timer.status() !== "idle"}>
        <div class="mt-5 flex items-center gap-4 rounded-xl border border-line bg-raised px-4 py-3">
          <span
            class={`size-2 shrink-0 rounded-full ${dotFor[timer.status()]} ${
              timer.status() === "running" ? "breathe" : ""
            }`}
            aria-hidden="true"
          />
          <span class="min-w-0 flex-1 truncate text-[14.5px] font-medium text-ink" title={timer.taskName() ?? undefined}>
            {timer.taskName()}
          </span>
          <span class="font-mono text-[40px] leading-none font-medium tracking-[-0.02em] whitespace-nowrap text-ink">
            {timer.label()}
          </span>
          <span class="h-8 w-px shrink-0 bg-line" aria-hidden="true" />
          <button class={stripPrimary} onClick={onPrimary}>
            <Dynamic
              component={iconFor[view().icon]}
              width={14}
              height={14}
              class="fill-current"
            />
            {view().primary}
          </button>
          <button class={stripGhost} onClick={() => void endSession()}>
            <IconStop width={12} height={12} class="fill-current" />
            End
          </button>
        </div>
      </Show>

      <Show when={error()}>
        <p class="mt-3 px-2 text-[12.5px] text-fault" role="alert">
          {error()}
        </p>
      </Show>

      <Show
        when={tasks().length > 0 || sessions().length > 0}
        fallback={
          <section class="mt-8 flex flex-1 flex-col">
            <h2 class={sectionLabel}>Tasks</h2>
            <form class="mt-1 flex items-center gap-1 px-2" onSubmit={addTask}>
              <IconPlus width={14} height={14} class="shrink-0 text-ink-3" />
              <input
                ref={taskInput}
                class={newTaskField}
                type="text"
                value={newName()}
                onInput={(e) => setNewName(e.currentTarget.value)}
                placeholder="New task"
                aria-label="New task name"
              />
            </form>
            <div class="mt-5 border-l border-line-strong py-1 pl-3">
              <p class="text-[13.5px] font-medium text-ink-2">A clear day, so far.</p>
              <p class="mt-1 text-[13px] leading-relaxed text-ink-3">
                Add one task above. Start it when you’re ready; Cadence will keep the time for you.
              </p>
            </div>
          </section>
        }
      >
        <div class="mt-8 grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-y-0">
          <section class="flex flex-col">
            <h2 class={sectionLabel}>Tasks</h2>
            <form class="mt-1 flex items-center gap-1 px-2" onSubmit={addTask}>
              <IconPlus width={14} height={14} class="shrink-0 text-ink-3" />
              <input
                ref={taskInput}
                class={newTaskField}
                type="text"
                value={newName()}
                onInput={(e) => setNewName(e.currentTarget.value)}
                placeholder="New task"
                aria-label="New task name"
              />
            </form>
            <div class="mt-1 flex flex-col">
              <For each={tasks()}>
                {(t) => (
                  <div
                    class={`group flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2.5 transition-colors duration-100 ${
                      timer.taskId() === t.id && timer.status() === "running"
                        ? "bg-accent/8 hover:bg-accent/12"
                        : selectedId() === t.id
                          ? "bg-raised hover:bg-white/6"
                          : "hover:bg-raised"
                    }`}
                    onClick={() => setSelectedId(t.id)}
                  >
                    <button
                      class={rowPlay}
                      onClick={() => void startTask(t.id)}
                      title={`Start “${t.name}”`}
                      aria-label={`Start ${t.name}`}
                    >
                      <IconPlay width={14} height={14} class="fill-current" />
                    </button>
                    <span class="min-w-0 flex-1 truncate text-[14px] font-medium text-ink" title={t.name}>
                      {t.name}
                    </span>
                    <Show when={timer.taskId() === t.id && timer.status() === "running"}>
                      <span class="breathe size-1.5 rounded-full bg-accent" aria-hidden="true" />
                    </Show>
                    <span class="font-mono text-[13px] whitespace-nowrap text-ink-2">
                      {humanDuration(totals().get(t.id) ?? 0)}
                    </span>
                  </div>
                )}
              </For>
              <Show when={tasks().length === 0}>
                <p class="px-2 py-3 text-[13px] text-ink-3">
                  No active tasks — name one above.
                </p>
              </Show>
            </div>
          </section>

          <section class="flex flex-col">
            <h2 class={sectionLabel}>Sessions</h2>
            <div class="mt-1 flex flex-col">
              <For each={sessions()}>
                {(s) => {
                  const liveRow = s.ended_at == null && timer.status() !== "idle";
                  return (
                    <div class="grid grid-cols-[minmax(0,1fr)_auto_auto] items-baseline gap-4 rounded-lg px-2 py-2.5 transition-colors duration-100 hover:bg-raised">
                      <span class="truncate text-[14px] font-medium text-ink" title={s.task_name}>
                        {s.task_name}
                      </span>
                      <span class="font-mono text-[12.5px] whitespace-nowrap text-ink-3">
                        {clockFromEpoch(s.started_at)}
                        {s.ended_at != null ? ` – ${clockFromEpoch(s.ended_at)}` : " –"}
                      </span>
                      <span
                        class={`min-w-16 text-right font-mono text-[13px] font-medium ${
                          liveRow ? "text-accent" : "text-ink-2"
                        }`}
                      >
                        {liveRow ? timer.label() : formatElapsed(s.duration_secs)}
                      </span>
                    </div>
                  );
                }}
              </For>
              <Show when={sessions().length === 0}>
                <p class="px-2 py-6 text-center text-[13px] text-ink-3">
                  Nothing logged yet — press play on a task and the day writes
                  itself here.
                </p>
              </Show>
            </div>
          </section>
        </div>
      </Show>

      <Show when={band()}>
        {(b) => (
          <section class="mt-8" aria-hidden="true">
            <div class="relative h-9 rounded-lg bg-inset">
              <For each={b().rows}>
                {(s) => {
                  const from = ((s.started_at - b().start) / b().span) * 100;
                  const to =
                    (((s.ended_at ?? b().now) - b().start) / b().span) * 100;
                  const width = Math.max(0.8, to - from);
                  return (
                    <span
                      class={`absolute inset-y-0 overflow-hidden rounded-md ${
                        s.ended_at == null ? "bg-accent" : "bg-sage/28"
                      }`}
                      style={{
                        left: `${from}%`,
                        width: `calc(${width}% - 2px)`,
                      }}
                      title={`${s.task_name} · ${formatElapsed(s.duration_secs)}`}
                    >
                      <span
                        class={`absolute inset-y-0 left-2 flex items-center whitespace-nowrap text-[11px] font-medium ${
                          s.ended_at == null ? "text-on-accent" : "text-ink-2"
                        }`}
                      >
                        {s.task_name}
                      </span>
                      <Show when={s.ended_at == null}>
                        <span class="breathe absolute top-1/2 -right-[3px] size-1.5 -translate-y-1/2 rounded-full bg-accent" />
                      </Show>
                    </span>
                  );
                }}
              </For>
            </div>
            <div class="mt-2 flex justify-between px-1 font-mono text-[11px] text-ink-3">
              <span>{clockFromEpoch(b().start)}</span>
              <span>now</span>
            </div>
          </section>
        )}
      </Show>

      </div>

      <Show when={selected()}>
        {(t) => (
          <aside class="hidden w-[340px] shrink-0 border-l border-line p-6 lg:block">
            <div class="flex items-start justify-between gap-3">
              <h2 class="min-w-0 truncate text-[15px] font-semibold text-ink" title={t().name}>
                {t().name}
              </h2>
              <button
                class="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink-3 transition-colors duration-100 hover:bg-white/8 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dim"
                onClick={() => setSelectedId(null)}
                aria-label="Close details"
              >
                <IconX width={14} height={14} />
              </button>
            </div>

            <p class="mt-7 font-mono text-[32px] leading-none font-medium tracking-[-0.02em] text-ink">
              {humanDuration(totals().get(t().id) ?? 0)}
            </p>
            <p class={`mt-1.5 ${label}`}>Focused today</p>

            <Show
              when={
                timer.taskId() === t().id && timer.status() !== "idle"
              }
              fallback={
                <button
                  class={`${stripPrimary} mt-6`}
                  onClick={() => void startTask(t().id)}
                >
                  <IconPlay width={13} height={13} class="fill-current" />
                  Start
                </button>
              }
            >
              <p class="mt-6 font-mono text-[13px] font-medium text-accent">
                On the clock — {timer.label()}
              </p>
            </Show>

            <Show
              when={
                !(timer.taskId() === t().id && timer.status() !== "idle")
              }
            >
              <button
                class={`${stripGhost} mt-6 ${confirmingArchive() ? "text-fault" : ""}`}
                onClick={() => {
                  if (!confirmingArchive()) {
                    setConfirmingArchive(true);
                    return;
                  }
                  void archiveSelected();
                }}
              >
                {confirmingArchive() ? "Confirm archive?" : "Archive"}
              </button>
            </Show>

            <div class="mt-7 border-t border-line pt-5">
              <h3 class={label}>Today's sessions</h3>
              <div class="mt-1 flex flex-col">
                <For each={selectedSessions()}>
                  {(s) => {
                    const liveRow =
                      s.ended_at == null && timer.status() !== "idle";
                    return (
                      <div class="flex items-baseline justify-between gap-3 py-1.5">
                        <span class="font-mono text-[12px] whitespace-nowrap text-ink-3">
                          {clockFromEpoch(s.started_at)}
                          {s.ended_at != null
                            ? ` – ${clockFromEpoch(s.ended_at)}`
                            : " –"}
                        </span>
                        <span
                          class={`font-mono text-[12.5px] font-medium whitespace-nowrap ${
                            liveRow ? "text-accent" : "text-ink-2"
                          }`}
                        >
                          {liveRow ? timer.label() : formatElapsed(s.duration_secs)}
                        </span>
                      </div>
                    );
                  }}
                </For>
                <Show when={selectedSessions().length === 0}>
                  <p class="py-3 text-[13px] text-ink-3">
                    No sessions yet today.
                  </p>
                </Show>
              </div>
            </div>
          </aside>
        )}
      </Show>
    </div>
  );
}

export default Home;
