/** Status values documented by the API, in board column order. */
export const TASK_STATUSES = ['todo', 'in_progress', 'done'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

/** Priority values documented by the API, from lowest to highest. */
export const TASK_PRIORITIES = ['low', 'normal', 'high'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const TASK_STATUS_LABELS: Readonly<Record<TaskStatus, string>> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  done: 'Done',
};

export const TASK_PRIORITY_LABELS: Readonly<Record<TaskPriority, string>> = {
  low: 'Low',
  normal: 'Normal',
  high: 'High',
};

/**
 * Task row as returned by the API. `status` and `priority` are plain strings because the server
 * stores any value it receives; use `isTaskStatus` / `isTaskPriority` before relying on them.
 */
export interface Task {
  readonly id: number;
  readonly project_id: number;
  readonly title: string;
  readonly description: string | null;
  readonly status: string;
  readonly priority: string;
  readonly assignee_id: number | null;
  /** Plain calendar date "YYYY-MM-DD"; older rows may contain an empty string. */
  readonly due_date: string | null;
  readonly order_index: number;
  readonly created_at: string;
  readonly updated_at: string;
}

/** Body of POST /api/tasks. This endpoint uses camelCase keys. */
export interface CreateTaskRequest {
  readonly projectId: number;
  readonly title: string;
  readonly description: string | null;
  readonly status: TaskStatus;
  readonly priority: TaskPriority;
  readonly assigneeId: number | null;
  readonly dueDate: string | null;
}

/** Body of PATCH /api/tasks/:id. This endpoint only accepts snake_case keys. */
export interface UpdateTaskRequest {
  readonly title?: string;
  readonly description?: string | null;
  readonly status?: TaskStatus;
  readonly priority?: TaskPriority;
  readonly assignee_id?: number | null;
  readonly due_date?: string | null;
}

export function isTaskStatus(value: string): value is TaskStatus {
  return (TASK_STATUSES as readonly string[]).includes(value);
}

export function isTaskPriority(value: string): value is TaskPriority {
  return (TASK_PRIORITIES as readonly string[]).includes(value);
}
