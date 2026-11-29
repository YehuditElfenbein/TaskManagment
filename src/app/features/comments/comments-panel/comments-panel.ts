import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Subscription, finalize } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { describeError } from '../../../core/http/http-error';
import { notBlank, shouldShowError } from '../../../shared/forms/form-helpers';
import { ServerDatePipe } from '../../../shared/pipes/server-date-pipe';
import { Avatar } from '../../../shared/ui/avatar/avatar';
import { ErrorState } from '../../../shared/ui/states/error-state';
import { LoadingState } from '../../../shared/ui/states/loading-state';
import { TaskComment } from '../comment.models';
import { CommentsService } from '../comments.service';

export const COMMENT_MAX_LENGTH = 1000;

const FORBIDDEN_MESSAGE = 'You are not a member of this project’s team, so you cannot see or add comments.';

/** Comments of one task: list (oldest first) and a form to add one. Editing and deleting are not supported. */
@Component({
  selector: 'app-comments-panel',
  imports: [ReactiveFormsModule, DatePipe, ServerDatePipe, Avatar, LoadingState, ErrorState],
  templateUrl: './comments-panel.html',
  styleUrl: './comments-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommentsPanel {
  private readonly commentsService = inject(CommentsService);
  private readonly currentUser = inject(AuthService).currentUser;
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private request?: Subscription;

  readonly taskId = input.required<number>();

  protected readonly maxLength = COMMENT_MAX_LENGTH;
  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly loadError = signal('');
  protected readonly comments = signal<readonly TaskComment[]>([]);
  protected readonly form = inject(NonNullableFormBuilder).group({
    body: ['', [notBlank, Validators.maxLength(COMMENT_MAX_LENGTH)]],
  });
  protected readonly sending = signal(false);
  protected readonly submitted = signal(false);
  protected readonly sendError = signal<string | null>(null);
  /** Announced inside the drawer: the page behind a modal is inert, so toasts are not read out. */
  protected readonly statusMessage = signal('');

  constructor() {
    effect(() => {
      const taskId = this.taskId();
      untracked(() => this.load(taskId));
    });
  }

  protected retry(): void {
    this.load(this.taskId());
  }

  protected showBodyError(): boolean {
    return shouldShowError(this.form.controls.body, this.submitted());
  }

  protected submit(): void {
    this.submitted.set(true);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.host.querySelector<HTMLElement>('#comment-body')?.focus();
      return;
    }
    if (this.sending()) {
      return;
    }

    this.sending.set(true);
    this.sendError.set(null);
    this.statusMessage.set('');
    this.commentsService
      .createComment({ taskId: this.taskId(), body: this.form.getRawValue().body.trim() })
      .pipe(
        finalize(() => this.sending.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (created) => {
          // The POST response has no author_name; the author is always the signed-in user.
          const comment: TaskComment = { ...created, author_name: this.currentUser()?.name ?? 'You' };
          this.comments.update((comments) => [...comments, comment]);
          this.form.reset({ body: '' });
          this.submitted.set(false);
          this.statusMessage.set('Your comment was added.');
          this.revealComment(comment.id);
        },
        error: (error: unknown) => this.sendError.set(describeError(error, { 403: FORBIDDEN_MESSAGE })),
      });
  }

  private load(taskId: number): void {
    this.request?.unsubscribe();
    this.status.set('loading');
    this.request = this.commentsService
      .getComments(taskId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (comments) => {
          this.comments.set(comments);
          this.status.set('ready');
        },
        error: (error: unknown) => {
          this.loadError.set(describeError(error, { 403: FORBIDDEN_MESSAGE }));
          this.status.set('error');
        },
      });
  }

  /** Scrolls the new comment into view; focus stays in the box so the user can keep typing. */
  private revealComment(commentId: number): void {
    afterNextRender(
      () => this.host.querySelector(`[data-comment-id="${commentId}"]`)?.scrollIntoView({ block: 'nearest' }),
      { injector: this.injector },
    );
  }
}
