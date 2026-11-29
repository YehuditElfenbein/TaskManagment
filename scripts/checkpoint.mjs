/**
 * Local checkpoint commit.
 *
 * Usage: npm run checkpoint -- "feat: implement teams management" ["extra paragraph" ...]
 *
 * Stages every change, refuses to commit forbidden files and then runs `git commit`.
 * The quality gates (build, unit tests, message format) run in the hooks under .githooks/.
 */
import { spawnSync } from 'node:child_process';
import { findForbiddenPaths } from './lib/forbidden-files.mjs';

function git(args, { inherit = false } = {}) {
  const result = spawnSync('git', args, { encoding: 'utf8', stdio: inherit ? 'inherit' : 'pipe' });
  if (result.error) {
    throw result.error;
  }
  return result;
}

function fail(message) {
  console.error(`\n[checkpoint] ${message}`);
  process.exit(1);
}

const [subject, ...paragraphs] = process.argv.slice(2);
if (!subject || !subject.trim()) {
  fail('Missing commit message.\nUsage: npm run checkpoint -- "feat: short description"');
}

// Without the hooks a checkpoint would skip the build, the tests and the message check.
const hooksPath = git(['config', '--get', 'core.hooksPath']).stdout.trim();
if (hooksPath !== '.githooks') {
  fail('The quality-gate hooks are not enabled. Run this once, then try again:\n  git config core.hooksPath .githooks');
}

const add = git(['add', '-A']);
if (add.status !== 0) {
  fail(`git add failed:\n${add.stderr}`);
}

const staged = git(['diff', '--cached', '--name-only', '-z']).stdout.split('\0').filter(Boolean);
if (staged.length === 0) {
  fail('Nothing to commit: there are no changes since the last checkpoint.');
}

// Only added, copied, modified or renamed paths are checked, so removing such a file is allowed.
const addedOrChanged = git(['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'])
  .stdout.split('\0')
  .filter(Boolean);
const forbidden = findForbiddenPaths(addedOrChanged);
if (forbidden.length > 0) {
  const paths = forbidden.map((entry) => entry.path);
  const hasHead = git(['rev-parse', '--verify', '--quiet', 'HEAD']).status === 0;
  // Unstage only; the working tree is left untouched.
  git(hasHead ? ['restore', '--staged', '--', ...paths] : ['rm', '--cached', '--quiet', '--', ...paths]);
  fail(
    'Refusing to commit forbidden files (they were unstaged and nothing was committed):\n' +
      forbidden.map((entry) => `  - ${entry.path}  (${entry.reason})`).join('\n') +
      '\nAdd them to .gitignore and run the checkpoint again.',
  );
}

const messageArgs = [subject, ...paragraphs].flatMap((text) => ['-m', text]);
const commit = git(['commit', ...messageArgs], { inherit: true });
if (commit.status !== 0) {
  fail('The commit was blocked (see the hook output above). Fix the problem and run the checkpoint again.');
}

const head = git(['log', '-1', '--pretty=format:%h %s']).stdout.trim();
console.log(`\n[checkpoint] Created commit ${head}`);
