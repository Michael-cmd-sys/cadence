use sqlx::sqlite::{
    SqliteConnectOptions, SqliteJournalMode, SqlitePoolOptions, SqliteSynchronous,
};
use sqlx::SqlitePool;
use std::str::FromStr;
use tauri::Manager;

pub type Db = SqlitePool;

/// Open (creating if absent) the app database in Tauri's app data dir,
/// connect with WAL + FK enforcement, and run pending migrations.
/// Runs once at startup (blocking setup) — fast for a local SQLite file.
pub async fn init(app: &tauri::AppHandle) -> Result<SqlitePool, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("resolve app data dir: {e}"))?;
    std::fs::create_dir_all(&dir).map_err(|e| format!("create data dir: {e}"))?;
    let url = format!("sqlite://{}", dir.join("cadence.db").display());

    let opts = SqliteConnectOptions::from_str(&url)
        .map_err(|e| format!("connect options: {e}"))?
        .create_if_missing(true)
        .journal_mode(SqliteJournalMode::Wal)
        .synchronous(SqliteSynchronous::Normal)
        .foreign_keys(true);

    let pool = SqlitePoolOptions::new()
        .connect_with(opts)
        .await
        .map_err(|e| format!("open database: {e}"))?;

    sqlx::migrate!("./migrations")
        .run(&pool)
        .await
        .map_err(|e| format!("run migrations: {e}"))?;

    Ok(pool)
}
