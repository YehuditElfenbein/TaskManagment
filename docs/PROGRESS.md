# WolfTasks client: progress

## Plan
- [x] 0. Environment and server check
- [x] 1. Angular 20 workspace, Git and checkpoint tooling
- [x] 2. CLAUDE.md, README.md and docs/PROGRESS.md
- [x] 3. Architecture and infrastructure
- [x] 4. API models and services
- [x] 5. Authentication and route guards
- [x] 6. Layout and navigation
- [x] 7. Teams
- [x] 8. Team members
- [x] 9. Projects
- [x] 10. Task board
- [x] 11. Create, edit and delete tasks
- [x] 12. Comments
- [x] 13. Design and responsiveness
- [ ] 14. Tests and fixes
- [ ] 15. Final documentation and acceptance check

## Decisions
- Node 26.13.1 is outside Angular 20's support table (^20.19, ^22.12, ^24); build and tests were verified on it and Node 24 LTS is recommended (downloading a portable Node was not permitted).
- Angular CLI 20.3.43 is used through npx and as a local dev dependency (no global install).
- Zoneless change detection (stable since 20.2), because all UI state lives in signals.
- Default Angular 20 test stack: Karma + Jasmine; `test:ci` runs once in ChromeHeadless.
- Git hooks are Node scripts behind thin `sh` wrappers so they behave the same on Windows; `.gitattributes` keeps LF endings.
- The checkpoint script unstages forbidden files instead of committing them, and the pre-commit hook repeats the check as a second line of defense.
- The assignment `.docx` stays untracked through `.git/info/exclude`, a local-only setting.
- No dev proxy: the server already sends `Access-Control-Allow-Origin: *` and allows `Authorization` in preflight.
- Own lightweight design system (CSS custom properties, logical properties only) instead of a UI library, to keep dependencies minimal and the layout RTL-ready.
- One `describeError` mapper turns every failure into a safe message; server texts are shown only for 400/409, never for 5xx.
- Toasts live in two persistent live regions (assertive for errors, polite otherwise) so screen readers announce them reliably.
- Route params reach pages as signal inputs (`withComponentInputBinding`), so deep links and back/forward reload the right data.
- Models keep the API field names (snake_case responses, per-endpoint request casing) instead of a mapping layer, so types match the verified contract one to one.
- `requireArray` / `requireEntity` guards turn malformed responses into an "unexpected response" message instead of runtime errors.
- Server timestamps are parsed explicitly as UTC; due dates are treated as local calendar dates.
- Shared test helpers live in `src/testing/`, excluded from the app build.
- Token storage: sessionStorage (as the server's Client-Guidelines suggest). It survives reloads and is cleared when the tab closes; it is readable by scripts, so XSS is the main risk (mitigated by Angular escaping and no innerHTML). HttpOnly cookies are impossible because the API expects a Bearer header.
- The JWT `exp` claim is read (not verified) to stop sending expired tokens. A 401 signs out once and returns to /login with a `returnUrl`; a 403 never signs out and is shown by the screen.
- `returnUrl` only accepts in-app paths, so a crafted link cannot redirect outside the app.
- Client validation: valid email and non-blank name; a 6-character minimum password on registration only, because the server has no password rules and existing accounts must still sign in.
- Signed-in pages render inside a lazily loaded shell route (canActivate + canActivateChild). Unknown URLs show a standalone 404 that works signed in or out.
- The header only shows working navigation (Teams). The mock's Dashboard and Settings items are left out because the API has no such features.
- After moving to another page, focus goes to its h1 for keyboard and screen reader users; query-param-only changes keep focus. The skip link is handled in code because `<base href>` would turn `#main-content` into a navigation.
- Dialogs use the native `<dialog>` element (focus trap, inert background, Escape) instead of a dialog library. Parents render them with `@if`, so every opening starts with a fresh form, and focus returns to the opener.
- After creating a team the list is fetched again, because the POST response has no `members_count`. A failed background refresh keeps the current list and shows a toast.
- Adding members uses two server endpoints that are missing from the assignment table: `GET /api/users` lists the people to choose from and `GET /api/teams/:teamId/members` excludes current members. The role sent is always "member", because roles are neither returned nor enforced. Any member may add members, as on the server.
- Feedback for actions inside a modal is also announced inside it, because the page behind a modal (including the toast region) is inert for screen readers.
- Pages read their ids from the URL as signal inputs and reload in an effect, so deep links and back/forward always show the right data. Malformed ids show "not found" without calling the API; a team the user does not belong to shows "not available".
- A created project is inserted into the list directly, because the POST response is the complete row. Document titles are refined with the team or project name once data has loaded.
- Board columns follow the server statuses: "To Do" (`todo`), "In Progress" (`in_progress`), "Done" (`done`). The mock's "Backlog" label was renamed to match `todo`. Undocumented status values go to an "Other status" column that only appears when needed, so no task is hidden.
- Priority tags use the server values (`low`, `normal`, `high`; the mock's "medium" does not exist) with semantic colors (high red, normal blue, low green), because the mock's colors are inconsistent.
- Status changes are optimistic: the card moves, PATCH confirms, and the previous state is restored with a message on failure. A 404 removes the task (deleted elsewhere). One save per task at a time; the select stays focusable (`aria-disabled`) so keyboard focus can follow the card.
- Board state lives in a page-scoped signal store (`TaskBoardStore`). Order inside a column is not persisted: `order_index` exists, but without a batch endpoint a reorder would need several non-atomic PATCH calls, so cards keep the server order.
- One task form serves create (POST in camelCase, empty optional fields sent as null) and edit (PATCH in snake_case with only the changed fields; an unchanged edit sends nothing). Assignees are limited to team members, but an assignee who left the team stays selectable.
- Task details open in a drawer bound to `?task=<id>`, so they can be linked and the Back button closes them; an unknown id is dropped from the URL with a message. Edit and delete dialogs stack on top of the drawer.
- Deleting needs confirmation. A failure keeps the confirm dialog open with the reason; a 404 counts as already deleted.
- A task that disappears while it is edited (404) is removed from the board with a message, and deleting the task shown in the drawer clears `?task=` with a single URL replacement.
- Comments live in the task details drawer, oldest first. A new comment is appended locally with the signed-in user as author, because the POST response has no `author_name` and the server always uses the token's user. Editing and deleting comments are not offered (not required, and the API has no endpoints for them).
- Drag and drop: `@angular/cdk` 20.2.14 (peer `@angular/core` ^20, published 2025-11) was added only after every core action worked, because a hand-written pointer, touch and scroll implementation would be riskier. It only changes status (sorting inside a column is disabled because the order is not stored) and reuses the optimistic update with rollback. The status select stays the keyboard alternative.
- Responsive layout: board columns side by side on desktop, scrolling sideways inside the board on tablets, stacked on phones. RTL readiness was checked by flipping `dir` to `rtl`: only logical properties are used, and directional arrows flip.
- Failed navigations (mainly a lazy page that cannot be downloaded while offline) show a toast through `withNavigationErrorHandler`, and `resolveNavigationPromiseOnError` keeps them out of the console as unhandled rejections.
- Focus after a page change is handled once at the app root (it also covers sign-in, sign-out and the 404 page): it moves to the page h1, while query-param-only changes keep focus.
- Field errors use `role="alert"` and focus moves to the first invalid field after the errors render, so screen readers read them. Toasts pause while hovered or focused, and a repeated message is announced again.
- Form control borders use a darker token (3.3:1 on white, WCAG 1.4.11); decorative borders stay light. User-written text uses `dir="auto"` or `<bdi>`, so Hebrew names and comments display correctly inside the English UI.
- An adversarial multi-agent review of the foundation also led to: safe handling of repeated `returnUrl` params, a single redirect for parallel 401s, busy dialogs that the browser cannot close, titles kept on query-param-only navigation, and due dates with years below 100.

## API Notes
Verified against the running server and its source code on 2026-11-26.

- Every error body is `{ "error": string }`. Unknown routes return 404 `{ error: "Not Found", path }`. Invalid JSON returns 400 with the parser message. Database failures return 500 with the raw SQLite message, which must never reach the UI.
- Register `{ name, email, password }` returns 201 `{ user: { id, name, email, role }, token }`; 400 for a missing field, 409 for a taken email. Login `{ email, password }` returns 200 with the same shape; 400 for missing fields, 401 for wrong credentials.
- The server has no password or email-format rules, and email matching is case-sensitive.
- The JWT is HS256 with payload `{ id, email, role, name, iat, exp }` and expires after 7 days. There is no refresh endpoint.
- A protected route without a token returns 401 "Missing token"; a bad or expired token returns 401 "Invalid token".
- `GET /api/teams` returns `[{ id, name, created_at, members_count }]`. `POST /api/teams { name }` returns 201 `{ id, name, created_at }` without `members_count`; the creator is stored as `owner`.
- `POST /api/teams/:teamId/members { userId, role? }` returns 204. A caller who is not a member gets 403. Adding an existing member is a silent 204. An unknown `userId` causes a 500 (foreign key). Roles are stored but never enforced or returned.
- Undocumented helpers that exist on the server: `GET /api/users` returns `[{ id, name }]` for all users, and `GET /api/teams/:teamId/members` returns `[{ id, name }]` without roles and without a membership check.
- `GET /api/projects` returns `[{ id, team_id, name, description, status, created_at }]` for all of the user's teams, newest first. There is no team filter, so the client filters by `team_id`. `POST /api/projects { teamId, name, description? }` returns 201; 403 if the caller is not a team member. `status` defaults to "active".
- Task fields: `id, project_id, title, description, status, priority, assignee_id, due_date, order_index, created_at, updated_at`.
- `POST /api/tasks` takes camelCase keys (`projectId, title, description, status, priority, assigneeId, dueDate, orderIndex`). `PATCH /api/tasks/:id` accepts only snake_case keys (`title, description, status, priority, assignee_id, due_date, order_index`); camelCase keys return 400 "No valid fields".
- Status `todo | in_progress | done` and priority `low | normal | high` are documented but not validated: the server stores any string. Empty strings are stored as-is (for example `dueDate: ""`), and `PATCH { title: null }` returns 500.
- `GET /api/tasks?projectId=` returns 403 both for non-members and for projects that do not exist. Tasks are ordered by `order_index` ASC, then `created_at` DESC.
- `PATCH` and `DELETE /api/tasks/:id` return 404 for a missing task and 403 for a non-member. `DELETE` returns 204.
- `GET /api/comments?taskId=` returns `[{ id, task_id, user_id, body, created_at, author_name }]`, oldest first; 400 without `taskId`; 403 for non-members and for missing tasks. `POST /api/comments { taskId, body }` returns 201 without `author_name`, and whitespace-only bodies are accepted.
- Timestamps are UTC in SQLite format `YYYY-MM-DD HH:MM:SS` with no zone marker. Due dates are plain `YYYY-MM-DD` strings.
- Server endpoints outside the assignment scope (not used by the client): `DELETE /api/teams/:id`, `DELETE /api/teams/:teamId/members/:userId`, `PATCH` and `DELETE /api/projects/:id`, `GET /api/auth/me`, and `GET /api/teams?userId=`, which lists another user's teams.
