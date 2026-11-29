import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TEST_API_URL, provideApiTesting } from '../../../../testing/api-testing';
import { click, query, submitForm, textOf, typeInto } from '../../../../testing/dom-testing';
import { buildProject, buildTeam } from '../../../../testing/fixtures';
import { ProjectsPage } from './projects-page';

describe('ProjectsPage', () => {
  const teamsUrl = `${TEST_API_URL}/api/teams`;
  const projectsUrl = `${TEST_API_URL}/api/projects`;
  const teams = [buildTeam({ id: 7, name: 'Core Team' }), buildTeam({ id: 8, name: 'Design' })];
  let http: HttpTestingController;

  function respond(projects = [
    buildProject({ id: 1, team_id: 7, name: 'Older', created_at: '2026-11-20 10:00:00' }),
    buildProject({ id: 2, team_id: 8, name: 'Other team project' }),
    buildProject({ id: 3, team_id: 7, name: 'Newer', created_at: '2026-11-25 10:00:00', description: null }),
  ]): void {
    http.expectOne((request) => request.method === 'GET' && request.url === teamsUrl).flush(teams);
    http.expectOne((request) => request.method === 'GET' && request.url === projectsUrl).flush(projects);
  }

  describe('as a component', () => {
    let fixture: ComponentFixture<ProjectsPage>;
    let element: HTMLElement;

    beforeEach(async () => {
      TestBed.configureTestingModule({
        imports: [ProjectsPage],
        providers: [...provideApiTesting(), provideRouter([])],
      });
      http = TestBed.inject(HttpTestingController);
      fixture = TestBed.createComponent(ProjectsPage);
      element = fixture.nativeElement as HTMLElement;
    });

    afterEach(() => http.verify());

    async function open(teamId: string): Promise<void> {
      fixture.componentRef.setInput('teamId', teamId);
      await fixture.whenStable();
    }

    it('shows only the projects of the team in the URL, newest first', async () => {
      await open('7');
      expect(textOf(element)).toContain('Loading projects');
      respond();
      await fixture.whenStable();

      expect(query(element, 'h1').textContent?.trim()).toBe('Core Team');
      const names = Array.from(element.querySelectorAll('.project-card__name')).map((h) => h.textContent?.trim());
      expect(names).toEqual(['Newer', 'Older']);
      expect(textOf(element)).toContain('2 projects in this team');
      expect(textOf(element)).toContain('No description');
      expect(query(element, '.project-card__link').getAttribute('href')).toBe('/teams/7/projects/3/tasks');
      expect(TestBed.inject(Title).getTitle()).toBe('Core Team projects | WolfTasks');
    });

    it('shows breadcrumbs back to the teams list', async () => {
      await open('7');
      respond();
      await fixture.whenStable();

      const crumbs = query(element, 'nav[aria-label="Breadcrumb"]');
      expect(query(crumbs, 'a').getAttribute('href')).toBe('/teams');
      expect(query(crumbs, '[aria-current="page"]').textContent?.trim()).toBe('Core Team');
    });

    it('reports a team the user cannot see as not available', async () => {
      await open('99');
      respond();
      await fixture.whenStable();

      expect(query(element, 'h1').textContent?.trim()).toBe('Team not found');
      expect(textOf(element)).toContain('you are not one of its members');
      expect(element.querySelector('app-error-state button')).toBeNull();
    });

    it('treats a malformed team id as not found without calling the API', async () => {
      await open('abc');
      http.expectNone(projectsUrl);
      expect(query(element, 'h1').textContent?.trim()).toBe('Team not found');
    });

    it('shows an empty state when the team has no projects', async () => {
      await open('8');
      respond([]);
      await fixture.whenStable();

      expect(textOf(element)).toContain('No projects yet');
      expect(textOf(element)).toContain('Create the first project');
    });

    it('shows an error state and loads again on retry', async () => {
      await open('7');
      http.expectOne(teamsUrl).flush({ error: 'boom' }, { status: 500, statusText: 'Server Error' });
      http.expectOne(projectsUrl);
      await fixture.whenStable();
      expect(textOf(element)).toContain('Projects could not be loaded');

      click(element, 'app-error-state button');
      await fixture.whenStable();
      respond();
      await fixture.whenStable();
      expect(element.querySelectorAll('.project-card').length).toBe(2);
    });

    it('adds a created project to the top of the list without reloading', async () => {
      await open('7');
      respond();
      await fixture.whenStable();

      click(element, '.page-header .btn-primary');
      await fixture.whenStable();
      typeInto(element, '#project-name', 'Brand new');
      submitForm(element, 'app-create-project-dialog form');
      await fixture.whenStable();
      http
        .expectOne((request) => request.method === 'POST')
        .flush(buildProject({ id: 9, team_id: 7, name: 'Brand new', created_at: '2026-11-26 09:00:00' }), {
          status: 201,
          statusText: 'Created',
        });
      await fixture.whenStable();

      expect(element.querySelector('dialog')).toBeNull();
      expect(query(element, '.project-card.is-new').textContent).toContain('Brand new');
      expect(query(element, '.project-card__name').textContent?.trim()).toBe('Brand new');
    });
  });

  it('reloads when the route switches to another team (deep links and back/forward)', async () => {
    TestBed.configureTestingModule({
      providers: [
        ...provideApiTesting(),
        provideRouter([{ path: 'teams/:teamId/projects', component: ProjectsPage }], withComponentInputBinding()),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/teams/7/projects');
    respond();
    await harness.fixture.whenStable();
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent?.trim()).toBe('Core Team');

    await harness.navigateByUrl('/teams/8/projects');
    respond();
    await harness.fixture.whenStable();
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent?.trim()).toBe('Design');
    expect(textOf(harness.routeNativeElement as HTMLElement)).toContain('Other team project');
    http.verify();
  });
});
