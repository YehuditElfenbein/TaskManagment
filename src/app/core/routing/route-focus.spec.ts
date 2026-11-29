import { Component, provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, provideRouter } from '@angular/router';
import { focusPageOnNavigation } from './route-focus';

@Component({ template: '<main><h1 id="teams-heading">Teams</h1><button id="teams-button">Action</button></main>' })
class TeamsPage {}

@Component({ template: '<main><h1 id="projects-heading">Projects</h1></main>' })
class ProjectsPage {}

@Component({ imports: [RouterOutlet], template: '<router-outlet />' })
class Host {
  constructor() {
    focusPageOnNavigation();
  }
}

describe('focusPageOnNavigation', () => {
  let fixture: ComponentFixture<Host>;
  let router: Router;

  async function navigate(url: string): Promise<void> {
    await router.navigateByUrl(url);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [Host],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([
          { path: 'teams', component: TeamsPage },
          { path: 'projects', component: ProjectsPage },
        ]),
      ],
    });
    fixture = TestBed.createComponent(Host);
    router = TestBed.inject(Router);
    await navigate('/teams');
  });

  it('leaves focus alone on the first page load', () => {
    expect(document.activeElement?.id).not.toBe('teams-heading');
  });

  it('moves focus to the main heading after moving to another page', async () => {
    await navigate('/projects');
    expect(document.activeElement?.id).toBe('projects-heading');
    expect(document.activeElement?.getAttribute('tabindex')).toBe('-1');
  });

  it('keeps focus when only query parameters change', async () => {
    (document.getElementById('teams-button') as HTMLButtonElement).focus();
    await navigate('/teams?task=4');
    expect(document.activeElement?.id).toBe('teams-button');
  });
});
