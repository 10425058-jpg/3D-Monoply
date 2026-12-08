import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { preview } from 'vite';

const [base, candidate, ...tiers] = process.argv.slice(2);
assert(base && candidate, 'Specify baseline and candidate dist directories');
const servers = [];
try {
  for (const outDir of [base, candidate]) {
    servers.push(await preview({ configFile: false, publicDir: false, build: { outDir }, preview: { host: '127.0.0.1', port: 0 } }));
  }
  const [before, after] = servers.map(server => `http://127.0.0.1:${server.httpServer.address().port}`);
  for (const quality of tiers.length ? tiers : ['balanced', 'low', 'high']) {
    assert(['balanced', 'low', 'high'].includes(quality));
    const child = spawn(process.execPath, ['scripts/v10-captures.mjs', '--matched-shadow-cache', '--v23'], {
      stdio: 'inherit',
      env: {
        ...process.env,
        V10_QUALITY: quality,
        V10_BASELINE_URL: before,
        V10_CANDIDATE_URL: after,
        V10_OUTPUT: process.env.V23_VISUAL_OUTPUT ?? '.v23-visual.local',
      },
    });
    const code = await new Promise((resolve, reject) => {
      child.once('exit', resolve);
      child.once('error', reject);
    });
    assert.equal(code, 0, quality + ' visual equivalence');
  }
} finally {
  await Promise.all(servers.map(server => server.close()));
}
