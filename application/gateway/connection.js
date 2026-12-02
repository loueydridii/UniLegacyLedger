import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import * as grpc from '@grpc/grpc-js';
import { connect, hash, signers } from '@hyperledger/fabric-gateway';
import {
  ACTORS,
  CHAINCODE_NAME,
  CHANNEL_NAME,
  resolveTestNetworkDir,
} from './config.js';

const utf8Decoder = new TextDecoder();

async function readFirstFileInDir(dirPath) {
  const entries = await fs.readdir(dirPath);
  const files = entries.filter((name) => !name.startsWith('.')).sort();
  if (files.length === 0) {
    throw new Error(`No credential files found in ${dirPath}`);
  }
  return fs.readFile(path.join(dirPath, files[0]));
}

async function loadActorCredentials(actor) {
  const testNetworkDir = resolveTestNetworkDir();
  const orgRoot = path.join(
    testNetworkDir,
    'organizations',
    'peerOrganizations',
    actor.orgDomain
  );
  const userMspDir = path.join(orgRoot, 'users', actor.userDirName, 'msp');

  const [tlsRootCert, certBytes, keyBytes] = await Promise.all([
    fs.readFile(
      path.join(orgRoot, 'peers', actor.peerHostAlias, 'tls', 'ca.crt')
    ),
    readFirstFileInDir(path.join(userMspDir, 'signcerts')),
    readFirstFileInDir(path.join(userMspDir, 'keystore')),
  ]);

  const privateKey = crypto.createPrivateKey(keyBytes);
  return {
    tlsRootCert,
    identity: { mspId: actor.mspId, credentials: certBytes },
    signer: signers.newPrivateKeySigner(privateKey),
  };
}

export async function withContract(actorId, fn) {
  const actor = ACTORS[actorId];
  if (!actor) {
    throw new Error(
      `Unknown actor '${actorId}'. Valid actors: ${Object.keys(ACTORS).join(', ')}`
    );
  }

  const creds = await loadActorCredentials(actor);
  const tlsCredentials = grpc.credentials.createSsl(creds.tlsRootCert);
  const client = new grpc.Client(actor.peerEndpoint, tlsCredentials, {
    'grpc.ssl_target_name_override': actor.peerHostAlias,
  });

  const gateway = connect({
    client,
    identity: creds.identity,
    signer: creds.signer,
    hash: hash.sha256,
    evaluateOptions: () => ({ deadline: Date.now() + 10_000 }),
    endorseOptions: () => ({ deadline: Date.now() + 15_000 }),
    submitOptions: () => ({ deadline: Date.now() + 15_000 }),
    commitStatusOptions: () => ({ deadline: Date.now() + 60_000 }),
  });

  try {
    const network = gateway.getNetwork(CHANNEL_NAME);
    const contract = network.getContract(CHAINCODE_NAME);
    return await fn(contract, actor);
  } finally {
    gateway.close();
    client.close();
  }
}

export async function submitTransactionWithMeta(actorId, fnName, ...args) {
  const started = performance.now();
  return withContract(actorId, async (contract) => {
    const proposal = contract.newProposal(fnName, {
      arguments: args.map((v) => String(v)),
    });
    const endorsed = await proposal.endorse();
    const commit = await endorsed.submit();
    const status = await commit.getStatus();
    if (!status.successful) {
      throw new Error(
        `Transaction ${commit.getTransactionId()} failed with validation code ${status.code}`
      );
    }
    const raw = utf8Decoder.decode(endorsed.getResult());
    const durationMs = Number((performance.now() - started).toFixed(2));
    return {
      result: raw ? JSON.parse(raw) : null,
      txId: commit.getTransactionId(),
      blockNumber: status.blockNumber.toString(),
      durationMs,
    };
  });
}

export async function evaluateTransactionWithMeta(actorId, fnName, ...args) {
  const started = performance.now();
  return withContract(actorId, async (contract) => {
    const rawBytes = await contract.evaluateTransaction(
      fnName,
      ...args.map((v) => String(v))
    );
    const raw = utf8Decoder.decode(rawBytes);
    const durationMs = Number((performance.now() - started).toFixed(2));
    return {
      result: raw ? JSON.parse(raw) : null,
      durationMs,
    };
  });
}

export function extractFabricErrorMessage(err) {
  if (!err) return 'Unknown Fabric error';
  if (Array.isArray(err.details) && err.details.length > 0) {
    return err.details.map((d) => d.message || String(d)).join('; ');
  }
  return err.message || String(err);
}

export async function subscribeChaincodeEvents({
  actorId = 'researcher1',
  startBlock,
  onEvent,
  onError,
}) {
  const actor = ACTORS[actorId];
  if (!actor) {
    throw new Error(
      `Unknown actor '${actorId}'. Valid actors: ${Object.keys(ACTORS).join(', ')}`
    );
  }

  const creds = await loadActorCredentials(actor);
  const tlsCredentials = grpc.credentials.createSsl(creds.tlsRootCert);
  const client = new grpc.Client(actor.peerEndpoint, tlsCredentials, {
    'grpc.ssl_target_name_override': actor.peerHostAlias,
  });

  const gateway = connect({
    client,
    identity: creds.identity,
    signer: creds.signer,
    hash: hash.sha256,
  });

  const network = gateway.getNetwork(CHANNEL_NAME);
  const options =
    startBlock !== undefined && startBlock !== ''
      ? { startBlock: BigInt(startBlock) }
      : undefined;
  const events = await network.getChaincodeEvents(CHAINCODE_NAME, options);

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    try {
      events.close();
    } catch {
      // ignore close errors
    }
    gateway.close();
    client.close();
  };

  (async () => {
    try {
      for await (const event of events) {
        if (closed) break;
        const raw = utf8Decoder.decode(event.payload);
        let payload = raw;
        try {
          payload = raw ? JSON.parse(raw) : null;
        } catch {
          // leave raw string if payload is not JSON
        }
        onEvent?.({
          eventName: event.eventName,
          chaincodeName: event.chaincodeName,
          txId: event.transactionId,
          blockNumber: event.blockNumber.toString(),
          payload,
        });
      }
    } catch (err) {
      if (!closed) {
        onError?.(err);
      }
    } finally {
      close();
    }
  })();

  return close;
}
