import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize, forkJoin } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { describeError } from '../../../core/http/http-error';
import { ToastService } from '../../../core/notifications/toast.service';
import { Avatar } from '../../../shared/ui/avatar/avatar';
import { Modal } from '../../../shared/ui/modal/modal';
import { ErrorState } from '../../../shared/ui/states/error-state';
import { LoadingState } from '../../../shared/ui/states/loading-state';
import { UserSummary } from '../../users/user.models';
import { UsersService } from '../../users/users.service';
import { Team } from '../team.models';
import { TeamsService } from '../teams.service';

interface Candidate {
  readonly id: number;
  readonly label: string;
}

const byName = (a: UserSummary, b: UserSummary): number =>
  a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || a.id - b.id;

/** Users are only identified by name, so repeated names get their id to tell them apart. */
function toCandidates(users: readonly UserSummary[]): Candidate[] {
  const nameCounts = new Map<string, number>();
  users.forEach((user) => nameCounts.set(user.name, (nameCounts.get(user.name) ?? 0) + 1));
  return users.map((user) => ({
    id: user.id,
    label: (nameCounts.get(user.name) ?? 0) > 1 ? `${user.name} (#${user.id})` : user.name,
  }));
}

/**
 * Lists the members of a team and lets any member add another registered user, which is
 * exactly what the API allows (it has no roles to check and does not return them).
 */
@Component({
  selector: 'app-team-members-dialog',
  imports: [ReactiveFormsModule, Modal, Avatar, LoadingState, ErrorState],
  templateUrl: './team-members-dialog.html',
  styleUrl: './team-members-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TeamMembersDialog implements OnInit {
  private readonly teamsService = inject(TeamsService);
  private readonly usersService = inject(UsersService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly currentUser = inject(AuthService).currentUser;
  private readonly injector = inject(Injector);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;

  readonly team = input.required<Team>();
  readonly closed = output<void>();
  /** A member was added; the parent refreshes its member counts. */
  readonly membersChanged = output<void>();

  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly loadError = signal('');
  protected readonly members = signal<readonly UserSummary[]>([]);
  private readonly users = signal<readonly UserSummary[]>([]);
  protected readonly candidates = computed(() => {
    const memberIds = new Set(this.members().map((member) => member.id));
    return toCandidates(this.users().filter((user) => !memberIds.has(user.id)));
  });
  protected readonly currentUserId = computed(() => this.currentUser()?.id ?? null);

  protected readonly addForm = new FormGroup({
    userId: new FormControl<number | null>(null, Validators.required),
  });
  protected readonly adding = signal(false);
  protected readonly addAttempted = signal(false);
  protected readonly addError = signal<string | null>(null);
  /** Announced inside the dialog: the page behind a modal is inert, so toasts are not read out. */
  protected readonly addedMessage = signal('');

  /**
   * The submit button can disappear (no one left to add), so focus goes back to the select,
   * or to the section heading when the form is gone.
   */
  private keepFocusAfterAdding(): void {
    afterNextRender(
      () => {
        const target = this.host.querySelector<HTMLElement>('#member-user') ?? this.host.querySelector<HTMLElement>('#add-member-heading');
        target?.focus();
      },
      { injector: this.injector },
    );
  }

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.status.set('loading');
    forkJoin({
      members: this.teamsService.getMembers(this.team().id),
      users: this.usersService.getUsers(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ members, users }) => {
          this.members.set([...members].sort(byName));
          this.users.set([...users].sort(byName));
          this.status.set('ready');
        },
        error: (error: unknown) => {
          this.loadError.set(describeError(error));
          this.status.set('error');
        },
      });
  }

  protected showSelectionError(): boolean {
    return this.addAttempted() && this.addForm.controls.userId.invalid;
  }

  protected addMember(): void {
    this.addAttempted.set(true);
    const userId = this.addForm.controls.userId.value;
    const user = this.users().find((candidate) => candidate.id === userId);
    if (userId === null || !user || this.adding()) {
      return;
    }

    this.adding.set(true);
    this.addError.set(null);
    this.addedMessage.set('');
    const team = this.team();
    this.teamsService
      .addMember(team.id, { userId, role: 'member' })
      .pipe(
        finalize(() => this.adding.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          // A 204 guarantees membership (the server ignores duplicates), so update locally.
          this.members.update((members) => [...members, user].sort(byName));
          this.addForm.reset({ userId: null });
          this.addAttempted.set(false);
          const message = `${user.name} was added to ${team.name}.`;
          this.addedMessage.set(message);
          this.toast.success(message);
          this.membersChanged.emit();
          this.keepFocusAfterAdding();
        },
        error: (error: unknown) => this.addError.set(describeError(error)),
      });
  }
}
