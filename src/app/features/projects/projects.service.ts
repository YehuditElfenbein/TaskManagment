import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/http/api-base-url';
import { requireArray, requireEntity } from '../../core/http/response-guards';
import { CreateProjectRequest, Project } from './project.models';

@Injectable({ providedIn: 'root' })
export class ProjectsService {
  private readonly http = inject(HttpClient);
  private readonly projectsUrl = `${inject(API_BASE_URL)}/api/projects`;

  /**
   * Projects of every team the current user belongs to, newest first.
   * The API has no team filter, so callers filter by `team_id`.
   */
  getProjects(): Observable<Project[]> {
    return this.http.get<unknown>(this.projectsUrl).pipe(requireArray<Project>());
  }

  createProject(request: CreateProjectRequest): Observable<Project> {
    return this.http.post<unknown>(this.projectsUrl, request).pipe(requireEntity<Project>());
  }
}
