import { FormControl } from '@angular/forms';
import { notBlank, shouldShowError } from './form-helpers';

describe('form helpers', () => {
  it('notBlank rejects empty and whitespace-only values', () => {
    expect(notBlank(new FormControl(''))).toEqual({ required: true });
    expect(notBlank(new FormControl('   '))).toEqual({ required: true });
    expect(notBlank(new FormControl(null))).toEqual({ required: true });
    expect(notBlank(new FormControl(' Core '))).toBeNull();
  });

  it('shows errors only after the field was touched or the form was submitted', () => {
    const control = new FormControl('', { validators: notBlank });
    expect(shouldShowError(control, false)).toBeFalse();
    expect(shouldShowError(control, true)).toBeTrue();

    control.markAsTouched();
    expect(shouldShowError(control, false)).toBeTrue();

    control.setValue('valid');
    expect(shouldShowError(control, true)).toBeFalse();
  });
});
