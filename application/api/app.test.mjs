import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from './app.js';

test('GET /health returns service status and security headers', async () => {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const { port } = server.address();

  try {
    const res = await fetch(`http://127.0.0.1:${port}/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.ok(res.headers.get('content-security-policy')?.includes("script-src 'self'"));
    const body = await res.json();
    assert.deepEqual(body, { status: 'ok', service: 'unilegacyledger-api' });

    const uiRes = await fetch(`http://127.0.0.1:${port}/`);
    assert.equal(uiRes.status, 200);
    const html = await uiRes.text();
    assert.ok(html.includes('UniLegacyLedger'));
    assert.ok(html.includes('/unilegacy_logo.png'));

    const logoRes = await fetch(`http://127.0.0.1:${port}/unilegacy_logo.png`);
    assert.equal(logoRes.status, 200);
    assert.ok(logoRes.headers.get('content-type')?.includes('image/png'));
  } finally {
    server.close();
  }
});

test('version verification and consortium routes pass the requested arguments to Fabric', async () => {
  const calls = [];
  const gateway = {
    evaluateTransactionWithMeta: async (...args) => {
      calls.push(args);
      return { result: { projectId: 'p1', version: 1, projectHash: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad' }, durationMs: 1 };
    },
    submitTransactionWithMeta: async (...args) => {
      calls.push(args);
      return { result: {}, txId: 'tx', blockNumber: '1', durationMs: 1 };
    },
  };
  const server = await new Promise((resolve) => {
    const s = createApp(gateway).listen(0, () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const verify = await fetch(`${base}/projects/p1/versions/1/verify`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fileContent: 'abc' }),
    });
    assert.equal((await verify.json()).matches, true);
    assert.deepEqual(calls.pop(), ['researcher1', 'GetProjectVersion', 'p1', '1']);
    const vote = await fetch(`${base}/governance/proposals/p1/votes`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ yes: false }),
    });
    assert.equal(vote.status, 200);
    assert.deepEqual(calls.pop(), ['university1', 'GovernanceContract:Vote', 'p1', false]);
  } finally {
    server.close();
  }
});
