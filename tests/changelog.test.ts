import { expect, test } from 'vitest';
import { version } from '../package.json';
import changelog from '../CHANGELOG.md?raw';

test('a versão do aplicativo abre o histórico e cada entrada tem mudanças', () => {
  const releases = changelog.split(/^## /m).slice(1);
  const versions = releases.map((release) => release.split(/\r?\n/, 1)[0]);
  expect(versions[0]).toBe(`v${version}`);
  expect(new Set(versions).size).toBe(versions.length);
  for (const release of releases) {
    expect(release).toMatch(/^v\d+\.\d+\.\d+\r?\n/);
    expect(release).toMatch(/^- \S/m);
  }
});
