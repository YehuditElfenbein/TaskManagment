import { isPastDate, parseDateOnly, parseServerTimestamp } from './dates';

describe('date utilities', () => {
  describe('parseServerTimestamp', () => {
    it('reads the SQLite format as UTC', () => {
      expect(parseServerTimestamp('2026-11-26 00:58:20')?.toISOString()).toBe('2026-11-26T00:58:20.000Z');
    });

    it('keeps an explicit zone when the server sends one', () => {
      expect(parseServerTimestamp('2026-11-26T00:58:20+02:00')?.toISOString()).toBe('2026-11-25T22:58:20.000Z');
    });

    it('returns null for empty or invalid values', () => {
      expect(parseServerTimestamp(null)).toBeNull();
      expect(parseServerTimestamp('')).toBeNull();
      expect(parseServerTimestamp('not a date')).toBeNull();
    });
  });

  describe('parseDateOnly', () => {
    it('reads a calendar date as local midnight', () => {
      const date = parseDateOnly('2026-12-31');
      expect(date?.getFullYear()).toBe(2026);
      expect(date?.getMonth()).toBe(11);
      expect(date?.getDate()).toBe(31);
      expect(date?.getHours()).toBe(0);
    });

    it('keeps years below 100 instead of mapping them to 19xx', () => {
      expect(parseDateOnly('0026-05-01')?.getFullYear()).toBe(26);
      expect(parseDateOnly('0000-02-29')?.getDate()).toBe(29);
      expect(parseDateOnly('0026-02-29')).toBeNull();
      expect(isPastDate('0026-05-01', new Date(2026, 10, 26))).toBeTrue();
    });

    it('rejects empty, malformed and impossible dates', () => {
      expect(parseDateOnly('')).toBeNull();
      expect(parseDateOnly(null)).toBeNull();
      expect(parseDateOnly('31/12/2026')).toBeNull();
      expect(parseDateOnly('2026-02-30')).toBeNull();
    });
  });

  describe('isPastDate', () => {
    const today = new Date(2026, 10, 26, 15, 30);

    it('is true only for days before today', () => {
      expect(isPastDate('2026-11-25', today)).toBeTrue();
      expect(isPastDate('2026-11-26', today)).toBeFalse();
      expect(isPastDate('2026-11-27', today)).toBeFalse();
    });

    it('is false when there is no usable date', () => {
      expect(isPastDate(null, today)).toBeFalse();
      expect(isPastDate('', today)).toBeFalse();
    });
  });
});
