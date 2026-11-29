import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideApiTesting } from '../testing/api-testing';
import { buildAuthUser } from '../testing/fixtures';
import { buildTokenExpiringIn } from '../testing/jwt-testing';
import { routes } from './app.routes';

describe('app routes', () => {
  let harness: RouterTestingHarness;

  function signIn(): void {
    sessionStorage.setItem(
      'wolftasks.session',
      JSON.stringify({ token: buildTokenExpiringIn(3600), user: buildAuthUser() }),
    );
  }

  async function open(url: string): Promise<string> {
    await harness.navigateByUrl(url);
    return TestBed.inject(Router).url;
  }

  beforeEach(async () => {
    sessionStorage.clear();
  });

  afterEach(() => sessionStorage.clear());

  async function setUp(): Promise<void> {
    TestBed.configureTestingModule({ providers: [...provideApiTesting(), provideRouter(routes)] });
    harness = await RouterTestingHarness.create();
  }

  it('sends signed-out visitors of the root URL to the login page', async () => {
    await setUp();
    expect(await open('/')).toBe('/login?returnUrl=%2Fteams');
  });

  it('opens the teams page inside the shell for signed-in users', async () => {
    signIn();
    await setUp();
    expect(await open('/')).toBe('/teams');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Teams');
    expect(document.querySelector('app-shell-layout header')).not.toBeNull();
  });

  it('keeps signed-in users away from the login page', async () => {
    signIn();
    await setUp();
    expect(await open('/login')).toBe('/teams');
  });

  it('shows the 404 page for unknown URLs', async () => {
    await setUp();
    expect(await open('/no/such/page')).toBe('/no/such/page');
    expect(harness.routeNativeElement?.textContent).toContain('Page not found');
  });
});
