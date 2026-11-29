import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** WolfTasks mark and name. The mark is decorative; the text carries the meaning. */
@Component({
  selector: 'app-brand-logo',
  templateUrl: './brand-logo.html',
  styleUrl: './brand-logo.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.brand-logo--collapsible]': 'collapsible()' },
})
export class BrandLogo {
  /** Hide the name on narrow screens (the surrounding link must then carry an aria-label). */
  readonly collapsible = input(false);
}
