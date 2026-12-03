import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { APP_ROOT, PROJECT_ROOT } from '../gateway/config.js';

export const OFFCHAIN_REPO_DIR = process.env.OFFCHAIN_REPO_DIR
  ? path.resolve(process.env.OFFCHAIN_REPO_DIR)
  : path.join(APP_ROOT, 'offchain-repo');

export const SAMPLE_FILES_DIR = path.join(APP_ROOT, 'sample-files');

const SAFE_ID_PATTERN = /^[A-Za-z0-9._-]+$/;

export function sanitizeSegment(value, label = 'identifier') {
  const trimmed = String(value || '').trim();
  if (!trimmed || trimmed === '.' || trimmed === '..' || !SAFE_ID_PATTERN.test(trimmed)) {
    throw new Error(`Invalid ${label}: contains unsupported path characters`);
  }
  return trimmed;
}

export function resolveSafeLocalFilePath(inputPath) {
  const allowedRoots = [SAMPLE_FILES_DIR, OFFCHAIN_REPO_DIR];
  if (process.env.ALLOWED_FILE_BASE_DIR) {
    allowedRoots.push(path.resolve(process.env.ALLOWED_FILE_BASE_DIR));
  }

  const candidates = [];
  if (path.isAbsolute(inputPath)) {
    candidates.push(path.resolve(inputPath));
  } else {
    candidates.push(path.resolve(PROJECT_ROOT, inputPath));
    candidates.push(path.resolve(APP_ROOT, inputPath));
    if (inputPath.startsWith('application/') || inputPath.startsWith('application\\')) {
      candidates.push(path.resolve(APP_ROOT, inputPath.slice('application/'.length)));
    }
  }

  const match = candidates.find((candidate) =>
    allowedRoots.some((root) => {
      const normalizedRoot = path.resolve(root);
      const relative = path.relative(normalizedRoot, candidate);
      return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
    })
  );

  if (!match) {
    throw new Error(
      'Access denied: filePath must reside within application/sample-files or offchain-repo'
    );
  }
  return match;
}

export function computeSha256Buffer(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export async function computeSha256File(filePath) {
  const buf = await fs.readFile(filePath);
  return computeSha256Buffer(buf);
}

export async function storeOffchainFile(projectId, filename, buffer) {
  const safeProjectId = sanitizeSegment(projectId, 'projectId');
  const safeName = sanitizeSegment(path.basename(filename || 'project-artifact.bin'), 'filename');
  const sha256 = computeSha256Buffer(buffer);
  const projectDir = path.join(OFFCHAIN_REPO_DIR, safeProjectId, sha256);
  await fs.mkdir(projectDir, { recursive: true });
  const targetPath = path.join(projectDir, safeName);
  try {
    await fs.writeFile(targetPath, buffer, { flag: 'wx' });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    const existing = await fs.readFile(targetPath);
    if (!existing.equals(buffer)) throw new Error('Existing artifact does not match its hash');
  }
  return {
    filePath: targetPath,
    sha256,
    projectUrl: `offchain://${safeProjectId}/${sha256}/${safeName}`,
  };
}

export async function verifyOffchainBuffer(buffer, expectedHash) {
  const computedHash = computeSha256Buffer(buffer);
  return {
    matches: computedHash.toLowerCase() === String(expectedHash).toLowerCase(),
    computedHash,
    expectedHash: String(expectedHash).toLowerCase(),
  };
}
