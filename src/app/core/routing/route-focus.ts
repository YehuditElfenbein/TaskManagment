import { DestroyRef, Injector, afterNextRender, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map, pairwise } from 'rxjs';

/** Focuses the main heading of the current page (or the main region when there is none). */
export function focusMainHeading(): void {
  const main = document.querySelector<HTMLElement>('main');
  const target = main?.querySelector<HTMLElement>('h1') ?? main;
  if (!target) {
    return;
  }
  if (!target.hasAttribute('tabindex')) {
    target.setAttribute('tabindex', '-1');
  }
  target.focus();
}

/**
 * After the user moves to another page, puts focus on its main heading so keyboard and screen
 * reader users start there, as after a full page load. The first load and query-param-only
 * changes (such as opening the task drawer) keep the current focus. Call in an injection context.
 */
export function focusPageOnNavigation(): void {
  const injector = inject(Injector);
  inject(Router)
    .events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects.split(/[?#]/)[0]),
      pairwise(),
      filter(([previous, current]) => previous !== current),
      takeUntilDestroyed(inject(DestroyRef)),
    )
    .subscribe(() => afterNextRender(() => focusMainHeading(), { injector }));
}
