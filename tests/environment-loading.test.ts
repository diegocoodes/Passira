import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

test('CLI environment follows Next precedence and respects production, test and shell overrides', () => {
  const directory = mkdtempSync(join(tmpdir(), 'passira-env-'));
  const name = 'PASSIRA_ENV_LOADER_FIXTURE';
  for (const [file, value] of Object.entries({
    '.env': 'base', '.env.local': 'local', '.env.development.local': 'development',
  })) writeFileSync(join(directory, file), `${name}=${value}\n`);
  const loader = pathToFileURL(resolve('scripts/load-env.cjs')).href;
  const run = (mode: 'development' | 'production' | 'test', shell?: string) => {
    const env: NodeJS.ProcessEnv = { ...process.env, NODE_ENV: mode };
    delete env[name];
    if (shell) env[name] = shell;
    return execFileSync(process.execPath, ['--input-type=module', '-e',
      `await import(${JSON.stringify(loader)}); process.stdout.write(process.env.${name} || 'missing')`],
    { cwd: directory, env, encoding: 'utf8' });
  };
  assert.equal(run('development'), 'development');
  assert.equal(run('production'), 'local');
  assert.equal(run('test'), 'base');
  assert.equal(run('development', 'shell'), 'shell');
});
