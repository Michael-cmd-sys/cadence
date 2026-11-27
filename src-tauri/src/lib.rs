use chrono::{Local, TimeZone};
use sqlx::Row;
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{
    AppHandle, Emitter, Manager, State, WindowEvent,
    menu::{MenuBuilder, MenuItemBuilder},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    PhysicalPosition, PhysicalSize,
};

mod db;
mod timer;

use db::Db;
use timer::{OpenSession, Snapshot, Timer, TimerStatus};

fn show_window(app: &AppHandle, label: &str) {
    if let Some(window) = app.get_webview_window(label) {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

fn focus_pill(app: &AppHandle) {
    if let Some(pill) = app.get_webview_window("pill") {
        let _ = pill.show();
        let _ = pill.set_always_on_top(true);
    }
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.hide();
    }
}

fn restore_main(app: &AppHandle) {
    show_window(app, "main");
    if let Some(pill) = app.get_webview_window("pill") {
        let _ = pill.hide();
    }
}

// Every entry point (main window, pill, tray) funnels through these impls,
// so a timer run with a task always records its session wherever it is
// started or stopped.

async fn timer_start_impl(
    app: &AppHandle,
    db: &Db,
    inner: &Mutex<Timer>,
    task_id: Option<i64>,
) -> Result<Snapshot, String> {
    let target = {
        let g = inner.lock().unwrap();
        if g.is_running() {
            if let Some(id) = task_id
                && g.open_task_id() != Some(id) {
                    return Err("Stop the current session before switching tasks.".into());
                }
            return Ok(g.snapshot(Instant::now()));
        }
        match task_id {
            Some(id) => {
                if let Some(open) = g.open_task_id()
                    && open != id {
                        return Err("Stop the current session before switching tasks.".into());
                    }
                Some(id)
            }
            None => g.last_task_id(),
        }
    };

    let adopt = match target {
        Some(id) if inner.lock().unwrap().open_session_id().is_none() => {
            let (session_id, task_name, break_eligible) = create_session(db, id).await?;
            Some((
                OpenSession {
                    id: session_id,
                    task_id: id,
                    task_name,
                },
                break_eligible,
            ))
        }
        _ => None,
    };

    let new_session = adopt.is_some();
    let now = Instant::now();
    let snap = {
        let mut g = inner.lock().unwrap();
        if let Some((session, break_eligible)) = adopt {
            g.start(now, Some(session));
            g.set_break_eligible(break_eligible);
        } else {
            g.start(now, None);
        }
        g.snapshot(now)
    };
    if new_session {
        let _ = app.emit("sessions://changed", ());
    }
    let _ = app.emit("timer://state", snap.clone());
    Ok(snap)
}

async fn timer_pause_impl(app: &AppHandle, inner: &Mutex<Timer>) -> Snapshot {
    let now = Instant::now();
    let snap = {
        let mut g = inner.lock().unwrap();
        g.pause(now);
        g.snapshot(now)
    };
    let _ = app.emit("timer://state", snap.clone());
    snap
}

async fn timer_stop_impl(
    app: &AppHandle,
    db: &Db,
    inner: &Mutex<Timer>,
) -> Result<Snapshot, String> {
    let (fin, snap) = {
        let now = Instant::now();
        let mut g = inner.lock().unwrap();
        let fin = g.stop(now);
        let snap = g.snapshot(now);
        let _ = app.emit("timer://state", snap.clone());
        (fin, snap)
    };
    if let Some((session_id, worked_secs)) = fin {
        finalize_session(db, session_id, worked_secs).await?;
        let _ = app.emit("sessions://changed", ());
    }
    Ok(snap)
}

async fn create_session(db: &Db, task_id: i64) -> Result<(i64, String, bool), String> {
    let mut conn = db.acquire().await.map_err(|e| format!("db: {e}"))?;
    let row = sqlx::query(
        "SELECT t.name, t.kind, t.is_archived, t.is_completed, \
                COALESCE(p.is_archived, 0) AS project_is_archived \
         FROM tasks t LEFT JOIN projects p ON p.id = t.project_id WHERE t.id = ?1",
    )
        .bind(task_id)
        .fetch_one(&mut *conn)
        .await
        .map_err(|e| format!("task {task_id} not found: {e}"))?;
    let name: String = row.get("name");
    let kind: String = row.get("kind");
    let is_archived: i64 = row.get("is_archived");
    let is_completed: i64 = row.get("is_completed");
    let project_is_archived: i64 = row.get("project_is_archived");
    if is_archived != 0 {
        return Err("That item has been archived.".into());
    }
    if project_is_archived != 0 {
        return Err("That project has been archived.".into());
    }
    if kind == "task" && is_completed != 0 {
        return Err("That task is already complete.".into());
    }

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
    Ok((result.last_insert_rowid(), name, kind == "task"))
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

#[derive(Debug, serde::Serialize)]
struct TaskRow {
    id: i64,
    name: String,
    kind: String,
    project_id: Option<i64>,
    project_name: Option<String>,
    parent_id: Option<i64>,
    is_archived: bool,
    is_completed: bool,
    status: String,
    created_at: i64,
}

#[derive(Debug, serde::Serialize)]
struct ProjectRow {
    id: i64,
    name: String,
    is_archived: bool,
    created_at: i64,
}

#[derive(Debug, serde::Serialize)]
struct ItemTimeTotal {
    item_id: i64,
    duration_secs: i64,
    session_count: i64,
}

#[derive(Debug, serde::Serialize)]
struct SessionRow {
    id: i64,
    task_id: i64,
    task_name: String,
    kind: String,
    project_id: Option<i64>,
    project_name: Option<String>,
    started_at: i64,
    ended_at: Option<i64>,
    duration_secs: i64,
}

#[tauri::command]
async fn timer_get_state(inner: State<'_, Mutex<Timer>>) -> Result<Snapshot, String> {
    Ok(inner.lock().unwrap().snapshot(Instant::now()))
}

#[tauri::command]
async fn timer_start(
    app: AppHandle,
    db: State<'_, Db>,
    inner: State<'_, Mutex<Timer>>,
    task_id: Option<i64>,
) -> Result<Snapshot, String> {
    let snap = timer_start_impl(&app, &db, &inner, task_id).await?;
    if snap.status == TimerStatus::Running {
        if let Some(id) = snap.task_id {
            sqlx::query("UPDATE tasks SET status = 'in_progress', is_completed = 0 WHERE id = ?1 AND kind = 'task'")
                .bind(id)
                .execute(db.inner())
                .await
                .map_err(|e| format!("mark task in progress: {e}"))?;
        }
        focus_pill(&app);
    }
    Ok(snap)
}

#[tauri::command]
fn pill_open_main(app: AppHandle) {
    restore_main(&app);
}

#[tauri::command]
async fn timer_pause(app: AppHandle, inner: State<'_, Mutex<Timer>>) -> Result<Snapshot, String> {
    Ok(timer_pause_impl(&app, &inner).await)
}

#[tauri::command]
async fn timer_defer_break(
    app: AppHandle,
    inner: State<'_, Mutex<Timer>>,
) -> Result<Snapshot, String> {
    let snap = {
        let mut timer = inner.lock().unwrap();
        timer.defer_break_prompt(Instant::now())?;
        timer.snapshot(Instant::now())
    };
    let _ = app.emit("timer://state", snap.clone());
    Ok(snap)
}

#[tauri::command]
async fn timer_take_break(
    app: AppHandle,
    inner: State<'_, Mutex<Timer>>,
) -> Result<Snapshot, String> {
    let snap = {
        let mut timer = inner.lock().unwrap();
        timer.take_break(Instant::now())?;
        timer.snapshot(Instant::now())
    };
    let _ = app.emit("timer://state", snap.clone());
    restore_main(&app);
    let _ = app.emit_to("main", "break://breathe", ());
    Ok(snap)
}

#[tauri::command]
async fn timer_stop(
    app: AppHandle,
    db: State<'_, Db>,
    inner: State<'_, Mutex<Timer>>,
) -> Result<Snapshot, String> {
    let snap = timer_stop_impl(&app, &db, &inner).await?;
    restore_main(&app);
    Ok(snap)
}

#[tauri::command]
async fn item_create(
    db: State<'_, Db>,
    name: String,
    kind: String,
    project_id: Option<i64>,
    parent_id: Option<i64>,
) -> Result<TaskRow, String> {
    let name = name.trim().to_string();
    if name.is_empty() {
        return Err("Give it a name first.".into());
    }
    if name.len() > 200 {
        return Err("Names can be up to 200 characters.".into());
    }
    if kind != "task" && kind != "activity" {
        return Err("Choose a task or activity.".into());
    }
    if let Some(parent_id) = parent_id {
        if kind != "task" {
            return Err("Only tasks can have smaller steps.".into());
        }
        let parent = sqlx::query(
            "SELECT kind, project_id, parent_id, is_archived, is_completed \
             FROM tasks WHERE id = ?1",
        )
        .bind(parent_id)
        .fetch_optional(db.inner())
        .await
        .map_err(|e| format!("find parent task: {e}"))?
        .ok_or_else(|| "That task is no longer available.".to_string())?;
        if parent.get::<String, _>("kind") != "task"
            || parent.get::<Option<i64>, _>("parent_id").is_some()
            || parent.get::<Option<i64>, _>("project_id") != project_id
            || parent.get::<i64, _>("is_archived") != 0
            || parent.get::<i64, _>("is_completed") != 0
        {
            return Err("Choose an open project task for these smaller steps.".into());
        }
    }
    if let Some(id) = project_id {
        let active: Option<i64> = sqlx::query_scalar(
            "SELECT id FROM projects WHERE id = ?1 AND is_archived = 0",
        )
        .bind(id)
        .fetch_optional(db.inner())
        .await
        .map_err(|e| format!("find project: {e}"))?;
        if active.is_none() {
            return Err("That project is no longer available.".into());
        }
    }
    let now = chrono::Utc::now().timestamp();
    let result = sqlx::query(
        "INSERT INTO tasks (name, kind, project_id, parent_id, is_archived, is_completed, created_at) \
         VALUES (?1, ?2, ?3, ?4, 0, 0, ?5)",
    )
        .bind(&name)
        .bind(&kind)
        .bind(project_id)
        .bind(parent_id)
        .bind(now)
        .execute(db.inner())
        .await
        .map_err(|e| {
            if e.to_string().contains("UNIQUE constraint failed") {
                "An item with that name already exists here.".to_string()
            } else {
                format!("save item: {e}")
            }
        })?;
    Ok(TaskRow {
        id: result.last_insert_rowid(),
        name,
        kind,
        project_id,
        project_name: None,
        parent_id,
        is_archived: false,
        is_completed: false,
        status: "backlog".into(),
        created_at: now,
    })
}

#[tauri::command]
async fn item_list(db: State<'_, Db>) -> Result<Vec<TaskRow>, String> {
    let rows = sqlx::query_as::<_, (i64, String, String, Option<i64>, Option<String>, Option<i64>, i64, i64, String, i64)>(
        "SELECT t.id, t.name, t.kind, t.project_id, p.name, t.parent_id, t.is_archived, \
                t.is_completed, t.status, t.created_at \
         FROM tasks t LEFT JOIN projects p ON p.id = t.project_id \
         WHERE t.is_archived = 0 AND (t.project_id IS NULL OR p.is_archived = 0) \
         ORDER BY t.is_completed, t.created_at DESC",
    )
    .fetch_all(db.inner())
    .await
    .map_err(|e| format!("load tasks: {e}"))?;
    Ok(rows
        .into_iter()
        .map(|(id, name, kind, project_id, project_name, parent_id, is_archived, is_completed, status, created_at)| TaskRow {
            id,
            name,
            kind,
            project_id,
            project_name,
            parent_id,
            is_archived: is_archived != 0,
            is_completed: is_completed != 0,
            status,
            created_at,
        })
        .collect())
}

#[tauri::command]
async fn item_archive(
    db: State<'_, Db>,
    inner: State<'_, Mutex<Timer>>,
    id: i64,
) -> Result<(), String> {
    let active_id = inner.lock().unwrap().open_task_id();
    if let Some(active_id) = active_id {
        let active_child: bool = sqlx::query_scalar(
            "SELECT EXISTS(SELECT 1 FROM tasks WHERE id = ?1 AND (id = ?2 OR parent_id = ?2))",
        )
        .bind(active_id)
        .bind(id)
        .fetch_one(db.inner())
        .await
        .map_err(|e| format!("check active task: {e}"))?;
        if active_child {
            return Err("Finish the active session before archiving this task.".into());
        }
    }
    sqlx::query("UPDATE tasks SET is_archived = 1 WHERE id = ?1 OR parent_id = ?1")
        .bind(id)
        .execute(db.inner())
        .await
        .map_err(|e| format!("archive task: {e}"))?;
    Ok(())
}

#[tauri::command]
async fn item_complete(
    db: State<'_, Db>,
    inner: State<'_, Mutex<Timer>>,
    id: i64,
    completed: bool,
) -> Result<(), String> {
    if completed && inner.lock().unwrap().open_task_id() == Some(id) {
        return Err("Finish the active session before completing this task.".into());
    }
    if completed {
        let open_children: i64 = sqlx::query_scalar(
            "SELECT COUNT(*) FROM tasks WHERE parent_id = ?1 AND is_archived = 0 AND is_completed = 0",
        )
        .bind(id)
        .fetch_one(db.inner())
        .await
        .map_err(|e| format!("check smaller steps: {e}"))?;
        if open_children > 0 {
            return Err("Finish the smaller steps before completing this task.".into());
        }
    }
    sqlx::query("UPDATE tasks SET is_completed = ?1, status = ?2 WHERE id = ?3 AND kind = 'task'")
        .bind(completed)
        .bind(if completed { "done" } else { "backlog" })
        .bind(id)
        .execute(db.inner())
        .await
        .map_err(|e| format!("update task: {e}"))?;
    Ok(())
}

#[tauri::command]
async fn item_set_status(
    db: State<'_, Db>,
    inner: State<'_, Mutex<Timer>>,
    id: i64,
    status: String,
) -> Result<(), String> {
    if !matches!(status.as_str(), "backlog" | "in_progress" | "done") {
        return Err("Choose Backlog, In progress, or Done.".into());
    }
    if status == "done" {
        return item_complete(db, inner, id, true).await;
    }
    if status == "backlog" {
        let open_children: i64 = sqlx::query_scalar(
            "SELECT COUNT(*) FROM tasks WHERE parent_id = ?1 AND is_archived = 0 AND status != 'done'",
        )
        .bind(id)
        .fetch_one(db.inner())
        .await
        .map_err(|e| format!("check smaller steps: {e}"))?;
        if open_children > 0 {
            return Err("Finish or move the smaller steps first.".into());
        }
    }
    if inner.lock().unwrap().open_task_id() == Some(id) && status != "in_progress" {
        return Err("Finish the active session before moving this task back.".into());
    }
    sqlx::query("UPDATE tasks SET status = ?1, is_completed = 0 WHERE id = ?2 AND kind = 'task'")
        .bind(status)
        .bind(id)
        .execute(db.inner())
        .await
        .map_err(|e| format!("update task: {e}"))?;
    Ok(())
}

#[tauri::command]
async fn item_time_totals(db: State<'_, Db>) -> Result<Vec<ItemTimeTotal>, String> {
    let rows = sqlx::query_as::<_, (i64, i64, i64)>(
        "SELECT task_id, COALESCE(SUM(duration_secs), 0), COUNT(*) \
         FROM sessions GROUP BY task_id",
    )
    .fetch_all(db.inner())
    .await
    .map_err(|e| format!("load item time totals: {e}"))?;
    Ok(rows
        .into_iter()
        .map(|(item_id, duration_secs, session_count)| ItemTimeTotal {
            item_id,
            duration_secs,
            session_count,
        })
        .collect())
}

#[tauri::command]
async fn project_create(db: State<'_, Db>, name: String) -> Result<ProjectRow, String> {
    let name = name.trim().to_string();
    if name.is_empty() {
        return Err("Give your project a name first.".into());
    }
    if name.len() > 200 {
        return Err("Project names can be up to 200 characters.".into());
    }
    let now = chrono::Utc::now().timestamp();
    let result = sqlx::query(
        "INSERT INTO projects (name, is_archived, created_at) VALUES (?1, 0, ?2)",
    )
    .bind(&name)
    .bind(now)
    .execute(db.inner())
    .await
    .map_err(|e| {
        if e.to_string().contains("UNIQUE constraint failed") {
            "A project with that name already exists.".to_string()
        } else {
            format!("save project: {e}")
        }
    })?;
    Ok(ProjectRow {
        id: result.last_insert_rowid(),
        name,
        is_archived: false,
        created_at: now,
    })
}

#[tauri::command]
async fn project_list(db: State<'_, Db>) -> Result<Vec<ProjectRow>, String> {
    let rows = sqlx::query_as::<_, (i64, String, i64, i64)>(
        "SELECT id, name, is_archived, created_at FROM projects \
         WHERE is_archived = 0 ORDER BY created_at DESC",
    )
    .fetch_all(db.inner())
    .await
    .map_err(|e| format!("load projects: {e}"))?;
    Ok(rows
        .into_iter()
        .map(|(id, name, is_archived, created_at)| ProjectRow {
            id,
            name,
            is_archived: is_archived != 0,
            created_at,
        })
        .collect())
}

#[tauri::command]
async fn project_archive(
    db: State<'_, Db>,
    inner: State<'_, Mutex<Timer>>,
    id: i64,
) -> Result<(), String> {
    let active_id = inner.lock().unwrap().open_task_id();
    if let Some(active_id) = active_id {
        let active_in_project: bool = sqlx::query_scalar(
            "SELECT EXISTS(SELECT 1 FROM tasks WHERE id = ?1 AND project_id = ?2)",
        )
        .bind(active_id)
        .bind(id)
        .fetch_one(db.inner())
        .await
        .map_err(|e| format!("check active project task: {e}"))?;
        if active_in_project {
            return Err("Finish the active session before archiving this project.".into());
        }
    }
    let mut tx = db.begin().await.map_err(|e| format!("start project archive: {e}"))?;
    sqlx::query("UPDATE tasks SET is_archived = 1 WHERE project_id = ?1")
        .bind(id)
        .execute(&mut *tx)
        .await
        .map_err(|e| format!("archive project tasks: {e}"))?;
    sqlx::query("UPDATE projects SET is_archived = 1 WHERE id = ?1")
        .bind(id)
        .execute(&mut *tx)
        .await
        .map_err(|e| format!("archive project: {e}"))?;
    tx.commit().await.map_err(|e| format!("finish project archive: {e}"))?;
    Ok(())
}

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
    let rows = sqlx::query_as::<
        _,
        (i64, i64, String, String, Option<i64>, Option<String>, i64, Option<i64>, i64),
    >(
        "SELECT s.id, s.task_id, t.name AS task_name, t.kind, t.project_id, p.name, \
                s.started_at, s.ended_at, s.duration_secs \
         FROM sessions s JOIN tasks t ON t.id = s.task_id \
         LEFT JOIN projects p ON p.id = t.project_id \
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
            |(id, task_id, task_name, kind, project_id, project_name, started_at, ended_at, duration_secs)| SessionRow {
                id,
                task_id,
                task_name,
                kind,
                project_id,
                project_name,
                started_at,
                ended_at,
                duration_secs,
            },
        )
        .collect())
}

