import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { TEST_API_URL, provideApiTesting } from '../../../testing/api-testing';
import { buildTeam } from '../../../testing/fixtures';
import { UnexpectedResponseError } from '../../core/http/http-error';
import { TeamsService } from './teams.service';

describe('TeamsService', () => {
  let service: TeamsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: provideApiTesting() });
    service = TestBed.inject(TeamsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the teams of the current user', async () => {
    const teams = [buildTeam(), buildTeam({ id: 2, name: 'Design' })];
    const result = firstValueFrom(service.getTeams());

    const request = http.expectOne(`${TEST_API_URL}/api/teams`);
    expect(request.request.method).toBe('GET');
    request.flush(teams);

    expect(await result).toEqual(teams);
  });

  it('rejects a team list that is not an array', async () => {
    const result = firstValueFrom(service.getTeams());
    http.expectOne(`${TEST_API_URL}/api/teams`).flush({ teams: [] });
    await expectAsync(result).toBeRejectedWithError(UnexpectedResponseError);
  });

  it('creates a team with only a name', async () => {
    const created = { id: 9, name: 'Design', created_at: '2026-11-26 01:00:00' };
    const result = firstValueFrom(service.createTeam({ name: 'Design' }));

    const request = http.expectOne(`${TEST_API_URL}/api/teams`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ name: 'Design' });
    request.flush(created, { status: 201, statusText: 'Created' });

    expect(await result).toEqual(created);
  });

  it('lists the members of a team', async () => {
    const members = [{ id: 3, name: 'QA Alpha' }];
    const result = firstValueFrom(service.getMembers(5));

    const request = http.expectOne(`${TEST_API_URL}/api/teams/5/members`);
    expect(request.request.method).toBe('GET');
    request.flush(members);

    expect(await result).toEqual(members);
  });

  it('adds a member with the member role and accepts an empty 204 answer', async () => {
    const result = firstValueFrom(service.addMember(5, { userId: 4, role: 'member' }), {
      defaultValue: undefined,
    });

    const request = http.expectOne(`${TEST_API_URL}/api/teams/5/members`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ userId: 4, role: 'member' });
    request.flush(null, { status: 204, statusText: 'No Content' });

    await expectAsync(result).toBeResolved();
  });
});
