import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Light background / dark text pairs that keep at least 7:1 contrast. */
const PALETTE: readonly { readonly background: string; readonly color: string }[] = [
  { background: '#dbeafe', color: '#1e40af' },
  { background: '#dcfce7', color: '#166534' },
  { background: '#fef3c7', color: '#92400e' },
  { background: '#fce7f3', color: '#9d174d' },
  { background: '#ede9fe', color: '#5b21b6' },
  { background: '#cffafe', color: '#155e75' },
  { background: '#ffe4e6', color: '#9f1239' },
  { background: '#e0e7ff', color: '#3730a3' },
];

/** Initials of the first and last word of a name, e.g. "Shira Cohen" -> "SC". */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return '?';
  }
  const first = Array.from(words[0])[0] ?? '';
  const last = words.length > 1 ? (Array.from(words[words.length - 1])[0] ?? '') : '';
  return (first + last).toUpperCase();
}

function paletteIndex(name: string): number {
  let hash = 0;
  for (const char of name) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  }
  return hash % PALETTE.length;
}

/**
 * Round badge with a person's initials. Decorative (aria-hidden): the name must also be
 * available as text next to it or through `label`.
 */
@Component({
  selector: 'app-avatar',
  template: '{{ initials() }}',
  styleUrl: './avatar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'aria-hidden': 'true',
    '[class.avatar--sm]': "size() === 'sm'",
    '[class.avatar--lg]': "size() === 'lg'",
    '[style.background]': 'colors().background',
    '[style.color]': 'colors().color',
    '[attr.title]': 'name()',
  },
})
export class Avatar {
  readonly name = input.required<string>();
  readonly size = input<'sm' | 'md' | 'lg'>('md');

  protected readonly initials = computed(() => initialsOf(this.name()));
  protected readonly colors = computed(() => PALETTE[paletteIndex(this.name())]);
}
