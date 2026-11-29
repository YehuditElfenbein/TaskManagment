import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ServerDatePipe } from '../../../shared/pipes/server-date-pipe';
import { CommentsPanel } from '../../comments/comments-panel/comments-panel';
import { Avatar } from '../../../shared/ui/avatar/avatar';
import { Modal } from '../../../shared/ui/modal/modal';
import { isPastDate, parseDateOnly } from '../../../shared/utils/dates';
import { TaskPriorityTag } from '../task-priority-tag/task-priority-tag';
import { TASK_STATUS_LABELS, Task, isTaskStatus } from '../task.models';

/** Side drawer with every field of a task, its actions and its comments. Opened through the `?task=` query param. */
@Component({
  selector: 'app-task-details-dialog',
  imports: [DatePipe, ServerDatePipe, Modal, Avatar, TaskPriorityTag, CommentsPanel],
  templateUrl: './task-details-dialog.html',
  styleUrl: './task-details-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TaskDetailsDialog {
  readonly task = input.required<Task>();
  readonly assigneeName = input<string | null>(null);
  readonly closed = output<void>();
  readonly editRequested = output<void>();
  readonly deleteRequested = output<void>();

  protected readonly statusLabel = computed(() => {
    const status = this.task().status;
    return isTaskStatus(status) ? TASK_STATUS_LABELS[status] : status || 'No status';
  });
  protected readonly dueDate = computed(() => parseDateOnly(this.task().due_date));
  protected readonly overdue = computed(
    () => this.task().status !== 'done' && isPastDate(this.task().due_date),
  );
}
