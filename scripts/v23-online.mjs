import assert from 'node:assert/strict';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';

// Use a disposable local database with the repository's migrations applied.
const [build, side] = process.argv.slice(2);
const database = process.env.DATABASE_URL;
assert(build && ['before', 'after'].includes(side) && database, 'Supply a build, side and disposable DATABASE_URL');
assert(['localhost', '127.0.0.1'].includes(new URL(database).hostname), 'Use a loopback test database');

const port = process.env.V23_ONLINE_PORT ?? '5197';
const origin = `http://127.0.0.1:${port}`;
const backend = spawn(process.execPath, ['dist/main.js'], {
  cwd: 'backend',
  env: {
    ...process.env,
    PORT: port,
    CORS_ORIGIN: origin,
    COOKIE_SECURE: 'false',
    JWT_ACCESS_SECRET: randomBytes(48).toString('base64url'),
    SERVE_FRONTEND: 'true',
    FRONTEND_DIST_DIR: resolve(build),
  },
  stdio: ['ignore', 'ignore', 'inherit'],
});
try {
  let ready = false;
  for (let i = 0; i < 60 && !ready && backend.exitCode === null; i++) {
    ready = await fetch(origin + '/api/v1/health', { signal: AbortSignal.timeout(1000) })
      .then(response => response.ok, () => false);
    if (!ready) await pause(250);
  }
  assert(ready && backend.exitCode === null, 'Start the dedicated server on an unused port');
  const test = spawn(process.execPath, ['scripts/v15-browser.mjs'], {
    env: {
      ...process.env,
      V23_ONLINE_PERF: '1',
      V15_CASE: 'standard',
      V15_QUALITY: 'balanced',
      V15_TEST_URL: origin,
      V15_TEST_OUT: `.v23-online-${side}.local`,
    },
    stdio: 'inherit',
  });
  const [code] = await once(test, 'exit');
  assert.equal(code, 0, 'Online regression and measurement');
} finally {
  if (backend.exitCode === null && backend.signalCode === null) {
    backend.kill();
    await once(backend, 'exit');
  }
}
