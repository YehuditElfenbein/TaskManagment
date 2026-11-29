import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { TEST_API_URL, provideApiTesting } from '../../../testing/api-testing';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: provideApiTesting() });
    service = TestBed.inject(UsersService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads every registered user', async () => {
    const users = [
      { id: 1, name: 'Alice' },
      { id: 2, name: 'Bob' },
    ];
    const result = firstValueFrom(service.getUsers());

    const request = http.expectOne(`${TEST_API_URL}/api/users`);
    expect(request.request.method).toBe('GET');
    request.flush(users);

    expect(await result).toEqual(users);
  });
});
