import { For, Show, createSignal } from "solid-js";
import { createTimerStore, formatElapsed } from "../timer";
import { clockFromEpoch, createTask, listTasks, todaySessions } from "../tasks";
import type { SessionRow, TaskRow } from "../tasks";
import "../App.css";

function Home() {
  const timer = createTimerStore();
  const [tasks, setTasks] = createSignal<TaskRow[]>([]);
  const [selectedId, setSelectedId] = createSignal<number | null>(null);
  const [newName, setNewName] = createSignal("");
  const [sessions, setSessions] = createSignal<SessionRow[]>([]);
  const [error, setError] = createSignal("");

  const refreshTasks = async () => {
    try {
      const rows = await listTasks();
      setTasks(rows);
      setSelectedId((cur) => cur ?? rows[0]?.id ?? null);
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    }
  };

  const refreshSessions = async () => {
    try {
      setSessions(await todaySessions());
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    }
  };

  // Solid runs component bodies once per mount: inline async kicks are the
  // idiomatic load-time side effect (no onMount in favor of refs/signals).
  void refreshTasks();
  void refreshSessions();

  const addTask = async (e: Event) => {
    e.preventDefault();
    const name = newName();
    if (!name.trim()) return;
    try {
      setError("");
      const task = await createTask(name);
      setNewName("");
      setSelectedId(task.id);
      await refreshTasks();
    } catch (err) {
      setError(String(err instanceof Error ? err.message : err));
    }
  };

  const startWithTask = async () => {
    if (!selectedId()) return;
    try {
      setError("");
      await timer.start(selectedId()!);
      await refreshSessions();
    } catch (err) {
      setError(String(err instanceof Error ? err.message : err));
    }
  };

  const stopAndRecord = async () => {
    try {
      setError("");
      await timer.stop();
      await refreshSessions();
    } catch (err) {
      setError(String(err instanceof Error ? err.message : err));
    }
  };

  const startDisabled = () => timer.status() === "running" || !selectedId();

  return (
    <main class="container">
      <h1>Cadence</h1>
      <span>The app made to help your cadence on the work you value most.</span>

      <section class="timer-panel">
        <div class="timer-display">{timer.label()}</div>
        <div class="timer-status">
          Status: {timer.status()}
          <Show when={timer.taskName()}>
            {" "}
            · {timer.taskName()}
          </Show>
        </div>
        <div class="row timer-controls">
          <button onClick={() => void startWithTask()} disabled={startDisabled()}>
            Start
          </button>
          <button
            onClick={() =>
              void (timer.status() === "running"
                ? timer.pause()
                : timer.start())
            }
            disabled={timer.status() === "idle"}
          >
            {timer.status() === "running" ? "Pause" : "Continue"}
          </button>
          <button
            onClick={() => void stopAndRecord()}
            disabled={timer.status() === "idle"}
          >
            Stop
          </button>
          <button
            onClick={() => void stopAndRecord()}
            disabled={timer.status() === "idle"}
          >
            Reset
          </button>
        </div>
        <p class="hint">
          Start records a session for the picked task; Stop finalizes it. The
          floating pill mirrors this timer — pause / continue from either.
        </p>
      </section>

      <section class="task-panel">
        <h3>What are you working on?</h3>
        <form class="row task-picker" onSubmit={addTask}>
          <input
            id="task-input"
            name="task-input"
            value={newName()}
            onInput={(e) => setNewName(e.currentTarget.value)}
            placeholder="New task name…"
          />
          <button type="submit" disabled={!newName().trim()}>
            Add task
          </button>
        </form>
        <div class="row task-picker">
          <select
            id="task-select"
            value={selectedId() ?? ""}
            onChange={(e) =>
              setSelectedId(
                e.currentTarget.value ? Number(e.currentTarget.value) : null,
              )
            }
          >
            <For each={tasks()}>
              {(t) => <option value={t.id}>{t.name}</option>}
            </For>
          </select>
        </div>
        <Show when={error()}>
          <p class="error-line">{error()}</p>
        </Show>
      </section>

      <section class="sessions-panel">
        <h3>Today</h3>
        <Show
          when={sessions().length > 0}
          fallback={
            <p class="hint">
              No sessions yet — start a task and this fills itself.
            </p>
          }
        >
          <div class="sessions-list">
            <For each={sessions()}>
              {(s) => (
                <div class="session-row">
                  <span class="session-task" title={s.task_name}>
                    {s.task_name}
                  </span>
                  <span class="session-time">
                    {clockFromEpoch(s.started_at)}
                    {s.ended_at != null ? ` – ${clockFromEpoch(s.ended_at)}` : ""}
                  </span>
                  <span class="session-dur">{formatElapsed(s.duration_secs)}</span>
                </div>
              )}
            </For>
          </div>
        </Show>
      </section>
    </main>
  );
}

export default Home;
