import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TASK_PRIORITY_LABELS, isTaskPriority } from '../task.models';

/** Colored priority pill. Values the API does not document are shown as neutral text. */
@Component({
  selector: 'app-task-priority-tag',
  template: `<span class="visually-hidden">Priority: </span>{{ label() }}`,
  styleUrl: './task-priority-tag.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'tag',
    '[class.priority--high]': "priority() === 'high'",
    '[class.priority--normal]': "priority() === 'normal'",
    '[class.priority--low]': "priority() === 'low'",
    '[class.tag-neutral]': '!known()',
  },
})
export class TaskPriorityTag {
  readonly priority = input.required<string>();

  protected readonly known = computed(() => isTaskPriority(this.priority()));
  protected readonly label = computed(() => {
    const priority = this.priority();
    return isTaskPriority(priority) ? TASK_PRIORITY_LABELS[priority] : priority || 'No priority';
  });
}
