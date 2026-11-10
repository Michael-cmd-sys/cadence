CREATE TABLE projects (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
    created_at  INTEGER NOT NULL
);

CREATE UNIQUE INDEX idx_projects_name_lower ON projects (lower(name));

ALTER TABLE tasks ADD COLUMN kind TEXT NOT NULL DEFAULT 'task'
    CHECK (kind IN ('task', 'activity'));
ALTER TABLE tasks ADD COLUMN project_id INTEGER REFERENCES projects (id) ON DELETE SET NULL;
ALTER TABLE tasks ADD COLUMN is_completed INTEGER NOT NULL DEFAULT 0
    CHECK (is_completed IN (0, 1));
ALTER TABLE tasks ADD COLUMN parent_id INTEGER REFERENCES tasks (id) ON DELETE CASCADE;

DROP INDEX idx_tasks_name_lower;
CREATE UNIQUE INDEX idx_tasks_name_kind_project
    ON tasks (kind, COALESCE(project_id, 0), COALESCE(parent_id, 0), lower(name));
CREATE INDEX idx_tasks_project ON tasks (project_id);
CREATE INDEX idx_tasks_parent ON tasks (parent_id);
