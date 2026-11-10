import { For, Show, createMemo, createSignal, onCleanup } from "solid-js";
import IconPlus from "~icons/lucide/plus";
import IconWind from "~icons/lucide/wind";
import ItemRow from "../components/ItemRow";
import { archiveItem, createItem, itemTimeTotals, listItems, todaySessions } from "../tasks";
import type { ItemRow as Item, SessionRow } from "../tasks";
import { clockFromEpoch } from "../tasks";
import { paths } from "../paths";
import { createTimerStore, formatElapsed, humanDuration } from "../timer";
import activityArt from "../assets/empty-activity.svg";

const field =
  "h-10 min-w-0 flex-1 bg-transparent px-3 text-[13px] text-ink outline-none placeholder:text-ink-3";
const quietButton =
  "inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[11.5px] font-medium text-ink-2 transition-colors hover:bg-white/6 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dim";

export default function Activities() {
  const timer = createTimerStore();
  const [items, setItems] = createSignal<Item[]>([]);
  const [sessions, setSessions] = createSignal<SessionRow[]>([]);
  const [timeTotals, setTimeTotals] = createSignal<Map<number, number>>(new Map());
  const [name, setName] = createSignal("");
  const [error, setError] = createSignal("");
  const activities = createMemo(() => items().filter((item) => item.kind === "activity"));
  const activitySessions = createMemo(() => sessions().filter((session) => session.kind === "activity"));
  const todayTotals = createMemo(() => {
    const result = new Map<number, number>();
    for (const session of activitySessions()) {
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

  const refresh = async () => {
    try {
      const [nextItems, nextSessions, nextTotals] = await Promise.all([
        listItems(),
        todaySessions(),
        itemTimeTotals(),
      ]);
      setItems(nextItems);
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

  const report = (e: unknown) => {
    if ("__TAURI_INTERNALS__" in window) setError(String(e instanceof Error ? e.message : e));
  };

  const addActivity = async (event: Event) => {
    event.preventDefault();
    const value = name().trim();
    if (!value) return;
    try {
      setError("");
      await createItem(value, "activity");
      setName("");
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

  const archive = async (id: number) => {
    try {
      await archiveItem(id);
      await refresh();
    } catch (e) {
      report(e);
    }
  };

  return (
    <section class="mx-auto max-w-6xl">
      <header class="mb-7">
        <p class="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3">Things you do more than once</p>
        <h1 class="mt-1 text-[25px] font-semibold tracking-[-0.025em] text-ink">Activities</h1>
        <p class="mt-1.5 max-w-[58ch] text-[12.5px] leading-relaxed text-ink-2">
          Save a routine or a time category. Start it when you begin; its time adds up across sessions.
        </p>
      </header>

      <Show when={error()}><p class="mb-4 text-[12px] text-fault" role="alert">{error()}</p></Show>

      <div class="grid gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(300px,0.95fr)]">
        <section>
          <div class="mb-3 flex items-baseline justify-between gap-3">
            <h2 class="text-[14px] font-semibold text-ink">Your regulars</h2>
            <span class="text-[10.5px] text-ink-3">Total time</span>
          </div>
          <form class="mb-3 flex items-center gap-2 rounded-md border border-line bg-inset/70 px-1.5 focus-within:border-accent-dim" onSubmit={addActivity}>
            <IconPlus class="ml-1 shrink-0 text-ink-3" width={14} height={14} />
            <input
              class={field}
              value={name()}
              onInput={(event) => setName(event.currentTarget.value)}
              placeholder="Add an activity you want to make time for"
              aria-label="Activity name"
            />
            <button class="mr-0.5 flex size-8 items-center justify-center rounded bg-white/6 text-ink-2 transition-colors hover:bg-accent hover:text-on-accent" aria-label="Add activity">
              <IconPlus width={14} height={14} />
            </button>
          </form>

          <Show when={activities().length > 0} fallback={
            <div class="flex items-center gap-4 border-y border-line py-3">
              <img src={activityArt} alt="" class="w-28 shrink-0 opacity-75" />
              <div>
              <p class="text-[12.5px] font-medium text-ink-2">Create your first activity.</p>
              <p class="mt-1 max-w-[48ch] text-[11.5px] leading-relaxed text-ink-3">
                Try “Read,” “Walk,” “Cooking,” “Errands,” or “Call a friend.” Start it when you begin and finish when you are done; Cadence keeps the sessions together.
              </p>
              </div>
            </div>
          }>
            <div class="border-t border-line">
              <For each={activities()}>
                {(item) => (
                  <ItemRow
                    item={item}
                    seconds={trackedTotals().get(item.id) ?? 0}
                    running={timer.taskId() === item.id && timer.status() === "running"}
                    onStart={() => void start(item.id)}
                    active={timer.taskId() === item.id && timer.status() !== "idle"}
                    onArchive={() => void archive(item.id)}
                  />
                )}
              </For>
            </div>
          </Show>
        </section>

        <section>
          <div class="mb-3 flex items-baseline justify-between gap-4">
            <div>
              <h2 class="text-[14px] font-semibold text-ink">Today</h2>
              <p class="mt-1 text-[11.5px] text-ink-3">Activity time logged today.</p>
            </div>
            <span class="font-mono text-[11px] text-ink-2">
              {humanDuration([...todayTotals().values()].reduce((sum, seconds) => sum + seconds, 0))}
            </span>
          </div>

          <Show when={activitySessions().length > 0} fallback={
            <div class="border-y border-line py-4">
              <p class="text-[12px] font-medium text-ink-2">No activity time logged today.</p>
              <p class="mt-1 text-[11.5px] leading-relaxed text-ink-3">
                Start an activity when you do it and its session will show up here. You can use the same activity again tomorrow.
              </p>
            </div>
          }>
            <div class="border-t border-line">
              <For each={activitySessions()}>
                {(session) => {
                  const live = session.ended_at == null && timer.status() !== "idle";
                  return (
                    <div class="grid min-h-11 grid-cols-[52px_minmax(0,1fr)_auto] items-center gap-3 border-b border-line px-1">
                      <span class="font-mono text-[10.5px] text-ink-3">{clockFromEpoch(session.started_at)}</span>
                      <span class="min-w-0 truncate text-[12px] font-medium text-ink-2">
                        {session.task_name}{session.ended_at == null ? " · in progress" : ""}
                      </span>
                      <span class={`font-mono text-[11px] ${live ? "text-accent" : "text-ink-3"}`}>
                        {formatElapsed(live ? timer.elapsed() : session.duration_secs)}
                      </span>
                    </div>
                  );
                }}
              </For>
            </div>
          </Show>

          <a href={paths.breathe} class={`${quietButton} mt-5 border border-line`}>
            <IconWind width={14} height={14} />
            Take a quiet minute
          </a>
        </section>
      </div>
    </section>
  );
}
