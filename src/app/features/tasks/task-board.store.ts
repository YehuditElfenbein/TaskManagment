import { Injectable, computed, inject, signal } from '@angular/core';
import { EMPTY, Observable, finalize, tap } from 'rxjs';
import { groupTasksByStatus } from './task-board';
import { Task, TaskStatus } from './task.models';
import { TasksService } from './tasks.service';

/**
 * Signal-based state of one project's board. Provided by the board page, so it lives and dies
 * with the page.
 */
@Injectable()
export class TaskBoardStore {
  private readonly tasksService = inject(TasksService);
  private readonly tasksState = signal<readonly Task[]>([]);
  private readonly pendingState = signal<ReadonlySet<number>>(new Set());

  readonly tasks = this.tasksState.asReadonly();
  readonly columns = computed(() => groupTasksByStatus(this.tasksState()));
  /** Ids of tasks with a save in flight; their controls are disabled meanwhile. */
  readonly pendingIds = this.pendingState.asReadonly();

  setTasks(tasks: readonly Task[]): void {
    this.tasksState.set(tasks);
    this.pendingState.set(new Set());
  }

  find(taskId: number): Task | undefined {
    return this.tasksState().find((task) => task.id === taskId);
  }

  /** Inserts a new task or replaces an existing one with the same id. */
  upsert(task: Task): void {
    this.tasksState.update((tasks) =>
      tasks.some((existing) => existing.id === task.id)
        ? tasks.map((existing) => (existing.id === task.id ? task : existing))
        : [...tasks, task],
    );
  }

  remove(taskId: number): void {
    this.tasksState.update((tasks) => tasks.filter((task) => task.id !== taskId));
  }

  /**
   * Optimistic status change: the card moves at once, then PATCH confirms it. The server's
   * answer replaces the local copy; on failure the previous version of the task is restored.
   * Emits nothing (and sends nothing) if the task is unknown, unchanged or already saving.
   */
  moveTask(taskId: number, status: TaskStatus): Observable<Task> {
    const previous = this.find(taskId);
    if (!previous || previous.status === status || this.pendingState().has(taskId)) {
      return EMPTY;
    }

    this.upsert({ ...previous, status });
    this.setPending(taskId, true);
    return this.tasksService.updateTask(taskId, { status }).pipe(
      tap({
        next: (updated) => this.upsert(updated),
        error: () => this.upsert(previous),
      }),
      finalize(() => this.setPending(taskId, false)),
    );
  }

  private setPending(taskId: number, pending: boolean): void {
    this.pendingState.update((ids) => {
      const next = new Set(ids);
      if (pending) {
        next.add(taskId);
      } else {
        next.delete(taskId);
      }
      return next;
    });
  }
}
