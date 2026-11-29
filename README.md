# WolfTasks

WolfTasks is an Angular 20 client for a ClickUp-inspired task manager. Users register, sign in,
create teams, add teammates, create projects and manage tasks on a Kanban board with comments.
It talks to the existing WolfTasks API (Node.js, Express and SQLite) and contains no server code.

## Prerequisites
- Node.js 24 LTS. Angular 20 supports Node ^20.19.0, ^22.12.0 or ^24.0.0. Node 26 also builds and
  tests the project, but the Angular CLI reports it as unsupported.
- npm 10 or later.
- Google Chrome, which the headless unit tests use.
- The WolfTasks API server running on http://localhost:3000.

## Getting started
1. Start the API server in its own folder:
   ```bash
   cd "D:\Users\User\Documents\רבקי\יהודית\WolfTasksServer"
   npm install   # first time only
   npm start     # then open http://localhost:3000/health
   ```
2. Install and run the client from this folder:
   ```bash
   npm install
   git config core.hooksPath .githooks   # once, enables the quality-gate hooks
   npm start                             # http://localhost:4200
   ```

The API address is configured in `src/environments/environment.ts`. The server allows all
origins (CORS), so no dev proxy is needed.

## Scripts
| Command | Purpose |
|---|---|
| `npm start` | Dev server with live reload on http://localhost:4200 |
| `npm run build` | Production build into `dist/wolf-tasks` |
| `npm test` | Unit tests in watch mode (Karma + Jasmine) |
| `npm run test:ci` | Unit tests once in headless Chrome |
| `npm run checkpoint -- "feat: message"` | Stage all changes and create a checked local commit |

## Checkpoints
`npm run checkpoint` refuses to run until the hooks are enabled. It stages every change and
refuses forbidden files (`.env*`, `*.sqlite`, `node_modules`, `dist`). The `pre-commit` hook then
blocks focused specs (`fdescribe`/`fit`) and runs the production build and the unit tests. The
`commit-msg` hook requires an English Conventional Commits message such as
`feat: implement teams management`. Any failure blocks the commit; never bypass it with `--no-verify`.

## Routes
| URL | Page |
|---|---|
| `/login`, `/register` | Sign in and registration (signed-in users are sent to their teams) |
| `/teams` | Teams of the signed-in user, team creation and members |
| `/teams/:teamId/projects` | Projects of one team and project creation |
| `/teams/:teamId/projects/:projectId/tasks` | Kanban board; `?task=<id>` opens a task's details and comments |
| anything else | 404 page |

Every page loads its data from the URL, so links, reloads and the back and forward buttons work.

## Project structure
```text
scripts/            checkpoint script and Node implementations of the Git hooks
.githooks/          hook entry points (enabled with core.hooksPath)
src/app/core/       app-wide pieces: auth (service, guards, interceptor), HTTP errors,
                    notifications, routing helpers, app shell and 404 page
src/app/features/   one folder per feature (auth, teams, users, projects, tasks, comments):
                    models, API service, pages and dialogs
src/app/shared/     reusable UI (modal, confirm dialog, states, breadcrumbs, avatar), forms, utils
src/testing/        test-only helpers and fixtures
src/styles/         design tokens and global styles (logical CSS properties only)
src/environments/   API base URL
docs/PROGRESS.md    plan, decisions and the verified API contract
```

## Features
- Sign in and registration with validation, clear error messages, double-submit protection and a
  return to the page that was requested.
- Protected routes. Expired or rejected sessions (401) sign the user out and return to the login
  page; permission errors (403) show a message and keep the session.
- App shell with skip link, navigation, signed-in user and sign out, breadcrumbs and a 404 page.
- Teams: cards with member count and creation date, team creation (the creator becomes the owner)
  and a members dialog for adding any registered user.
- Projects per team (filtered on the client) with status, description and creation date, and
  project creation.
- Kanban board per project with To Do, In Progress and Done columns. Cards show priority, due
  date (overdue highlighted) and assignee. The status changes from a select or by drag and drop;
  the card moves at once and returns to its column with a message if the server rejects the change.
- Tasks: create (from the header or a column), edit, delete with confirmation, and a details
  drawer with every field.
- Comments on each task: list with author and time, and adding a comment (Ctrl+Enter sends).
- Loading, empty and error states everywhere, with one consistent set of messages for server
  unavailable, offline, 400, 401, 403, 404, 409, 500 and unexpected responses.
- Responsive layout (desktop, tablet, phone), keyboard support with visible focus, screen-reader
  announcements, and RTL-ready styles; Hebrew names and comments display in their own direction.

## Testing
- `npm run test:ci` runs about 210 Karma/Jasmine specs: every API service against HTTP mocks, the
  auth service, guards and interceptor, error mapping, utilities, and the main components and
  dialogs.
- The main flows were also checked in Chrome against the running API with dedicated QA accounts
  (`qa.*@wolftasks.test`): sign-in and registration, teams, members, projects, the board, task
  create/edit/delete, comments, drag and drop, simulated server errors, deep links and three screen
  sizes. Those scripts are not part of the repository.

## Known limitations
- The server stores any text as a task status or priority. The UI only sends the documented values
  (`todo`, `in_progress`, `done`; `low`, `normal`, `high`) and shows unknown statuses in an extra
  "Other status" column.
- Team roles are stored but never enforced or returned by the API, so every member can add members
  and the UI does not show roles. Users are only returned with id and name, so people with the same
  name are told apart by their id.
- The order of tasks inside a column is not saved: `order_index` exists, but there is no batch
  endpoint, so drag and drop only changes the status.
- Renaming or deleting teams and projects, removing members and editing or deleting comments are
  not offered: they were outside the assignment, and some have no API endpoint.
- The session is kept in sessionStorage: it survives reloads, but each new browser tab asks the
  user to sign in again. Tokens expire after 7 days and the API has no refresh endpoint.
- The UI is in English only; the styles are RTL-ready, but there is no translation framework yet.
- More API details and gaps are listed under "API Notes" in `docs/PROGRESS.md`.
