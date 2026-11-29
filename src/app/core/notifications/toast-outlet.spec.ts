import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ToastOutlet } from './toast-outlet';
import { ToastService } from './toast.service';

describe('ToastOutlet', () => {
  let fixture: ComponentFixture<ToastOutlet>;
  let toasts: ToastService;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ToastOutlet],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
    fixture = TestBed.createComponent(ToastOutlet);
    toasts = TestBed.inject(ToastService);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  it('keeps both live regions in the DOM even without toasts', () => {
    expect(element.querySelector('[aria-live="assertive"]')).not.toBeNull();
    expect(element.querySelector('[aria-live="polite"]')).not.toBeNull();
  });

  it('announces errors assertively and other messages politely', async () => {
    toasts.error('Save failed');
    toasts.success('Saved');
    await fixture.whenStable();

    expect(element.querySelector('[aria-live="assertive"]')?.textContent).toContain('Save failed');
    expect(element.querySelector('[aria-live="polite"]')?.textContent).toContain('Saved');
  });

  it('removes a toast when its close button is clicked', async () => {
    toasts.info('Heads up');
    await fixture.whenStable();

    element.querySelector<HTMLButtonElement>('button[aria-label="Dismiss notification"]')?.click();
    await fixture.whenStable();

    expect(element.textContent).not.toContain('Heads up');
  });
});
