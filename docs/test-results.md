# UniLegacyLedger — Testing Evidence & Phase 3 Evaluation Data

This document captures verified execution evidence from deploying and running the **Academic Project Registration & Supervisor Approval** scenario (`concept.md` §8) on **Hyperledger Fabric**. Use the sections below directly for **Report §8.3 (Testing and Results)** and **Part III Chapter 9 (Evaluation)**.

Sections 1–5 preserve the earlier scenario report. Section 6 records the current
refactor and extended-workflow verification; the earlier single-scenario limitation
in §5.3 no longer describes the current implementation.

---

## 1. Test Environment

| Component | Version / Configuration |
|---|---|
| Blockchain Framework | Hyperledger Fabric `v2.5.16` (`test-network` with Raft orderer) |
| Certificate Authority | Hyperledger Fabric CA `v1.5.17` (`ca_org1`, `ca_org2`, `ca_orderer`) |
| Organizations | `Org1MSP` (University A, `peer0.org1.example.com:7051`), `Org2MSP` (University B, `peer0.org2.example.com:9051`) |
| Channel | `unilegacychannel` |
| Chaincode | `unilegacyledger` v1.1, sequence `2` (`Org1MSP` & `Org2MSP` lifecycle approved) |
| Package ID (v1.1) | `unilegacyledger_1.1:23ba05f101efcbfff324db09b7911d21060e76bfd2fe697cb072644c31a48c92` |
| Chaincode Runtime | Go `1.27.4` (`fabric-contract-api-go/v2 v2.2.0`) |
| Client Application | Node.js `v25.9.0`, `@hyperledger/fabric-gateway ^1.7.1`, Express `^4.21.2` |
| Enrolled Test Identities | `student1` (`Org1MSP`, `role=student`), `sup1` (`Org1MSP`, `role=supervisor`), `sup2` (`Org2MSP`, `role=supervisor`), `researcher1` (`Org1MSP`, `role=researcher`) |

---

## 2. Automated Unit Test Results

### 2.1 Go Chaincode Unit Tests (`go test -v -cover ./...`)
```text
=== RUN   TestProjectLifecycleScenarios
--- PASS: TestProjectLifecycleScenarios (0.00s)
=== RUN   TestAccessControlEdgeCases
--- PASS: TestAccessControlEdgeCases (0.00s)
PASS
coverage: 73.4% of statements
ok  	unilegacyledger	0.294s	coverage: 73.4% of statements
```

### 2.2 Node.js Application Unit Tests (`npm --prefix application test`)
```text
✔ GET /health returns service status and security headers
✔ off-chain storage computes and verifies SHA-256 hashes (T8)
✔ off-chain storage blocks path traversal outside allowed directories
ℹ tests 3
ℹ pass 3
ℹ fail 0
```

---

## 3. Chaincode Deployment & CLI Verification Evidence

```text
Committed chaincode definition for chaincode 'unilegacyledger' on channel 'unilegacychannel':
Version: 1.0, Sequence: 1, Endorsement Plugin: escc, Validation Plugin: vscc, Approvals: [Org1MSP: true, Org2MSP: true]
```

Direct peer CLI query (`peer chaincode query -C unilegacychannel -n unilegacyledger -c '{"function":"GetProject","Args":["PROJ-2026-1796246734820"]}'`):
```json
{
  "projectId": "PROJ-2026-1796246734820",
  "studentId": "student1",
  "title": "Cross-University Academic Provenance via Hyperledger Fabric",
  "projectHash": "a0520ccdfd4990e22ec5735597322bf3134bc0f4181e3437e397881ab4a5fd07",
  "projectUrl": "offchain://PROJ-2026-1796246734820/project-report-v1.txt",
  "supervisorId": "sup1",
  "universityId": "UniversityA",
  "approvalStatus": "Approved",
  "registeredAt": "2026-12-02T21:25:34Z",
  "approvalTimestamp": "2026-12-02T21:25:37Z"
}
```

---

## 4. Scenario Acceptance Tests (`T1`–`T8`) — End-to-End Evidence

Command executed: `node tests/scenario_tests.mjs`  
Result: **8 / 8 PASSED** (`2026-12-02T21:25:34Z` – `2026-12-02T21:25:37Z` UTC)  
Tested Project ID: `PROJ-2026-1796246734820`

