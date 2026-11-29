import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Toast, ToastService } from './toast.service';

interface ToastGroup {
  readonly politeness: 'assertive' | 'polite';
  readonly toasts: readonly Toast[];
}

/**
 * Renders notifications in two live regions that always stay in the DOM, so screen readers
 * announce errors immediately and other messages politely. A toast stays while it is hovered
 * or focused, and its timer restarts only when both pointer and focus have left it.
 */
@Component({
  selector: 'app-toast-outlet',
  templateUrl: './toast-outlet.html',
  styleUrl: './toast-outlet.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastOutlet {
  private readonly toastService = inject(ToastService);
  private readonly hovered = new Set<number>();
  private readonly focused = new Set<number>();

  protected readonly groups = computed<readonly ToastGroup[]>(() => {
    const toasts = this.toastService.toasts();
    return [
      { politeness: 'assertive', toasts: toasts.filter((toast) => toast.kind === 'error') },
      { politeness: 'polite', toasts: toasts.filter((toast) => toast.kind !== 'error') },
    ];
  });

  protected dismiss(id: number): void {
    this.hovered.delete(id);
    this.focused.delete(id);
    this.toastService.dismiss(id);
  }

  protected onPointerEnter(id: number): void {
    this.hovered.add(id);
    this.toastService.pause(id);
  }

  protected onPointerLeave(id: number): void {
    this.hovered.delete(id);
    this.resumeIfIdle(id);
  }

  protected onFocusIn(id: number): void {
    this.focused.add(id);
    this.toastService.pause(id);
  }

  protected onFocusOut(id: number, event: FocusEvent): void {
    const toast = event.currentTarget as HTMLElement;
    if (event.relatedTarget instanceof Node && toast.contains(event.relatedTarget)) {
      return;
    }
    this.focused.delete(id);
    this.resumeIfIdle(id);
  }

  private resumeIfIdle(id: number): void {
    if (!this.hovered.has(id) && !this.focused.has(id)) {
      this.toastService.resume(id);
    }
  }
}
