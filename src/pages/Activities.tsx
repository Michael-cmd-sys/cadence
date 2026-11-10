import { For, Show, createMemo, createSignal, onCleanup } from "solid-js";
import { useNavigate } from "@solidjs/router";
import IconPlus from "~icons/lucide/plus";
import IconWind from "~icons/lucide/wind";
import ItemRow from "../components/ItemRow";
import { archiveItem, createItem, itemTimeTotals, listItems, todaySessions } from "../tasks";
import type { ItemRow as Item, SessionRow } from "../tasks";
import { clockFromEpoch } from "../tasks";
import { paths } from "../paths";
import { createTimerStore, formatElapsed, humanDuration } from "../timer";
import activityArt from "../assets/empty-activity-rhythm.svg";
import timeArt from "../assets/empty-time.svg";

const field =
  "h-10 min-w-0 flex-1 bg-transparent px-3 text-[14px] text-ink outline-none placeholder:text-ink-3";
const starterActivities = ["Reading", "Walking", "Cooking"];
const quietButton =
  "inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[11.5px] font-medium text-ink-2 transition-colors hover:bg-white/6 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dim";

export default function Activities() {
  const timer = createTimerStore();
  const navigate = useNavigate();
  const [items, setItems] = createSignal<Item[]>([]);
  const [sessions, setSessions] = createSignal<SessionRow[]>([]);
  const [timeTotals, setTimeTotals] = createSignal<Map<number, number>>(new Map());
  const [name, setName] = createSignal("");
  const [error, setError] = createSignal("");
  let input: HTMLInputElement | undefined;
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
      input?.focus();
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

  const takeQuietMinute = async (event: MouseEvent) => {
    event.preventDefault();
    try {
      await timer.pause();
      navigate(paths.breathe);
    } catch (e) {
      report(e);
    }
  };

  const useStarterActivity = (activity: string) => {
    setName(activity);
    input?.focus();
  };

  return (
    <section class="w-full">
      <header class="mb-7 border-b border-line pb-5">
        <p class="text-[13px] text-ink-3">Things you do more than once</p>
        <h1 class="mt-1 text-[30px] font-semibold tracking-[-0.03em] text-ink">Activities</h1>
        <p class="mt-2 max-w-[62ch] text-[14px] leading-relaxed text-ink-2">
          Save a routine or a time category. Start it when you begin; its time adds up across sessions.
        </p>
      </header>

      <Show when={error()}><p class="mb-4 text-[12px] text-fault" role="alert">{error()}</p></Show>

      <div class="grid gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)] 2xl:gap-14">
        <section>
          <div class="mb-4 flex items-baseline justify-between gap-3">
            <h2 class="text-[18px] font-semibold text-ink">Your regulars</h2>
            <span class="text-[12px] text-ink-3">Total time</span>
          </div>
          <form class="mb-5 flex min-h-12 items-center gap-2 rounded-md border border-line-strong bg-inset/70 px-2 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent" onSubmit={addActivity}>
            <IconPlus class="ml-1 shrink-0 text-ink-3" width={14} height={14} />
            <input
              ref={input}
              class={field}
              value={name()}
              onInput={(event) => setName(event.currentTarget.value)}
              placeholder="Add an activity you want to make time for"
              aria-label="Activity name"
              required
            />
            <button type="submit" class="mr-0.5 inline-flex h-9 shrink-0 items-center gap-1.5 rounded bg-accent px-3 text-[13px] font-semibold text-on-accent transition-colors hover:bg-accent-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" aria-label="Add activity">
              <IconPlus width={14} height={14} />
              Add activity
            </button>
          </form>

          <Show when={activities().length > 0} fallback={
            <div class="grid min-h-[min(58vh,440px)] grid-cols-1 items-center gap-8 border-y border-line bg-raised/30 px-6 py-8 lg:grid-cols-[minmax(0,1fr)_220px] lg:px-8">
              <div>
                <h3 class="text-[21px] font-semibold tracking-[-0.02em] text-ink">Make room for a regular.</h3>
                <p class="mt-2 max-w-[48ch] text-[14px] leading-relaxed text-ink-2">
                  Name something you return to. Start its timer when you begin; each session adds to its history.
                </p>
                <div class="mt-5 flex flex-wrap gap-2" role="group" aria-label="Activity ideas">
                  <For each={starterActivities}>
                    {(activity) => (
                      <button type="button" class="min-h-9 rounded border border-line-strong px-2.5 text-[12px] text-ink-2 transition-colors hover:border-accent-dim hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" onClick={() => useStarterActivity(activity)}>
                        {activity}
                      </button>
                    )}
                  </For>
                </div>
              </div>
              <img src={activityArt} alt="" class="mx-auto w-52 max-w-full opacity-90" />
            </div>
          }>
            <div class="border-t border-line">
              <For each={activities()} keyed={(item) => item.id}>
                {(item) => (
                  <ItemRow
                    item={() => item()}
                    seconds={() => trackedTotals().get(item().id) ?? 0}
                    running={() => timer.taskId() === item().id && timer.status() === "running"}
                    onStart={() => void start(item().id)}
                    active={() => timer.taskId() === item().id && timer.status() !== "idle"}
                    onArchive={() => void archive(item().id)}
                  />
                )}
              </For>
            </div>
          </Show>
        </section>

        <section>
          <div class="mb-3 flex items-baseline justify-between gap-4">
            <div>
              <h2 class="text-[18px] font-semibold text-ink">Today</h2>
              <p class="mt-1 text-[13px] text-ink-3">Activity time logged today.</p>
            </div>
            <span class="font-mono text-[13px] text-ink-2">
              {humanDuration([...todayTotals().values()].reduce((sum, seconds) => sum + seconds, 0))}
            </span>
          </div>

          <Show when={activitySessions().length > 0} fallback={
            <div class="min-h-[min(58vh,440px)] border-y border-line py-7">
              <p class="text-[16px] font-medium text-ink-2">No sessions yet today.</p>
              <p class="mt-2 max-w-[38ch] text-[13px] leading-relaxed text-ink-3">
                Start one of your regulars to see when you did it and how long it took. Your activity list stays available for next time.
              </p>
              <img src={timeArt} alt="" class="mt-8 w-44 opacity-75" />
            </div>
          }>
            <div class="border-t border-line">
              <For each={activitySessions()} keyed={(session) => session.id}>
                {(session) => {
                  const current = createMemo(session);
                  const live = createMemo(() => current().ended_at == null && timer.status() !== "idle");
                  const elapsed = createMemo(() => live() ? timer.elapsed() : current().duration_secs);
                  return (
                    <div class="grid min-h-14 grid-cols-[62px_minmax(0,1fr)_auto] items-center gap-3 border-b border-line px-1">
                      <span class="font-mono text-[12px] text-ink-3">{clockFromEpoch(current().started_at)}</span>
                      <span class="min-w-0 truncate text-[14px] font-medium text-ink-2">
                        {current().task_name}{current().ended_at == null ? " · in progress" : ""}
                      </span>
                      <span class={`font-mono text-[13px] ${live() ? "text-accent" : "text-ink-3"}`}>
                        {formatElapsed(elapsed())}
                      </span>
                    </div>
                  );
                }}
              </For>
            </div>
          </Show>

          <a href={paths.breathe} onClick={takeQuietMinute} class={`${quietButton} mt-5 border border-line`}>
            <IconWind width={14} height={14} />
            Take a quiet minute
          </a>
        </section>
      </div>
    </section>
  );
}