| Test ID | Action | Actor | HTTP | Observed Outcome | Transaction ID / Evidence | Latency (ms) | Status |
|---|---|---|---|---|---|---|---|
| **T1** | Register project with valid data | `student1` (`Org1MSP`) | `201` | Created with `approvalStatus = "Pending"` | `txId: 93fa8789bf2e28c3dcb949e86a8107c14169abb260e7cef96410842c309faac1`, block `6` | `2090.25` | **PASS** |
| **T2** | Register an existing `projectId` | `student1` (`Org1MSP`) | `409` | Rejected: `project 'PROJ-2026-1796246734820' already exists` | Endorsement rejected by chaincode | `23.61` | **PASS** |
| **T3** | Register using unauthorized identity | `researcher1` (`Org1MSP`) | `403` | Denied: `access denied: role 'student' required, caller 'researcher1' has role 'researcher'` | Endorsement rejected by chaincode | `23.28` | **PASS** |
| **T4** | Approve project as assigned supervisor | `sup1` (`Org1MSP`) | `200` | Updated `approvalStatus = "Approved"`, `approvalTimestamp = "2026-12-02T21:25:37Z"` | `txId: 0a972faa241d3f88404f3b3933b7b65b16d584413a354a242f0a683fe2a722b5`, block `7` | `2043.28` | **PASS** |
| **T5** | Approve project as different supervisor | `sup2` (`Org2MSP`) | `403` | Rejected: `access denied: supervisor 'sup2' is not assigned to project ... (assigned: 'sup1')` | Endorsement rejected by chaincode | `22.71` | **PASS** |
| **T6** | Approve project that is not `Pending` | `sup1` (`Org1MSP`) | `409` | Rejected: `current status is 'Approved', expected 'Pending'` | Endorsement rejected by chaincode | `20.20` | **PASS** |
| **T7** | Retrieve existing project metadata | `researcher1` (`Org1MSP`) | `200` | Returned full 10-field `Project` JSON matching world state | Query evaluated on `peer0.org1` | `19.19` | **PASS** |
| **T8** | Verify stored SHA-256 hash against files | `researcher1` (`Org1MSP`) | `200` | Original file: `matches = true`; 1-line tampered file: `matches = false` | On-chain: `a0520ccdfd4990e22ec5735597322bf3134bc0f4181e3437e397881ab4a5fd07`; Tampered: `0e830d38abe6090f454a4123a9037b72a445625a20bcb9fa9b9d54d9df7f9d30` | — | **PASS** |

### Immutable Audit Trail (`GetProjectHistory`) & Chaincode Events (`SetEvent`)
Querying `GET /projects/PROJ-2026-1796246734820/history` returned **2 committed state transitions**:
1. `txId: 93fa8789bf2e28c3dcb949e86a8107c14169abb260e7cef96410842c309faac1` (`2026-12-02T21:25:34Z`) → `approvalStatus: "Pending"`, `approvalTimestamp: ""`
2. `txId: 0a972faa241d3f88404f3b3933b7b65b16d584413a354a242f0a683fe2a722b5` (`2026-12-02T21:25:37Z`) → `approvalStatus: "Approved"`, `approvalTimestamp: "2026-12-02T21:25:37Z"`

In chaincode v1.1 (verified in `node tests/scenario_tests.mjs`), each committed write also emits a Hyperledger Fabric chaincode event streamed via `@hyperledger/fabric-gateway` `getChaincodeEvents` (`GET /events` SSE):
- `ProjectRegistered` (block `27`, `txId: c6c1f56e8cba239ecd443521a257cc7d22aef926455b9e15afe8b20bdb7bcae3`)
- `ProjectReviewed` (block `28`, `txId: ae76933c4a1d5e2d8836f27e3b466b918b1711d1ee0baf41b5fe4953a78ebdb8`)

---

## 5. Phase 3 Evaluation Data (for Report Chapter 9)

### 5.1 Key Performance Indicators (KPIs) — Observed Measurements
Benchmark executed via `node tests/kpi_benchmark.mjs` (`5` full register → approve → query → verify cycles) combined with `T1`–`T8` scenario results:

| KPI | Measured Value | Target / Expected | Notes |
|---|---|---|---|
| **Scenario Acceptance Pass Rate (`T1`–`T8`)** | **100% (8/8)** | 100% | All valid writes, queries, rejections, and hash checks behaved as specified |
| **Valid Transaction Commit Rate** | **100% (12/12)** | 100% | `T1`, `T4` + `5` benchmark `RegisterProject` + `5` benchmark `ApproveProject` |
| **Unauthorized / Invalid Rejection Rate** | **100% (4/4)** | 100% | `T2` duplicate, `T3` wrong role, `T5` wrong supervisor, `T6` non-Pending |
| **Hash Integrity Verification Accuracy** | **100%** | 100% | `5/5` + `T8` matching files accepted; tampered file rejected (`matches: false`) |
| **`RegisterProject` Commit Latency (5 runs)** | **Avg `2048.50 ms`** (`min 2034.71`, `max 2081.25`) | < 5000 ms | Dominated by Fabric test-network Raft `BatchTimeout` (`2s`) |
| **`ApproveProject` Commit Latency (5 runs)** | **Avg `2038.16 ms`** (`min 2034.91`, `max 2043.45`) | < 5000 ms | Consistent ~2.04s end-to-end endorsement, ordering, and commit |
| **`GetProject` Query Latency (5 runs)** | **Avg `18.86 ms`** (`min 17.28`, `max 22.84`) | < 200 ms | Single-peer evaluation without ordering overhead |
| **End-to-End Hash Verification Latency (5 runs)** | **Avg `20.61 ms`** (`min 18.77`, `max 27.53`) | < 500 ms | Ledger query + local SHA-256 digest computation |
| **Rejection Response Latency (`T2`, `T3`, `T5`, `T6`)** | **Avg `22.45 ms`** (`20.20`–`23.61 ms`) | < 200 ms | Rejected during peer endorsement simulation; no invalid block commit overhead |

