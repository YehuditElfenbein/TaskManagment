import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BrandLogo } from '../../../shared/ui/brand-logo/brand-logo';
import { AuthService } from '../../auth/auth.service';

/** Shown for any URL that matches no route, whether or not the user is signed in. */
@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink, BrandLogo],
  templateUrl: './not-found-page.html',
  styleUrl: './not-found-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFoundPage {
  protected readonly isAuthenticated = inject(AuthService).isAuthenticated;
}
