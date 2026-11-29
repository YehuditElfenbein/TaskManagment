import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Modal } from '../modal/modal';

/**
 * Asks the user to confirm a destructive action. The parent performs the action, passing
 * `busy` while it runs and `errorMessage` if it fails, so the user can retry or cancel.
 */
@Component({
  selector: 'app-confirm-dialog',
  imports: [Modal],
  template: `
    <app-modal [heading]="heading()" size="sm" [busy]="busy()" (closed)="closed.emit()">
      <div class="confirm">
        <p>{{ message() }}</p>
        @if (errorMessage(); as error) {
          <p class="form-alert" role="alert">{{ error }}</p>
        }
        <div class="form-actions">
          <button type="button" class="btn btn-secondary" autofocus [disabled]="busy()" (click)="closed.emit()">
            Cancel
          </button>
          <button type="button" class="btn btn-danger" [disabled]="busy()" (click)="confirmed.emit()">
            @if (busy()) {
              <span class="spinner" aria-hidden="true"></span> {{ busyLabel() }}
            } @else {
              {{ confirmLabel() }}
            }
          </button>
        </div>
      </div>
    </app-modal>
  `,
  styles: `
    .confirm {
      display: grid;
      gap: var(--space-5);
      overflow-wrap: anywhere;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDialog {
  readonly heading = input.required<string>();
  readonly message = input.required<string>();
  readonly confirmLabel = input('Delete');
  readonly busyLabel = input('Deleting…');
  readonly busy = input(false);
  readonly errorMessage = input<string | null>(null);
  readonly confirmed = output<void>();
  readonly closed = output<void>();
}
