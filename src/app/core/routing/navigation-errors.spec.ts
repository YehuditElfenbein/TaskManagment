import { Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withNavigationErrorHandler, withRouterConfig } from '@angular/router';
import { ToastService } from '../notifications/toast.service';
import { notifyNavigationError } from './navigation-errors';

@Component({ template: '' })
class HomePage {}

describe('notifyNavigationError', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter(
          [
            { path: '', component: HomePage },
            { path: 'broken', loadComponent: () => Promise.reject(new TypeError('Failed to fetch dynamically imported module')) },
          ],
          withNavigationErrorHandler(notifyNavigationError),
          withRouterConfig({ resolveNavigationPromiseOnError: true }),
        ),
      ],
    });
  });

  it('tells the user when a page cannot be loaded and keeps the navigation promise resolved', async () => {
    spyOnProperty(navigator, 'onLine').and.returnValue(true);
    const router = TestBed.inject(Router);

    await expectAsync(router.navigateByUrl('/broken')).toBeResolvedTo(false);

    expect(TestBed.inject(ToastService).toasts().map((toast) => toast.message)).toEqual([
      'The page could not be opened. Please reload and try again.',
    ]);
  });

  it('mentions the missing connection when the browser is offline', async () => {
    spyOnProperty(navigator, 'onLine').and.returnValue(false);
    await TestBed.inject(Router).navigateByUrl('/broken');

    expect(TestBed.inject(ToastService).toasts()[0].message).toBe(
      'You appear to be offline, so the page could not be opened.',
    );
  });
});
