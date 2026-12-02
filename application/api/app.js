import fs from 'node:fs/promises';
import express from 'express';
import multer from 'multer';
import {
  evaluateTransactionWithMeta,
  extractFabricErrorMessage,
  submitTransactionWithMeta,
} from '../gateway/connection.js';
import {
  resolveSafeLocalFilePath,
  storeOffchainFile,
  verifyOffchainBuffer,
} from '../storage/offchain.js';

const MAX_UPLOAD_BYTES = Number(process.env.MAX_UPLOAD_BYTES || 10 * 1024 * 1024);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES },
});

function mapFabricErrorToStatus(message) {
  const lower = message.toLowerCase();
  if (lower.includes('access denied') || lower.includes('not assigned')) {
    return 403;
  }
  if (lower.includes('already exists') || lower.includes('expected \'pending\'')) {
    return 409;
  }
  if (lower.includes('does not exist')) {
    return 404;
  }
  if (
    lower.includes('missing required') ||
    lower.includes('invalid') ||
    lower.includes('required')
  ) {
    return 400;
  }
  return 500;
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    next();
  });
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'unilegacyledger-api' });
  });

  app.post('/projects', upload.single('file'), async (req, res) => {
    try {
      const actorId = req.headers['x-actor-id'] || req.body.actorId || 'student1';
      const {
        projectId,
        studentId = actorId,
        title,
        supervisorId,
        universityId = 'UniversityA',
      } = req.body;

      let projectHash = req.body.projectHash;
      let projectUrl = req.body.projectUrl;

      if (req.file) {
        const stored = await storeOffchainFile(
          projectId || 'unassigned',
          req.file.originalname,
          req.file.buffer
        );
        projectHash = projectHash || stored.sha256;
        projectUrl = projectUrl || stored.projectUrl;
      } else if (req.body.filePath) {
        const safePath = resolveSafeLocalFilePath(req.body.filePath);
        const buf = await fs.readFile(safePath);
        const stored = await storeOffchainFile(
          projectId || 'unassigned',
          safePath,
          buf
        );
        projectHash = projectHash || stored.sha256;
        projectUrl = projectUrl || stored.projectUrl;
      } else if (req.body.fileContent !== undefined) {
        const buf = Buffer.from(String(req.body.fileContent), 'utf8');
        const stored = await storeOffchainFile(
          projectId || 'unassigned',
          req.body.fileName || 'submission.txt',
          buf
        );
        projectHash = projectHash || stored.sha256;
        projectUrl = projectUrl || stored.projectUrl;
      }

      const tx = await submitTransactionWithMeta(
        actorId,
        'RegisterProject',
        projectId ?? '',
        studentId ?? '',
        title ?? '',
        projectHash ?? '',
        projectUrl ?? '',
        supervisorId ?? '',
        universityId ?? ''
      );

      res.status(201).json({
        project: tx.result,
        txId: tx.txId,
        blockNumber: tx.blockNumber,
        durationMs: tx.durationMs,
      });
    } catch (err) {
      const message = extractFabricErrorMessage(err);
      res.status(mapFabricErrorToStatus(message)).json({ error: message });
    }
  });

  app.post('/projects/:id/approve', async (req, res) => {
    try {
      const actorId = req.headers['x-actor-id'] || req.body.actorId || 'sup1';
      const decision = req.body.decision || 'Approved';
      const tx = await submitTransactionWithMeta(
        actorId,
        'ApproveProject',
        req.params.id,
        decision
      );

      res.json({
        project: tx.result,
        txId: tx.txId,
        blockNumber: tx.blockNumber,
        durationMs: tx.durationMs,
      });
    } catch (err) {
      const message = extractFabricErrorMessage(err);
      res.status(mapFabricErrorToStatus(message)).json({ error: message });
    }
  });

  app.get('/projects', async (req, res) => {
    try {
      const actorId = req.headers['x-actor-id'] || req.query.actorId || 'researcher1';
      const query = await evaluateTransactionWithMeta(actorId, 'GetAllProjects');
      res.json({
        projects: query.result,
        durationMs: query.durationMs,
      });
    } catch (err) {
      const message = extractFabricErrorMessage(err);
      res.status(mapFabricErrorToStatus(message)).json({ error: message });
    }
  });

  app.get('/projects/:id', async (req, res) => {
    try {
      const actorId = req.headers['x-actor-id'] || req.query.actorId || 'researcher1';
      const query = await evaluateTransactionWithMeta(
        actorId,
        'GetProject',
        req.params.id
      );
      res.json({
        project: query.result,
        durationMs: query.durationMs,
      });
    } catch (err) {
      const message = extractFabricErrorMessage(err);
      res.status(mapFabricErrorToStatus(message)).json({ error: message });
    }
  });

  app.get('/projects/:id/history', async (req, res) => {
    try {
      const actorId = req.headers['x-actor-id'] || req.query.actorId || 'researcher1';
      const query = await evaluateTransactionWithMeta(
        actorId,
        'GetProjectHistory',
        req.params.id
      );
      res.json({
        projectId: req.params.id,
        history: query.result,
        durationMs: query.durationMs,
      });
    } catch (err) {
      const message = extractFabricErrorMessage(err);
      res.status(mapFabricErrorToStatus(message)).json({ error: message });
    }
  });

  app.post('/projects/:id/verify', upload.single('file'), async (req, res) => {
    try {
      const actorId = req.headers['x-actor-id'] || req.body.actorId || 'researcher1';
      const query = await evaluateTransactionWithMeta(
        actorId,
        'GetProject',
        req.params.id
      );
      const project = query.result;

      let targetBuffer;
      if (req.file) {
        targetBuffer = req.file.buffer;
      } else if (req.body.filePath) {
        const safePath = resolveSafeLocalFilePath(req.body.filePath);
        targetBuffer = await fs.readFile(safePath);
      } else if (req.body.fileContent !== undefined) {
        targetBuffer = Buffer.from(String(req.body.fileContent), 'utf8');
      } else {
        return res.status(400).json({
          error: 'Provide file (multipart), filePath, or fileContent to verify hash',
        });
      }

      const verification = await verifyOffchainBuffer(
        targetBuffer,
        project.projectHash
      );

      res.json({
        projectId: project.projectId,
        approvalStatus: project.approvalStatus,
        matches: verification.matches,
        computedHash: verification.computedHash,
        onChainHash: project.projectHash,
        durationMs: query.durationMs,
      });
    } catch (err) {
      const message = extractFabricErrorMessage(err);
      res.status(mapFabricErrorToStatus(message)).json({ error: message });
    }
  });

  return app;
}
