-- 0001_init.sql — Cadence baseline schema.
--
-- Designed in strict 3NF/BCNF:
--   * `tasks` holds each task name exactly once; `sessions` reference it
--     by id (no duplication of names across rows).
--   * Every non-key attribute depends on the key, the whole key and
--     nothing but the key (no derived or transitive facts are stored:
--     `duration_secs` is *worked* time excluding pauses, which is not
--     derivable from started_at/ended_at because wall-clock includes
--     paused time — both facts are independently real).
--   * Timestamps are unix epoch integers in UTC; local-day grouping is
--     computed in Rust, never stored.

CREATE TABLE tasks (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    -- Canonical name; enforced unique case-insensitively at the index level.
    name        TEXT NOT NULL,
    is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
    created_at  INTEGER NOT NULL
);

CREATE UNIQUE INDEX idx_tasks_name_lower ON tasks (lower(name));

CREATE TABLE sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER NOT NULL REFERENCES tasks (id),
    -- Wall-clock epoch (UTC) of the first Start of this session.
    started_at INTEGER NOT NULL,
    -- Wall-clock epoch of finalization; NULL until then.
    ended_at INTEGER,
    -- Worked seconds excluding time spent Paused.
    duration_secs INTEGER NOT NULL DEFAULT 0,
    CHECK (duration_secs >= 0),
    CHECK (ended_at IS NULL OR ended_at >= started_at)
);

CREATE INDEX idx_sessions_task ON sessions (task_id);
CREATE INDEX idx_sessions_started ON sessions (started_at);
