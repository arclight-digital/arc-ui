#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const version = process.argv[2];

if (!version || !SEMVER_RE.test(version)) {
  console.error('Usage: pnpm bump-versions <version>');
  console.error('  e.g. pnpm bump-versions 5.0.0');
  if (version) console.error(`  Invalid semver version: "${version}"`);
  process.exit(1);
}

/* Lockstep *versions*, diff-gated *publishing*.
 *
 * 4.6 asked for per-package versioning to replace this. It got the half that
 * was actually costing something — every release put nine tarballs on npm
 * whether or not anything in eight of them had moved — and kept one version
 * line, because the two are separable and only one of them was the problem.
 *
 * A single version number is what makes the release tag mean something: the
 * workflow gates on core's version matching the tag, and `v4.1.0` naming a tree
 * where the Vue wrapper is at 4.0.3 is a tag that describes one package.
 * Per-package numbers also need per-package changelogs and a decision per
 * package per release, which is bookkeeping for one maintainer to carry in
 * exchange for version histories nobody is reading.
 *
 * What diff-gating gives up in return is that a wrapper's version no longer
 * proves it changed — but the git tag does, and scripts/checks/version-floor.js
 * keeps the thing that has to stay true: every wrapper's core floor is a caret
 * stamped at pack time, so an unpublished wrapper still accepts the new core.
 */
const workspacePackages = readdirSync(join(root, 'packages'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => `packages/${entry.name}`)
  .sort();

const packages = ['.', ...workspacePackages, 'docs'];

for (const pkg of packages) {
  const cwd = resolve(root, pkg);
  if (!existsSync(join(cwd, 'package.json'))) {
    console.log(`  ${pkg} — skipped (no package.json)`);
    continue;
  }
  try {
    execFileSync('pnpm', ['version', version, '--no-git-tag-version'], {
      cwd,
      stdio: 'pipe',
      encoding: 'utf-8',
    });
    console.log(`  ${pkg === '.' ? 'root' : pkg} → v${version}`);
  } catch (err) {
    const detail = `${err.stdout ?? ''}${err.stderr ?? ''}`.trim() || err.message;
    console.error(`  ✗ ${pkg}: failed to bump to v${version}\n    ${detail}`);
    process.exit(1);
  }
}

// web-types.json stamps the version it was generated from, so a bump alone
// leaves it behind and the release workflow's generate-diff gate fails before
// it publishes anything — which is exactly how v2.11.1 stalled.
console.log('\nRegenerating version-stamped output…');
execFileSync(process.execPath, [resolve(root, 'scripts/generate.js')], {
  cwd: root,
  stdio: 'inherit',
});

console.log(`\nAll packages bumped to v${version}`);
