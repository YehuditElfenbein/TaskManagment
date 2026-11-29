/** Row from GET /api/projects and the response of POST /api/projects. */
export interface Project {
  readonly id: number;
  readonly team_id: number;
  readonly name: string;
  readonly description: string | null;
  /** "active" by default; the server accepts any text. */
  readonly status: string;
  /** UTC timestamp in SQLite format, see `parseServerTimestamp`. */
  readonly created_at: string;
}

/** Body of POST /api/projects (camelCase keys). */
export interface CreateProjectRequest {
  readonly teamId: number;
  readonly name: string;
  readonly description?: string;
}
