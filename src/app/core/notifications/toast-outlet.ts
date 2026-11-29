import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Toast, ToastService } from './toast.service';

interface ToastGroup {
  readonly politeness: 'assertive' | 'polite';
  readonly toasts: readonly Toast[];
}

/**
 * Renders notifications in two live regions that always stay in the DOM, so screen readers
 * announce errors immediately and other messages politely.
 */
@Component({
  selector: 'app-toast-outlet',
  templateUrl: './toast-outlet.html',
  styleUrl: './toast-outlet.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastOutlet {
  private readonly toastService = inject(ToastService);

  protected readonly groups = computed<readonly ToastGroup[]>(() => {
    const toasts = this.toastService.toasts();
    return [
      { politeness: 'assertive', toasts: toasts.filter((toast) => toast.kind === 'error') },
      { politeness: 'polite', toasts: toasts.filter((toast) => toast.kind !== 'error') },
    ];
  });

  protected dismiss(id: number): void {
    this.toastService.dismiss(id);
  }

  protected pause(id: number): void {
    this.toastService.pause(id);
  }

  protected resume(id: number): void {
    this.toastService.resume(id);
  }
}
