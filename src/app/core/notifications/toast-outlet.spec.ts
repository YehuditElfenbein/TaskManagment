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

describe('ToastOutlet timers', () => {
  it('keeps a toast while it is focused, even after the pointer leaves', async () => {
    jasmine.clock().install();
    try {
      TestBed.configureTestingModule({ imports: [ToastOutlet], providers: [provideZonelessChangeDetection()] });
      const fixture = TestBed.createComponent(ToastOutlet);
      const toasts = TestBed.inject(ToastService);
      const element = fixture.nativeElement as HTMLElement;
      toasts.success('Saved');
      fixture.detectChanges();

      const toast = element.querySelector('.toast') as HTMLElement;
      toast.dispatchEvent(new MouseEvent('mouseenter'));
      (toast.querySelector('button') as HTMLButtonElement).focus();
      toast.dispatchEvent(new MouseEvent('mouseleave'));
      jasmine.clock().tick(10000);
      expect(toasts.toasts().length).toBe(1);

      (toast.querySelector('button') as HTMLButtonElement).blur();
      jasmine.clock().tick(4001);
      expect(toasts.toasts()).toEqual([]);
    } finally {
      jasmine.clock().uninstall();
    }
  });
});
