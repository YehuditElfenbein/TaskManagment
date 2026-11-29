import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TEST_API_URL, provideApiTesting } from '../../../../testing/api-testing';
import { chooseOptionByLabel, click, query, submitForm, textOf, typeInto } from '../../../../testing/dom-testing';
import { buildTeam } from '../../../../testing/fixtures';
import { ToastService } from '../../../core/notifications/toast.service';
import { TeamsPage } from './teams-page';

describe('TeamsPage', () => {
  const teamsUrl = `${TEST_API_URL}/api/teams`;
  let fixture: ComponentFixture<TeamsPage>;
  let element: HTMLElement;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [TeamsPage],
      providers: [...provideApiTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TeamsPage);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  it('shows a loading state, then the teams sorted by name with their details', async () => {
    expect(textOf(element)).toContain('Loading your teams');

    http.expectOne(teamsUrl).flush([
      buildTeam({ id: 2, name: 'zeta squad', members_count: 1 }),
      buildTeam({ id: 1, name: 'Alpha Team', members_count: 3, created_at: '2026-11-20 10:00:00' }),
    ]);
    await fixture.whenStable();

    const cards = Array.from(element.querySelectorAll('.team-card'));
    expect(cards.map((card) => card.querySelector('h2')?.textContent?.trim())).toEqual(['Alpha Team', 'zeta squad']);
    expect(textOf(cards[0] as HTMLElement)).toContain('3 members');
    expect(textOf(cards[0] as HTMLElement)).toContain('Created Nov 20, 2026');
    expect(textOf(cards[1] as HTMLElement)).toContain('1 member');
    expect(cards[0].querySelector('a')?.getAttribute('href')).toBe('/teams/1/projects');
  });

  it('shows an empty state with a call to action', async () => {
    http.expectOne(teamsUrl).flush([]);
    await fixture.whenStable();

    expect(textOf(element)).toContain('You are not in any team yet');
    expect(textOf(element)).toContain('Create your first team');
  });

  it('shows an error state and retries on request', async () => {
    http.expectOne(teamsUrl).error(new ProgressEvent('error'));
    await fixture.whenStable();
    expect(textOf(query(element, '[role="alert"]'))).toContain('Cannot reach the WolfTasks server');

    click(element, 'app-error-state button');
    await fixture.whenStable();
    http.expectOne(teamsUrl).flush([buildTeam()]);
    await fixture.whenStable();

    expect(element.querySelectorAll('.team-card').length).toBe(1);
  });

  it('creates a team, closes the dialog and refreshes the list without a page reload', async () => {
    http.expectOne(teamsUrl).flush([buildTeam({ id: 1, name: 'Alpha Team' })]);
    await fixture.whenStable();

    click(element, '.page-header .btn-primary');
    await fixture.whenStable();
    typeInto(element, '#team-name', 'Beta Team');
    submitForm(element, 'app-create-team-dialog form');
    await fixture.whenStable();
    http
      .expectOne((request) => request.method === 'POST' && request.url === teamsUrl)
      .flush({ id: 5, name: 'Beta Team', created_at: '2026-11-26 03:00:00' }, { status: 201, statusText: 'Created' });
    await fixture.whenStable();

    expect(element.querySelector('dialog')).toBeNull();
    expect(TestBed.inject(ToastService).toasts().map((toast) => toast.message)).toContain(
      'Team "Beta Team" was created.',
    );
    expect(textOf(element)).toContain('Alpha Team');

    http.expectOne((request) => request.method === 'GET' && request.url === teamsUrl).flush([
      buildTeam({ id: 1, name: 'Alpha Team' }),
      buildTeam({ id: 5, name: 'Beta Team', members_count: 1 }),
    ]);
    await fixture.whenStable();

    const newCard = query(element, '.team-card.is-new');
    expect(textOf(newCard)).toContain('Beta Team');
    expect(textOf(newCard)).toContain('1 member');
  });

  it('keeps the list visible when a background refresh fails', async () => {
    http.expectOne(teamsUrl).flush([buildTeam({ id: 1, name: 'Alpha Team' })]);
    await fixture.whenStable();

    click(element, '.page-header .btn-primary');
    await fixture.whenStable();
    typeInto(element, '#team-name', 'Beta Team');
    submitForm(element, 'app-create-team-dialog form');
    await fixture.whenStable();
    http
      .expectOne((request) => request.method === 'POST')
      .flush({ id: 5, name: 'Beta Team', created_at: '2026-11-26 03:00:00' }, { status: 201, statusText: 'Created' });
    await fixture.whenStable();
    http.expectOne((request) => request.method === 'GET').error(new ProgressEvent('error'));
    await fixture.whenStable();

    expect(textOf(element)).toContain('Alpha Team');
    expect(element.querySelector('app-error-state')).toBeNull();
    expect(TestBed.inject(ToastService).toasts().some((toast) => toast.kind === 'error')).toBeTrue();
  });
});

describe('TeamsPage members', () => {
  const teamsUrl = `${TEST_API_URL}/api/teams`;

  it('opens the members dialog of a team and refreshes counts after a member is added', async () => {
    TestBed.configureTestingModule({
      imports: [TeamsPage],
      providers: [...provideApiTesting(), provideRouter([])],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(TeamsPage);
    const element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    http.expectOne(teamsUrl).flush([buildTeam({ id: 7, name: 'Core Team', members_count: 1 })]);
    await fixture.whenStable();

    const membersButton = query<HTMLButtonElement>(element, '.team-card__members');
    expect(membersButton.getAttribute('aria-label')).toBe('Members of Core Team');
    membersButton.click();
    await fixture.whenStable();

    http.expectOne(`${teamsUrl}/7/members`).flush([{ id: 3, name: 'QA Alpha' }]);
    http.expectOne(`${TEST_API_URL}/api/users`).flush([{ id: 3, name: 'QA Alpha' }, { id: 5, name: 'Bob' }]);
    await fixture.whenStable();
    expect(textOf(query(element, 'dialog'))).toContain('Members of Core Team');

    chooseOptionByLabel(element, '#member-user', 'Bob');
    submitForm(element, 'app-team-members-dialog form');
    await fixture.whenStable();
    http.expectOne((req) => req.method === 'POST').flush(null, { status: 204, statusText: 'No Content' });
    await fixture.whenStable();

    http.expectOne((req) => req.method === 'GET' && req.url === teamsUrl).flush([
      buildTeam({ id: 7, name: 'Core Team', members_count: 2 }),
    ]);
    await fixture.whenStable();
    expect(textOf(query(element, '.team-card'))).toContain('2 members');
    http.verify();
  });
});
