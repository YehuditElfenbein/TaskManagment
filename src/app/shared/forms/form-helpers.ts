import { Injector, afterNextRender } from '@angular/core';
import { AbstractControl, FormGroup, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Like `Validators.required`, but whitespace-only text is also treated as empty. */
export const notBlank: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value: unknown = control.value;
  const isEmpty = value === null || value === undefined || (typeof value === 'string' && value.trim() === '');
  return isEmpty ? { required: true } : null;
};

/** Errors are shown once the user has left the field or tried to submit the form. */
export function shouldShowError(control: AbstractControl, submitted: boolean): boolean {
  return control.invalid && (control.touched || submitted);
}

/**
 * Moves focus to the first invalid control (in declaration order) inside `host`. It waits for the
 * next render, so the error message already exists and screen readers read it with the field.
 */
export function focusFirstInvalidControl(form: FormGroup, host: HTMLElement, injector: Injector): void {
  const invalidName = Object.keys(form.controls).find((name) => form.controls[name].invalid);
  if (invalidName) {
    afterNextRender(() => host.querySelector<HTMLElement>(`[formControlName="${invalidName}"]`)?.focus(), {
      injector,
    });
  }
}
