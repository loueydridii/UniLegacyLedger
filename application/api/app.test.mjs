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
  } finally {
    server.close();
  }
});
