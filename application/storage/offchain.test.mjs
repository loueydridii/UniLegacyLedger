import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import {
  computeSha256Buffer,
  OFFCHAIN_REPO_DIR,
  resolveSafeLocalFilePath,
  storeOffchainFile,
  verifyOffchainBuffer,
} from './offchain.js';

test('off-chain storage computes and verifies SHA-256 hashes (T8)', async () => {
  const testProjectId = `TEST-UNIT-${Date.now()}`;
  const original = Buffer.from('UniLegacyLedger deterministic content', 'utf8');
  const expectedHash = computeSha256Buffer(original);

  const stored = await storeOffchainFile(testProjectId, 'report.txt', original);
  assert.equal(stored.sha256, expectedHash);
  assert.equal(stored.projectUrl, `offchain://${testProjectId}/${expectedHash}/report.txt`);

  const revised = Buffer.from('A revised report', 'utf8');
  const revision = await storeOffchainFile(testProjectId, 'report.txt', revised);
  assert.notEqual(revision.projectUrl, stored.projectUrl);
  assert.deepEqual(await fs.readFile(stored.filePath), original);
  assert.deepEqual(await fs.readFile(revision.filePath), revised);
  assert.equal((await storeOffchainFile(testProjectId, 'report.txt', original)).projectUrl, stored.projectUrl);

  const matchResult = await verifyOffchainBuffer(original, expectedHash);
  assert.equal(matchResult.matches, true);

  const tampered = Buffer.from('UniLegacyLedger tampered content', 'utf8');
  const mismatchResult = await verifyOffchainBuffer(tampered, expectedHash);
  assert.equal(mismatchResult.matches, false);

  await fs.rm(path.join(OFFCHAIN_REPO_DIR, testProjectId), {
    recursive: true,
    force: true,
  });
});

test('off-chain storage blocks path traversal outside allowed directories', async () => {
  assert.throws(() => resolveSafeLocalFilePath('../../.env'), /Access denied/);
  await assert.rejects(
    storeOffchainFile('../escape', 'file.txt', Buffer.from('x')),
    /Invalid projectId/
  );
  const safeSample = resolveSafeLocalFilePath('application/sample-files/project-report-v1.txt');
  assert.ok(safeSample.endsWith(path.join('application', 'sample-files', 'project-report-v1.txt')));
});
