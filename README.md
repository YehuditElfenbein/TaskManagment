# WolfTasks

WolfTasks is an Angular 20 client for a ClickUp-inspired task manager. Users register, sign in,
create teams, add teammates, create projects and manage tasks on a Kanban board.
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

The API address is configured in `src/environments/environment.ts`.

## Scripts
| Command | Purpose |
|---|---|
| `npm start` | Dev server with live reload on http://localhost:4200 |
| `npm run build` | Production build into `dist/wolf-tasks` |
| `npm test` | Unit tests in watch mode (Karma + Jasmine) |
| `npm run test:ci` | Unit tests once in headless Chrome |
| `npm run checkpoint -- "feat: message"` | Stage all changes and create a checked local commit |

## Checkpoints
`npm run checkpoint` stages every change and refuses forbidden files (`.env*`, `*.sqlite`,
`node_modules`, `dist`). The `pre-commit` hook then runs the production build and the unit tests,
and the `commit-msg` hook requires an English Conventional Commits message such as
`feat: implement teams management`. Any failure blocks the commit.

## Project structure
```text
scripts/            checkpoint script and Node implementations of the Git hooks
.githooks/          hook entry points (enabled with core.hooksPath)
src/app/core/       app-wide services: auth, HTTP config and errors, notifications, routing
src/app/features/   one folder per feature: models, API service and pages
src/app/shared/     reusable UI pieces and utilities
src/testing/        test-only helpers and fixtures
src/styles/         design tokens and global styles (logical CSS properties)
src/environments/   API base URL
docs/PROGRESS.md    plan, decisions and verified API notes
```

## Features
- Sign in and registration with validation, clear error messages and a return to the requested page.
- Protected routes; expired or rejected sessions sign the user out automatically.
- App shell with skip link, navigation, signed-in user with sign out, breadcrumbs and a 404 page.
- Teams: cards with member count and creation date, loading, error and empty states, and team creation (the creator becomes the owner).
- Team members: list of current members and adding any registered user to a team.
- Projects per team (filtered on the client), with status, description, creation date and project creation.
- Kanban board per project: To Do, In Progress and Done columns with counts, priority tags, due dates (overdue highlighted), assignees, and status changes that roll back on failure.
- Tasks: create (from the header or a column), edit, delete with confirmation, and a details drawer that can be opened from a link.
- Comments on each task: list with author and time, and adding a comment (Ctrl+Enter sends).
- Drag and drop of cards between columns (Angular CDK), responsive layout for desktop, tablet and phone, keyboard support and visible focus, RTL-ready styles.

Work in progress. See `docs/PROGRESS.md` for the current stage.

## Known limitations
See the API Notes in `docs/PROGRESS.md` for gaps in the server API that shape the client.
