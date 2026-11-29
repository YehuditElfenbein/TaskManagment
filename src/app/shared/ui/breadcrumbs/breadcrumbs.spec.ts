import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Breadcrumbs } from './breadcrumbs';

describe('Breadcrumbs', () => {
  it('links every ancestor and marks the last item as the current page', async () => {
    TestBed.configureTestingModule({
      imports: [Breadcrumbs],
      providers: [provideZonelessChangeDetection(), provideRouter([])],
    });
    const fixture = TestBed.createComponent(Breadcrumbs);
    fixture.componentRef.setInput('items', [
      { label: 'Teams', link: '/teams' },
      { label: 'Core Team', link: ['/teams', 1, 'projects'] },
      { label: 'Website Redesign' },
    ]);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    const links = Array.from(element.querySelectorAll('a'));
    expect(links.map((link) => link.textContent?.trim())).toEqual(['Teams', 'Core Team']);
    expect(links[1].getAttribute('href')).toBe('/teams/1/projects');
    const current = element.querySelector('[aria-current="page"]');
    expect(current?.textContent?.trim()).toBe('Website Redesign');
    expect(element.querySelector('nav')?.getAttribute('aria-label')).toBe('Breadcrumb');
  });
});
