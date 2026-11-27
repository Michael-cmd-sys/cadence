ALTER TABLE tasks ADD COLUMN status TEXT NOT NULL DEFAULT 'backlog'
    CHECK (status IN ('backlog', 'in_progress', 'done'));

UPDATE tasks SET status = 'done' WHERE is_completed = 1;
