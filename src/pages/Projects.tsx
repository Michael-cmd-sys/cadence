import { For, Show, createMemo, createSignal, onCleanup } from "solid-js";
import IconArchive from "~icons/lucide/archive";
import IconFolder from "~icons/lucide/folder";
import IconPlus from "~icons/lucide/plus";
import ItemRow from "../components/ItemRow";
import {
  archiveProject,
  archiveItem,
  createItem,
  createProject,
  itemTimeTotals,
  listItems,
  listProjects,
  todaySessions,
  setTaskStatus,
} from "../tasks";
import type { ItemRow as Item, ProjectRow, SessionRow, TaskStatus } from "../tasks";
import { createTimerStore, humanDuration } from "../timer";
import projectArt from "../assets/empty-project-steps.svg";

const field =
  "h-10 min-w-0 flex-1 bg-transparent px-3 text-[14px] text-ink outline-none placeholder:text-ink-3";
const starterProjects = ["Plan a trip", "Fix up a room", "Learn a skill"];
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
  let projectInput: HTMLInputElement | undefined;

  const selected = createMemo(() => projects().find((project) => project.id === selectedId()) ?? null);
  const projectItems = createMemo(() =>
    items().filter((item) => item.kind === "task" && item.project_id === selectedId()),
  );
  const rootItems = createMemo(() => projectItems().filter((item) => item.parent_id == null));
  const childrenOf = (id: number) => projectItems().filter((item) => item.parent_id === id);
  const isExpanded = (id: number) => (childrenOf(id).length > 0 && !collapsed().has(id)) || addingUnder() === id;
  const openItems = createMemo(() => projectItems().filter((item) => item.status !== "done"));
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

  const useStarterProject = (name: string) => {
    setNewProject(name);
    projectInput?.focus();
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

  const changeStatus = async (item: Item, status: TaskStatus) => {
    try {
      await setTaskStatus(item.id, status);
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
    <section class="w-full">
      <header class="mb-7 border-b border-line pb-5">
        <p class="text-[13px] text-ink-3">For things with a few steps</p>
        <h1 class="mt-1 text-[30px] font-semibold tracking-[-0.03em] text-ink">Projects</h1>
        <p class="mt-2 max-w-[62ch] text-[14px] leading-relaxed text-ink-2">
          A project keeps related tasks and their time together. Everyday errands can stay on Today.
        </p>
      </header>

      <Show when={error()}><p class="mb-4 text-[14px] text-fault" role="alert">{error()}</p></Show>

      <div class="grid gap-8 lg:grid-cols-[280px_minmax(0,1fr)] 2xl:gap-12">
        <aside>
          <form class="mb-4 flex min-h-12 items-center gap-1 rounded-md border border-line-strong bg-inset/70 px-1 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent" onSubmit={addProject}>
            <input
              ref={projectInput}
              class={field}
              value={newProject()}
              onInput={(event) => setNewProject(event.currentTarget.value)}
              placeholder="Name a project"
              aria-label="Project name"
              required
            />
            <button type="submit" class="mr-0.5 inline-flex h-9 shrink-0 items-center gap-1.5 rounded bg-accent px-3 text-[13px] font-semibold text-on-accent transition-colors hover:bg-accent-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" aria-label="Create project">
              <IconPlus width={14} height={14} />
              Create
            </button>
          </form>

          <Show when={projects().length > 0} fallback={
            <div class="border-t border-line py-5">
              <p class="text-[15px] font-medium text-ink-2">Keep Today for the quick things.</p>
              <p class="mt-2 max-w-[32ch] text-[13px] leading-relaxed text-ink-3">Make a project when one plan needs a few tasks and their time together.</p>
              <div class="mt-4 flex flex-wrap gap-2" role="group" aria-label="Project ideas">
                <For each={starterProjects}>
                  {(name) => (
                    <button type="button" class="min-h-9 rounded border border-line-strong px-2.5 text-[12px] text-ink-2 transition-colors hover:border-accent-dim hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" onClick={() => useStarterProject(name)}>
                      {name}
                    </button>
                  )}
                </For>
              </div>
            </div>
          }>
            <nav aria-label="Projects" class="border-t border-line">
              <For each={projects()} keyed={(project) => project.id}>
                {(project) => {
                  const current = createMemo(project);
                  const count = createMemo(() => items().filter((item) => item.project_id === current().id && item.kind === "task" && item.status !== "done").length);
                  const seconds = createMemo(() => items()
                    .filter((item) => item.project_id === current().id)
                    .reduce((total, item) => total + (totals().get(item.id) ?? 0), 0));
                  return (
                    <button
                      class={`flex min-h-14 w-full items-center gap-3 border-b border-line px-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-accent ${selectedId() === current().id ? "bg-white/5" : "hover:bg-white/3"}`}
                      onClick={() => { setSelectedId(current().id); setConfirmArchive(false); }}
                      aria-current={selectedId() === current().id ? "true" : undefined}
                    >
                      <IconFolder width={16} height={16} class="shrink-0 text-ink-3" />
                      <span class="min-w-0 flex-1 truncate text-[14px] font-medium text-ink-2">{current().name}</span>
                      <span class="font-mono text-[12px] text-ink-3">{count()}</span>
                      <span class="w-12 text-right font-mono text-[12px] text-ink-3">{humanDuration(seconds())}</span>
                    </button>
                  );
                }}
              </For>
            </nav>
          </Show>
        </aside>

        <Show when={selected()} keyed fallback={
          <div class="grid min-h-[min(58vh,440px)] grid-cols-1 items-center gap-8 border-y border-line bg-raised/30 px-7 py-8 lg:grid-cols-[minmax(0,1fr)_240px] lg:px-10">
            <div>
              <h2 class="text-[23px] font-semibold tracking-[-0.02em] text-ink">Give a bigger plan a home.</h2>
              <p class="mt-3 max-w-[52ch] text-[14px] leading-relaxed text-ink-2">
                Create a project for a trip, a home project, or something you are learning. Add a task, then break it into smaller checkable steps.
              </p>
              <p class="mt-5 text-[13px] text-ink-3">Start with a name in the field on the left.</p>
            </div>
            <img src={projectArt} alt="" class="mx-auto w-56 max-w-full opacity-90" />
          </div>
        }>
          {(project) => (
            <section class="min-w-0">
              <div class="mb-5 flex items-start justify-between gap-4 border-b border-line pb-4">
                <div class="min-w-0">
                  <p class="text-[12px] text-ink-3">Project</p>
                  <h2 class="mt-1 truncate text-[23px] font-semibold tracking-[-0.02em] text-ink" title={project.name}>{project.name}</h2>
                </div>
                <div class="flex shrink-0 items-center gap-3">
                  <div class="text-right">
                    <p class="font-mono text-[20px] text-ink">{humanDuration(projectTotal())}</p>
                    <p class="text-[12px] text-ink-3">total tracked</p>
                  </div>
                  <Show when={confirmArchive()} fallback={
                    <button
                      class={secondaryButton}
                      onClick={() => setConfirmArchive(true)}
                      disabled={projectRunning()}
                      title={projectRunning() ? "Finish the running timer before archiving this project" : "Archive project and its tasks"}
                    >
                      <IconArchive width={13} height={13} />
                      Archive
                    </button>
                  }>
                    <div class="flex flex-wrap items-center justify-end gap-1 rounded border border-line-strong bg-raised p-1.5" role="group" aria-label={`Archive ${project.name}`}>
                      <span class="px-2 text-[11px] text-ink-2">Hide project and tasks? Time stays logged.</span>
                      <button class="min-h-8 rounded px-2 text-[12px] text-ink-2 hover:bg-white/6 focus-visible:outline-2 focus-visible:outline-accent" onClick={() => setConfirmArchive(false)}>Keep</button>
                      <button class="min-h-8 rounded bg-fault/12 px-2.5 text-[12px] font-semibold text-fault hover:bg-fault/20 focus-visible:outline-2 focus-visible:outline-accent" onClick={() => void onArchive()}>Archive project</button>
                    </div>
                  </Show>
                </div>
              </div>

              <p class="mb-3 text-[13px] text-ink-3">
                {openItems().length} {openItems().length === 1 ? "next step" : "next steps"}
              </p>
              <form class="mb-4 flex min-h-12 items-center gap-2 rounded-md border border-line-strong bg-inset/70 px-1 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent" onSubmit={addTask}>
                <IconPlus class="ml-1 shrink-0 text-ink-3" width={14} height={14} />
                <input
                  class={field}
                  value={newTask()}
                  onInput={(event) => setNewTask(event.currentTarget.value)}
                  placeholder={`What is the next step for ${project.name}?`}
                  aria-label={`Add a task to ${project.name}`}
                  required
                />
                <button type="submit" class="mr-0.5 inline-flex h-9 shrink-0 items-center gap-1.5 rounded bg-accent px-3 text-[13px] font-semibold text-on-accent transition-colors hover:bg-accent-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" aria-label="Add task">
                  <IconPlus width={14} height={14} />
                  Add task
                </button>
              </form>

              <Show when={rootItems().length > 0} fallback={
                <div class="grid min-h-[min(42vh,340px)] grid-cols-1 items-center gap-6 border-y border-line bg-raised/30 px-6 py-7 lg:grid-cols-[minmax(0,1fr)_180px]">
                  <div>
                    <h3 class="text-[20px] font-semibold text-ink">Choose the first step.</h3>
                    <p class="mt-2 max-w-[44ch] text-[14px] leading-relaxed text-ink-2">It doesn’t need to be the whole plan. Add one thing that would help you begin.</p>
                  </div>
                  <img src={projectArt} alt="" class="mx-auto w-44 max-w-full opacity-80" />
                </div>
              }>
                <div class="border-t border-line">
                  <For each={rootItems()} keyed={(item) => item.id}>
                    {(item) => {
                      const children = createMemo(() => childrenOf(item().id));
                      const hasOpenChildren = createMemo(() => children().some((child) => child.status !== "done"));
                      return (
                      <div>
                      <ItemRow
                        item={() => item()}
                        seconds={() => totals().get(item().id) ?? 0}
                        running={() => timer.taskId() === item().id && timer.status() === "running"}
                        active={() => (timer.taskId() === item().id || children().some((child) => child.id === timer.taskId())) && timer.status() !== "idle"}
                        startDisabled={() => children().some((child) => child.id === timer.taskId())}
                        onStart={() => void start(item().id)}
                        onStatusChange={(status) => void changeStatus(item(), status)}
                        onArchive={() => void archiveTask(item())}
                        childCount={() => children().length}
                        childrenOpen={() => isExpanded(item().id)}
                        statusLocked={() => item().status !== "done" && hasOpenChildren()}
                        onToggleChildren={() => setCollapsed((current) => {
                          const next = new Set(current);
                          if (isExpanded(item().id)) next.add(item().id); else next.delete(item().id);
                          return next;
                        })}
                        onAddChild={item().status !== "done" ? () => { setAddingUnder(item().id); setCollapsed((current) => { const next = new Set(current); next.delete(item().id); return next; }); } : undefined}
                      />
                      <Show when={isExpanded(item().id)}>
                        <div class="ml-7 border-l border-line pl-3">
                          <For each={children()} keyed={(child) => child.id}>
                            {(child) => (
                              <ItemRow
                                item={() => child()}
                                seconds={() => totals().get(child().id) ?? 0}
                                running={() => timer.taskId() === child().id && timer.status() === "running"}
                                active={() => timer.taskId() === child().id && timer.status() !== "idle"}
                                onStart={() => void start(child().id)}
                                onStatusChange={(status) => void changeStatus(child(), status)}
                                onArchive={() => void archiveTask(child())}
                              />
                            )}
                          </For>
                          <Show when={addingUnder() === item().id}>
                            <form class="flex min-h-10 items-center gap-2 border-b border-line" onSubmit={(event) => void addStep(event, item())}>
                              <input
                                class={`${field} h-10 focus-visible:outline-2 focus-visible:outline-accent`}
                                value={newStep()}
                                onInput={(event) => setNewStep(event.currentTarget.value)}
                                placeholder="Name this smaller step"
                                aria-label={`Smaller step under ${item().name}`}
                                required
                                autofocus
                              />
                              <button type="submit" class="min-h-9 rounded px-3 text-[13px] font-semibold text-accent hover:bg-white/6 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent" disabled={!newStep().trim()}>Add step</button>
                              <button type="button" class="min-h-9 rounded px-3 text-[13px] text-ink-2 hover:bg-white/6 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent" onClick={() => setAddingUnder(null)}>Cancel</button>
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
                  <h3 class="mb-2 text-[12px] font-semibold text-ink-3">Time today</h3>
                  <For each={projectSessions()} keyed={(session) => session.id}>
                    {(session) => {
                      const current = createMemo(session);
                      const live = createMemo(() => current().ended_at == null && timer.status() !== "idle");
                      const duration = createMemo(() => current().ended_at == null ? timer.elapsed() : current().duration_secs);
                      return (
                      <div class="flex min-h-9 items-center justify-between gap-3 border-b border-line px-1">
                        <span class="min-w-0 truncate text-[13px] text-ink-2">{current().task_name}</span>
                        <span class="shrink-0 font-mono text-[12px] text-ink-3">
                          {live() ? "In progress · " : ""}
                          {humanDuration(duration())}
                        </span>
                      </div>
                      );
                    }}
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
