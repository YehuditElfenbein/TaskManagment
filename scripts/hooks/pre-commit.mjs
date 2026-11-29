/**
 * pre-commit quality gate, invoked from .githooks/pre-commit:
 *   1. refuse forbidden staged files,
 *   2. production build (ng build),
 *   3. unit tests (npm run test:ci) when any *.spec.ts file exists.
 * Any failure exits with a non-zero code, which blocks the commit.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findForbiddenPaths } from '../lib/forbidden-files.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const env = { ...process.env, NG_CLI_ANALYTICS: 'false' };

function block(message) {
  console.error(`\n[pre-commit] ${message}\n[pre-commit] Commit blocked.`);
  process.exit(1);
}

function step(title, command, args, options = {}) {
  console.log(`\n[pre-commit] ${title}...`);
  const result = spawnSync(command, args, { cwd: root, env, stdio: 'inherit', ...options });
  if (result.error || result.status !== 0) {
    block(`${title} failed.`);
  }
}

// Deletions are allowed, so removing a forbidden file that slipped in is never blocked.
const addedOrChanged = spawnSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'], {
  cwd: root,
  encoding: 'utf8',
})
  .stdout.split('\0')
  .filter(Boolean);
const forbidden = findForbiddenPaths(addedOrChanged);
if (forbidden.length > 0) {
  block(
    'Forbidden files are staged:\n' +
      forbidden.map((entry) => `  - ${entry.path}  (${entry.reason})`).join('\n'),
  );
}

const specFiles = readdirSync(join(root, 'src'), { recursive: true })
  .map((file) => String(file).replace(/\\/g, '/'))
  .filter((file) => file.endsWith('.spec.ts'));

// fdescribe/fit make Jasmine run only the focused specs and still report success.
const focused = specFiles.filter((file) => /\b(fdescribe|fit)\s*\(/.test(readFileSync(join(root, 'src', file), 'utf8')));
if (focused.length > 0) {
  block(`Focused specs (fdescribe/fit) would skip the rest of the suite:\n${focused.map((file) => `  - src/${file}`).join('\n')}`);
}

// Note: the build and the tests use the working tree. `npm run checkpoint` stages every change
// first, so the working tree and the commit are the same.
step('Building the application (ng build)', process.execPath, [
  join(root, 'node_modules', '@angular', 'cli', 'bin', 'ng.js'),
  'build',
]);

if (specFiles.length > 0) {
  // npm is a .cmd shim on Windows, which Node can only start through a shell.
  step('Running unit tests (npm run test:ci)', 'npm run test:ci', [], { shell: true });
} else {
  console.log('\n[pre-commit] No *.spec.ts files found; skipping unit tests.');
}

console.log('\n[pre-commit] All checks passed.');
