import { InjectionToken } from '@angular/core';
import { environment } from '../../../environments/environment';

/** Origin of the WolfTasks API without a trailing slash, for example `http://localhost:3000`. */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => environment.apiBaseUrl.replace(/\/+$/, ''),
});
