// Exercises @semantic-release/release-notes-generator's generateNotes with
// synthetic commits, using the plugin config from release.config.ts.
//
// This catches preset/writer version skew (e.g. "headerPartial is not a
// function") in CI, instead of only when a release is actually cut on main.
// A full semantic-release dry-run can't do this on a PR branch: it exits
// early on branch matching, and only reaches generateNotes when the PR
// happens to contain a releasable commit.

import { execFileSync } from 'node:child_process';
import { generateNotes } from '@semantic-release/release-notes-generator';

const { default: releaseConfig } = await import(new URL('../release.config.ts', import.meta.url));
const pluginConfig =
  releaseConfig.plugins.find((p) => Array.isArray(p) && p[0] === '@semantic-release/release-notes-generator')?.[1] ?? {};

const repositoryUrl = execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8' }).trim();

const notes = await generateNotes(pluginConfig, {
  commits: [
    { message: 'feat: add a test feature', hash: '1111111111111111111111111111111111111111' },
    { message: 'fix: correct a test bug', hash: '2222222222222222222222222222222222222222' }
  ],
  lastRelease: { gitTag: 'v1.0.1' },
  nextRelease: { type: 'patch', version: '1.0.2', gitTag: 'v1.0.2' },
  options: { repositoryUrl },
  cwd: process.cwd()
});

if (!notes.includes('1.0.2') || !notes.includes('add a test feature') || !notes.includes('correct a test bug')) {
  console.error('Generated release notes are missing expected content:\n', notes);
  process.exit(1);
}

console.log('Release notes generation OK');
