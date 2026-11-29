import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map, pairwise, startWith } from 'rxjs';
import { Avatar } from '../../../shared/ui/avatar/avatar';
import { BrandLogo } from '../../../shared/ui/brand-logo/brand-logo';
import { AuthService } from '../../auth/auth.service';

/** Frame of every signed-in page: skip link, header with navigation and user, main region. */
@Component({
  selector: 'app-shell-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Avatar, BrandLogo],
  templateUrl: './shell-layout.html',
  styleUrl: './shell-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShellLayout {
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  protected readonly user = this.auth.currentUser;

  constructor() {
    // After moving to another page, put focus on its heading so keyboard and screen reader
    // users start there. Query-param-only changes (such as opening a dialog) keep focus.
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationEnd),
        map((event) => event.urlAfterRedirects.split(/[?#]/)[0]),
        startWith(null),
        pairwise(),
        filter(([previous, current]) => previous !== null && previous !== current),
        takeUntilDestroyed(),
      )
      .subscribe(() => afterNextRender(() => this.focusPageHeading(), { injector: this.injector }));
  }

  protected skipToContent(event: Event): void {
    // A plain "#main-content" link would resolve against <base href> and leave the page.
    event.preventDefault();
    this.focusPageHeading();
  }

  protected signOut(): void {
    this.auth.logout();
  }

  private focusPageHeading(): void {
    const main = this.main().nativeElement;
    const heading = main.querySelector<HTMLElement>('h1');
    if (heading) {
      heading.setAttribute('tabindex', '-1');
      heading.focus();
    } else {
      main.focus();
    }
  }
}
