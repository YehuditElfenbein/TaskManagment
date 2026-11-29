import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/http/api-base-url';
import { requireArray, requireEntity } from '../../core/http/response-guards';
import { CreateTaskRequest, Task, UpdateTaskRequest } from './task.models';

@Injectable({ providedIn: 'root' })
export class TasksService {
  private readonly http = inject(HttpClient);
  private readonly tasksUrl = `${inject(API_BASE_URL)}/api/tasks`;

  /** Tasks of one project. The server answers 403 for non-members and for unknown projects. */
  getTasks(projectId: number): Observable<Task[]> {
    const params = new HttpParams().set('projectId', projectId);
    return this.http.get<unknown>(this.tasksUrl, { params }).pipe(requireArray<Task>());
  }

  createTask(request: CreateTaskRequest): Observable<Task> {
    return this.http.post<unknown>(this.tasksUrl, request).pipe(requireEntity<Task>());
  }

  /** Partial update; only the keys present in `changes` are modified. Returns the updated task. */
  updateTask(taskId: number, changes: UpdateTaskRequest): Observable<Task> {
    return this.http.patch<unknown>(`${this.tasksUrl}/${taskId}`, changes).pipe(requireEntity<Task>());
  }

  deleteTask(taskId: number): Observable<void> {
    return this.http.delete<void>(`${this.tasksUrl}/${taskId}`);
  }
}
