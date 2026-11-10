import { Dynamic } from "@solidjs/web";
import { For, Show, createMemo, createSignal } from "solid-js";
import IconPause from "~icons/lucide/pause";
import IconPlay from "~icons/lucide/play";
import IconPlus from "~icons/lucide/plus";
import IconStop from "~icons/lucide/square";
import ItemRow from "../components/ItemRow";
import { archiveItem, completeTask, createItem, itemTimeTotals, listItems, listProjects, todaySessions } from "../tasks";
import type { ItemRow as Item, ProjectRow, SessionRow } from "../tasks";
import { clockFromEpoch } from "../tasks";
import { createTimerStore, formatElapsed, humanDuration, timerView } from "../timer";

const field =
  "h-10 min-w-0 flex-1 bg-transparent px-3 text-[13.5px] text-ink outline-none placeholder:text-ink-3";
const quietButton =
  "inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[12px] font-medium text-ink-2 transition-colors hover:bg-white/6 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dim disabled:opacity-45";
const primaryButton =
  "inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-[12px] font-semibold text-on-accent transition-colors hover:bg-accent-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dim disabled:opacity-45";
const eyebrow = "text-[10px] font-semibold uppercase tracking-[0.13em] text-ink-3";

function Home() {
  const timer = createTimerStore();
  const [items, setItems] = createSignal<Item[]>([]);
  const [projects, setProjects] = createSignal<ProjectRow[]>([]);
  const [sessions, setSessions] = createSignal<SessionRow[]>([]);
  const [timeTotals, setTimeTotals] = createSignal<Map<number, number>>(new Map());
  const [name, setName] = createSignal("");
  const [projectId, setProjectId] = createSignal<number | null>(null);
  const [showCompleted, setShowCompleted] = createSignal(false);
  const [error, setError] = createSignal("");
  let input: HTMLInputElement | undefined;

  const refresh = async () => {
    try {
      const [nextItems, nextProjects, nextSessions, nextTotals] = await Promise.all([
        listItems(),
        listProjects(),
        todaySessions(),
        itemTimeTotals(),
      ]);
      setItems(nextItems);
      setProjects(nextProjects);
      setSessions(nextSessions);
      setTimeTotals(new Map(nextTotals.map((row) => [row.item_id, row.duration_secs])));
    } catch (e) {
      if ("__TAURI_INTERNALS__" in window) setError(String(e));
    }
  };
  void refresh();

  const tasks = createMemo(() => items().filter((item) => item.kind === "task"));
  const openTasks = createMemo(() => tasks().filter((task) => !task.is_completed));
  const completedTasks = createMemo(() => tasks().filter((task) => task.is_completed));
  const todayTotals = createMemo(() => {
    const result = new Map<number, number>();
    for (const session of sessions()) {
      const seconds = session.ended_at == null ? timer.elapsed() : session.duration_secs;
      result.set(session.task_id, (result.get(session.task_id) ?? 0) + seconds);
    }
    return result;
  });
  const trackedTotals = createMemo(() => {
    const result = new Map(timeTotals());
    const activeId = timer.taskId();
    if (activeId != null && timer.status() !== "idle") {
      result.set(activeId, (result.get(activeId) ?? 0) + timer.elapsed());
    }
    return result;
  });
  const dayTotal = createMemo(() =>
    [...todayTotals().values()].reduce((total, seconds) => total + seconds, 0),
  );
  const now = new Date();
  const date = now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  const greeting = now.getHours() < 12 ? "Good morning" : now.getHours() < 18 ? "Good afternoon" : "Good evening";

  const report = (e: unknown) => {
    if ("__TAURI_INTERNALS__" in window) setError(String(e instanceof Error ? e.message : e));
  };

  const addTask = async (event: Event) => {
    event.preventDefault();
    const value = name().trim();
    if (!value) {
      input?.focus();
      return;
    }
    try {
      setError("");
      await createItem(value, "task", projectId());
      setName("");
      await refresh();
      input?.focus();
    } catch (e) {
      report(e);
    }
  };

  const startItem = async (itemId: number) => {
    try {
      setError("");
      await timer.start(itemId);
      await refresh();
    } catch (e) {
      report(e);
    }
  };

  const toggleComplete = async (itemId: number, completed: boolean) => {
    try {
      await completeTask(itemId, completed);
      await refresh();
    } catch (e) {
      report(e);
    }
  };

  const archive = async (itemId: number) => {
    try {
      await archiveItem(itemId);
      await refresh();
    } catch (e) {
      report(e);
    }
  };

  const toggleTimer = () => {
    if (timer.status() === "running") void timer.pause();
    else void timer.start();
  };

  const endTimer = async () => {
    try {
      await timer.stop();
      await refresh();
    } catch (e) {
      report(e);
    }
  };

  const primary = () => timerView[timer.status()];

  return (
    <section class="mx-auto max-w-6xl">
      <header class="mb-7 flex items-end justify-between gap-6">
        <div>
          <p class="text-[12px] text-ink-3">{date}</p>
          <h1 class="mt-1 text-[25px] font-semibold tracking-[-0.025em] text-ink">
            {greeting}.
          </h1>
        </div>
        <div class="text-right">
          <p class={eyebrow}>Time you made for things</p>
          <p class="mt-1 font-mono text-[24px] leading-none text-ink">{humanDuration(dayTotal())}</p>
        </div>
      </header>

      <Show when={timer.status() !== "idle"}>
        <section class="mb-7 flex min-h-16 items-center gap-4 border-y border-line bg-raised/55 px-4 py-2.5">
          <span class={`size-2 shrink-0 rounded-full ${timer.status() === "running" ? "breathe bg-accent" : "bg-accent/55"}`} aria-hidden="true" />
          <div class="min-w-0 flex-1">
            <p class="truncate text-[13px] font-medium text-ink">{timer.taskName()}</p>
            <p class="mt-0.5 text-[11px] text-ink-3">{primary().label}</p>
          </div>
          <p class="font-mono text-[23px] leading-none text-ink">{timer.label()}</p>
          <button class={primaryButton} onClick={toggleTimer}>
            <Dynamic component={timer.status() === "running" ? IconPause : IconPlay} width={12} height={12} fill="currentColor" />
            {primary().primary}
          </button>
          <button class={quietButton} onClick={() => void endTimer()} aria-label="End session">
            <IconStop width={12} height={12} fill="currentColor" />
            Finish
          </button>
        </section>
      </Show>

      <Show when={error()}>
        <p class="mb-4 text-[12px] text-fault" role="alert">{error()}</p>
      </Show>

      <div class="grid gap-10 lg:grid-cols-[minmax(0,1.08fr)_minmax(320px,0.92fr)]">
        <section>
          <div class="mb-3 flex items-baseline justify-between gap-4">
            <div>
              <h2 class="text-[15px] font-semibold text-ink">What needs doing?</h2>
              <p class="mt-1 text-[12px] text-ink-3">One small next step is enough.</p>
            </div>
            <span class="font-mono text-[11px] text-ink-3">{openTasks().length} left</span>
          </div>

          <form class="mb-4 flex items-center gap-2 rounded-md border border-line bg-inset/70 px-1.5 focus-within:border-accent-dim" onSubmit={addTask}>
            <IconPlus class="ml-1 shrink-0 text-ink-3" width={15} height={15} />
            <input
              ref={input}
              class={field}
              value={name()}
              onInput={(event) => setName(event.currentTarget.value)}
              placeholder="Add something you need to do"
              aria-label="Task name"
            />
            <Show when={projects().length > 0}>
              <select
                class="h-8 max-w-36 border-l border-line bg-transparent px-2 text-[11px] text-ink-3 outline-none"
                value={projectId() ?? ""}
                onChange={(event) => setProjectId(event.currentTarget.value ? Number(event.currentTarget.value) : null)}
                aria-label="Add to project"
              >
                <option value="">No project</option>
                <For each={projects()}>{(project) => <option value={project.id}>{project.name}</option>}</For>
              </select>
            </Show>
            <button class="mr-0.5 flex size-8 items-center justify-center rounded bg-white/6 text-ink-2 transition-colors hover:bg-accent hover:text-on-accent focus-visible:outline-2 focus-visible:outline-accent-dim" aria-label="Add task" title="Add task">
              <IconPlus width={14} height={14} />
            </button>
          </form>

          <Show when={openTasks().length > 0} fallback={
            <div class="border-y border-line py-5">
              <p class="text-[13px] font-medium text-ink-2">No tasks on your list yet.</p>
              <p class="mt-1 max-w-[46ch] text-[12px] leading-relaxed text-ink-3">
                Add one above. If it has a few steps, make a project for it. Start timing from the row when you begin, then pause or finish whenever you need to.
              </p>
            </div>
          }>
            <div class="border-t border-line">
              <For each={openTasks()}>
                {(item) => (
                  <ItemRow
                    item={item}
                    seconds={trackedTotals().get(item.id) ?? 0}
                    running={timer.taskId() === item.id && timer.status() === "running"}
                    active={timer.taskId() === item.id && timer.status() !== "idle"}
                    onStart={() => void startItem(item.id)}
                    onComplete={(completed) => void toggleComplete(item.id, completed)}
                    onArchive={() => void archive(item.id)}
                    showProject
                  />
                )}
              </For>
            </div>
          </Show>

          <Show when={completedTasks().length > 0}>
            <button
              class="mt-3 flex items-center gap-2 text-[11.5px] text-ink-3 transition-colors hover:text-ink-2"
              onClick={() => setShowCompleted(!showCompleted())}
              aria-expanded={showCompleted()}
            >
              <span class="font-mono">{completedTasks().length}</span>
              {showCompleted() ? "Hide finished tasks" : "See finished tasks"}
            </button>
            <Show when={showCompleted()}>
              <div class="mt-2 border-t border-line">
                <For each={completedTasks()}>
                  {(item) => (
                    <ItemRow
                      item={item}
                      seconds={trackedTotals().get(item.id) ?? 0}
                      running={false}
                      active={timer.taskId() === item.id && timer.status() !== "idle"}
                      onStart={() => void startItem(item.id)}
                      onComplete={(completed) => void toggleComplete(item.id, completed)}
                      onArchive={() => void archive(item.id)}
                      showProject
                    />
                  )}
                </For>
              </div>
            </Show>
          </Show>
        </section>

        <section>
          <div class="mb-3 flex items-baseline justify-between gap-4">
            <div>
              <h2 class="text-[15px] font-semibold text-ink">Where your time went</h2>
              <p class="mt-1 text-[12px] text-ink-3">A simple record of today.</p>
            </div>
            <span class="font-mono text-[11px] text-ink-3">{sessions().length} {sessions().length === 1 ? "entry" : "entries"}</span>
          </div>

          <Show when={sessions().length > 0} fallback={
            <div class="border-y border-line py-5">
              <p class="text-[13px] font-medium text-ink-2">No time logged today.</p>
              <p class="mt-1 max-w-[42ch] text-[12px] leading-relaxed text-ink-3">
                Press play beside a task when you start. Cadence will add each session here and keep the timer in the pill.
              </p>
            </div>
          }>
            <div class="border-t border-line">
              <For each={sessions()}>
                {(session) => {
                  const live = session.ended_at == null && timer.status() !== "idle";
                  const elapsed = () => live ? timer.elapsed() : session.duration_secs;
                  return (
                    <div class="grid min-h-12 grid-cols-[54px_minmax(0,1fr)_auto] items-center gap-3 border-b border-line px-1">
                      <span class="font-mono text-[10.5px] text-ink-3">{clockFromEpoch(session.started_at)}</span>
                      <div class="min-w-0">
                        <p class="truncate text-[12.5px] font-medium text-ink">{session.task_name}</p>
                        <p class="truncate text-[10.5px] text-ink-3">
                          {session.kind === "activity" ? "Activity" : session.project_name ?? "Personal task"}
                          {session.ended_at == null ? " · in progress" : ""}
                        </p>
                      </div>
                      <span class={`font-mono text-[11.5px] ${live ? "text-accent" : "text-ink-2"}`}>
                        {formatElapsed(elapsed())}
                      </span>
                    </div>
                  );
                }}
              </For>
            </div>
          </Show>
          <p class="mt-3 text-right font-mono text-[12px] text-ink-2">{humanDuration(dayTotal())} today</p>
        </section>
      </div>
    </section>
  );
}

export default Home;
