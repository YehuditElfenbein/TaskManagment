import { ChangeDetectionStrategy, Component } from '@angular/core';

/** WolfTasks mark and name. Decorative mark; the text carries the meaning. */
@Component({
  selector: 'app-brand-logo',
  templateUrl: './brand-logo.html',
  styleUrl: './brand-logo.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrandLogo {}
