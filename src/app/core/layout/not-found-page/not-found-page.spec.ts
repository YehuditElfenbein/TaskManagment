import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideApiTesting } from '../../../../testing/api-testing';
import { buildAuthUser } from '../../../../testing/fixtures';
import { buildTokenExpiringIn } from '../../../../testing/jwt-testing';
import { NotFoundPage } from './not-found-page';

describe('NotFoundPage', () => {
  afterEach(() => sessionStorage.clear());

  async function render(): Promise<HTMLElement> {
    TestBed.configureTestingModule({
      imports: [NotFoundPage],
      providers: [...provideApiTesting(), provideRouter([])],
    });
    const fixture = TestBed.createComponent(NotFoundPage);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('offers the sign-in page to signed-out visitors', async () => {
    const element = await render();
    expect(element.querySelector('h1')?.textContent).toContain('Page not found');
    expect(element.querySelector('a.btn')?.getAttribute('href')).toBe('/login');
  });

  it('offers the teams page to signed-in users', async () => {
    sessionStorage.setItem(
      'wolftasks.session',
      JSON.stringify({ token: buildTokenExpiringIn(3600), user: buildAuthUser() }),
    );
    const element = await render();
    expect(element.querySelector('a.btn')?.getAttribute('href')).toBe('/teams');
  });
});
