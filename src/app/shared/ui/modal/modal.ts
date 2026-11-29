import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';

let nextModalId = 0;

/**
 * Accessible modal built on the native <dialog> element, which provides the focus trap,
 * inert background and Escape handling. The parent renders it with @if and removes it when
 * `closed` fires; focus then returns to the element that opened it.
 */
@Component({
  selector: 'app-modal',
  templateUrl: './modal.html',
  styleUrl: './modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Modal {
  readonly heading = input.required<string>();
  readonly size = input<'sm' | 'md' | 'lg'>('md');
  /** "drawer" slides in from the inline end and uses the full height. */
  readonly variant = input<'dialog' | 'drawer'>('dialog');
  /** While true (for example during a save) the dialog cannot be dismissed. */
  readonly busy = input(false);
  /** The user asked to close the dialog (close button, Escape or backdrop click). */
  readonly closed = output<void>();

  protected readonly titleId = `modal-title-${nextModalId++}`;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  private pressStartedOnBackdrop = false;
  private destroyed = false;

  constructor() {
    afterNextRender(() => this.dialog().nativeElement.showModal());
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.restoreFocus();
    });
  }

  protected requestClose(): void {
    if (!this.busy()) {
      this.emitClosed();
    }
  }

  /** Escape key: keep the dialog open until the parent removes it. */
  protected onCancel(event: Event): void {
    event.preventDefault();
    this.requestClose();
  }

  /**
   * The browser closed the dialog on its own (Chrome ignores a repeated preventDefault on Escape).
   * While busy it is reopened, so an in-flight save is not abandoned; otherwise the parent closes it.
   */
  protected onNativeClose(): void {
    if (this.busy() && !this.destroyed) {
      const dialog = this.dialog().nativeElement;
      if (!dialog.open) {
        dialog.showModal();
      }
      return;
    }
    this.emitClosed();
  }

  protected onPointerDown(event: PointerEvent): void {
    this.pressStartedOnBackdrop = event.target === this.dialog().nativeElement;
  }

  /** A click whose press and release both hit the backdrop closes the dialog. */
  protected onClick(event: MouseEvent): void {
    if (this.pressStartedOnBackdrop && event.target === this.dialog().nativeElement) {
      this.requestClose();
    }
    this.pressStartedOnBackdrop = false;
  }

  private emitClosed(): void {
    if (!this.destroyed) {
      this.closed.emit();
    }
  }

  private restoreFocus(): void {
    const opener = this.opener;
    if (opener) {
      setTimeout(() => {
        if (opener.isConnected) {
          opener.focus();
        }
      });
    }
  }
}
