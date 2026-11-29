import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { query } from '../../../../testing/dom-testing';
import { Modal } from './modal';

@Component({
  imports: [Modal],
  template: `
    <button type="button" id="opener" (click)="open.set(true)">Open</button>
    @if (open()) {
      <app-modal heading="Rename team" [busy]="busy()" (closed)="closeCount = closeCount + 1; open.set(false)">
        <input id="inside" autofocus />
      </app-modal>
    }
  `,
})
class ModalHost {
  readonly open = signal(false);
  readonly busy = signal(false);
  closeCount = 0;
}

describe('Modal', () => {
  let fixture: ComponentFixture<ModalHost>;
  let host: ModalHost;
  let element: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [ModalHost], providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(ModalHost);
    host = fixture.componentInstance;
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    query<HTMLButtonElement>(element, '#opener').focus();
    query<HTMLButtonElement>(element, '#opener').click();
    await fixture.whenStable();
  });

  function dialog(): HTMLDialogElement {
    return query<HTMLDialogElement>(element, 'dialog');
  }

  it('opens as a labelled modal dialog and focuses the autofocus field', () => {
    expect(dialog().open).toBeTrue();
    expect(dialog().matches(':modal')).toBeTrue();
    const titleId = dialog().getAttribute('aria-labelledby') ?? '';
    expect(document.getElementById(titleId)?.textContent).toContain('Rename team');
    expect(document.activeElement?.id).toBe('inside');
  });

  it('asks to close on Escape and restores focus to the opener', async () => {
    dialog().dispatchEvent(new Event('cancel', { cancelable: true }));
    await fixture.whenStable();

    expect(host.closeCount).toBe(1);
    expect(element.querySelector('dialog')).toBeNull();
    await new Promise((resolve) => setTimeout(resolve));
    expect(document.activeElement?.id).toBe('opener');
  });

  it('closes when both press and release happen on the backdrop', async () => {
    dialog().dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    dialog().dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await fixture.whenStable();
    expect(host.closeCount).toBe(1);
  });

  it('ignores a click that started inside the panel', async () => {
    query(element, '#inside').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    dialog().dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await fixture.whenStable();
    expect(host.closeCount).toBe(0);
  });

  it('cannot be dismissed while busy', async () => {
    host.busy.set(true);
    await fixture.whenStable();

    dialog().dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(query<HTMLButtonElement>(element, '.modal__close').disabled).toBeTrue();
    await fixture.whenStable();
    expect(host.closeCount).toBe(0);
    expect(dialog().open).toBeTrue();
  });
});

describe('Modal closed by the browser', () => {
  it('reopens itself while busy so an in-flight save is not abandoned', async () => {
    TestBed.configureTestingModule({ imports: [ModalHost], providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(ModalHost);
    const host = fixture.componentInstance;
    const element = fixture.nativeElement as HTMLElement;
    host.open.set(true);
    host.busy.set(true);
    await fixture.whenStable();

    const dialog = query<HTMLDialogElement>(element, 'dialog');
    dialog.close();
    dialog.dispatchEvent(new Event('close'));
    await fixture.whenStable();

    expect(dialog.open).toBeTrue();
    expect(host.closeCount).toBe(0);
  });
});