/// Cursor is over the window's outer bounds with `margin` px forgiveness.
/// A poll drives the pill's hover state because mouseenter cannot fire while
/// the pill window is click-through.
fn cursor_in_rect(
    origin: PhysicalPosition<i32>,
    size: PhysicalSize<u32>,
    cursor: PhysicalPosition<f64>,
    margin: f64,
) -> bool {
    let left = origin.x as f64 - margin;
    let right = origin.x as f64 + size.width as f64 + margin;
    let top = origin.y as f64 - margin;
    let bottom = origin.y as f64 + size.height as f64 + margin;
    cursor.x >= left && cursor.x <= right && cursor.y >= top && cursor.y <= bottom
}

fn spawn_pill_hover(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        let mut last: Option<bool> = None;
        loop {
            let Some(pill) = app.get_webview_window("pill") else {
                tokio::time::sleep(Duration::from_secs(1)).await;
                continue;
            };
            if !pill.is_visible().unwrap_or(false) {
                last = None;
                tokio::time::sleep(Duration::from_secs(1)).await;
                continue;
            }
            let inside = match (
                app.cursor_position(),
                pill.outer_position(),
                pill.outer_size(),
            ) {
                (Ok(cursor), Ok(origin), Ok(size)) => Some(cursor_in_rect(origin, size, cursor, 6.0)),
                // Wayland may have no global cursor coordinates; the pill then
                // falls back to mouseenter once it is no longer click-through.
                _ => None,
            };
            if inside != last {
                let _ = app.emit_to("pill", "pill://hover", inside.unwrap_or(false));
                last = inside;
            }
            tokio::time::sleep(Duration::from_millis(150)).await;
        }
    });
}

