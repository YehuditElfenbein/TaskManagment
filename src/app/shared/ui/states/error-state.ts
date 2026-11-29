import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** Explains why content could not be loaded and offers a retry. Extra actions can be projected. */
@Component({
  selector: 'app-error-state',
  template: `
    <div class="state state--error" role="alert">
      <span class="state__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="24" height="24" focusable="false">
          <path d="M12 8v5m0 3.5v.01M10.3 3.9 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"
            fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </span>
      <h2 class="state__title">{{ heading() }}</h2>
      <p class="state__message">{{ message() }}</p>
      <div class="state__actions">
        @if (retryable()) {
          <button type="button" class="btn btn-secondary" (click)="retry.emit()">Try again</button>
        }
        <ng-content />
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ErrorState {
  readonly heading = input('Something went wrong');
  readonly message = input.required<string>();
  readonly retryable = input(true);
  readonly retry = output<void>();
}
