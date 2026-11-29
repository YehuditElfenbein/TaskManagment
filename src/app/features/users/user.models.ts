/** Public user summary from GET /api/users and GET /api/teams/:teamId/members. */
export interface UserSummary {
  readonly id: number;
  readonly name: string;
}
