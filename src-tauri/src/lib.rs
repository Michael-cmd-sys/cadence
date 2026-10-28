use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{
    menu::{MenuBuilder, MenuItemBuilder},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, State, WindowEvent,
};
use chrono::{Local, TimeZone};
use sqlx::Row;

mod db;

use db::Db;

#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "lowercase")]
enum TimerStatus {
    Idle,
    Running,
    Paused,
}

#[derive(Debug, Clone, serde::Serialize)]
struct TimerState {
    status: TimerStatus,
    /// Whole seconds elapsed (accumulated + current run).
    elapsed_secs: u64,
    task_id: Option<i64>,
    task_name: Option<String>,
}

struct TimerInner {
    status: TimerStatus,
    accumulated_secs: u64,
    started_at: Option<Instant>,
    task_id: Option<i64>,
    task_name: Option<String>,
    /// Open session row while (and only while) a task timer is live.
    session_id: Option<i64>,
}

impl Default for TimerInner {
    fn default() -> Self {
        Self {
            status: TimerStatus::Idle,
            accumulated_secs: 0,
            started_at: None,
            task_id: None,
            task_name: None,
            session_id: None,
        }
    }
}

impl TimerInner {
    fn snapshot(&self) -> TimerState {
        let current = match (self.status, self.started_at) {
            (TimerStatus::Running, Some(t)) => t.elapsed().as_secs(),
            _ => 0,
        };
        TimerState {
            status: self.status,
            elapsed_secs: self.accumulated_secs + current,
            task_id: self.task_id,
            task_name: self.task_name.clone(),
        }
    }

    /// Begin (or resume) running; keeps accumulated progress across pauses.
    fn run(&mut self) {
        if self.status != TimerStatus::Running {
            self.started_at = Some(Instant::now());
            self.status = TimerStatus::Running;
        }
    }

    /// Pause: fold the current run into accumulated, keep the session open.
    fn pause(&mut self) {
        if self.status == TimerStatus::Running {
            if let Some(t) = self.started_at.take() {
                self.accumulated_secs += t.elapsed().as_secs();
            }
            self.status = TimerStatus::Paused;
        }
    }

    /// Stop for good. If an open session is attached, returns (session id,
    /// worked seconds) so the caller can persist it. Worked seconds exclude
    /// paused time; resets the face to Idle.
    fn stop(&mut self) -> Option<(i64, u64)> {
        if let Some(t) = self.started_at.take() {
            self.accumulated_secs += t.elapsed().as_secs();
        }
        self.status = TimerStatus::Idle;
        // Keep task_id/task_name loaded: the next Start (pill, tray) resumes
        // the same task with a *fresh* session row instead of slipping into
        // an unrecorded stopwatch run.
        let fin = self
            .session_id
            .take()
            .map(|sid| (sid, self.accumulated_secs));
        self.accumulated_secs = 0;
        fin
    }
}

fn emit_state(app: &AppHandle, inner: &TimerInner) {
    let _ = app.emit("timer://state", inner.snapshot());
}

