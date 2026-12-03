import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const APP_ROOT = path.resolve(__dirname, '..');
export const PROJECT_ROOT = path.resolve(APP_ROOT, '..');

function loadDotEnvIfPresent(envPath) {
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadDotEnvIfPresent(path.join(PROJECT_ROOT, '.env'));

export function resolveTestNetworkDir() {
  if (process.env.FABRIC_TEST_NETWORK_DIR) {
    const configured = process.env.FABRIC_TEST_NETWORK_DIR;
    return path.isAbsolute(configured)
      ? configured
      : path.resolve(PROJECT_ROOT, configured);
  }
  const candidates = [
    path.resolve(PROJECT_ROOT, '..', 'fabric-samples', 'test-network'),
    path.resolve(PROJECT_ROOT, 'fabric-samples', 'test-network'),
    '/fabric',
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[0];
}

export const CHANNEL_NAME = process.env.FABRIC_CHANNEL || 'unilegacychannel';
export const CHAINCODE_NAME = process.env.FABRIC_CHAINCODE || 'unilegacyledger';

export const ACTORS = {
  universityAdmin1: {
    actorId: 'universityAdmin1', mspId: 'Org1MSP', orgDomain: 'org1.example.com',
    peerEndpoint: process.env.ORG1_PEER_ENDPOINT || 'localhost:7051',
    peerHostAlias: 'peer0.org1.example.com', userDirName: 'universityAdmin1@org1.example.com',
  },
  universityAdmin2: {
    actorId: 'universityAdmin2', mspId: 'Org2MSP', orgDomain: 'org2.example.com',
    peerEndpoint: process.env.ORG2_PEER_ENDPOINT || 'localhost:9051',
    peerHostAlias: 'peer0.org2.example.com', userDirName: 'universityAdmin2@org2.example.com',
  },
  university1: {
    actorId: 'university1',
    mspId: 'Org1MSP',
    orgDomain: 'org1.example.com',
    peerEndpoint: process.env.ORG1_PEER_ENDPOINT || 'localhost:7051',
    peerHostAlias: 'peer0.org1.example.com',
    userDirName: 'university1@org1.example.com',
  },
  university2: {
    actorId: 'university2',
    mspId: 'Org2MSP',
    orgDomain: 'org2.example.com',
    peerEndpoint: process.env.ORG2_PEER_ENDPOINT || 'localhost:9051',
    peerHostAlias: 'peer0.org2.example.com',
    userDirName: 'university2@org2.example.com',
  },
  student1: {
    actorId: 'student1',
    mspId: 'Org1MSP',
    orgDomain: 'org1.example.com',
    peerEndpoint: process.env.ORG1_PEER_ENDPOINT || 'localhost:7051',
    peerHostAlias: 'peer0.org1.example.com',
    userDirName: 'student1@org1.example.com',
  },
  sup1: {
    actorId: 'sup1',
    mspId: 'Org1MSP',
    orgDomain: 'org1.example.com',
    peerEndpoint: process.env.ORG1_PEER_ENDPOINT || 'localhost:7051',
    peerHostAlias: 'peer0.org1.example.com',
    userDirName: 'sup1@org1.example.com',
  },
  sup2: {
    actorId: 'sup2',
    mspId: 'Org2MSP',
    orgDomain: 'org2.example.com',
    peerEndpoint: process.env.ORG2_PEER_ENDPOINT || 'localhost:9051',
    peerHostAlias: 'peer0.org2.example.com',
    userDirName: 'sup2@org2.example.com',
  },
  researcher1: {
    actorId: 'researcher1',
    mspId: 'Org1MSP',
    orgDomain: 'org1.example.com',
    peerEndpoint: process.env.ORG1_PEER_ENDPOINT || 'localhost:7051',
    peerHostAlias: 'peer0.org1.example.com',
    userDirName: 'researcher1@org1.example.com',
  },
};
