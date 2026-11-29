/** Row from GET /api/comments?taskId=, oldest first. */
export interface TaskComment {
  readonly id: number;
  readonly task_id: number;
  readonly user_id: number;
  readonly body: string;
  /** UTC timestamp in SQLite format, see `parseServerTimestamp`. */
  readonly created_at: string;
  readonly author_name: string;
}

/** Response of POST /api/comments; the server does not include `author_name`. */
export type CreatedComment = Omit<TaskComment, 'author_name'>;

/** Body of POST /api/comments (camelCase keys). */
export interface CreateCommentRequest {
  readonly taskId: number;
  readonly body: string;
}
