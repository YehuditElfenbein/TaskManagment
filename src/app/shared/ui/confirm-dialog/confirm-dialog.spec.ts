import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { query, textOf } from '../../../../testing/dom-testing';
import { ConfirmDialog } from './confirm-dialog';

describe('ConfirmDialog', () => {
  let fixture: ComponentFixture<ConfirmDialog>;
  let element: HTMLElement;
  let confirmed: number;
  let closed: number;

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [ConfirmDialog], providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(ConfirmDialog);
    fixture.componentRef.setInput('heading', 'Delete this task?');
    fixture.componentRef.setInput('message', '"Research" will be deleted permanently.');
    element = fixture.nativeElement as HTMLElement;
    confirmed = 0;
    closed = 0;
    fixture.componentInstance.confirmed.subscribe(() => confirmed++);
    fixture.componentInstance.closed.subscribe(() => closed++);
    await fixture.whenStable();
  });

  function buttons(): HTMLButtonElement[] {
    return Array.from(element.querySelectorAll<HTMLButtonElement>('.form-actions button'));
  }

  it('asks for confirmation with Cancel focused first', () => {
    expect(textOf(element)).toContain('"Research" will be deleted permanently.');
    expect(document.activeElement?.textContent?.trim()).toBe('Cancel');
  });

  it('reports the choice', () => {
    buttons()[1].click();
    buttons()[0].click();
    expect(confirmed).toBe(1);
    expect(closed).toBe(1);
  });

  it('locks both buttons while the action runs and shows a failure', async () => {
    fixture.componentRef.setInput('busy', true);
    await fixture.whenStable();
    expect(buttons().every((button) => button.disabled)).toBeTrue();
    expect(textOf(buttons()[1])).toBe('Deleting…');

    fixture.componentRef.setInput('busy', false);
    fixture.componentRef.setInput('errorMessage', 'Something went wrong on the server.');
    await fixture.whenStable();
    expect(query(element, '[role="alert"]').textContent).toContain('Something went wrong on the server.');
  });
});
