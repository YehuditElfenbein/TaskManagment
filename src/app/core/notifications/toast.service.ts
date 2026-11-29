import { Injectable, signal } from '@angular/core';

export type ToastKind = 'success' | 'error' | 'info';

export interface Toast {
  readonly id: number;
  readonly kind: ToastKind;
  readonly message: string;
}

const DISPLAY_TIME_MS: Record<ToastKind, number> = { success: 4000, info: 5000, error: 8000 };
const MAX_VISIBLE = 4;

/** App-wide success, info and error notifications rendered by `ToastOutlet`. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly items = signal<readonly Toast[]>([]);
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();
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
    this.items.update((toasts) => toasts.filter((toast) => toast.id !== id));
  }

  private show(kind: ToastKind, message: string): void {
    // Several failing requests often report the same problem; show it once.
    const duplicate = this.items().find((toast) => toast.kind === kind && toast.message === message);
    if (duplicate) {
      this.scheduleDismiss(duplicate);
      return;
    }

    const toast: Toast = { id: this.nextId++, kind, message };
    const overflow = this.items().slice(0, Math.max(0, this.items().length + 1 - MAX_VISIBLE));
    overflow.forEach((old) => this.dismiss(old.id));
    this.items.update((toasts) => [...toasts, toast]);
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
