import { For, Show, createMemo, createSignal, onCleanup } from "solid-js";
import IconArchive from "~icons/lucide/archive";
import IconFolder from "~icons/lucide/folder";
import IconPlus from "~icons/lucide/plus";
import ItemRow from "../components/ItemRow";
import {
  archiveProject,
  archiveItem,
  completeTask,
  createItem,
  createProject,
  itemTimeTotals,
  listItems,
  listProjects,
  todaySessions,
} from "../tasks";
import type { ItemRow as Item, ProjectRow, SessionRow } from "../tasks";
import { createTimerStore, humanDuration } from "../timer";
import projectArt from "../assets/empty-project.svg";

const field =
  "h-9 min-w-0 flex-1 bg-transparent px-2.5 text-[12.5px] text-ink outline-none placeholder:text-ink-3";
const primaryButton =
  "inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-[12px] font-semibold text-on-accent transition-colors hover:bg-accent-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dim disabled:opacity-45";
const secondaryButton =
  "inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[11.5px] font-medium text-ink-3 transition-colors hover:bg-white/6 hover:text-ink-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dim disabled:opacity-40";

export default function Projects() {
  const timer = createTimerStore();
  const [projects, setProjects] = createSignal<ProjectRow[]>([]);
  const [items, setItems] = createSignal<Item[]>([]);
  const [sessions, setSessions] = createSignal<SessionRow[]>([]);
  const [timeTotals, setTimeTotals] = createSignal<Map<number, number>>(new Map());
  const [selectedId, setSelectedId] = createSignal<number | null>(null);
  const [newProject, setNewProject] = createSignal("");
  const [newTask, setNewTask] = createSignal("");
  const [newStep, setNewStep] = createSignal("");
  const [addingUnder, setAddingUnder] = createSignal<number | null>(null);
  const [collapsed, setCollapsed] = createSignal<Set<number>>(new Set());
  const [confirmArchive, setConfirmArchive] = createSignal(false);
  const [error, setError] = createSignal("");

  const selected = createMemo(() => projects().find((project) => project.id === selectedId()) ?? null);
  const projectItems = createMemo(() =>
    items().filter((item) => item.kind === "task" && item.project_id === selectedId()),
  );
  const rootItems = createMemo(() => projectItems().filter((item) => item.parent_id == null));
  const childrenOf = (id: number) => projectItems().filter((item) => item.parent_id === id);
  const isExpanded = (id: number) => (childrenOf(id).length > 0 && !collapsed().has(id)) || addingUnder() === id;
  const openItems = createMemo(() => projectItems().filter((item) => !item.is_completed));
  const projectSessions = createMemo(() => sessions().filter((session) => session.project_id === selectedId()));
  const totals = createMemo(() => {
    const result = new Map(timeTotals());
    const activeId = timer.taskId();
    if (activeId != null && timer.status() !== "idle") {
      result.set(activeId, (result.get(activeId) ?? 0) + timer.elapsed());
    }
    return result;
  });
  const projectTotal = createMemo(() =>
    projectItems().reduce((total, item) => total + (totals().get(item.id) ?? 0), 0),
  );
  const projectRunning = () =>
    selectedId() != null && projectItems().some((item) => item.id === timer.taskId()) && timer.status() !== "idle";

  const refresh = async () => {
    try {
      const [nextProjects, nextItems, nextSessions, nextTotals] = await Promise.all([
        listProjects(),
        listItems(),
        todaySessions(),
        itemTimeTotals(),
      ]);
      setProjects(nextProjects);
      setItems(nextItems);
      setSessions(nextSessions);
      setTimeTotals(new Map(nextTotals.map((row) => [row.item_id, row.duration_secs])));
      if (selectedId() == null && nextProjects.length > 0) setSelectedId(nextProjects[0].id);
    } catch (e) {
      if ("__TAURI_INTERNALS__" in window) setError(String(e));
    }
  };
  void refresh();
  const sessionChanged = () => void refresh();
  window.addEventListener("cadence:sessions-changed", sessionChanged);
  onCleanup(() => window.removeEventListener("cadence:sessions-changed", sessionChanged));

  const report = (e: unknown) => {
    if ("__TAURI_INTERNALS__" in window) setError(String(e instanceof Error ? e.message : e));
  };

  const addProject = async (event: Event) => {
    event.preventDefault();
    const name = newProject().trim();
    if (!name) return;
    try {
      setError("");
      const project = await createProject(name);
      setNewProject("");
      await refresh();
      setSelectedId(project.id);
    } catch (e) {
      report(e);
    }
  };

  const addTask = async (event: Event) => {
    event.preventDefault();
    const project = selected();
    const name = newTask().trim();
    if (!project || !name) return;
    try {
      setError("");
      await createItem(name, "task", project.id);
      setNewTask("");
      await refresh();
    } catch (e) {
      report(e);
    }
  };

  const addStep = async (event: Event, parent: Item) => {
    event.preventDefault();
    const project = selected();
    const name = newStep().trim();
    if (!project || !name) return;
    try {
      setError("");
      await createItem(name, "task", project.id, parent.id);
      setNewStep("");
      setAddingUnder(null);
      await refresh();
    } catch (e) {
      report(e);
    }
  };

  const start = async (id: number) => {
    try {
      setError("");
      await timer.start(id);
      await refresh();
    } catch (e) {
      report(e);
    }
  };

  const complete = async (item: Item, done: boolean) => {
    try {
      await completeTask(item.id, done);
      await refresh();
    } catch (e) {
      report(e);
    }
  };

  const archiveTask = async (item: Item) => {
    try {
      await archiveItem(item.id);
      await refresh();
    } catch (e) {
      report(e);
    }
  };

  const onArchive = async () => {
    const project = selected();
    if (!project || confirmArchive() !== true) return;
    if (projectRunning()) {
      setError("Finish the running timer before archiving this project.");
      return;
    }
    try {
      await archiveProject(project.id);
      setSelectedId(null);
      setConfirmArchive(false);
      await refresh();
    } catch (e) {
      report(e);
    }
  };

  return (
    <section class="mx-auto max-w-6xl">
      <header class="mb-7">
        <p class="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3">For things with a few steps</p>
        <h1 class="mt-1 text-[25px] font-semibold tracking-[-0.025em] text-ink">Projects</h1>
        <p class="mt-1.5 max-w-[54ch] text-[12.5px] leading-relaxed text-ink-2">
          A project keeps related tasks and their time together. Everyday errands can stay on Today.
        </p>
      </header>

      <Show when={error()}><p class="mb-4 text-[12px] text-fault" role="alert">{error()}</p></Show>

      <div class="grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside>
          <form class="mb-4 flex items-center gap-1 rounded-md border border-line bg-inset/70 px-1 focus-within:border-accent-dim" onSubmit={addProject}>
            <input
              class={field}
              value={newProject()}
              onInput={(event) => setNewProject(event.currentTarget.value)}
              placeholder="A project you care about"
              aria-label="Project name"
            />
            <button class="mr-0.5 flex size-7 items-center justify-center rounded bg-white/6 text-ink-2 transition-colors hover:bg-accent hover:text-on-accent" aria-label="Create project">
              <IconPlus width={13} height={13} />
            </button>
          </form>

          <Show when={projects().length > 0} fallback={
            <div class="flex items-center gap-3 border-y border-line py-3">
              <img src={projectArt} alt="" class="w-16 shrink-0 opacity-80" />
              <div>
              <p class="text-[12px] font-medium text-ink-2">No projects yet.</p>
              <p class="mt-1 text-[11.5px] leading-relaxed text-ink-3">
                Create one for a trip, a home project, or something you are learning. Add the next task when you are ready.
              </p>
              </div>
            </div>
          }>
            <nav aria-label="Projects" class="border-t border-line">
              <For each={projects()}>
                {(project) => {
                  const count = () => items().filter((item) => item.project_id === project.id && item.kind === "task" && !item.is_completed).length;
                  const seconds = () => items()
                    .filter((item) => item.project_id === project.id)
                    .reduce((total, item) => total + (totals().get(item.id) ?? 0), 0);
                  return (
                    <button
                      class={`flex min-h-12 w-full items-center gap-2.5 border-b border-line px-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-accent-dim ${selectedId() === project.id ? "bg-white/5" : "hover:bg-white/3"}`}
                      onClick={() => { setSelectedId(project.id); setConfirmArchive(false); }}
                      aria-current={selectedId() === project.id ? "true" : undefined}
                    >
                      <IconFolder width={14} height={14} class="shrink-0 text-ink-3" />
                      <span class="min-w-0 flex-1 truncate text-[12.5px] font-medium text-ink-2">{project.name}</span>
                      <span class="font-mono text-[10.5px] text-ink-3">{count()}</span>
                      <span class="w-10 text-right font-mono text-[10.5px] text-ink-3">{humanDuration(seconds())}</span>
                    </button>
                  );
                }}
              </For>
            </nav>
          </Show>
        </aside>

        <Show when={selected()} keyed fallback={
          <div class="flex min-h-56 flex-col justify-center border-y border-line px-5 py-6">
            <p class="text-[14px] font-medium text-ink">A place for the next few steps.</p>
            <p class="mt-2 max-w-[48ch] text-[12px] leading-relaxed text-ink-3">
              Create a project on the left to collect its tasks and see the time you spend on them together.
            </p>
          </div>
        }>
          {(project) => (
            <section class="min-w-0">
              <div class="mb-5 flex items-start justify-between gap-4 border-b border-line pb-4">
                <div class="min-w-0">
                  <p class="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-3">Project</p>
                  <h2 class="mt-1 truncate text-[19px] font-semibold tracking-[-0.02em] text-ink" title={project.name}>{project.name}</h2>
                </div>
                <div class="flex shrink-0 items-center gap-3">
                  <div class="text-right">
                  <p class="font-mono text-[17px] text-ink">{humanDuration(projectTotal())}</p>
                    <p class="text-[10px] text-ink-3">tracked total</p>
                  </div>
                  <button
                    class={`${secondaryButton} ${confirmArchive() ? "text-fault" : ""}`}
                    onClick={() => confirmArchive() ? void onArchive() : setConfirmArchive(true)}
                    disabled={projectRunning()}
                    title={projectRunning() ? "Finish the running timer before archiving this project" : "Archive project"}
                  >
                    <IconArchive width={13} height={13} />
                    {confirmArchive() ? "Archive project?" : "Archive"}
                  </button>
                </div>
              </div>

              <p class="mb-2 text-[11px] text-ink-3">
                {openItems().length} {openItems().length === 1 ? "next step" : "next steps"}
              </p>
              <form class="mb-3 flex items-center gap-2 rounded-md border border-line bg-inset/70 px-1 focus-within:border-accent-dim" onSubmit={addTask}>
                <IconPlus class="ml-1 shrink-0 text-ink-3" width={14} height={14} />
                <input
                  class={field}
                  value={newTask()}
                  onInput={(event) => setNewTask(event.currentTarget.value)}
                  placeholder={`What is the next step for ${project.name}?`}
                  aria-label={`Add a task to ${project.name}`}
                />
                <button class="mr-0.5 flex size-7 items-center justify-center rounded bg-white/6 text-ink-2 transition-colors hover:bg-accent hover:text-on-accent" aria-label="Add task">
                  <IconPlus width={13} height={13} />
                </button>
              </form>

              <Show when={rootItems().length > 0} fallback={
                <div class="flex items-center gap-5 border-y border-line py-4">
                  <img src={projectArt} alt="" class="w-24 shrink-0 opacity-75" />
                  <div>
                  <p class="text-[12px] font-medium text-ink-2">Every project starts with one next step.</p>
                  <p class="mt-1 text-[11.5px] text-ink-3">It does not need to be the whole plan. Add what would help you begin.</p>
                  </div>
                </div>
              }>
                <div class="border-t border-line">
                  <For each={rootItems()}>
                    {(item) => {
                      const children = () => childrenOf(item.id);
                      const hasOpenChildren = () => children().some((child) => !child.is_completed);
                      return (
                      <div>
                      <ItemRow
                        item={item}
                        seconds={totals().get(item.id) ?? 0}
                        running={timer.taskId() === item.id && timer.status() === "running"}
                        active={(timer.taskId() === item.id || children().some((child) => child.id === timer.taskId())) && timer.status() !== "idle"}
                        startDisabled={children().some((child) => child.id === timer.taskId())}
                        onStart={() => void start(item.id)}
                        onComplete={(done) => void complete(item, done)}
                        onArchive={() => void archiveTask(item)}
                        childCount={children().length}
                        childrenOpen={isExpanded(item.id)}
                        checkboxDisabled={!item.is_completed && hasOpenChildren()}
                        onToggleChildren={() => setCollapsed((current) => {
                          const next = new Set(current);
                          if (isExpanded(item.id)) next.add(item.id); else next.delete(item.id);
                          return next;
                        })}
                        onAddChild={!item.is_completed ? () => { setAddingUnder(item.id); setCollapsed((current) => { const next = new Set(current); next.delete(item.id); return next; }); } : undefined}
                      />
                      <Show when={isExpanded(item.id)}>
                        <div class="ml-7 border-l border-line pl-3">
                          <For each={children()}>
                            {(child) => (
                              <ItemRow
                                item={child}
                                seconds={totals().get(child.id) ?? 0}
                                running={timer.taskId() === child.id && timer.status() === "running"}
                                active={timer.taskId() === child.id && timer.status() !== "idle"}
                                onStart={() => void start(child.id)}
                                onComplete={(done) => void complete(child, done)}
                                onArchive={() => void archiveTask(child)}
                              />
                            )}
                          </For>
                          <Show when={addingUnder() === item.id}>
                            <form class="flex min-h-10 items-center gap-2 border-b border-line" onSubmit={(event) => void addStep(event, item)}>
                              <input
                                class={`${field} h-8`}
                                value={newStep()}
                                onInput={(event) => setNewStep(event.currentTarget.value)}
                                placeholder="Name this smaller step"
                                aria-label={`Smaller step under ${item.name}`}
                                autofocus
                              />
                              <button class="text-[11px] font-medium text-accent hover:text-ink" disabled={!newStep().trim()}>Add step</button>
                              <button type="button" class="text-[11px] text-ink-3 hover:text-ink" onClick={() => setAddingUnder(null)}>Cancel</button>
                            </form>
                          </Show>
                        </div>
                      </Show>
                      </div>
                    );}}
                  </For>
                </div>
              </Show>

              <Show when={projectSessions().length > 0}>
                <div class="mt-7">
                  <h3 class="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-3">Time today</h3>
                  <For each={projectSessions()}>
                    {(session) => (
                      <div class="flex min-h-9 items-center justify-between gap-3 border-b border-line px-1">
                        <span class="min-w-0 truncate text-[11.5px] text-ink-2">{session.task_name}</span>
                        <span class="shrink-0 font-mono text-[11px] text-ink-3">
                          {session.ended_at == null ? "In progress · " : ""}
                          {humanDuration(session.ended_at == null ? timer.elapsed() : session.duration_secs)}
                        </span>
                      </div>
                    )}
                  </For>
                </div>
              </Show>
            </section>
          )}
        </Show>
      </div>
    </section>
  );
}
