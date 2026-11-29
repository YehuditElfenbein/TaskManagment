import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/http/api-base-url';
import { requireArray } from '../../core/http/response-guards';
import { UserSummary } from './user.models';

@Injectable({ providedIn: 'root' })
export class UsersService {
  private readonly http = inject(HttpClient);
  private readonly usersUrl = `${inject(API_BASE_URL)}/api/users`;

  /** Every registered user (id and name), sorted by name. Used to pick new team members. */
  getUsers(): Observable<UserSummary[]> {
    return this.http.get<unknown>(this.usersUrl).pipe(requireArray<UserSummary>());
  }
}
