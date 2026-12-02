import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createApp } from '../application/api/app.js';
import { PROJECT_ROOT } from '../application/gateway/config.js';
import { subscribeChaincodeEvents } from '../application/gateway/connection.js';
import { computeSha256Buffer } from '../application/storage/offchain.js';

const runSuffix = Date.now();
const projectId = `PROJ-2026-${runSuffix}`;
const sampleFilePath = path.join(
  PROJECT_ROOT,
  'application',
  'sample-files',
  'project-report-v1.txt'
);

const results = [];

function recordResult(id, description, passed, metrics = {}) {
  results.push({ id, description, passed, ...metrics });
  const tag = passed ? 'PASS' : 'FAIL';
  console.log(`[${tag}] ${id}: ${description}`);
}

async function requestJson(baseUrl, method, route, body, actorId) {
  const headers = { 'Content-Type': 'application/json' };
  if (actorId) {
    headers['x-actor-id'] = actorId;
  }
  const started = performance.now();
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const elapsedMs = Number((performance.now() - started).toFixed(2));
  const data = await res.json();
  return { status: res.status, data, elapsedMs };
}

async function run() {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const capturedEvents = [];
  const closeEventStream = await subscribeChaincodeEvents({
    actorId: 'researcher1',
    onEvent: (evt) => {
      if (evt.payload?.projectId === projectId) {
        capturedEvents.push(evt);
      }
    },
  });

  try {
    const sampleBuffer = await fs.readFile(sampleFilePath);
    const sampleHash = computeSha256Buffer(sampleBuffer);

    // T1: Register a project with valid student identity
    const t1 = await requestJson(
      baseUrl,
      'POST',
      '/projects',
      {
        projectId,
        studentId: 'student1',
        title: 'Cross-University Academic Provenance via Hyperledger Fabric',
        filePath: sampleFilePath,
        supervisorId: 'sup1',
        universityId: 'UniversityA',
      },
      'student1'
    );
    assert.equal(t1.status, 201, `T1 expected 201, got ${t1.status}: ${JSON.stringify(t1.data)}`);
    assert.equal(t1.data.project.approvalStatus, 'Pending');
    assert.equal(t1.data.project.projectHash, sampleHash);
    recordResult('T1', 'Register project with valid student identity', true, {
      httpStatus: t1.status,
      txId: t1.data.txId,
      blockNumber: t1.data.blockNumber,
      durationMs: t1.data.durationMs,
      approvalStatus: t1.data.project.approvalStatus,
    });

    // T2: Register an existing projectId -> rejected
    const t2 = await requestJson(
      baseUrl,
      'POST',
      '/projects',
      {
        projectId,
        studentId: 'student1',
        title: 'Duplicate Registration Attempt',
        projectHash: sampleHash,
        projectUrl: 'offchain://duplicate',
        supervisorId: 'sup1',
        universityId: 'UniversityA',
      },
      'student1'
    );
    assert.equal(t2.status, 409, `T2 expected 409, got ${t2.status}`);
    recordResult('T2', 'Reject duplicate projectId registration', true, {
      httpStatus: t2.status,
      error: t2.data.error,
      elapsedMs: t2.elapsedMs,
    });

    // T3: Register using an unauthorized identity -> access denied
    const t3 = await requestJson(
      baseUrl,
      'POST',
      '/projects',
      {
        projectId: `${projectId}-UNAUTH`,
        studentId: 'researcher1',
        title: 'Unauthorized Researcher Submission',
        projectHash: sampleHash,
        projectUrl: 'offchain://unauth',
        supervisorId: 'sup1',
        universityId: 'UniversityA',
      },
      'researcher1'
    );
    assert.equal(t3.status, 403, `T3 expected 403, got ${t3.status}`);
    recordResult('T3', 'Deny registration using unauthorized identity', true, {
      httpStatus: t3.status,
      error: t3.data.error,
      elapsedMs: t3.elapsedMs,
    });

    // T5: Approve using a different supervisor -> rejected
    const t5 = await requestJson(
      baseUrl,
      'POST',
      `/projects/${projectId}/approve`,
      { decision: 'Approved' },
      'sup2'
    );
    assert.equal(t5.status, 403, `T5 expected 403, got ${t5.status}`);
    recordResult('T5', 'Reject approval by unassigned supervisor (sup2)', true, {
      httpStatus: t5.status,
      error: t5.data.error,
      elapsedMs: t5.elapsedMs,
    });

    // T4: Approve by assigned supervisor (sup1) -> status updated
    const t4 = await requestJson(
      baseUrl,
      'POST',
      `/projects/${projectId}/approve`,
      { decision: 'Approved' },
      'sup1'
    );
    assert.equal(t4.status, 200, `T4 expected 200, got ${t4.status}: ${JSON.stringify(t4.data)}`);
    assert.equal(t4.data.project.approvalStatus, 'Approved');
    assert.ok(t4.data.project.approvalTimestamp, 'Expected approvalTimestamp to be populated');
    recordResult('T4', 'Approve project as assigned supervisor (sup1)', true, {
      httpStatus: t4.status,
      txId: t4.data.txId,
      blockNumber: t4.data.blockNumber,
      durationMs: t4.data.durationMs,
      approvalStatus: t4.data.project.approvalStatus,
      approvalTimestamp: t4.data.project.approvalTimestamp,
    });

    // T6: Approve a project that is not Pending -> rejected
    const t6 = await requestJson(
      baseUrl,
      'POST',
      `/projects/${projectId}/approve`,
      { decision: 'Rejected' },
      'sup1'
    );
    assert.equal(t6.status, 409, `T6 expected 409, got ${t6.status}`);
    recordResult('T6', 'Reject approval of non-Pending project', true, {
      httpStatus: t6.status,
      error: t6.data.error,
      elapsedMs: t6.elapsedMs,
    });

    // T7: Retrieve existing project -> correct metadata returned
    const t7 = await requestJson(baseUrl, 'GET', `/projects/${projectId}`, null, 'researcher1');
    assert.equal(t7.status, 200, `T7 expected 200, got ${t7.status}`);
    assert.equal(t7.data.project.projectId, projectId);
    assert.equal(t7.data.project.approvalStatus, 'Approved');
    assert.equal(t7.data.project.projectHash, sampleHash);
    recordResult('T7', 'Retrieve existing project metadata from ledger', true, {
      httpStatus: t7.status,
      durationMs: t7.data.durationMs,
      project: t7.data.project,
    });

    // T8: Verify stored hash against matching and tampered files
    const t8Match = await requestJson(
      baseUrl,
      'POST',
      `/projects/${projectId}/verify`,
      { filePath: sampleFilePath },
      'researcher1'
    );
    assert.equal(t8Match.status, 200);
    assert.equal(t8Match.data.matches, true);

    const t8Tamper = await requestJson(
      baseUrl,
      'POST',
      `/projects/${projectId}/verify`,
      { fileContent: `${sampleBuffer.toString('utf8')}\nTAMPERED_BYTE` },
      'researcher1'
    );
    assert.equal(t8Tamper.status, 200);
    assert.equal(t8Tamper.data.matches, false);
    recordResult('T8', 'Verify SHA-256 hash matches original and rejects tampered file', true, {
      matchingCheck: t8Match.data.matches,
      tamperedCheck: t8Tamper.data.matches,
      onChainHash: t8Match.data.onChainHash,
      tamperedComputedHash: t8Tamper.data.computedHash,
    });

    // Audit check: verify immutable history has 2 commits (Pending -> Approved)
    const historyRes = await requestJson(
      baseUrl,
      'GET',
      `/projects/${projectId}/history`,
      null,
      'researcher1'
    );
    assert.equal(historyRes.status, 200);
    assert.equal(historyRes.data.history.length, 2);

    // Chaincode event check: wait briefly for async peer block event delivery
    for (let i = 0; i < 20 && capturedEvents.length < 2; i += 1) {
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.equal(
      capturedEvents.length,
      2,
      `Expected 2 chaincode events for ${projectId}, got ${capturedEvents.length}`
    );
    assert.equal(capturedEvents[0].eventName, 'ProjectRegistered');
    assert.equal(capturedEvents[1].eventName, 'ProjectReviewed');

    console.log('\n=== SUMMARY ===');
    const passedCount = results.filter((r) => r.passed).length;
    console.log(`Passed: ${passedCount}/${results.length}`);
    console.log(
      JSON.stringify(
        {
          projectId,
          results,
          events: capturedEvents,
          history: historyRes.data.history,
        },
        null,
        2
      )
    );
  } finally {
    closeEventStream();
    server.close();
  }
}

run().catch((err) => {
  console.error('Scenario test suite failed:', err);
  process.exit(1);
});
