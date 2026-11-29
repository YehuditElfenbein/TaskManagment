import { CdkDrag, CdkDragDrop, CdkDragPlaceholder, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { HttpErrorResponse } from '@angular/common/http';
import { Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable, Subscription, catchError, finalize, forkJoin, map, of } from 'rxjs';
import { describeError } from '../../../core/http/http-error';
import { ToastService } from '../../../core/notifications/toast.service';
import { formatPageTitle } from '../../../core/routing/page-title.strategy';
import { BreadcrumbItem, Breadcrumbs } from '../../../shared/ui/breadcrumbs/breadcrumbs';
import { ConfirmDialog } from '../../../shared/ui/confirm-dialog/confirm-dialog';
import { ErrorState } from '../../../shared/ui/states/error-state';
import { LoadingState } from '../../../shared/ui/states/loading-state';
import { parseId } from '../../../shared/utils/route-params';
import { Project } from '../../projects/project.models';
import { ProjectsService } from '../../projects/projects.service';
import { Team } from '../../teams/team.models';
import { TeamsService } from '../../teams/teams.service';
import { UserSummary } from '../../users/user.models';
import { BoardColumn } from '../task-board';
import { TaskBoardStore } from '../task-board.store';
import { TaskCard } from '../task-card/task-card';
import { TaskDetailsDialog } from '../task-details-dialog/task-details-dialog';
import { TaskFormDialog } from '../task-form-dialog/task-form-dialog';
import { TASK_STATUS_LABELS, Task, TaskStatus, isTaskStatus } from '../task.models';
import { TasksService } from '../tasks.service';

type PageStatus = 'loading' | 'ready' | 'error' | 'not-found';
type Outcome<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: unknown };
type ColumnKey = BoardColumn['key'];
type EditorState = { readonly mode: 'create'; readonly status: TaskStatus } | { readonly mode: 'edit'; readonly task: Task };

interface RouteIds {
  readonly teamId: number | null;
  readonly projectId: number | null;
}

/** Turns failures into values so one failing request does not cancel the others in forkJoin. */
function settle<T>(source: Observable<T>): Observable<Outcome<T>> {
  return source.pipe(
    map((value): Outcome<T> => ({ ok: true, value })),
    catchError((error: unknown) => of<Outcome<T>>({ ok: false, error })),
  );
}

/**
 * Kanban board of one project (/teams/:teamId/projects/:projectId/tasks). Team, project and
 * tasks are loaded from the URL, and the open task is kept in `?task=`, so deep links and the
 * back/forward buttons work.
 */
