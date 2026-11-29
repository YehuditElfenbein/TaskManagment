import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Friendly placeholder for an empty list. Call-to-action buttons are projected. */
@Component({
  selector: 'app-empty-state',
  template: `
    <div class="state state--empty">
      <span class="state__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="24" height="24" focusable="false">
          <path d="M4 7.5 12 4l8 3.5-8 3.5-8-3.5Zm0 4.5 8 3.5 8-3.5M4 16.5 12 20l8-3.5"
            fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </span>
      <h2 class="state__title">{{ heading() }}</h2>
      @if (message()) {
        <p class="state__message">{{ message() }}</p>
      }
      <div class="state__actions">
        <ng-content />
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmptyState {
  readonly heading = input.required<string>();
  readonly message = input('');
}
