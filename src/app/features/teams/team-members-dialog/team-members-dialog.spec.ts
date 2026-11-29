import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { TEST_API_URL, provideApiTesting } from '../../../../testing/api-testing';
import { chooseOptionByLabel, query, submitForm, textOf } from '../../../../testing/dom-testing';
import { buildAuthUser, buildTeam } from '../../../../testing/fixtures';
import { buildTokenExpiringIn } from '../../../../testing/jwt-testing';
import { ToastService } from '../../../core/notifications/toast.service';
import { TeamMembersDialog } from './team-members-dialog';

describe('TeamMembersDialog', () => {
  const team = buildTeam({ id: 7, name: 'Core Team' });
  const membersUrl = `${TEST_API_URL}/api/teams/7/members`;
  const usersUrl = `${TEST_API_URL}/api/users`;
  let fixture: ComponentFixture<TeamMembersDialog>;
  let element: HTMLElement;
  let http: HttpTestingController;
  let changes: number;

  beforeEach(async () => {
    sessionStorage.setItem(
      'wolftasks.session',
      JSON.stringify({ token: buildTokenExpiringIn(3600), user: buildAuthUser({ id: 3, name: 'QA Alpha' }) }),
    );
    TestBed.configureTestingModule({ imports: [TeamMembersDialog], providers: provideApiTesting() });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TeamMembersDialog);
    fixture.componentRef.setInput('team', team);
    element = fixture.nativeElement as HTMLElement;
    changes = 0;
    fixture.componentInstance.membersChanged.subscribe(() => changes++);
    await fixture.whenStable();
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  async function respond(members: { id: number; name: string }[], users: { id: number; name: string }[]): Promise<void> {
    http.expectOne(membersUrl).flush(members);
    http.expectOne(usersUrl).flush(users);
    await fixture.whenStable();
  }

  function optionLabels(): string[] {
    return Array.from(element.querySelectorAll<HTMLOptionElement>('#member-user option'))
      .filter((option) => !option.disabled)
      .map((option) => option.textContent?.trim() ?? '');
  }

  it('lists current members and marks the signed-in user', async () => {
    await respond(
      [
        { id: 4, name: 'QA Beta' },
        { id: 3, name: 'QA Alpha' },
      ],
      [],
    );

    const items = Array.from(element.querySelectorAll('.members__item'));
    expect(items.map((item) => item.querySelector('.members__name')?.textContent?.trim())).toEqual([
      'QA Alpha',
      'QA Beta',
    ]);
    expect(items[0].querySelector('.tag')?.textContent?.trim()).toBe('You');
    expect(items[1].querySelector('.tag')).toBeNull();
    expect(textOf(element)).toContain('Current members (2)');
  });

  it('offers only users who are not members yet and tells same-name users apart', async () => {
    await respond(
      [{ id: 3, name: 'QA Alpha' }],
      [
        { id: 3, name: 'QA Alpha' },
        { id: 8, name: 'Dana' },
        { id: 9, name: 'Dana' },
        { id: 5, name: 'Bob' },
      ],
    );

    expect(optionLabels()).toEqual(['Bob', 'Dana (#8)', 'Dana (#9)']);
  });

  it('asks the user to choose a person before adding', async () => {
    await respond([{ id: 3, name: 'QA Alpha' }], [{ id: 5, name: 'Bob' }]);

    submitForm(element);
    await fixture.whenStable();

    expect(textOf(element)).toContain('Choose a person to add.');
    http.expectNone((request) => request.method === 'POST');
  });

  it('adds the chosen user as a member and updates the list in place', async () => {
    await respond([{ id: 3, name: 'QA Alpha' }], [{ id: 3, name: 'QA Alpha' }, { id: 5, name: 'Bob' }]);

    chooseOptionByLabel(element, '#member-user', 'Bob');
    submitForm(element);
    await fixture.whenStable();

    const request = http.expectOne((req) => req.method === 'POST' && req.url === membersUrl);
    expect(request.request.body).toEqual({ userId: 5, role: 'member' });
    request.flush(null, { status: 204, statusText: 'No Content' });
    await fixture.whenStable();

    expect(textOf(element)).toContain('Current members (2)');
    expect(textOf(element)).toContain('Everyone registered in WolfTasks is already a member');
    expect(changes).toBe(1);
    expect(TestBed.inject(ToastService).toasts()[0].message).toBe('Bob was added to Core Team.');
    expect(query(element, '[role="status"].members__added').textContent?.trim()).toBe('Bob was added to Core Team.');
  });

  it('shows the reason when the server refuses the new member', async () => {
    await respond([{ id: 3, name: 'QA Alpha' }], [{ id: 5, name: 'Bob' }]);

    chooseOptionByLabel(element, '#member-user', 'Bob');
    submitForm(element);
    await fixture.whenStable();
    http
      .expectOne((req) => req.method === 'POST')
      .flush({ error: 'Not a team member' }, { status: 403, statusText: 'Forbidden' });
    await fixture.whenStable();

    expect(query(element, '.form-alert').textContent).toContain('You do not have permission to do that.');
    expect(changes).toBe(0);
  });

  it('shows an error state with retry when members cannot be loaded', async () => {
    const usersRequest = http.expectOne(usersUrl);
    http.expectOne(membersUrl).flush({ error: 'boom' }, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    expect(usersRequest.cancelled).withContext('the parallel request is cancelled').toBeTrue();

    expect(textOf(element)).toContain('Members could not be loaded');
    query<HTMLButtonElement>(element, 'app-error-state button').click();
    await fixture.whenStable();
    await respond([{ id: 3, name: 'QA Alpha' }], []);
    expect(textOf(element)).toContain('Current members (1)');
  });
});

describe('TeamMembersDialog focus after adding', () => {
  it('moves focus to the section heading when nobody is left to add', async () => {
    sessionStorage.setItem(
      'wolftasks.session',
      JSON.stringify({ token: buildTokenExpiringIn(3600), user: buildAuthUser({ id: 3, name: 'QA Alpha' }) }),
    );
    TestBed.configureTestingModule({ imports: [TeamMembersDialog], providers: provideApiTesting() });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(TeamMembersDialog);
    fixture.componentRef.setInput('team', buildTeam({ id: 7, name: 'Core Team' }));
    const element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    http.expectOne(`${TEST_API_URL}/api/teams/7/members`).flush([{ id: 3, name: 'QA Alpha' }]);
    http.expectOne(`${TEST_API_URL}/api/users`).flush([{ id: 3, name: 'QA Alpha' }, { id: 5, name: 'Bob' }]);
    await fixture.whenStable();

    chooseOptionByLabel(element, '#member-user', 'Bob');
    submitForm(element);
    await fixture.whenStable();
    http.expectOne((req) => req.method === 'POST').flush(null, { status: 204, statusText: 'No Content' });
    await fixture.whenStable();

    expect(document.activeElement?.id).toBe('add-member-heading');
    http.verify();
    sessionStorage.clear();
  });
});
