import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  inject,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { describeError } from '../../../core/http/http-error';
import { focusFirstInvalidControl, notBlank, shouldShowError } from '../../../shared/forms/form-helpers';
import { Modal } from '../../../shared/ui/modal/modal';
import { CreatedTeam } from '../team.models';
import { TeamsService } from '../teams.service';

export const TEAM_NAME_MAX_LENGTH = 80;

@Component({
  selector: 'app-create-team-dialog',
  imports: [ReactiveFormsModule, Modal],
  templateUrl: './create-team-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CreateTeamDialog {
  private readonly teamsService = inject(TeamsService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  readonly closed = output<void>();
  readonly created = output<CreatedTeam>();

  protected readonly nameMaxLength = TEAM_NAME_MAX_LENGTH;
  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [notBlank, Validators.maxLength(TEAM_NAME_MAX_LENGTH)]],
  });
  protected readonly submitting = signal(false);
  protected readonly submitted = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected showNameError(): boolean {
    return shouldShowError(this.form.controls.name, this.submitted());
  }

  protected submit(): void {
    this.submitted.set(true);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      focusFirstInvalidControl(this.form, this.host, this.injector);
      return;
    }
    if (this.submitting()) {
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);
    this.teamsService
      .createTeam({ name: this.form.getRawValue().name.trim() })
      .pipe(
        finalize(() => this.submitting.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (team) => this.created.emit(team),
        error: (error: unknown) => this.errorMessage.set(describeError(error)),
      });
  }
}
