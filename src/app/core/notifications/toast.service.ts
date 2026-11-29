import { Injectable, signal } from '@angular/core';

export type ToastKind = 'success' | 'error' | 'info';

export interface Toast {
  readonly id: number;
  readonly kind: ToastKind;
  readonly message: string;
}

const DISPLAY_TIME_MS: Record<ToastKind, number> = { success: 4000, info: 5000, error: 8000 };
const MAX_VISIBLE = 4;
/** Identical messages this close together are one event (e.g. parallel requests failing). */
const DUPLICATE_WINDOW_MS = 1500;

/** App-wide success, info and error notifications rendered by `ToastOutlet`. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly items = signal<readonly Toast[]>([]);
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();
  private readonly shownAt = new Map<number, number>();
  private readonly paused = new Set<number>();
  private nextId = 1;

  readonly toasts = this.items.asReadonly();

  success(message: string): void {
    this.show('success', message);
  }

  info(message: string): void {
    this.show('info', message);
  }

  error(message: string): void {
    this.show('error', message);
  }

  dismiss(id: number): void {
    clearTimeout(this.timers.get(id));
    this.timers.delete(id);
    this.shownAt.delete(id);
    this.paused.delete(id);
    this.items.update((toasts) => toasts.filter((toast) => toast.id !== id));
  }

  /** Keeps a toast on screen while the user hovers or focuses it (WCAG 2.2.1, timing adjustable). */
  pause(id: number): void {
    this.paused.add(id);
    clearTimeout(this.timers.get(id));
    this.timers.delete(id);
  }

  /** Restarts the full display time once the user has moved away. */
  resume(id: number): void {
    const toast = this.items().find((item) => item.id === id);
    if (toast && this.paused.delete(id)) {
      this.scheduleDismiss(toast);
    }
  }

  private show(kind: ToastKind, message: string): void {
    const duplicate = this.items().find((toast) => toast.kind === kind && toast.message === message);
    if (duplicate) {
      const isSameEvent = Date.now() - (this.shownAt.get(duplicate.id) ?? 0) < DUPLICATE_WINDOW_MS;
      if (isSameEvent) {
        if (!this.paused.has(duplicate.id)) {
          this.scheduleDismiss(duplicate);
        }
        return;
      }
      // A later repeat replaces the old toast, so screen readers announce it again.
      this.dismiss(duplicate.id);
    }

    const toast: Toast = { id: this.nextId++, kind, message };
    const overflow = this.items().slice(0, Math.max(0, this.items().length + 1 - MAX_VISIBLE));
    overflow.forEach((old) => this.dismiss(old.id));
    this.items.update((toasts) => [...toasts, toast]);
    this.shownAt.set(toast.id, Date.now());
    this.scheduleDismiss(toast);
  }

  private scheduleDismiss(toast: Toast): void {
    clearTimeout(this.timers.get(toast.id));
    this.timers.set(
      toast.id,
      setTimeout(() => this.dismiss(toast.id), DISPLAY_TIME_MS[toast.kind]),
    );
  }
}
