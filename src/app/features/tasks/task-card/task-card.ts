import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Avatar } from '../../../shared/ui/avatar/avatar';
import { isPastDate, parseDateOnly } from '../../../shared/utils/dates';
import { TaskPriorityTag } from '../task-priority-tag/task-priority-tag';
import { TASK_STATUSES, TASK_STATUS_LABELS, Task, TaskStatus, isTaskStatus } from '../task.models';

let nextCardId = 0;

/**
 * One task on the board. The status select is the keyboard-accessible way to move a task
 * between columns.
 */
@Component({
  selector: 'app-task-card',
  imports: [DatePipe, Avatar, TaskPriorityTag],
  templateUrl: './task-card.html',
  styleUrl: './task-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TaskCard {
  readonly task = input.required<Task>();
  /** Display name of the assignee; null when the task is unassigned. */
  readonly assigneeName = input<string | null>(null);
  /** A save is in flight for this task. */
  readonly pending = input(false);
  readonly statusChange = output<TaskStatus>();
  readonly openRequested = output<void>();
  readonly editRequested = output<void>();
  readonly deleteRequested = output<void>();

  protected readonly statuses = TASK_STATUSES;
  protected readonly statusLabels = TASK_STATUS_LABELS;
  protected readonly titleId = `task-card-title-${nextCardId}`;
  protected readonly statusId = `task-card-status-${nextCardId++}`;
  protected readonly knownStatus = computed(() => isTaskStatus(this.task().status));
  protected readonly dueDate = computed(() => parseDateOnly(this.task().due_date));
  protected readonly overdue = computed(
    () => this.task().status !== 'done' && isPastDate(this.task().due_date),
  );

  /**
   * While a save is running the select stays focusable (aria-disabled instead of disabled, so
   * keyboard focus can follow the card to its new column) but further changes are undone.
   */
  protected onStatusSelected(event: Event): void {
    const select = event.target as HTMLSelectElement;
    const value = select.value;
    if (this.pending() || !isTaskStatus(value)) {
      select.value = this.task().status;
      return;
    }
    this.statusChange.emit(value);
  }
}
