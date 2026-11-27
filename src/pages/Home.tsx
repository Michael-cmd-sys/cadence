import { For, Show, createMemo, createSignal, onCleanup } from "solid-js";
import IconPlus from "~icons/lucide/plus";
import ItemRow from "../components/ItemRow";
import { archiveItem, createItem, itemTimeTotals, listItems, listProjects, setTaskStatus, todaySessions } from "../tasks";
import type { ItemRow as Item, ProjectRow, SessionRow, TaskStatus } from "../tasks";
import { clockFromEpoch } from "../tasks";
import { createTimerStore, formatElapsed, humanDuration } from "../timer";
import taskArt from "../assets/empty-today.svg";
import timeArt from "../assets/empty-time.svg";

const field =
  "h-10 min-w-0 flex-1 bg-transparent px-3 text-[14.5px] text-ink outline-none placeholder:text-ink-3";
const starterTasks = ["Reply to a message", "Pick up groceries", "Read for 20 minutes"];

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
  const sessionChanged = () => void refresh();
  window.addEventListener("cadence:sessions-changed", sessionChanged);
  onCleanup(() => window.removeEventListener("cadence:sessions-changed", sessionChanged));

  const tasks = createMemo(() => items().filter((item) => item.kind === "task" && item.parent_id == null));
  const openTasks = createMemo(() => tasks().filter((task) => task.status !== "done"));
  const completedTasks = createMemo(() => tasks().filter((task) => task.status === "done"));
  const activeTask = (id: number) => timer.taskId() === id || items().some((item) => item.parent_id === id && item.id === timer.taskId());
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

  const useStarterTask = (task: string) => {
    setName(task);
    input?.focus();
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

  const changeStatus = async (itemId: number, status: TaskStatus) => {
    try {
      await setTaskStatus(itemId, status);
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

  return (
    <section class="w-full">
      <header class="mb-7 flex items-end justify-between gap-6 border-b border-line pb-5">
        <div>
          <p class="text-[13px] text-ink-3">{date}</p>
          <h1 class="mt-1 text-[30px] font-semibold tracking-[-0.03em] text-ink">Today</h1>
        </div>
        <div class="pb-0.5 text-right">
          <p class="text-[13px] text-ink-3">Time logged today</p>
          <p class="mt-1 font-mono text-[28px] leading-none text-ink">{humanDuration(dayTotal())}</p>
        </div>
      </header>

      <Show when={error()}>
        <p class="mb-4 text-[14px] text-fault" role="alert">{error()}</p>
      </Show>

      <div class="grid gap-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(320px,0.75fr)] 2xl:gap-14">
        <section>
          <div class="mb-4 flex items-baseline justify-between gap-4">
            <div>
              <h2 class="text-[18px] font-semibold tracking-[-0.015em] text-ink">What needs doing?</h2>
              <p class="mt-1 text-[13.5px] text-ink-3">Keep today’s list to what matters now.</p>
            </div>
            <span class="font-mono text-[13px] text-ink-3">{openTasks().length} to do</span>
          </div>

          <form class="mb-5 flex min-h-12 items-center gap-2 rounded-md border border-line-strong bg-inset/70 px-2 transition-shadow focus-within:border-accent focus-within:ring-2 focus-within:ring-accent" onSubmit={addTask}>
            <IconPlus class="ml-1 shrink-0 text-ink-3" width={17} height={17} />
            <input
              ref={input}
              class={field}
              value={name()}
              onInput={(event) => setName(event.currentTarget.value)}
              placeholder="Add something you need to do"
              aria-label="Task name"
              required
            />
            <Show when={projects().length > 0}>
              <select
                class="select-chevron h-9 max-w-44 border-l border-line bg-transparent px-3 text-[13px] text-ink-2 outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                value={projectId() ?? ""}
                onChange={(event) => setProjectId(event.currentTarget.value ? Number(event.currentTarget.value) : null)}
                aria-label="Add to project"
              >
                <option value="">No project</option>
                <For each={projects()} keyed={(project) => project.id}>
                  {(project) => <option value={project().id}>{project().name}</option>}
                </For>
              </select>
            </Show>
            <button type="submit" class="mr-0.5 inline-flex h-9 shrink-0 items-center gap-1.5 rounded bg-accent px-3 text-[13px] font-semibold text-on-accent transition-colors hover:bg-accent-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" aria-label="Add task" title="Add task">
              <IconPlus width={15} height={15} />
              Add task
            </button>
          </form>

          <Show when={openTasks().length > 0} fallback={
            <div class="grid min-h-[min(58vh,440px)] grid-cols-1 items-center gap-8 border-y border-line bg-raised/30 px-6 py-8 lg:grid-cols-[minmax(0,1fr)_200px] lg:px-8">
              <div>
                <h3 class="text-[21px] font-semibold tracking-[-0.02em] text-ink">Start with one thing.</h3>
                <p class="mt-2 max-w-[48ch] text-[14px] leading-relaxed text-ink-2">
                  Add a task above. Press play when you begin; pause or finish whenever you need to. If it needs a few steps, collect them in a project.
                </p>
                <p class="mt-6 text-[13px] font-medium text-ink-3">Need an idea?</p>
                <div class="mt-2 flex flex-wrap gap-2" role="group" aria-label="Example tasks">
                  <For each={starterTasks}>
                    {(task) => (
                      <button type="button" class="min-h-9 rounded border border-line-strong px-3 text-[13px] text-ink-2 transition-colors hover:border-accent-dim hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" onClick={() => useStarterTask(task)}>
                        {task}
                      </button>
                    )}
                  </For>
                </div>
              </div>
              <img src={taskArt} alt="" class="mx-auto w-44 max-w-full opacity-90" />
            </div>
          }>
            <div class="border-t border-line">
              <For each={openTasks()} keyed={(item) => item.id}>
                {(item) => (
                  <ItemRow
                    item={() => item()}
                    seconds={() => trackedTotals().get(item().id) ?? 0}
                    running={() => timer.taskId() === item().id && timer.status() === "running"}
                    active={() => activeTask(item().id) && timer.status() !== "idle"}
                    startDisabled={() => activeTask(item().id) && timer.taskId() !== item().id}
                    onStart={() => void startItem(item().id)}
                    onStatusChange={(status) => void changeStatus(item().id, status)}
                    onArchive={() => void archive(item().id)}
                    showProject
                  />
                )}
              </For>
            </div>
          </Show>

          <Show when={completedTasks().length > 0}>
            <button
              class="mt-3 flex min-h-9 items-center gap-2 text-[13px] text-ink-3 transition-colors hover:text-ink-2 focus-visible:outline-2 focus-visible:outline-accent"
              onClick={() => setShowCompleted(!showCompleted())}
              aria-expanded={showCompleted() ? "true" : "false"}
            >
              <span class="font-mono">{completedTasks().length}</span>
              {showCompleted() ? "Hide finished tasks" : "See finished tasks"}
            </button>
            <Show when={showCompleted()}>
              <div class="mt-2 border-t border-line">
                <For each={completedTasks()} keyed={(item) => item.id}>
                  {(item) => (
                    <ItemRow
                      item={() => item()}
                      seconds={() => trackedTotals().get(item().id) ?? 0}
                      running={() => false}
                      active={() => activeTask(item().id) && timer.status() !== "idle"}
                      startDisabled={() => activeTask(item().id) && timer.taskId() !== item().id}
                      onStart={() => void startItem(item().id)}
                      onStatusChange={(status) => void changeStatus(item().id, status)}
                      onArchive={() => void archive(item().id)}
                      showProject
                    />
                  )}
                </For>
              </div>
            </Show>
          </Show>
        </section>

        <section>
          <div class="mb-4 flex items-baseline justify-between gap-4">
            <div>
              <h2 class="text-[18px] font-semibold tracking-[-0.015em] text-ink">Time today</h2>
              <p class="mt-1 text-[13.5px] text-ink-3">Each session you finish is kept here.</p>
            </div>
            <span class="font-mono text-[13px] text-ink-3">{sessions().length} {sessions().length === 1 ? "session" : "sessions"}</span>
          </div>

          <Show when={sessions().length > 0} fallback={
            <div class="flex min-h-[min(58vh,440px)] flex-col justify-between border-y border-line py-7">
              <div>
                <h3 class="text-[16px] font-medium text-ink-2">Nothing tracked yet.</h3>
                <p class="mt-2 max-w-[36ch] text-[13px] leading-relaxed text-ink-3">
                  Start a task timer and your sessions will appear here with their start time and duration.
                </p>
              </div>
              <img src={timeArt} alt="" class="mt-8 w-40 opacity-75" />
            </div>
          }>
            <div class="border-t border-line">
              <For each={sessions()} keyed={(session) => session.id}>
                {(session) => {
                  const current = createMemo(session);
                  const live = createMemo(() => current().ended_at == null && timer.status() !== "idle");
                  const elapsed = createMemo(() => live() ? timer.elapsed() : current().duration_secs);
                  return (
                    <div class="grid min-h-14 grid-cols-[62px_minmax(0,1fr)_auto] items-center gap-3 border-b border-line px-1">
                      <span class="font-mono text-[12px] text-ink-3">{clockFromEpoch(current().started_at)}</span>
                      <div class="min-w-0">
                        <p class="truncate text-[14px] font-medium text-ink">{current().task_name}</p>
                        <p class="truncate text-[12px] text-ink-3">
                          {current().kind === "activity" ? "Activity" : current().project_name ?? "Personal task"}
                          {current().ended_at == null ? " · in progress" : ""}
                        </p>
                      </div>
                      <span class={`font-mono text-[13px] ${live() ? "text-accent" : "text-ink-2"}`}>
                        {formatElapsed(elapsed())}
                      </span>
                    </div>
                  );
                }}
              </For>
            </div>
          </Show>
        </section>
      </div>
    </section>
  );
}

export default Home;
