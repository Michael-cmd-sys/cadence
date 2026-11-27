use sqlx::SqlitePool;
use sqlx::sqlite::SqlitePoolOptions;

async fn pool() -> SqlitePool {
    SqlitePoolOptions::new()
        .max_connections(1)
        .connect("sqlite::memory:")
        .await
        .expect("open in-memory database")
}

async fn migrate(pool: &SqlitePool, files: &[&str]) {
    for sql in files {
        sqlx::raw_sql(sql)
            .execute(pool)
            .await
            .expect("apply migration");
    }
}

const BASELINE: &[&str] = &[
    include_str!("../migrations/0001_init.sql"),
    include_str!("../migrations/0002_projects_activities.sql"),
];

const STATUS: &str = include_str!("../migrations/0003_task_status.sql");

#[tokio::test]
async fn status_migration_backfills_completed_tasks() {
    let db = pool().await;
    migrate(&db, BASELINE).await;
    sqlx::raw_sql(
        "INSERT INTO tasks (name, is_completed, created_at) VALUES ('finished', 1, 0), ('open', 0, 0)",
    )
    .execute(&db)
    .await
    .expect("seed tasks");

    migrate(&db, &[STATUS]).await;

    let statuses: Vec<(String, String)> =
        sqlx::query_as("SELECT name, status FROM tasks ORDER BY name")
            .fetch_all(&db)
            .await
            .expect("read statuses");
    assert_eq!(
        statuses,
        [
            ("finished".to_string(), "done".to_string()),
            ("open".to_string(), "backlog".to_string()),
        ]
    );
}

#[tokio::test]
async fn status_defaults_to_backlog_and_rejects_unknown_values() {
    let db = pool().await;
    migrate(&db, BASELINE).await;
    migrate(&db, &[STATUS]).await;

    sqlx::raw_sql("INSERT INTO tasks (name, created_at) VALUES ('new', 0)")
        .execute(&db)
        .await
        .expect("insert task without status");
    let status: String = sqlx::query_scalar("SELECT status FROM tasks WHERE name = 'new'")
        .fetch_one(&db)
        .await
        .expect("read status");
    assert_eq!(status, "backlog");

    let rejected =
        sqlx::raw_sql("INSERT INTO tasks (name, status, created_at) VALUES ('bad', 'paused', 0)")
            .execute(&db)
            .await;
    assert!(rejected.is_err(), "unknown status must violate the CHECK");
}
