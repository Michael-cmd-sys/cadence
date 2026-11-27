import { invoke } from "@tauri-apps/api/core";

export type ItemKind = "task" | "activity";
export type TaskStatus = "backlog" | "in_progress" | "done";

export interface ItemRow {
  id: number;
  name: string;
  kind: ItemKind;
  project_id: number | null;
  project_name: string | null;
  parent_id: number | null;
  is_archived: boolean;
  is_completed: boolean;
  status: TaskStatus;
  created_at: number;
}

export type TaskRow = ItemRow;

export interface ProjectRow {
  id: number;
  name: string;
  is_archived: boolean;
  created_at: number;
}

export interface ItemTimeTotal {
  item_id: number;
  duration_secs: number;
  session_count: number;
}

export interface SessionRow {
  id: number;
  task_id: number;
  task_name: string;
  kind: ItemKind;
  project_id: number | null;
  project_name: string | null;
  /** Unix epoch (UTC) of first start. */
  started_at: number;
  /** Unix epoch (UTC) of finalization; null while/without session being open. */
  ended_at: number | null;
  /** Worked seconds excluding paused time. */
  duration_secs: number;
}

export const listItems = () => invoke<ItemRow[]>("item_list");
export const createItem = (
  name: string,
  kind: ItemKind,
  projectId: number | null = null,
  parentId: number | null = null,
) => invoke<ItemRow>("item_create", { name, kind, projectId, parentId });
export const archiveItem = (id: number) => invoke("item_archive", { id });
export const completeTask = (id: number, completed: boolean) =>
  invoke("item_complete", { id, completed });
export const setTaskStatus = (id: number, status: TaskStatus) =>
  invoke("item_set_status", { id, status });
export const itemTimeTotals = () => invoke<ItemTimeTotal[]>("item_time_totals");
export const listProjects = () => invoke<ProjectRow[]>("project_list");
export const createProject = (name: string) =>
  invoke<ProjectRow>("project_create", { name });
export const archiveProject = (id: number) =>
  invoke("project_archive", { id });

export const listTasks = listItems;
export const createTask = (name: string) => createItem(name, "task");
export const archiveTask = archiveItem;
export const todaySessions = () => invoke<SessionRow[]>("sessions_today");

/** HH:MM in the user's locale, from a unix-epoch seconds value. */
export function clockFromEpoch(secs: number): string {
  return new Date(secs * 1000).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}
