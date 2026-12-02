import assert from 'node:assert/strict';
import path from 'node:path';
import { createApp } from '../application/api/app.js';
import { PROJECT_ROOT } from '../application/gateway/config.js';

const sampleFilePath = path.join(
  PROJECT_ROOT,
  'application',
  'sample-files',
  'project-report-v1.txt'
);

function stats(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const sum = values.reduce((acc, v) => acc + v, 0);
  return {
    count: values.length,
    minMs: Number(sorted[0].toFixed(2)),
    avgMs: Number((sum / values.length).toFixed(2)),
    maxMs: Number(sorted[sorted.length - 1].toFixed(2)),
  };
}

async function requestJson(baseUrl, method, route, body, actorId) {
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'x-actor-id': actorId,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json() };
}

async function run() {
  const iterations = Number(process.env.KPI_ITERATIONS || 5);
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const registerLatencies = [];
  const approveLatencies = [];
  const queryLatencies = [];
  const verifyLatencies = [];

  try {
    const batch = Date.now();
    for (let i = 1; i <= iterations; i += 1) {
      const projectId = `KPI-${batch}-${i}`;

      const reg = await requestJson(
        baseUrl,
        'POST',
        '/projects',
        {
          projectId,
          studentId: 'student1',
          title: `KPI Benchmark Project #${i}`,
          filePath: sampleFilePath,
          supervisorId: 'sup1',
          universityId: 'UniversityA',
        },
        'student1'
      );
      assert.equal(reg.status, 201);
      registerLatencies.push(reg.data.durationMs);

      const appRes = await requestJson(
        baseUrl,
        'POST',
        `/projects/${projectId}/approve`,
        { decision: 'Approved' },
        'sup1'
      );
      assert.equal(appRes.status, 200);
      approveLatencies.push(appRes.data.durationMs);

      const qry = await requestJson(
        baseUrl,
        'GET',
        `/projects/${projectId}`,
        null,
        'researcher1'
      );
      assert.equal(qry.status, 200);
      queryLatencies.push(qry.data.durationMs);

      const verStart = performance.now();
      const ver = await requestJson(
        baseUrl,
        'POST',
        `/projects/${projectId}/verify`,
        { filePath: sampleFilePath },
        'researcher1'
      );
      const verMs = Number((performance.now() - verStart).toFixed(2));
      assert.equal(ver.status, 200);
      assert.equal(ver.data.matches, true);
      verifyLatencies.push(verMs);
    }

    const summary = {
      iterations,
      registerProject: stats(registerLatencies),
      approveProject: stats(approveLatencies),
      getProject: stats(queryLatencies),
      verifyHashEndToEnd: stats(verifyLatencies),
    };
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    server.close();
  }
}

run().catch((err) => {
  console.error('Benchmark failed:', err);
  process.exit(1);
});
