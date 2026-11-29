/** Parses a positive integer id from a route parameter; null for anything else ("abc", "0", "1.5"). */
export function parseId(value: string | null | undefined): number | null {
  if (!value || !/^\d+$/.test(value)) {
    return null;
  }
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
