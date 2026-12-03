import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../application/api/app.js';

// Local development network only: these checks create uniquely named ledger records.
const suffix = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
const projectId = `REFACTOR-P-${suffix}`;
const contributionId = `REFACTOR-C-${suffix}`;
const credentialId = `REFACTOR-S-${suffix}`;
const proposalId = `REFACTOR-G-${suffix}`;
const app = createApp();
const server = app.listen(0, '127.0.0.1');
await once(server, 'listening');
const address = server.address();
assert.ok(address && typeof address !== 'string');
const base = `http://127.0.0.1:${address.port}`;

async function request(method: string, route: string, actor: string, body?: object, status = 200) {
  const response = await fetch(base + route, {
    method,
    headers: { 'content-type': 'application/json', 'x-actor-id': actor },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json();
  assert.equal(response.status, status, `${method} ${route}: ${JSON.stringify(data)}`);
  if (method === 'POST' && status < 300 && !route.endsWith('/verify')) {
    assert.ok(data.txId, `missing transaction ID for ${route}`);
    assert.match(data.blockNumber, /^\d+$/);
  }
  return data;
}

try {
  const registered = await request('POST', '/projects', 'student1', {
    projectId, studentId: 'student1', title: 'Refactor integration',
    supervisorId: 'sup1', universityId: 'UniversityA', fileContent: 'version one',
  }, 201);
  assert.equal(registered.project.approvalStatus, 'Pending');
  await request('POST', `/projects/${projectId}/approve`, 'sup1', { decision: 'Approved' });
  const revised = await request('POST', `/projects/${projectId}/revisions`, 'student1', {
    title: 'Refactor integration v2', fileContent: 'version two',
  });
  assert.equal(revised.project.version, 2);
  assert.equal(revised.project.approvalStatus, 'Pending');
  const archived = await request('GET', `/projects/${projectId}/versions/1`, 'researcher1');
  assert.equal(archived.project.approvalStatus, 'Approved');
  assert.equal(archived.project.projectHash, registered.project.projectHash);
  const integrity = await request('POST', `/projects/${projectId}/versions/1/verify`, 'researcher1', { fileContent: 'version one' });
  assert.equal(integrity.matches, true);
  console.log('PASS project revisions preserve approved history and file integrity');

  await request('POST', '/contributions', 'student1', {
    contributionId, projectId, version: 1, description: 'Reviewed implementation',
    evidenceUrl: registered.project.projectUrl, evidenceHash: registered.project.projectHash,
    claimedSkills: ['Go'], supervisorId: 'sup1',
  });
  await request('POST', `/contributions/${contributionId}/evaluate`, 'sup2', { decision: 'Approved', verifiedSkills: ['Go'] }, 403);
  await request('POST', `/contributions/${contributionId}/evaluate`, 'sup1', { decision: 'Approved', verifiedSkills: ['Go'] });
  await request('POST', `/contributions/${contributionId}/endorse`, 'university2', {}, 403);
  await request('POST', `/contributions/${contributionId}/endorse`, 'university1', {});
  const contribution = await request('GET', `/contributions/${contributionId}`, 'researcher1');
  assert.equal(contribution.contribution.endorsed, true);
  assert.deepEqual(contribution.contribution.verifiedSkills, ['Go']);
  console.log('PASS contribution review, university endorsement, and unauthorized callers');

  await request('POST', '/credentials', 'university1', { credentialId, contributionId, skill: 'Go' });
  const issued = await request('GET', `/credentials/${credentialId}/verify`, 'researcher1');
  assert.equal(issued.credential.issuer, 'Org1MSP');
  assert.equal(issued.credential.version, 1);
  assert.equal(issued.credential.contributionId, contributionId);
  assert.equal(issued.credential.revoked, false);
  await request('POST', `/credentials/${credentialId}/revoke`, 'university2', {}, 403);
  await request('POST', `/credentials/${credentialId}/revoke`, 'university1', {});
  const revoked = await request('GET', `/credentials/${credentialId}/verify`, 'researcher1');
  assert.equal(revoked.credential.revoked, true);
  console.log('PASS credential provenance, issuer authorization, and revocation');

  const members = await request('GET', '/governance/members', 'university1');
  assert.deepEqual(members.members, ['Org1MSP', 'Org2MSP'], 'suite expects the two-university demo network');
  await request('POST', '/governance/proposals', 'university1', { proposalId, kind: 'Policy', subject: `Integration-test policy ${suffix}` });
  const firstVote = await request('POST', `/governance/proposals/${proposalId}/votes`, 'university1', { yes: true });
  assert.equal(firstVote.proposal.status, 'Pending');
  await request('POST', `/governance/proposals/${proposalId}/votes`, 'university1', { yes: true }, 400);
  await request('POST', `/governance/proposals/${proposalId}/votes`, 'university2', { yes: true });
  const decision = await request('GET', `/governance/proposals/${proposalId}`, 'university1');
  assert.equal(decision.proposal.status, 'Approved');
  assert.deepEqual(decision.proposal.yes, ['Org1MSP', 'Org2MSP']);
  console.log('PASS governance quorum and duplicate-vote rejection');

  await request('POST', `/projects/${projectId}/retract`, 'universityAdmin1', { reason: 'Integration check finished' });
  const retracted = await request('GET', `/projects/${projectId}`, 'researcher1');
  assert.ok(retracted.project.retractedAt);
  const history = await request('GET', `/projects/${projectId}/history`, 'researcher1');
  assert.equal(history.history.length, 4);
  console.log('PASS project retraction preserves the four committed transitions');
  console.log(`All consortium scenarios passed: ${suffix}`);
} finally {
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
}
