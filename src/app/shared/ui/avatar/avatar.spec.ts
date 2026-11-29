import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Avatar, initialsOf } from './avatar';

describe('Avatar', () => {
  it('builds initials from the first and last word', () => {
    expect(initialsOf('Shira Cohen')).toBe('SC');
    expect(initialsOf('  qa  alpha  beta ')).toBe('QB');
    expect(initialsOf('Alice')).toBe('A');
    expect(initialsOf('שירה כהן')).toBe('שכ');
    expect(initialsOf('   ')).toBe('?');
  });

  it('renders decorative initials with a stable color per name', async () => {
    TestBed.configureTestingModule({ imports: [Avatar], providers: [provideZonelessChangeDetection()] });
    const first = TestBed.createComponent(Avatar);
    first.componentRef.setInput('name', 'QA Alpha');
    const second = TestBed.createComponent(Avatar);
    second.componentRef.setInput('name', 'QA Alpha');
    await first.whenStable();
    await second.whenStable();

    const element = first.nativeElement as HTMLElement;
    expect(element.textContent?.trim()).toBe('QA');
    expect(element.getAttribute('aria-hidden')).toBe('true');
    expect(element.style.background).toBe((second.nativeElement as HTMLElement).style.background);
  });
});
