// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{
    menu::{MenuBuilder, MenuItemBuilder},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, State, WindowEvent,
};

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
}

struct TimerInner {
    status: TimerStatus,
    accumulated_secs: u64,
    started_at: Option<Instant>,
}

impl Default for TimerInner {
    fn default() -> Self {
        Self {
            status: TimerStatus::Idle,
            accumulated_secs: 0,
            started_at: None,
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
        }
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

/// Snapshot helpers shared by tray actions. Each locks briefly, mirroring
/// the timer_* commands below.
fn timer_snapshot_start(state: State<'_, Mutex<TimerInner>>) -> TimerState {
    let mut inner = state.lock().unwrap();
    if inner.status != TimerStatus::Running {
        inner.started_at = Some(Instant::now());
        inner.status = TimerStatus::Running;
    }
    inner.snapshot()
}

fn timer_snapshot_pause(state: State<'_, Mutex<TimerInner>>) -> TimerState {
    let mut inner = state.lock().unwrap();
    if inner.status == TimerStatus::Running {
        if let Some(t) = inner.started_at.take() {
            inner.accumulated_secs += t.elapsed().as_secs();
        }
        inner.status = TimerStatus::Paused;
    }
    inner.snapshot()
}

fn timer_snapshot_reset(state: State<'_, Mutex<TimerInner>>) -> TimerState {
    let mut inner = state.lock().unwrap();
    *inner = TimerInner::default();
    inner.snapshot()
}

#[tauri::command]
fn timer_get_state(state: State<'_, Mutex<TimerInner>>) -> TimerState {
    state.lock().unwrap().snapshot()
}

#[tauri::command]
fn timer_start(app: AppHandle, state: State<'_, Mutex<TimerInner>>) -> TimerState {
    let mut inner = state.lock().unwrap();
    if inner.status != TimerStatus::Running {
        inner.started_at = Some(Instant::now());
        inner.status = TimerStatus::Running;
    }
    let snap = inner.snapshot();
    emit_state(&app, &inner);
    snap
}

#[tauri::command]
fn timer_pause(app: AppHandle, state: State<'_, Mutex<TimerInner>>) -> TimerState {
    let mut inner = state.lock().unwrap();
    if inner.status == TimerStatus::Running {
        if let Some(t) = inner.started_at.take() {
            inner.accumulated_secs += t.elapsed().as_secs();
        }
        inner.status = TimerStatus::Paused;
    }
    let snap = inner.snapshot();
    emit_state(&app, &inner);
    snap
}

#[tauri::command]
fn timer_stop(app: AppHandle, state: State<'_, Mutex<TimerInner>>) -> TimerState {
    let mut inner = state.lock().unwrap();
    if inner.status == TimerStatus::Running {
        if let Some(t) = inner.started_at.take() {
            inner.accumulated_secs += t.elapsed().as_secs();
        }
    }
    inner.started_at = None;
    inner.status = TimerStatus::Idle;
    let snap = inner.snapshot();
    emit_state(&app, &inner);
    snap
}

#[tauri::command]
fn timer_reset(app: AppHandle, state: State<'_, Mutex<TimerInner>>) -> TimerState {
    let mut inner = state.lock().unwrap();
    *inner = TimerInner::default();
    let snap = inner.snapshot();
    emit_state(&app, &inner);
    snap
}

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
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
            spawn_ticker(app.handle().clone());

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
                        let running = app
                            .try_state::<Mutex<TimerInner>>()
                            .is_some_and(|s| s.lock().unwrap().status == TimerStatus::Running);
                        let snap = app.try_state::<Mutex<TimerInner>>().map(|s| {
                            if running {
                                timer_snapshot_pause(s)
                            } else {
                                timer_snapshot_start(s)
                            }
                        });
                        if let Some(snap) = snap {
                            let _ = app.emit("timer://state", snap);
                        }
                    }
                    "reset" => {
                        if let Some(snap) = app
                            .try_state::<Mutex<TimerInner>>()
                            .map(timer_snapshot_reset)
                        {
                            let _ = app.emit("timer://state", snap);
                        }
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
                            tauri::PhysicalPosition::new(
                                x as i32,
                                (12.0 * scale) as i32,
                            ),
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
            greet,
            timer_get_state,
            timer_start,
            timer_pause,
            timer_stop,
            timer_reset
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
