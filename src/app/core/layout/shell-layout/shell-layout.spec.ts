import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideApiTesting } from '../../../../testing/api-testing';
import { query, textOf } from '../../../../testing/dom-testing';
import { buildAuthUser } from '../../../../testing/fixtures';
import { buildTokenExpiringIn } from '../../../../testing/jwt-testing';
import { AuthService } from '../../auth/auth.service';
import { ShellLayout } from './shell-layout';

describe('ShellLayout', () => {
  let fixture: ComponentFixture<ShellLayout>;
  let element: HTMLElement;

  beforeEach(async () => {
    sessionStorage.setItem(
      'wolftasks.session',
      JSON.stringify({ token: buildTokenExpiringIn(3600), user: buildAuthUser({ name: 'Shira Cohen' }) }),
    );
    await TestBed.configureTestingModule({
      imports: [ShellLayout],
      providers: [...provideApiTesting(), provideRouter([])],
    }).compileComponents();
    spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    fixture = TestBed.createComponent(ShellLayout);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  afterEach(() => sessionStorage.clear());

  it('shows the signed-in user and the main navigation', () => {
    expect(textOf(query(element, '.user-menu'))).toContain('Shira Cohen');
    expect(query(element, 'app-avatar').textContent?.trim()).toBe('SC');
    expect(query(element, 'nav[aria-label="Main"] a').getAttribute('href')).toBe('/teams');
  });

  it('signs out from the header', async () => {
    query<HTMLButtonElement>(element, '.user-menu__sign-out').click();
    await fixture.whenStable();

    expect(TestBed.inject(AuthService).isAuthenticated()).toBeFalse();
    expect(TestBed.inject(Router).navigateByUrl).toHaveBeenCalledWith('/login');
  });

  it('moves focus to the main region from the skip link', () => {
    query<HTMLAnchorElement>(element, '.skip-link').click();
    expect(document.activeElement).toBe(query(element, '#main-content'));
  });
});