fn spawn_ticker(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        let mut interval = tokio::time::interval(Duration::from_secs(1));
        loop {
            interval.tick().await;
            let snapshot = app.try_state::<Mutex<Timer>>().map(|state| {
                let mut timer = state.lock().unwrap();
                let now = Instant::now();
                let became_due = timer.check_break_prompt(now);
                (timer.snapshot(now), became_due)
            });
            if let Some((snap, became_due)) = snapshot
                && snap.status == TimerStatus::Running
            {
                let _ = app.emit("timer://tick", snap);
                if became_due {
                    let _ = app.emit("break://due", ());
                }
            }
        }
    });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(Mutex::new(Timer::default()))
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let handle = app.handle().clone();

            let pool = tauri::async_runtime::block_on(async { db::init(&handle).await })
                .expect("database init");
            app.manage(pool);

            spawn_ticker(handle.clone());
            spawn_pill_hover(handle.clone());

            let show = MenuItemBuilder::new("Show Cadence").id("show").build(app)?;
            let start_pause = MenuItemBuilder::new("Choose what to work on")
                .id("start-pause")
                .build(app)?;
            let reset = MenuItemBuilder::new("Reset timer").id("reset").build(app)?;
            let pill_toggle = MenuItemBuilder::new("Hide floating pill")
                .id("pill-toggle")
                .build(app)?;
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
                    "show" => restore_main(app),
                    "start-pause" => {
                        let h = app.clone();
                        tauri::async_runtime::spawn(async move {
                            let inner = h.state::<Mutex<Timer>>();
                            if inner.lock().unwrap().is_running() {
                                timer_pause_impl(&h, &inner).await;
                            } else {
                                restore_main(&h);
                            }
                        });
                    }
                    "reset" => {
                        let h = app.clone();
                        tauri::async_runtime::spawn(async move {
                            let db = h.state::<Db>();
                            let inner = h.state::<Mutex<Timer>>();
                            if let Err(e) = timer_stop_impl(&h, &db, &inner).await {
                                eprintln!("[tray] timer reset failed: {e}");
                            }
                            restore_main(&h);
                        });
                    }
                    "pill-toggle" => {
                        if let Some(pill) = app.get_webview_window("pill") {
                            let _ = pill.hide();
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
                        restore_main(tray.app_handle());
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
                        let origin = monitor.position();
                        let x = origin.x as f64 + (size.width as f64 - pill_w) / 2.0;
                        let _ = pill.set_position(tauri::Position::Physical(
                            tauri::PhysicalPosition::new(
                                x as i32,
                                origin.y + (12.0 * scale) as i32,
                            ),
                        ));
                    }
                }
            });
            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() == "main"
                && let WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    let _ = window.hide();
                }
        })
        .invoke_handler(tauri::generate_handler![
            timer_get_state,
            timer_start,
            timer_pause,
            timer_defer_break,
            timer_take_break,
            timer_stop,
            pill_open_main,
            item_create,
            item_list,
            item_archive,
            item_complete,
            item_set_status,
            item_time_totals,
            project_create,
            project_list,
            project_archive,
            sessions_today
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod hover_tests {
    use super::*;

    fn rect(x: i32, y: i32, w: u32, h: u32) -> (PhysicalPosition<i32>, PhysicalSize<u32>) {
        (PhysicalPosition::new(x, y), PhysicalSize::new(w, h))
    }

    #[test]
    fn cursor_inside_window_and_margin() {
        let (origin, size) = rect(1000, 12, 248, 56);
        assert!(cursor_in_rect(origin, size, PhysicalPosition::new(1100.0, 40.0), 6.0));
        assert!(cursor_in_rect(origin, size, PhysicalPosition::new(999.0, 40.0), 6.0));
        assert!(!cursor_in_rect(origin, size, PhysicalPosition::new(900.0, 40.0), 6.0));
        assert!(cursor_in_rect(origin, size, PhysicalPosition::new(1100.0, 70.0), 20.0));
        assert!(!cursor_in_rect(origin, size, PhysicalPosition::new(1100.0, 90.0), 20.0));
    }
}
