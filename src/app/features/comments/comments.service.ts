import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/http/api-base-url';
import { requireArray, requireEntity } from '../../core/http/response-guards';
import { CreateCommentRequest, CreatedComment, TaskComment } from './comment.models';

@Injectable({ providedIn: 'root' })
export class CommentsService {
  private readonly http = inject(HttpClient);
  private readonly commentsUrl = `${inject(API_BASE_URL)}/api/comments`;

  /** Comments of one task, oldest first, including the author's name. */
  getComments(taskId: number): Observable<TaskComment[]> {
    const params = new HttpParams().set('taskId', taskId);
    return this.http.get<unknown>(this.commentsUrl, { params }).pipe(requireArray<TaskComment>());
  }

  /** Creates a comment as the current user. The response has no `author_name`. */
  createComment(request: CreateCommentRequest): Observable<CreatedComment> {
    return this.http.post<unknown>(this.commentsUrl, request).pipe(requireEntity<CreatedComment>());
  }
}
