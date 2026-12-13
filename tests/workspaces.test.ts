import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const groups = {
  apps: ['booking', 'report-ui'],
  packages: ['contracts', 'tracer', 'runner', 'compare', 'cli', 'action'],
} as const;

for (const [group, names] of Object.entries(groups)) {
  for (const name of names) {
    test(`skeleton: ${name} has a private workspace manifest`, async () => {
      const path = new URL(`../${group}/${name}/package.json`, import.meta.url);
      const manifest = JSON.parse(await readFile(path, 'utf8'));
      assert.equal(manifest.name, `@ripple/${name}`);
      assert.equal(manifest.private, true);
    });
  }
}
