import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { safeReturnUrl, validReturnUrl } from '../../../core/auth/return-url';
import { describeError } from '../../../core/http/http-error';
import { ToastService } from '../../../core/notifications/toast.service';
import { focusFirstInvalidControl, notBlank, shouldShowError } from '../../../shared/forms/form-helpers';
import { AuthShell } from '../auth-shell/auth-shell';

@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule, RouterLink, AuthShell],
  templateUrl: './login-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  /** Page to open after signing in, bound from the `returnUrl` query parameter (may repeat, so it can be an array). */
  readonly returnUrl = input<string | string[]>();
  /** Query params that keep a valid return target when switching between sign-in and registration. */
  protected readonly returnUrlParams = computed(() => {
    const returnUrl = validReturnUrl(this.returnUrl());
    return returnUrl ? { returnUrl } : {};
  });

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [notBlank, Validators.email]],
    password: ['', [Validators.required]],
  });
  protected readonly submitting = signal(false);
  protected readonly submitted = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly passwordVisible = signal(false);

  protected showError(name: 'email' | 'password'): boolean {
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

    this.submitting.set(true);
    this.errorMessage.set(null);
    const { email, password } = this.form.getRawValue();
    this.auth
      .login({ email: email.trim(), password })
      .pipe(
        finalize(() => this.submitting.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (user) => {
          this.toast.success(`Welcome back, ${user.name}!`);
          void this.router.navigateByUrl(safeReturnUrl(this.returnUrl()));
        },
        error: (error: unknown) => {
          this.errorMessage.set(describeError(error, { 401: 'Incorrect email or password.' }));
        },
      });
  }
}
