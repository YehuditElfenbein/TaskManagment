import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { describeError } from '../../../core/http/http-error';
import { focusFirstInvalidControl, notBlank, shouldShowError } from '../../../shared/forms/form-helpers';
import { Modal } from '../../../shared/ui/modal/modal';
import { Project } from '../project.models';
import { ProjectsService } from '../projects.service';

export const PROJECT_NAME_MAX_LENGTH = 120;
export const PROJECT_DESCRIPTION_MAX_LENGTH = 1000;

@Component({
  selector: 'app-create-project-dialog',
  imports: [ReactiveFormsModule, Modal],
  templateUrl: './create-project-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CreateProjectDialog {
  private readonly projectsService = inject(ProjectsService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  readonly teamId = input.required<number>();
  readonly teamName = input.required<string>();
  readonly closed = output<void>();
  readonly created = output<Project>();

  protected readonly nameMaxLength = PROJECT_NAME_MAX_LENGTH;
  protected readonly descriptionMaxLength = PROJECT_DESCRIPTION_MAX_LENGTH;
  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [notBlank, Validators.maxLength(PROJECT_NAME_MAX_LENGTH)]],
    description: ['', [Validators.maxLength(PROJECT_DESCRIPTION_MAX_LENGTH)]],
  });
  protected readonly submitting = signal(false);
  protected readonly submitted = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected showError(name: 'name' | 'description'): boolean {
    return shouldShowError(this.form.controls[name], this.submitted());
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

    const { name, description } = this.form.getRawValue();
    const trimmedDescription = description.trim();
    this.submitting.set(true);
    this.errorMessage.set(null);
    this.projectsService
      .createProject({
        teamId: this.teamId(),
        name: name.trim(),
        ...(trimmedDescription ? { description: trimmedDescription } : {}),
      })
      .pipe(
        finalize(() => this.submitting.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (project) => this.created.emit(project),
        error: (error: unknown) =>
          this.errorMessage.set(
            describeError(error, { 403: 'You are no longer a member of this team, so you cannot add projects to it.' }),
          ),
      });
  }
}
