import { returnUrlParams, safeReturnUrl } from './return-url';

describe('return URL helpers', () => {
  it('accepts in-app paths', () => {
    expect(safeReturnUrl('/teams/1/projects')).toBe('/teams/1/projects');
    expect(safeReturnUrl('/teams/1/projects/2/tasks?task=5')).toBe('/teams/1/projects/2/tasks?task=5');
  });

  it('falls back to the teams page for missing, external or auth URLs', () => {
    for (const url of [undefined, null, '', 'teams', 'https://evil.example', '//evil.example', '/\\evil.example', '/login', '/register?returnUrl=%2Fteams']) {
      expect(safeReturnUrl(url)).withContext(String(url)).toBe('/teams');
    }
  });

  it('does not keep the root or auth pages as a return target', () => {
    expect(returnUrlParams('/teams/3/projects')).toEqual({ returnUrl: '/teams/3/projects' });
    expect(returnUrlParams('/')).toEqual({});
    expect(returnUrlParams('/login?returnUrl=%2Fteams')).toEqual({});
    expect(returnUrlParams('')).toEqual({});
  });
});
