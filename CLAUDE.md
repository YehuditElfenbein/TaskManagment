# WolfTasks client (Angular 20)

Frontend for WolfTasks, a ClickUp-style manager for teams, projects and tasks.
The API server is a separate project that must never be modified.

## Versions
- Angular 20.3 (framework 20.3.x, CLI/build 20.3.x), TypeScript 5.9, RxJS 7.8, zoneless change detection.
- Never upgrade Angular or any `@angular/*` package beyond major 20.
- Angular 20 supports Node ^20.19, ^22.12 or ^24. This machine runs Node 26, which the CLI flags as
  "Unsupported"; build and tests were verified on it. Prefer Node 24 LTS.

## API server (read-only)
- Folder: `D:\Users\User\Documents\רבקי\יהודית\WolfTasksServer`
- URL: `http://localhost:3000`, health check `GET /health`. Start it with `npm start` in that folder.
- Only `npm install` (when node_modules is missing) and `npm start` are allowed there.
- The verified API contract lives in `docs/PROGRESS.md` under "API Notes". Check the server code
  before assuming anything about the API.

## Commands
- `npm start`: dev server on http://localhost:4200
- `npm run build`: production build into `dist/`
- `npm test`: Karma in watch mode. `npm run test:ci`: one headless Chrome run.
- `npm run checkpoint -- "feat: short message"`: local checkpoint commit.

## Checkpoints and hooks
- Hooks live in `.githooks/`; enable them once with `git config core.hooksPath .githooks`.
- pre-commit: blocks forbidden files and focused specs (`fdescribe`/`fit`), runs `ng build` and `npm run test:ci`
  on the working tree (the checkpoint stages everything first). The checkpoint refuses to run without the hooks.
- commit-msg: Conventional Commits (`feat|fix|chore|docs|style|refactor|test`), English only.
- Checkpoint at the end of every stage, only when the app builds, runs and all tests pass.
- Never use `--no-verify`, and never weaken tests or TypeScript settings to pass a hook.

## Forbidden
- Changing the server code or its SQLite database.
- Creating GitHub repositories, adding or removing remotes, `git push/pull/fetch` without approval.
- Force push, `git reset --hard`, rewriting history, discarding existing changes.
- Committing `node_modules`, `dist`, `.env*`, `*.sqlite`, tokens or passwords.

## Code rules
- Standalone components with OnPush, signals for state, RxJS for HTTP, Reactive Forms,
  `@if`/`@for`/`@switch`, functional guards and interceptors, lazy-loaded pages.
- The API base URL is defined only in `src/environments/environment.ts`.
- Models follow the verified API contract with no `any`. `POST /api/tasks` takes camelCase keys,
  `PATCH /api/tasks/:id` takes snake_case keys.
- Manage subscriptions with `takeUntilDestroyed`. No empty catch blocks, no raw error objects in the
  UI, no tokens or passwords in logs or storage other than the session token.
- Use logical CSS properties (RTL-ready). The UI is in English.
- Code, comments, docs and commit messages are in English. Reports to the user are in Hebrew.
- Comment only what is not obvious. Do not create unused folders, services or layers.

## Documentation
- Only three docs: `CLAUDE.md`, `README.md`, `docs/PROGRESS.md` (Plan, Decisions, API Notes).
- Update them briefly at the end of each stage. After an interruption, continue from the first open
  item in the Plan.
