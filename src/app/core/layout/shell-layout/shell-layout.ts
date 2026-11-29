import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Avatar } from '../../../shared/ui/avatar/avatar';
import { BrandLogo } from '../../../shared/ui/brand-logo/brand-logo';
import { AuthService } from '../../auth/auth.service';
import { focusMainHeading } from '../../routing/route-focus';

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

  protected readonly user = this.auth.currentUser;

  protected skipToContent(event: Event): void {
    // A plain "#main-content" link would resolve against <base href> and leave the page.
    event.preventDefault();
    focusMainHeading();
  }

  protected signOut(): void {
    this.auth.logout();
  }
}
