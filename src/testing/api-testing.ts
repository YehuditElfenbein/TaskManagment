import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { EnvironmentProviders, Provider, provideZonelessChangeDetection } from '@angular/core';
import { API_BASE_URL } from '../app/core/http/api-base-url';

export const TEST_API_URL = 'http://api.test';

/** Providers for specs whose code calls the API; requests are answered through HttpTestingController. */
export function provideApiTesting(): (Provider | EnvironmentProviders)[] {
  return [
    provideZonelessChangeDetection(),
    provideHttpClient(),
    provideHttpClientTesting(),
    { provide: API_BASE_URL, useValue: TEST_API_URL },
  ];
}