/// Show a window: unminimize, unhide, focus — the Telegram/Discord restore.
fn show_window(app: &AppHandle, label: &str) {
    if let Some(window) = app.get_webview_window(label) {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

// ---------------------------------------------------------------------------
// Timer impls — every entry point (main window, pill, tray) funnels through
// these, so a timer run with a task *always* records its session regardless
// of where it was started or stopped.
// ---------------------------------------------------------------------------

async fn timer_start_impl(
    app: &AppHandle,
    db: &Db,
    inner: &Mutex<TimerInner>,
    task_id: Option<i64>,
) -> Result<TimerState, String> {
    // 1) Decide what to do without any DB awaits under the lock.
    let target = {
        let g = inner.lock().unwrap();
        if g.status == TimerStatus::Running {
            return Ok(g.snapshot()); // already running: no-op
        }
        match task_id {
            Some(id) => {
                let busy = g.session_id.is_some();
                if busy && g.task_id != Some(id) {
                    return Err("Stop the current session before switching tasks.".into());
                }
                Some(id)
            }
            None => g.task_id,
        }
    };

    // 2) If the face starts fresh (Idle) for a task, open its session row.
    //    A paused resume keeps the existing session.
    let fresh_session =
        target.is_some() && inner.lock().unwrap().session_id.is_none();
    let session = match (fresh_session, target) {
        (true, Some(id)) => Some(create_session(db, id).await?),
        _ => None,
    };

    // 3) Apply + emit under the lock.
    let snap = {
        let mut g = inner.lock().unwrap();
        if let Some((req_task, sid, name)) = session {
            // Fresh session: discard any accumulated taskless stopwatch time
            // so it can never bleed into this task's record.
            g.accumulated_secs = 0;
            g.started_at = None;
            g.task_id = Some(req_task);
            g.task_name = Some(name);
            g.session_id = Some(sid);
        }
        g.run();
        let snap = g.snapshot();
        emit_state(app, &g);
        snap
    };
    Ok(snap)
}

async fn timer_pause_impl(app: &AppHandle, inner: &Mutex<TimerInner>) -> TimerState {
    let snap = {
        let mut g = inner.lock().unwrap();
        g.pause();
        let snap = g.snapshot();
        emit_state(app, &g);
        snap
    };
    snap
}

/// Finish: persist the session (if one is open) and reset the timer face.
async fn timer_stop_impl(
    app: &AppHandle,
    db: &Db,
    inner: &Mutex<TimerInner>,
) -> Result<TimerState, String> {
    let (fin, snap) = {
        let mut g = inner.lock().unwrap();
        let fin = g.stop();
        let snap = g.snapshot();
        emit_state(app, &g);
        (fin, snap)
    };
    if let Some((sid, worked_secs)) = fin {
        finalize_session(db, sid, worked_secs).await?;
    }
    Ok(snap)
}

// ---------------------------------------------------------------------------
// SQL helpers
// ---------------------------------------------------------------------------

/// Validate that the task exists, open a fresh session row, and return
/// (task id, session id, task name).
async fn create_session(db: &Db, task_id: i64) -> Result<(i64, i64, String), String> {
    let mut conn = db.acquire().await.map_err(|e| format!("db: {e}"))?;
    let row = sqlx::query("SELECT name FROM tasks WHERE id = ?1")
        .bind(task_id)
        .fetch_one(&mut *conn)
        .await
        .map_err(|e| format!("task {task_id} not found: {e}"))?;
    let name: String = row.get("name");

    let now = chrono::Utc::now().timestamp();
    let result = sqlx::query(
        "INSERT INTO sessions (task_id, started_at, ended_at, duration_secs) \
         VALUES (?1, ?2, NULL, 0)",
    )
    .bind(task_id)
    .bind(now)
    .execute(&mut *conn)
    .await
    .map_err(|e| format!("insert session: {e}"))?;
    Ok((task_id, result.last_insert_rowid(), name))
}

async fn finalize_session(db: &Db, session_id: i64, worked_secs: u64) -> Result<(), String> {
    let now = chrono::Utc::now().timestamp();
    sqlx::query("UPDATE sessions SET ended_at = ?1, duration_secs = ?2 WHERE id = ?3")
        .bind(now)
        .bind(worked_secs as i64)
        .bind(session_id)
        .execute(db)
        .await
        .map_err(|e| format!("close session {session_id}: {e}"))?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Tauri commands (frontend + tray share the impls above)
// ---------------------------------------------------------------------------

#[derive(Debug, serde::Serialize)]
struct TaskRow {
    id: i64,
    name: String,
    is_archived: bool,
    created_at: i64,
}

#[derive(Debug, serde::Serialize)]
struct SessionRow {
    id: i64,
    task_id: i64,
    task_name: String,
    started_at: i64,
    ended_at: Option<i64>,
    duration_secs: i64,
}

#[tauri::command]
async fn timer_get_state(
    inner: State<'_, Mutex<TimerInner>>,
) -> Result<TimerState, String> {
    Ok(inner.lock().unwrap().snapshot())
}

#[tauri::command]
async fn timer_start(
    app: AppHandle,
    db: State<'_, Db>,
    inner: State<'_, Mutex<TimerInner>>,
    task_id: Option<i64>,
) -> Result<TimerState, String> {
    timer_start_impl(&app, &db, &inner, task_id).await
}

#[tauri::command]
async fn timer_pause(
    app: AppHandle,
    inner: State<'_, Mutex<TimerInner>>,
) -> Result<TimerState, String> {
    Ok(timer_pause_impl(&app, &inner).await)
}

#[tauri::command]
async fn timer_stop(
    app: AppHandle,
    db: State<'_, Db>,
    inner: State<'_, Mutex<TimerInner>>,
) -> Result<TimerState, String> {
    timer_stop_impl(&app, &db, &inner).await
}

#[tauri::command]
async fn timer_reset(
    app: AppHandle,
    db: State<'_, Db>,
    inner: State<'_, Mutex<TimerInner>>,
) -> Result<TimerState, String> {
    timer_stop_impl(&app, &db, &inner).await
}

#[tauri::command]
async fn task_create(db: State<'_, Db>, name: String) -> Result<TaskRow, String> {
    let name = name.trim().to_string();
    if name.is_empty() {
        return Err("Task name cannot be empty.".into());
    }
    if name.len() > 200 {
        return Err("Task name too long (max 200 chars).".into());
    }
    let now = chrono::Utc::now().timestamp();
    sqlx::query("INSERT INTO tasks (name, is_archived, created_at) VALUES (?1, 0, ?2)")
        .bind(&name)
        .bind(now)
        .execute(db.inner())
        .await
        .map_err(|e| format!("insert task: {e}"))?;
    let (id, name, is_archived, created_at) =
        sqlx::query_as::<_, (i64, String, i64, i64)>(
            "SELECT id, name, is_archived, created_at \
             FROM tasks WHERE lower(name) = lower(?1)",
        )
        .bind(&name)
        .fetch_one(db.inner())
        .await
        .map_err(|e| format!("select task: {e}"))?;
    Ok(TaskRow {
        id,
        name,
        is_archived: is_archived != 0,
        created_at,
    })
}

#[tauri::command]
async fn task_list(db: State<'_, Db>) -> Result<Vec<TaskRow>, String> {
    let rows = sqlx::query_as::<_, (i64, String, i64, i64)>(
        "SELECT id, name, is_archived, created_at \
         FROM tasks WHERE is_archived = 0 ORDER BY created_at DESC",
    )
    .fetch_all(db.inner())
    .await
    .map_err(|e| format!("load tasks: {e}"))?;
    Ok(rows
        .into_iter()
        .map(|(id, name, is_archived, created_at)| TaskRow {
            id,
            name,
            is_archived: is_archived != 0,
            created_at,
        })
        .collect())
}

#[tauri::command]
async fn task_archive(db: State<'_, Db>, id: i64) -> Result<(), String> {
    sqlx::query("UPDATE tasks SET is_archived = 1 WHERE id = ?1")
        .bind(id)
        .execute(db.inner())
        .await
        .map_err(|e| format!("archive task: {e}"))?;
    Ok(())
}

/// All sessions started today (local calendar day), newest first.
#[tauri::command]
async fn sessions_today(db: State<'_, Db>) -> Result<Vec<SessionRow>, String> {
    let today_start = {
        let now = Local::now();
        let midnight = now
            .date_naive()
            .and_hms_opt(0, 0, 0)
            .expect("valid midnight");
        now.timezone()
            .from_local_datetime(&midnight)
            .single()
            .map(|dt| dt.timestamp())
            .unwrap_or_else(|| now.timestamp() - 86_400)
    };
    let rows = sqlx::query_as::<_, (i64, i64, String, i64, Option<i64>, i64)>(
        "SELECT s.id, s.task_id, t.name AS task_name, \
                s.started_at, s.ended_at, s.duration_secs \
         FROM sessions s JOIN tasks t ON t.id = s.task_id \
         WHERE s.started_at >= ?1 \
         ORDER BY s.started_at DESC",
    )
    .bind(today_start)
    .fetch_all(db.inner())
    .await
    .map_err(|e| format!("load sessions: {e}"))?;
    Ok(rows
        .into_iter()
        .map(
            |(id, task_id, task_name, started_at, ended_at, duration_secs)| SessionRow {
                id,
                task_id,
                task_name,
                started_at,
                ended_at,
                duration_secs,
            },
        )
        .collect())
}

fn spawn_ticker(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        let mut interval = tokio::time::interval(Duration::from_millis(250));
        loop {
            interval.tick().await;
            let snapshot = app
                .try_state::<Mutex<TimerInner>>()
                .map(|s| s.lock().unwrap().snapshot());
            if let Some(snap) = snapshot {
                if snap.status == TimerStatus::Running {
                    let _ = app.emit("timer://tick", snap);
                }
            }
        }
    });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(Mutex::new(TimerInner::default()))
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let handle = app.handle().clone();

            // Database: block once at startup (a few ms on a local SQLite
            // file); every later consumer reads State<Db>.
            let pool = tauri::async_runtime::block_on(async { db::init(&handle).await })
                .expect("database init");
            app.manage(pool);

            spawn_ticker(handle.clone());

            // Tray icon: keeps the app alive in the tray like Telegram/Discord.
            let show = MenuItemBuilder::new("Show Cadence").id("show").build(app)?;
            let start_pause = MenuItemBuilder::new("Start timer")
                .id("start-pause")
                .build(app)?;
            let reset = MenuItemBuilder::new("Reset timer").id("reset").build(app)?;
            let pill_toggle =
                MenuItemBuilder::new("Hide floating pill").id("pill-toggle").build(app)?;
            let quit = MenuItemBuilder::new("Quit").id("quit").build(app)?;
            let menu = MenuBuilder::new(app)
                .item(&show)
                .separator()
                .item(&start_pause)
                .item(&reset)
                .separator()
                .item(&pill_toggle)
                .separator()
                .item(&quit)
                .build()?;

            let icon = app.default_window_icon().cloned().unwrap_or_else(|| {
                tauri::image::Image::from_bytes(include_bytes!("../icons/32x32.png"))
                    .expect("tray icon")
            });

            TrayIconBuilder::new()
                .icon(icon)
                .tooltip("Cadence")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => show_window(app, "main"),
                    "start-pause" => {
                        // Same funnel as the command layer so the tray toggle
                        // also opens/pauses a recorded session.
                        let h = app.clone();
                        tauri::async_runtime::spawn(async move {
                            let running = h
                                .state::<Mutex<TimerInner>>()
                                .lock()
                                .unwrap()
                                .status
                                == TimerStatus::Running;
                            let db = h.state::<Db>();
                            let inner = h.state::<Mutex<TimerInner>>();
                            let res = if running {
                                timer_pause_impl(&h, &inner).await;
                                Ok(())
                            } else {
                                timer_start_impl(&h, &db, &inner, None).await.map(|_| ())
                            };
                            if let Err(e) = res {
                                eprintln!("[tray] timer toggle failed: {e}");
                            }
                        });
                    }
                    "reset" => {
                        let h = app.clone();
                        tauri::async_runtime::spawn(async move {
                            let db = h.state::<Db>();
                            let inner = h.state::<Mutex<TimerInner>>();
                            if let Err(e) = timer_stop_impl(&h, &db, &inner).await {
                                eprintln!("[tray] timer reset failed: {e}");
                            }
                        });
                    }
                    "pill-toggle" => {
                        if let Some(pill) = app.get_webview_window("pill") {
                            if pill.is_visible().unwrap_or(true) {
                                let _ = pill.hide();
                            } else {
                                let _ = pill.show();
                            }
                        }
                    }
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_window(tray.app_handle(), "main");
                    }
                })
                .build(app)?;

            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                tokio::time::sleep(Duration::from_millis(800)).await;
                if let Some(pill) = handle.get_webview_window("pill") {
                    let _ = pill.set_always_on_top(true);
                    if let Ok(Some(monitor)) = pill.current_monitor() {
                        let size = monitor.size();
                        let scale = monitor.scale_factor();
                        let pill_w = 248.0 * scale;
                        let x = (size.width as f64 - pill_w) / 2.0;
                        let _ = pill.set_position(tauri::Position::Physical(
                            tauri::PhysicalPosition::new(x as i32, (12.0 * scale) as i32),
                        ));
                    }
                }
            });
            Ok(())
        })
        // Close-to-tray: the main window's close button hides the app
        // (timer keeps running, pill stays up) instead of quitting.
        // Quit only via the tray menu. The pill has no close button —
        // hide it from the tray's "Hide floating pill" item instead.
        .on_window_event(|window, event| {
            if window.label() == "main" {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            timer_get_state,
            timer_start,
            timer_pause,
            timer_stop,
            timer_reset,
            task_create,
            task_list,
            task_archive,
            sessions_today
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
