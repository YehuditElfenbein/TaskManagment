import { OperatorFunction, map } from 'rxjs';
import { UnexpectedResponseError } from './http-error';

/** Fails with `UnexpectedResponseError` unless the response body is an array. */
export function requireArray<T>(): OperatorFunction<unknown, T[]> {
  return map((body) => {
    if (!Array.isArray(body)) {
      throw new UnexpectedResponseError();
    }
    return body;
  });
}

/** Fails with `UnexpectedResponseError` unless the response body is an object with a numeric `id`. */
export function requireEntity<T extends { readonly id: number }>(): OperatorFunction<unknown, T> {
  return map((body) => {
    if (!hasNumericId(body)) {
      throw new UnexpectedResponseError();
    }
    return body as T;
  });
}

function hasNumericId(value: unknown): value is { readonly id: number } {
  return typeof value === 'object' && value !== null && typeof (value as { id?: unknown }).id === 'number';
}
