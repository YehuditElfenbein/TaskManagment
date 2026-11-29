/** Row from GET /api/teams: a team the current user belongs to. */
export interface Team {
  readonly id: number;
  readonly name: string;
  /** UTC timestamp in SQLite format, see `parseServerTimestamp`. */
  readonly created_at: string;
  readonly members_count: number;
}

/** Body of POST /api/teams. The creator becomes the team owner. */
export interface CreateTeamRequest {
  readonly name: string;
}

/** Response of POST /api/teams; unlike the list it has no `members_count`. */
export type CreatedTeam = Omit<Team, 'members_count'>;

/** Body of POST /api/teams/:teamId/members. The server stores the role but never enforces it. */
export interface AddTeamMemberRequest {
  readonly userId: number;
  readonly role: 'member';
}
