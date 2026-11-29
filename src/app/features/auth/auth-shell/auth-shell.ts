import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { BrandLogo } from '../../../shared/ui/brand-logo/brand-logo';

/** Centered card layout shared by the sign-in and registration pages. */
@Component({
  selector: 'app-auth-shell',
  imports: [BrandLogo],
  templateUrl: './auth-shell.html',
  styleUrl: './auth-shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthShell {
  readonly heading = input.required<string>();
  readonly subtitle = input('');
}
