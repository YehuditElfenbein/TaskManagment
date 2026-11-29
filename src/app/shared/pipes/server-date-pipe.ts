import { Pipe, PipeTransform } from '@angular/core';
import { parseServerTimestamp } from '../utils/dates';

/** Converts a server timestamp (UTC, SQLite format) to a Date for the `date` pipe. */
@Pipe({ name: 'serverDate' })
export class ServerDatePipe implements PipeTransform {
  transform(value: string | null | undefined): Date | null {
    return parseServerTimestamp(value);
  }
}
