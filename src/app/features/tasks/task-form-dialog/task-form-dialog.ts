import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, finalize } from 'rxjs';
import { describeError } from '../../../core/http/http-error';
import { focusFirstInvalidControl, notBlank, shouldShowError } from '../../../shared/forms/form-helpers';
import { Modal } from '../../../shared/ui/modal/modal';
import { UserSummary } from '../../users/user.models';
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_LABELS,
  TASK_STATUSES,
  TASK_STATUS_LABELS,
  Task,
  TaskStatus,
  UpdateTaskRequest,
  isTaskPriority,
  isTaskStatus,
} from '../task.models';
import { TasksService } from '../tasks.service';

export const TASK_TITLE_MAX_LENGTH = 200;
export const TASK_DESCRIPTION_MAX_LENGTH = 2000;

interface TaskFormValue {
  readonly title: string;
  readonly description: string;
  readonly status: string;
  readonly priority: string;
  readonly assigneeId: number | null;
  readonly dueDate: string;
}

interface Option<T> {
  readonly value: T;
  readonly label: string;
}

/** PATCH body with only the fields that differ from `original` (snake_case keys, as PATCH requires). */
export function buildTaskChanges(original: Task, value: TaskFormValue): UpdateTaskRequest {
  const title = value.title.trim();
  const description = value.description.trim() || null;
  const dueDate = value.dueDate || null;
  return {
    ...(title !== original.title ? { title } : {}),
    ...(description !== (original.description || null) ? { description } : {}),
    ...(value.status !== original.status && isTaskStatus(value.status) ? { status: value.status } : {}),
    ...(value.priority !== original.priority && isTaskPriority(value.priority) ? { priority: value.priority } : {}),
    ...(value.assigneeId !== original.assignee_id ? { assignee_id: value.assigneeId } : {}),
    ...(dueDate !== (original.due_date || null) ? { due_date: dueDate } : {}),
  };
}

/** Creates a task (POST, camelCase) or edits one (PATCH with only the changed fields). */
@Component({
  selector: 'app-task-form-dialog',
  imports: [ReactiveFormsModule, Modal],
  templateUrl: './task-form-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TaskFormDialog implements OnInit {
  private readonly tasksService = inject(TasksService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  readonly projectId = input.required<number>();
  /** The task to edit; omit to create a new one. */
  readonly task = input<Task | null>(null);
  readonly defaultStatus = input<TaskStatus>('todo');
  /** People the task can be assigned to (the team's members). */
  readonly members = input<readonly UserSummary[]>([]);
  readonly closed = output<void>();
  /** Emits the task as returned by the server. */
  readonly saved = output<Task>();
  /** Emitted on submit when an edit changed nothing. */
  readonly unchanged = output<void>();
  /** The edited task no longer exists on the server (404). */
  readonly missing = output<Task>();

  protected readonly titleMaxLength = TASK_TITLE_MAX_LENGTH;
  protected readonly descriptionMaxLength = TASK_DESCRIPTION_MAX_LENGTH;
  protected readonly form = inject(NonNullableFormBuilder).group({
    title: ['', [notBlank, Validators.maxLength(TASK_TITLE_MAX_LENGTH)]],
    description: ['', [Validators.maxLength(TASK_DESCRIPTION_MAX_LENGTH)]],
    status: ['todo' as string],
    priority: ['normal' as string],
    assigneeId: [null as number | null],
    dueDate: [''],
  });
  protected readonly submitting = signal(false);
  protected readonly submitted = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  /** The browser reports a half-typed date as an empty value; remember that it was invalid. */
  protected readonly dueDateIncomplete = signal(false);

  protected readonly isEdit = computed(() => this.task() !== null);
  protected readonly heading = computed(() => (this.isEdit() ? 'Edit task' : 'Add task'));
  protected readonly statusOptions = computed<Option<string>[]>(() =>
    withCurrent(TASK_STATUSES.map((status) => ({ value: status, label: TASK_STATUS_LABELS[status] })), this.task()?.status),
  );
  protected readonly priorityOptions = computed<Option<string>[]>(() =>
    withCurrent(TASK_PRIORITIES.map((priority) => ({ value: priority, label: TASK_PRIORITY_LABELS[priority] })), this.task()?.priority),
  );
  protected readonly assigneeOptions = computed<Option<number>[]>(() => {
    const options = this.members().map((member) => ({ value: member.id, label: member.name }));
    const currentId = this.task()?.assignee_id ?? null;
    // Keep an assignee who is no longer listed as a member, so editing does not drop them silently.
    return currentId !== null && !options.some((option) => option.value === currentId)
      ? [...options, { value: currentId, label: `User #${currentId}` }]
      : options;
  });

  ngOnInit(): void {
    const task = this.task();
    if (task) {
      this.form.setValue({
        title: task.title,
        description: task.description ?? '',
        status: task.status,
        priority: task.priority,
        assigneeId: task.assignee_id,
        dueDate: task.due_date ?? '',
      });
    } else {
      this.form.patchValue({ status: this.defaultStatus() });
    }
  }

  protected showError(name: 'title' | 'description'): boolean {
    return shouldShowError(this.form.controls[name], this.submitted());
  }

  protected onDueDateInput(event: Event): void {
    this.dueDateIncomplete.set((event.target as HTMLInputElement).validity.badInput);
  }

  protected submit(): void {
    this.submitted.set(true);
    if (this.form.invalid || this.dueDateIncomplete()) {
      this.form.markAllAsTouched();
      if (this.form.invalid) {
        focusFirstInvalidControl(this.form, this.host, this.injector);
      } else {
        this.host.querySelector<HTMLElement>('#task-due-date')?.focus();
      }
      return;
    }
    if (this.submitting()) {
      return;
    }

    const value = this.form.getRawValue();
    const task = this.task();
    let request: Observable<Task>;
    if (task) {
      const changes = buildTaskChanges(task, value);
      if (Object.keys(changes).length === 0) {
        this.unchanged.emit();
        return;
      }
      request = this.tasksService.updateTask(task.id, changes);
    } else {
      request = this.tasksService.createTask({
        projectId: this.projectId(),
        title: value.title.trim(),
        description: value.description.trim() || null,
        status: isTaskStatus(value.status) ? value.status : 'todo',
        priority: isTaskPriority(value.priority) ? value.priority : 'normal',
        assigneeId: value.assigneeId,
        dueDate: value.dueDate || null,
      });
    }

    this.submitting.set(true);
    this.errorMessage.set(null);
    request
      .pipe(
        finalize(() => this.submitting.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (saved) => this.saved.emit(saved),
        error: (error: unknown) => {
          if (task && error instanceof HttpErrorResponse && error.status === 404) {
            // The board removes the task and closes this dialog.
            this.missing.emit(task);
            return;
          }
          this.errorMessage.set(
            describeError(error, { 403: 'You are no longer a member of this project’s team.' }),
          );
        },
      });
  }
}

/** Adds the current value as an option when the server holds a value the UI does not document. */
function withCurrent(options: Option<string>[], current: string | undefined): Option<string>[] {
  return current !== undefined && !options.some((option) => option.value === current)
    ? [...options, { value: current, label: current || '(empty)' }]
    : options;
}