@Component({
  selector: 'app-board-page',
  imports: [
    RouterLink,
    CdkDropListGroup,
    CdkDropList,
    CdkDrag,
    CdkDragPlaceholder,
    Breadcrumbs,
    LoadingState,
    ErrorState,
    ConfirmDialog,
    TaskCard,
    TaskDetailsDialog,
    TaskFormDialog,
  ],
  providers: [TaskBoardStore],
  templateUrl: './board-page.html',
  styleUrl: './board-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BoardPage {
  private readonly teamsService = inject(TeamsService);
  private readonly projectsService = inject(ProjectsService);
  private readonly tasksService = inject(TasksService);
  private readonly toast = inject(ToastService);
  private readonly title = inject(Title);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private request?: Subscription;
  /** True when this page pushed the `?task=` history entry, so closing can simply go back. */
  private detailsInHistory = false;
  private readonly deletedTaskIds = new Set<number>();
  /** Id of a deleted task whose ?task= is being removed from the URL. */
  private clearingTaskId: number | null = null;

  protected readonly store = inject(TaskBoardStore);

  /** `:teamId` and `:projectId` route parameters and the `?task=` query parameter, bound by the router. */
  readonly teamId = input.required<string>();
  readonly projectId = input.required<string>();
  readonly taskParam = input<string | undefined>(undefined, { alias: 'task' });

  protected readonly status = signal<PageStatus>('loading');
  protected readonly errorMessage = signal('');
  protected readonly team = signal<Team | null>(null);
  protected readonly project = signal<Project | null>(null);
  protected readonly members = signal<readonly UserSummary[]>([]);
  /** Read out by screen readers after a task moves (the board has no visual message for it). */
  protected readonly announcement = signal('');
  protected readonly editor = signal<EditorState | null>(null);
  protected readonly deleteTarget = signal<Task | null>(null);
  protected readonly deleting = signal(false);
  protected readonly deleteError = signal<string | null>(null);
  protected readonly highlightedTaskId = signal<number | null>(null);
  /** On touch screens a short press is needed, so swiping still scrolls the board. */
  protected readonly dragStartDelay = { touch: 250, mouse: 0 };
  /** Cards can be dropped into every documented status column, never into "Other status". */
  protected readonly canDropInto = (_drag: CdkDrag<Task>, drop: CdkDropList<ColumnKey>): boolean => drop.data !== 'other';

  private readonly memberNames = computed(() => new Map(this.members().map((member) => [member.id, member.name])));
  private readonly routeIds = computed<RouteIds>(
    () => ({ teamId: parseId(this.teamId()), projectId: parseId(this.projectId()) }),
    { equal: (a, b) => a.teamId === b.teamId && a.projectId === b.projectId },
  );

  protected readonly selectedTask = computed(() => {
    const taskId = parseId(this.taskParam());
    return taskId === null ? null : (this.store.find(taskId) ?? null);
  });
  protected readonly heading = computed(() => {
    const project = this.project();
    if (project) {
      return project.name;
    }
    return this.status() === 'not-found' ? 'Project not found' : 'Task board';
  });
  protected readonly breadcrumbs = computed<BreadcrumbItem[]>(() => {
    const team = this.team();
    return [
      { label: 'Teams', link: '/teams' },
      ...(team ? [{ label: team.name, link: ['/teams', team.id, 'projects'] }] : []),
      { label: this.heading() },
    ];
  });

  constructor() {
    effect(() => {
      const ids = this.routeIds();
      untracked(() => this.load(ids));
    });

    // A `?task=` that is not on this board (deleted, or a stale link) is dropped from the URL.
    effect(() => {
      const raw = this.taskParam();
      if (raw === undefined) {
        this.clearingTaskId = null;
        return;
      }
      if (this.status() !== 'ready' || this.selectedTask()) {
        return;
      }
      untracked(() => {
        const taskId = parseId(raw);
        if (taskId !== null && taskId === this.clearingTaskId) {
          return; // finishDelete is already removing ?task= from the URL
        }
        if (taskId === null || !this.deletedTaskIds.has(taskId)) {
          this.toast.info('That task is not on this board. It may have been deleted.');
        }
        this.detailsInHistory = false;
        void this.setTaskParam(null, true);
      });
    });
  }

  protected retry(): void {
    this.load(this.routeIds());
  }

  protected assigneeName(task: Task): string | null {
    if (task.assignee_id === null) {
      return null;
    }
    return this.memberNames().get(task.assignee_id) ?? `User #${task.assignee_id}`;
  }

  protected openDetails(task: Task): void {
    this.detailsInHistory = true;
    void this.setTaskParam(task.id, false);
  }

  protected closeDetails(): void {
    if (this.detailsInHistory) {
      this.detailsInHistory = false;
      this.location.back();
    } else {
      void this.setTaskParam(null, true);
    }
  }

  protected openCreate(status: TaskStatus): void {
    this.editor.set({ mode: 'create', status });
  }

  protected openEdit(task: Task): void {
    this.editor.set({ mode: 'edit', task });
  }

  protected onTaskSaved(task: Task): void {
    const created = this.editor()?.mode === 'create';
    this.editor.set(null);
    this.store.upsert(task);
    if (created) {
      this.highlightedTaskId.set(task.id);
      this.toast.success(`Task "${task.title}" was added.`);
    } else {
      this.toast.success(`Task "${task.title}" was updated.`);
    }
  }

  protected onEditUnchanged(): void {
    this.editor.set(null);
    this.toast.info('No changes to save.');
  }

  protected requestDelete(task: Task): void {
    this.deleteError.set(null);
    this.deleteTarget.set(task);
  }

  protected cancelDelete(): void {
    this.deleteTarget.set(null);
  }

  protected confirmDelete(): void {
    const task = this.deleteTarget();
    if (!task || this.deleting()) {
      return;
    }
    this.deleting.set(true);
    this.deleteError.set(null);
    this.tasksService
      .deleteTask(task.id)
      .pipe(
        finalize(() => this.deleting.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => this.finishDelete(task, `Task "${task.title}" was deleted.`),
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 404) {
            this.finishDelete(task, `Task "${task.title}" had already been deleted.`);
            return;
          }
          this.deleteError.set(describeError(error, { 403: 'You are no longer a member of this project’s team.' }));
        },
      });
  }

  /** Drag and drop only changes the status (order inside a column is not stored by the API). */
  protected onDrop(event: CdkDragDrop<ColumnKey, ColumnKey, Task>): void {
    const status = event.container.data;
    if (event.previousContainer === event.container || !isTaskStatus(status)) {
      return;
    }
    this.moveTask(event.item.data, status);
  }

  protected moveTask(task: Task, status: TaskStatus): void {
    const keepFocus = this.hasFocusInside(task.id);
    this.store
      .moveTask(task.id, status)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => this.announcement.set(`${updated.title} moved to ${TASK_STATUS_LABELS[status]}.`),
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 404) {
            this.store.remove(task.id);
            this.toast.error(`"${task.title}" no longer exists, so it was removed from the board.`);
            return;
          }
          this.toast.error(`"${task.title}" could not be moved. ${describeError(error)}`);
          if (keepFocus) {
            this.focusTaskStatus(task.id);
          }
        },
      });
    // The card is re-created in its new column; keep keyboard focus on it.
    if (keepFocus) {
      this.focusTaskStatus(task.id);
    }
  }

  private finishDelete(task: Task, message: string): void {
    this.deletedTaskIds.add(task.id);
    this.deleteTarget.set(null);
    if (this.selectedTask()?.id === task.id) {
      // Replace the URL (instead of going back) so only one navigation removes ?task=.
      this.detailsInHistory = false;
      this.clearingTaskId = task.id;
      void this.setTaskParam(null, true);
    }
    this.store.remove(task.id);
    this.toast.success(message);
  }

  /** The task disappeared while it was being edited (deleted elsewhere). */
  protected onEditedTaskMissing(task: Task): void {
    this.editor.set(null);
    this.deletedTaskIds.add(task.id);
    this.store.remove(task.id);
    this.toast.error(`"${task.title}" no longer exists. A teammate may have deleted it.`);
  }

  private setTaskParam(taskId: number | null, replaceUrl: boolean): Promise<boolean> {
    return this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { task: taskId },
      queryParamsHandling: 'merge',
      replaceUrl,
    });
  }

  private load({ teamId, projectId }: RouteIds): void {
    this.request?.unsubscribe();
    this.editor.set(null);
    this.deleteTarget.set(null);
    if (teamId === null || projectId === null) {
      this.showNotFound();
      return;
    }

    this.status.set('loading');
    this.request = forkJoin({
      teams: this.teamsService.getTeams(),
      projects: this.projectsService.getProjects(),
      tasks: settle(this.tasksService.getTasks(projectId)),
      members: settle(this.teamsService.getMembers(teamId)),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ teams, projects, tasks, members }) => {
          const team = teams.find((candidate) => candidate.id === teamId);
          const project = projects.find((candidate) => candidate.id === projectId && candidate.team_id === teamId);
          if (!team || !project) {
            this.showNotFound();
            return;
          }
          this.team.set(team);
          this.project.set(project);
          this.title.setTitle(formatPageTitle(`${project.name} board`));
          if (!tasks.ok) {
            this.showError(tasks.error);
            return;
          }
          // Without the member list the board still works; names fall back to "User #id".
          this.members.set(members.ok ? members.value : []);
          this.store.setTasks(tasks.value);
          this.status.set('ready');
        },
        error: (error: unknown) => this.showError(error),
      });
  }

  private showError(error: unknown): void {
    this.errorMessage.set(describeError(error, { 403: 'You are not a member of the team that owns this project.' }));
    this.status.set('error');
  }

  private showNotFound(): void {
    this.team.set(null);
    this.project.set(null);
    this.store.setTasks([]);
    this.status.set('not-found');
    this.title.setTitle(formatPageTitle('Project not found'));
  }

  private hasFocusInside(taskId: number): boolean {
    const active = document.activeElement;
    return !!active && !!active.closest(`[data-task-id="${taskId}"]`);
  }

  private focusTaskStatus(taskId: number): void {
    afterNextRender(
      () => this.host.querySelector<HTMLElement>(`[data-task-id="${taskId}"] select`)?.focus(),
      { injector: this.injector },
    );
  }
}
