import { invoke } from "@tauri-apps/api/core";

export interface TaskRow {
  id: number;
  name: string;
  is_archived: boolean;
  created_at: number;
}

export interface SessionRow {
  id: number;
  task_id: number;
  task_name: string;
  /** Unix epoch (UTC) of first start. */
  started_at: number;
  /** Unix epoch (UTC) of finalization; null while/without session being open. */
  ended_at: number | null;
  /** Worked seconds excluding paused time. */
  duration_secs: number;
}

export const listTasks = () => invoke<TaskRow[]>("task_list");
export const createTask = (name: string) => invoke<TaskRow>("task_create", { name });
export const archiveTask = (id: number) => invoke("task_archive", { id });
export const todaySessions = () => invoke<SessionRow[]>("sessions_today");

/** HH:MM in the user's locale, from a unix-epoch seconds value. */
export function clockFromEpoch(secs: number): string {
  return new Date(secs * 1000).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}
