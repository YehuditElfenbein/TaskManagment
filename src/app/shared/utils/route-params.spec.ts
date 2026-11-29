import { parseId } from './route-params';

describe('parseId', () => {
  it('accepts positive integers', () => {
    expect(parseId('1')).toBe(1);
    expect(parseId('42')).toBe(42);
  });

  it('rejects anything that is not a positive integer id', () => {
    for (const value of [undefined, null, '', '0', '-1', '1.5', 'abc', '12abc', ' 7', '99999999999999999999']) {
      expect(parseId(value)).withContext(String(value)).toBeNull();
    }
  });
});