### 5.2 Methodology Summary (for §9.2)
1. **Unit Verification**: Chaincode business rules and access control were verified offline using a mocked `contractapi` stub/identity (`go test`) and Node.js `node:test` for SHA-256 off-chain storage.
2. **Consortium Network Deployment**: A two-organization Hyperledger Fabric v2.5.16 network (`Org1MSP`, `Org2MSP`) with Fabric CA attribute-bearing X.509 certificates (`role`, `userId`) and Raft ordering was launched on channel `unilegacychannel`.
3. **Functional & Adversarial Testing**: `tests/scenario_tests.mjs` executed all 8 acceptance cases (`T1`–`T8`) against the Express REST API + `@hyperledger/fabric-gateway`, covering valid workflows, duplicate IDs, role violations, cross-org unassigned supervisor attempts, post-approval immutability, and file tampering.
4. **Latency Benchmarking**: `tests/kpi_benchmark.mjs` ran 5 sequential lifecycle cycles (`RegisterProject` → `ApproveProject` → `GetProject` → `verify`) measuring wall-clock latencies via `performance.now()`.

### 5.3 Observed Limitations (for §9.3)
1. **Single Implemented Scenario**: Only Project Registration and Supervisor Approval are implemented in executable code; Contribution Management, Skill Credentials, and Consortium Governance remain specified at the architectural level in `concept.md`.
2. **Development Test-Network Topology**: The benchmark ran on a single-host Docker Compose `test-network` (1 peer per org, 1 Raft orderer with default 2s `BatchTimeout`), so measurements reflect local consortium logic rather than WAN multi-node throughput.
3. **Local Off-Chain Repository**: Sample files are stored in a local directory (`application/offchain-repo/`) rather than distributed university S3/IPFS/institutional servers; availability of off-chain documents depends on institutional backup policies (`concept.md` §7).
4. **Certificate Attribute Dependency**: Access control relies on Fabric CA ECerts carrying `role` and `userId` attributes; real university deployments must integrate institutional identity providers (LDAP/SAML/OIDC) with each university's Fabric CA.

## 6. Chaincode organization and extended workflows — 2026-12-03

The chaincode now groups projects, contributions, credentials and governance in
domain-named files within the existing Go package. Storage, validation and authority
helpers are shared. All 60 original production declarations were compared against
the pre-refactor revision: transaction bodies, signatures and JSON encoding are
unchanged. The sole functional correction is optional return-schema metadata.
All 34 original test declarations were preserved.

### Serialization regression reproduced and corrected

The first live T1 attempt failed with HTTP 400: Fabric treated omitted
`linkedProjectIds`, `retractedAt`, and `retractionReason` fields as required.
`TestProjectFabricSerialization` reproduced the error with Fabric's actual schema
compiler and JSON serializer in four cases: new project, legacy project, project
list, and history. The legacy and deletion-history cases additionally exposed
omitted `originMsp` and `project` fields. Adding `metadata:",optional"` to the five
existing `omitempty` fields made all four cases pass without changing stored JSON.

### Verification results

| Check | Result |
|---|---|
| Original Go suite before edits | Passed |
| Added contribution/credential tests before file split | Passed |
| `go test -race -count=1 -cover ./...` | Passed; 10 top-level tests, 78.8% statement coverage |
| `go vet ./...` and `go build` | Passed |
| Application `bun run test` | 4/4 passed |
| Independent source review | Passed; authorization coverage additions rechecked |
| Local deployment | v1.1, sequence 2; approved and committed by Org1MSP and Org2MSP |
| `bun tests/scenario_tests.mjs` | 8/8 passed, plus two history transitions and both chaincode events |
| `bun tests/consortium_scenarios.ts` | All five extended workflow groups passed |
| Formatting and patch whitespace | `gofmt -l` and `git diff --check` clean |

The deployed package ID is
`unilegacyledger_1.1:fce8b7c4156a6ee53e1af37a7af1ca22aefe7ee8452ff7ae23702dcc95f302d0`.
The extended suite run `1796306430335-a3b8b694` verified:

- An approved v1 remains queryable and hash-verifiable after v2 returns to Pending.

- Only the assigned supervisor and responsible university review and endorse the contribution.

- The credential retains its issuer, contribution and project version; foreign revocation fails and issuer revocation persists.

- A two-university policy requires both votes and rejects a duplicate vote.

- Retraction retains the project and its four committed history entries.

These checks ran against the local Docker development network. They do not establish
production readiness, UI appearance, or distributed-network performance. Test records
remain in the development ledger; the extended suite retracts its project and revokes
its credential. No new benchmark measurements were taken.
