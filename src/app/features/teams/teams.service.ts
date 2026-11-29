import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/http/api-base-url';
import { requireArray, requireEntity } from '../../core/http/response-guards';
import { UserSummary } from '../users/user.models';
import { AddTeamMemberRequest, CreateTeamRequest, CreatedTeam, Team } from './team.models';

@Injectable({ providedIn: 'root' })
export class TeamsService {
  private readonly http = inject(HttpClient);
  private readonly teamsUrl = `${inject(API_BASE_URL)}/api/teams`;

  /** Teams the current user belongs to, with their member counts. */
  getTeams(): Observable<Team[]> {
    return this.http.get<unknown>(this.teamsUrl).pipe(requireArray<Team>());
  }

  createTeam(request: CreateTeamRequest): Observable<CreatedTeam> {
    return this.http.post<unknown>(this.teamsUrl, request).pipe(requireEntity<CreatedTeam>());
  }

  /** Members of a team (id and name only; the API does not return roles). */
  getMembers(teamId: number): Observable<UserSummary[]> {
    return this.http.get<unknown>(`${this.teamsUrl}/${teamId}/members`).pipe(requireArray<UserSummary>());
  }

  /** Adds a user to a team. Any member of the team may do this; the server answers 204. */
  addMember(teamId: number, request: AddTeamMemberRequest): Observable<void> {
    return this.http.post<void>(`${this.teamsUrl}/${teamId}/members`, request);
  }
}
