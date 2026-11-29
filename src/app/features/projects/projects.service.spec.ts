import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { TEST_API_URL, provideApiTesting } from '../../../testing/api-testing';
import { buildProject } from '../../../testing/fixtures';
import { UnexpectedResponseError } from '../../core/http/http-error';
import { ProjectsService } from './projects.service';

describe('ProjectsService', () => {
  let service: ProjectsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: provideApiTesting() });
    service = TestBed.inject(ProjectsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads all projects without a team filter', async () => {
    const projects = [buildProject(), buildProject({ id: 3, team_id: 7 })];
    const result = firstValueFrom(service.getProjects());

    const request = http.expectOne(`${TEST_API_URL}/api/projects`);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.keys()).toEqual([]);
    request.flush(projects);

    expect(await result).toEqual(projects);
  });

  it('creates a project with camelCase keys', async () => {
    const created = buildProject({ id: 11, name: 'Launch' });
    const result = firstValueFrom(service.createProject({ teamId: 1, name: 'Launch', description: 'Q1' }));

    const request = http.expectOne(`${TEST_API_URL}/api/projects`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ teamId: 1, name: 'Launch', description: 'Q1' });
    request.flush(created, { status: 201, statusText: 'Created' });

    expect(await result).toEqual(created);
  });

  it('rejects a created project without an id', async () => {
    const result = firstValueFrom(service.createProject({ teamId: 1, name: 'Launch' }));
    http.expectOne(`${TEST_API_URL}/api/projects`).flush({ ok: true });
    await expectAsync(result).toBeRejectedWithError(UnexpectedResponseError);
  });
});
