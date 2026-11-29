import { DatePipe, TitleCasePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { Subscription, forkJoin } from 'rxjs';
import { describeError } from '../../../core/http/http-error';
import { ToastService } from '../../../core/notifications/toast.service';
import { formatPageTitle } from '../../../core/routing/page-title.strategy';
import { ServerDatePipe } from '../../../shared/pipes/server-date-pipe';
import { parseId } from '../../../shared/utils/route-params';
import { BreadcrumbItem, Breadcrumbs } from '../../../shared/ui/breadcrumbs/breadcrumbs';
import { EmptyState } from '../../../shared/ui/states/empty-state';
import { ErrorState } from '../../../shared/ui/states/error-state';
import { LoadingState } from '../../../shared/ui/states/loading-state';
import { Team } from '../../teams/team.models';
import { TeamsService } from '../../teams/teams.service';
import { CreateProjectDialog } from '../create-project-dialog/create-project-dialog';
import { Project } from '../project.models';
import { ProjectsService } from '../projects.service';

type PageStatus = 'loading' | 'ready' | 'error' | 'not-found';

/** Same order as the API: newest first. */
const newestFirst = (a: Project, b: Project): number =>
  b.created_at.localeCompare(a.created_at) || b.id - a.id;

/**
 * Projects of one team. The team comes from the URL, so deep links and back/forward work;
 * the API has no per-team endpoint, so all projects are loaded and filtered by `team_id`.
 */
@Component({
  selector: 'app-projects-page',
  imports: [
    RouterLink,
    DatePipe,
    TitleCasePipe,
    ServerDatePipe,
    Breadcrumbs,
    LoadingState,
    ErrorState,
    EmptyState,
    CreateProjectDialog,
  ],
  templateUrl: './projects-page.html',
  styleUrl: './projects-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectsPage {
  private readonly teamsService = inject(TeamsService);
  private readonly projectsService = inject(ProjectsService);
  private readonly toast = inject(ToastService);
  private readonly title = inject(Title);
  private readonly destroyRef = inject(DestroyRef);
  private request?: Subscription;

  /** `:teamId` route parameter, bound by the router. */
  readonly teamId = input.required<string>();

  protected readonly status = signal<PageStatus>('loading');
  protected readonly errorMessage = signal('');
  protected readonly team = signal<Team | null>(null);
  protected readonly projects = signal<readonly Project[]>([]);
  protected readonly createDialogOpen = signal(false);
  protected readonly highlightedProjectId = signal<number | null>(null);

  protected readonly heading = computed(() => {
    switch (this.status()) {
      case 'ready':
        return this.team()?.name ?? 'Projects';
      case 'not-found':
        return 'Team not found';
      default:
        return 'Projects';
    }
  });
  protected readonly breadcrumbs = computed<BreadcrumbItem[]>(() => [
    { label: 'Teams', link: '/teams' },
    { label: this.status() === 'ready' ? (this.team()?.name ?? 'Team') : this.heading() },
  ]);

  private readonly parsedTeamId = computed(() => parseId(this.teamId()));

  constructor() {
    // Reload whenever the URL points to another team (also covers back/forward navigation).
    effect(() => {
      const teamId = this.parsedTeamId();
      untracked(() => this.load(teamId));
    });
  }

  protected retry(): void {
    this.load(this.parsedTeamId());
  }

  protected onProjectCreated(project: Project): void {
    this.createDialogOpen.set(false);
    this.projects.update((projects) => [project, ...projects]);
    this.highlightedProjectId.set(project.id);
    this.toast.success(`Project "${project.name}" was created.`);
  }

  private load(teamId: number | null): void {
    this.request?.unsubscribe();
    this.createDialogOpen.set(false);
    this.highlightedProjectId.set(null);
    if (teamId === null) {
      this.showNotFound();
      return;
    }

    this.status.set('loading');
    this.request = forkJoin({ teams: this.teamsService.getTeams(), projects: this.projectsService.getProjects() })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ teams, projects }) => {
          const team = teams.find((candidate) => candidate.id === teamId);
          if (!team) {
            this.showNotFound();
            return;
          }
          this.team.set(team);
          this.projects.set(projects.filter((project) => project.team_id === teamId).sort(newestFirst));
          this.status.set('ready');
          this.title.setTitle(formatPageTitle(`${team.name} projects`));
        },
        error: (error: unknown) => {
          this.errorMessage.set(describeError(error));
          this.status.set('error');
        },
      });
  }

  private showNotFound(): void {
    this.team.set(null);
    this.projects.set([]);
    this.status.set('not-found');
    this.title.setTitle(formatPageTitle('Team not found'));
  }
}
