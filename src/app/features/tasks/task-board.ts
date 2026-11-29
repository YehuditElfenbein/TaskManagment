import { TASK_STATUSES, TASK_STATUS_LABELS, Task, TaskStatus, isTaskStatus } from './task.models';

export interface BoardColumn {
  /** Status value for the documented statuses; 'other' for values the server stored but the UI does not know. */
  readonly key: TaskStatus | 'other';
  readonly title: string;
  readonly tasks: readonly Task[];
}

/** Same order as GET /api/tasks: order_index ascending, then newest first. */
export function compareTasks(a: Task, b: Task): number {
  return a.order_index - b.order_index || b.created_at.localeCompare(a.created_at) || b.id - a.id;
}

/**
 * Groups tasks into the To Do / In Progress / Done columns. Tasks with a status the API does
 * not document (the server accepts any text) go to an extra "Other status" column that only
 * appears when needed, so no task is ever hidden.
 */
export function groupTasksByStatus(tasks: readonly Task[]): BoardColumn[] {
  const sorted = [...tasks].sort(compareTasks);
  const columns: BoardColumn[] = TASK_STATUSES.map((status) => ({
    key: status,
    title: TASK_STATUS_LABELS[status],
    tasks: sorted.filter((task) => task.status === status),
  }));
  const unknown = sorted.filter((task) => !isTaskStatus(task.status));
  return unknown.length > 0 ? [...columns, { key: 'other', title: 'Other status', tasks: unknown }] : columns;
}
