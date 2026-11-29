import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { TEST_API_URL, provideApiTesting } from '../../../../testing/api-testing';
import { query, submitForm, textOf, typeInto } from '../../../../testing/dom-testing';
import { buildAuthUser } from '../../../../testing/fixtures';
import { buildTokenExpiringIn } from '../../../../testing/jwt-testing';
import { RegisterPage } from './register-page';

describe('RegisterPage', () => {
  let fixture: ComponentFixture<RegisterPage>;
  let element: HTMLElement;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [RegisterPage],
      providers: [...provideApiTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl').and.resolveTo(true);
    fixture = TestBed.createComponent(RegisterPage);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  async function fillAndSubmit(name: string, email: string, password: string): Promise<void> {
    typeInto(element, '#register-name', name);
    typeInto(element, '#register-email', email);
    typeInto(element, '#register-password', password);
    submitForm(element);
    await fixture.whenStable();
  }

  it('asks for every field the server requires', async () => {
    submitForm(element);
    await fixture.whenStable();

    expect(textOf(element)).toContain('Enter your name.');
    expect(textOf(element)).toContain('Enter your email address.');
    expect(textOf(element)).toContain('Choose a password.');
    http.expectNone(`${TEST_API_URL}/api/auth/register`);
  });

  it('rejects a whitespace-only name and a short password', async () => {
    await fillAndSubmit('   ', 'qa@wolftasks.test', '123');

    expect(textOf(element)).toContain('Enter your name.');
    expect(textOf(element)).toContain('Use at least 6 characters.');
    http.expectNone(`${TEST_API_URL}/api/auth/register`);
  });

  it('creates the account with trimmed name and email, then opens the teams page', async () => {
    await fillAndSubmit('  QA Delta ', ' qa.delta@wolftasks.test ', 'Secret-123');

    const request = http.expectOne(`${TEST_API_URL}/api/auth/register`);
    expect(request.request.body).toEqual({
      name: 'QA Delta',
      email: 'qa.delta@wolftasks.test',
      password: 'Secret-123',
    });
    request.flush(
      { user: buildAuthUser({ name: 'QA Delta' }), token: buildTokenExpiringIn(3600) },
      { status: 201, statusText: 'Created' },
    );
    await fixture.whenStable();

    expect(router.navigateByUrl).toHaveBeenCalledWith('/teams');
  });

  it('explains that the email is already registered', async () => {
    await fillAndSubmit('QA Alpha', 'qa.alpha@wolftasks.test', 'Secret-123');
    http
      .expectOne(`${TEST_API_URL}/api/auth/register`)
      .flush({ error: 'Email already registered' }, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();

    expect(query(element, '[role="alert"]').textContent).toContain('An account with this email already exists.');
  });
});
