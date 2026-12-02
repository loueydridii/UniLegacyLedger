import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from './app.js';

test('GET /health returns service status', async () => {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const { port } = server.address();

  try {
    const res = await fetch(`http://127.0.0.1:${port}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body, { status: 'ok', service: 'unilegacyledger-api' });
  } finally {
    server.close();
  }
});
