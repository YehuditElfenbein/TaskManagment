import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { TEST_API_URL, provideApiTesting } from '../../../../testing/api-testing';
import { query, submitForm, textOf, typeInto } from '../../../../testing/dom-testing';
import { CreatedTeam } from '../team.models';
import { CreateTeamDialog } from './create-team-dialog';

describe('CreateTeamDialog', () => {
  let fixture: ComponentFixture<CreateTeamDialog>;
  let element: HTMLElement;
  let http: HttpTestingController;
  let created: CreatedTeam[];

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [CreateTeamDialog], providers: provideApiTesting() });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CreateTeamDialog);
    element = fixture.nativeElement as HTMLElement;
    created = [];
    fixture.componentInstance.created.subscribe((team) => created.push(team));
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  it('requires a non-blank name', async () => {
    typeInto(element, '#team-name', '   ');
    submitForm(element);
    await fixture.whenStable();

    expect(textOf(element)).toContain('Enter a team name.');
    http.expectNone(`${TEST_API_URL}/api/teams`);
  });

  it('creates the team with a trimmed name and reports it', async () => {
    typeInto(element, '#team-name', '  Design Squad ');
    submitForm(element);
    await fixture.whenStable();

    const request = http.expectOne(`${TEST_API_URL}/api/teams`);
    expect(request.request.body).toEqual({ name: 'Design Squad' });
    expect(query<HTMLButtonElement>(element, 'button[type="submit"]').disabled).toBeTrue();
    request.flush({ id: 12, name: 'Design Squad', created_at: '2026-11-26 02:00:00' }, { status: 201, statusText: 'Created' });
    await fixture.whenStable();

    expect(created.map((team) => team.id)).toEqual([12]);
  });

  it('keeps the dialog open with a message when the server fails', async () => {
    typeInto(element, '#team-name', 'Design Squad');
    submitForm(element);
    http
      .expectOne(`${TEST_API_URL}/api/teams`)
      .flush({ error: 'FOREIGN KEY constraint failed' }, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();

    const alert = query(element, '[role="alert"]');
    expect(alert.textContent).toContain('Something went wrong on the server');
    expect(alert.textContent).not.toContain('FOREIGN KEY');
    expect(created).toEqual([]);
    expect(query<HTMLButtonElement>(element, 'button[type="submit"]').disabled).toBeFalse();
  });
});
