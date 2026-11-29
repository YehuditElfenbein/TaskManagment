import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { TEST_API_URL, provideApiTesting } from '../../../../testing/api-testing';
import { query, submitForm, textOf, typeInto } from '../../../../testing/dom-testing';
import { buildAuthUser } from '../../../../testing/fixtures';
import { buildTokenExpiringIn } from '../../../../testing/jwt-testing';
import { ERROR_MESSAGES } from '../../../core/http/http-error';
import { LoginPage } from './login-page';

describe('LoginPage', () => {
  let fixture: ComponentFixture<LoginPage>;
  let element: HTMLElement;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [...provideApiTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl').and.resolveTo(true);
    fixture = TestBed.createComponent(LoginPage);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  async function fillAndSubmit(email: string, password: string): Promise<void> {
    typeInto(element, '#login-email', email);
    typeInto(element, '#login-password', password);
    submitForm(element);
    await fixture.whenStable();
  }

  it('shows validation errors, focuses the first invalid field and sends nothing', async () => {
    submitForm(element);
    await fixture.whenStable();

    expect(textOf(element)).toContain('Enter your email address.');
    expect(textOf(element)).toContain('Enter your password.');
    expect(query(element, '#login-email').getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement?.id).toBe('login-email');
    http.expectNone(`${TEST_API_URL}/api/auth/login`);
  });

  it('rejects a malformed email address', async () => {
    await fillAndSubmit('not-an-email', 'secret');
    expect(textOf(element)).toContain('Enter a valid email address');
    http.expectNone(`${TEST_API_URL}/api/auth/login`);
  });

  it('signs in with a trimmed email and opens the requested page', async () => {
    fixture.componentRef.setInput('returnUrl', '/teams/4/projects');
    await fillAndSubmit('  qa.alpha@wolftasks.test ', 'Secret-123');

    const request = http.expectOne(`${TEST_API_URL}/api/auth/login`);
    expect(request.request.body).toEqual({ email: 'qa.alpha@wolftasks.test', password: 'Secret-123' });
    request.flush({ user: buildAuthUser(), token: buildTokenExpiringIn(3600) });
    await fixture.whenStable();

    expect(router.navigateByUrl).toHaveBeenCalledWith('/teams/4/projects');
  });

  it('ignores a returnUrl that points outside the app', async () => {
    fixture.componentRef.setInput('returnUrl', '//evil.example/phish');
    await fillAndSubmit('qa.alpha@wolftasks.test', 'Secret-123');

    http.expectOne(`${TEST_API_URL}/api/auth/login`).flush({ user: buildAuthUser(), token: buildTokenExpiringIn(3600) });
    await fixture.whenStable();

    expect(router.navigateByUrl).toHaveBeenCalledWith('/teams');
  });

  it('explains wrong credentials without leaking details', async () => {
    await fillAndSubmit('qa.alpha@wolftasks.test', 'wrong');
    http
      .expectOne(`${TEST_API_URL}/api/auth/login`)
      .flush({ error: 'Invalid credentials' }, { status: 401, statusText: 'Unauthorized' });
    await fixture.whenStable();

    expect(query(element, '[role="alert"]').textContent).toContain('Incorrect email or password.');
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('reports an unreachable server', async () => {
    await fillAndSubmit('qa.alpha@wolftasks.test', 'Secret-123');
    http.expectOne(`${TEST_API_URL}/api/auth/login`).error(new ProgressEvent('error'));
    await fixture.whenStable();

    expect(query(element, '[role="alert"]').textContent).toContain(ERROR_MESSAGES.serverUnavailable);
  });

  it('disables the button and ignores repeated submits while signing in', async () => {
    await fillAndSubmit('qa.alpha@wolftasks.test', 'Secret-123');
    submitForm(element);
    await fixture.whenStable();

    const request = http.expectOne(`${TEST_API_URL}/api/auth/login`);
    expect(query<HTMLButtonElement>(element, 'button[type="submit"]').disabled).toBeTrue();
    expect(textOf(element)).toContain('Signing in');

    request.flush({ user: buildAuthUser(), token: buildTokenExpiringIn(3600) });
    await fixture.whenStable();
    expect(query<HTMLButtonElement>(element, 'button[type="submit"]').disabled).toBeFalse();
  });

  it('toggles password visibility for the user', async () => {
    const password = query<HTMLInputElement>(element, '#login-password');
    expect(password.type).toBe('password');

    query<HTMLButtonElement>(element, '.password-field__toggle').click();
    await fixture.whenStable();

    expect(password.type).toBe('text');
    expect(textOf(query(element, '.password-field__toggle'))).toBe('Hide password');
    expect(query(element, '.password-field__toggle').hasAttribute('aria-pressed')).toBeFalse();
  });
});
