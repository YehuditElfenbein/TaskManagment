/**
 * Paths that must never enter the repository: secrets, local databases,
 * dependencies and build output. Shared by the checkpoint script and the pre-commit hook.
 */
const RULES = [
  { reason: 'environment/secret file (.env*)', test: (path) => /(^|\/)\.env[^/]*$/i.test(path) },
  { reason: 'database file (*.sqlite, *.db)', test: (path) => /\.(sqlite3?|db)(-[a-z]+)?$/i.test(path) },
  { reason: 'dependency folder (node_modules)', test: (path) => /(^|\/)node_modules(\/|$)/.test(path) },
  { reason: 'build output (dist)', test: (path) => /(^|\/)dist(\/|$)/.test(path) },
];

/**
 * @param {string[]} paths repository-relative paths as printed by git (forward slashes)
 * @returns {{ path: string, reason: string }[]}
 */
export function findForbiddenPaths(paths) {
  return paths.flatMap((path) => {
    const rule = RULES.find((candidate) => candidate.test(path));
    return rule ? [{ path, reason: rule.reason }] : [];
  });
}
