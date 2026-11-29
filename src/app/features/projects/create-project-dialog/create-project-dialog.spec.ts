import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { TEST_API_URL, provideApiTesting } from '../../../../testing/api-testing';
import { query, submitForm, textOf, typeInto } from '../../../../testing/dom-testing';
import { buildProject } from '../../../../testing/fixtures';
import { Project } from '../project.models';
import { CreateProjectDialog } from './create-project-dialog';

describe('CreateProjectDialog', () => {
  const projectsUrl = `${TEST_API_URL}/api/projects`;
  let fixture: ComponentFixture<CreateProjectDialog>;
  let element: HTMLElement;
  let http: HttpTestingController;
  let created: Project[];

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [CreateProjectDialog], providers: provideApiTesting() });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CreateProjectDialog);
    fixture.componentRef.setInput('teamId', 7);
    fixture.componentRef.setInput('teamName', 'Core Team');
    element = fixture.nativeElement as HTMLElement;
    created = [];
    fixture.componentInstance.created.subscribe((project) => created.push(project));
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  it('names the team the project will belong to', () => {
    expect(textOf(element)).toContain('The project will belong to Core Team.');
  });

  it('requires a project name', async () => {
    submitForm(element);
    await fixture.whenStable();

    expect(textOf(element)).toContain('Enter a project name.');
    expect(document.activeElement?.id).toBe('project-name');
    http.expectNone(projectsUrl);
  });

  it('sends teamId, the trimmed name and the description', async () => {
    typeInto(element, '#project-name', '  Website Redesign ');
    typeInto(element, '#project-description', '  New marketing site  ');
    submitForm(element);
    await fixture.whenStable();

    const request = http.expectOne(projectsUrl);
    expect(request.request.body).toEqual({ teamId: 7, name: 'Website Redesign', description: 'New marketing site' });
    const project = buildProject({ id: 30, team_id: 7, name: 'Website Redesign' });
    request.flush(project, { status: 201, statusText: 'Created' });
    await fixture.whenStable();

    expect(created).toEqual([project]);
  });

  it('leaves the description out when it is empty', async () => {
    typeInto(element, '#project-name', 'Launch');
    typeInto(element, '#project-description', '   ');
    submitForm(element);
    await fixture.whenStable();

    const request = http.expectOne(projectsUrl);
    expect(request.request.body).toEqual({ teamId: 7, name: 'Launch' });
    request.flush(buildProject({ id: 31, description: null }), { status: 201, statusText: 'Created' });
  });

  it('explains a 403 from the server', async () => {
    typeInto(element, '#project-name', 'Launch');
    submitForm(element);
    await fixture.whenStable();
    http.expectOne(projectsUrl).flush({ error: 'Not a team member' }, { status: 403, statusText: 'Forbidden' });
    await fixture.whenStable();

    expect(query(element, '[role="alert"]').textContent).toContain('You are no longer a member of this team');
    expect(created).toEqual([]);
  });
});
