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
import { HttpErrorResponse } from '@angular/common/http';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { Observable, Subscription, catchError, forkJoin, map, of } from 'rxjs';
import { describeError } from '../../../core/http/http-error';
import { ToastService } from '../../../core/notifications/toast.service';
import { formatPageTitle } from '../../../core/routing/page-title.strategy';
import { BreadcrumbItem, Breadcrumbs } from '../../../shared/ui/breadcrumbs/breadcrumbs';
import { ErrorState } from '../../../shared/ui/states/error-state';
import { LoadingState } from '../../../shared/ui/states/loading-state';
import { parseId } from '../../../shared/utils/route-params';
import { Project } from '../../projects/project.models';
import { ProjectsService } from '../../projects/projects.service';
import { Team } from '../../teams/team.models';
import { TeamsService } from '../../teams/teams.service';
import { UserSummary } from '../../users/user.models';
import { TaskBoardStore } from '../task-board.store';
import { TaskCard } from '../task-card/task-card';
import { TASK_STATUS_LABELS, Task, TaskStatus } from '../task.models';
import { TasksService } from '../tasks.service';

type PageStatus = 'loading' | 'ready' | 'error' | 'not-found';
type Outcome<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: unknown };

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
 * tasks are all loaded from the URL, so the board works for deep links and back/forward.
 */
@Component({
  selector: 'app-board-page',
  imports: [RouterLink, Breadcrumbs, LoadingState, ErrorState, TaskCard],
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
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private request?: Subscription;

  protected readonly store = inject(TaskBoardStore);

  /** `:teamId` and `:projectId` route parameters, bound by the router. */
  readonly teamId = input.required<string>();
  readonly projectId = input.required<string>();

  protected readonly status = signal<PageStatus>('loading');
  protected readonly errorMessage = signal('');
  protected readonly team = signal<Team | null>(null);
  protected readonly project = signal<Project | null>(null);
  protected readonly members = signal<readonly UserSummary[]>([]);
  /** Read out by screen readers after a task moves (the board has no visual message for it). */
  protected readonly announcement = signal('');

  private readonly memberNames = computed(() => new Map(this.members().map((member) => [member.id, member.name])));
  private readonly routeIds = computed<RouteIds>(
    () => ({ teamId: parseId(this.teamId()), projectId: parseId(this.projectId()) }),
    { equal: (a, b) => a.teamId === b.teamId && a.projectId === b.projectId },
  );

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

  protected moveTask(task: Task, status: TaskStatus): void {
    const keepFocus = this.hasFocusInside(task.id);
    this.store
      .moveTask(task.id, status)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => this.announce(`${updated.title} moved to ${TASK_STATUS_LABELS[status]}.`),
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

  private load({ teamId, projectId }: RouteIds): void {
    this.request?.unsubscribe();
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

  private announce(message: string): void {
    this.announcement.set(message);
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
