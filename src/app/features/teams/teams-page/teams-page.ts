import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { describeError } from '../../../core/http/http-error';
import { ToastService } from '../../../core/notifications/toast.service';
import { ServerDatePipe } from '../../../shared/pipes/server-date-pipe';
import { EmptyState } from '../../../shared/ui/states/empty-state';
import { ErrorState } from '../../../shared/ui/states/error-state';
import { LoadingState } from '../../../shared/ui/states/loading-state';
import { CreateTeamDialog } from '../create-team-dialog/create-team-dialog';
import { TeamMembersDialog } from '../team-members-dialog/team-members-dialog';
import { CreatedTeam, Team } from '../team.models';
import { TeamsService } from '../teams.service';

type LoadStatus = 'loading' | 'ready' | 'error';

const byName = (a: Team, b: Team): number =>
  a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || a.id - b.id;

@Component({
  selector: 'app-teams-page',
  imports: [
    RouterLink,
    DatePipe,
    ServerDatePipe,
    LoadingState,
    ErrorState,
    EmptyState,
    CreateTeamDialog,
    TeamMembersDialog,
  ],
  templateUrl: './teams-page.html',
  styleUrl: './teams-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TeamsPage {
  private readonly teamsService = inject(TeamsService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private request?: Subscription;

  protected readonly teams = signal<readonly Team[]>([]);
  protected readonly status = signal<LoadStatus>('loading');
  protected readonly errorMessage = signal('');
  protected readonly createDialogOpen = signal(false);
  /** Team whose members dialog is open. */
  protected readonly membersTeam = signal<Team | null>(null);
  /** Briefly highlights a team that was just created. */
  protected readonly highlightedTeamId = signal<number | null>(null);

  constructor() {
    this.load();
  }

  protected load(): void {
    this.status.set('loading');
    this.fetchTeams();
  }

  protected onTeamCreated(team: CreatedTeam): void {
    this.createDialogOpen.set(false);
    this.highlightedTeamId.set(team.id);
    this.toast.success(`Team "${team.name}" was created.`);
    this.fetchTeams();
  }

  /** Reloads member counts after a change, keeping the current list on screen. */
  protected refresh(): void {
    this.fetchTeams();
  }

  /** Loads the list; while a list is already shown, failures are reported without hiding it. */
  private fetchTeams(): void {
    this.request?.unsubscribe();
    this.request = this.teamsService
      .getTeams()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (teams) => {
          this.teams.set([...teams].sort(byName));
          this.status.set('ready');
        },
        error: (error: unknown) => {
          const message = describeError(error);
          if (this.status() === 'ready') {
            this.toast.error(`The team list could not be refreshed. ${message}`);
            return;
          }
          this.errorMessage.set(message);
          this.status.set('error');
        },
      });
  }
}
