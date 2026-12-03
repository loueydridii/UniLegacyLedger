# Ideal State

Each credential traces to an endorsed contribution on a specific reviewed project version.

## Vision

A university can independently reconstruct what was reviewed, by whom, and whether the resulting credential remains valid.

## Acceptance criteria

| ID | Outcome and falsification probe |
|---|---|
| P1 | Approve v1 and submit v2. Retrieving v1 still returns its approved hash while v2 awaits review. Probe: `TestProjectVersionsPreserveLegacyReview`. |
| P2 | Only the originating student can revise, only the originating university's administrator can link or retract, and links across MSPs require consent from the target university. Retraction preserves history. Probe: `TestProjectLinkConsentAndRetraction`. |
| P3 | Project queries preserve legacy records and omit other asset types and internal records from listings. Probe: `TestProjectListingWithMixedState`. |
| C1 | Register evidence against an approved version, evaluate it as assigned supervisor and endorse it as the responsible university. Reject unauthorized transitions. |
| S1 | Issue only against endorsed evaluated evidence and verified skills. Verify issuer, evidence and revocation after lookup. |
| G1 | Count one vote per member, enforce the proposal threshold and apply an approved decision once. |
| B1 | The full Go package builds and constructs all four Fabric contracts; TestMembershipDecision checks registration, duplicate votes and admission only after quorum. |
| R1 | Each business contract owns its declaration, record types and transactions in domain-named files; ledger and validation helpers are shared and tests sit beside their domain. Probe: source layout and declaration comparison against the pre-refactor revision. |
| R2 | Reorganization preserves transaction names, signatures, record encoding and business behavior; R4 corrects only Fabric optional-field metadata. Probe: declaration comparison, Go regression suite, four-contract construction, and application tests. |
| R3 | Contribution review/endorsement and credential issue/verify/revoke have executable lifecycle and unauthorized-transition coverage. Probe: contribution and credential contract tests. |
| R4 | Fabric serializes new and legacy projects and history entries when optional provenance fields are absent. Probe: TestProjectFabricSerialization, reproduced failing before the metadata fix, then the local Fabric scenario suite. |

## Refactor scope and verification

The approved reference is the single-package, four-contract layout proposed in the conversation on 2026-12-03. The project direction above is unchanged. This change reorganizes the existing Go implementation and adds regression coverage. Live verification exposed a pre-existing Fabric return-schema mismatch for omitted project fields; correcting optional metadata is included so the requested working implementation can pass actual transaction submission. JSON encoding, storage keys and business rules remain unchanged. Deployment verification targets only the local development network.

Anti-criterion: no transaction, authorization check, stored field, or existing regression test may be lost during the split.

| Criterion | Test strategy (from this directory) |
|---|---|
| R1 | Inspect the resulting file tree and compare Go declarations with the baseline. |
| R2 | `cd ../chaincode/unilegacyledger && go test -race -count=1 ./... && go vet ./... && go build -o /tmp/unilegacyledger-refactor-check .`; `cd ../application && bun run test`. |
| R3 | `cd ../chaincode/unilegacyledger && go test -count=1 -run 'TestC' ./...`. |
| R4 | `cd ../chaincode/unilegacyledger && go test -count=1 -run TestProjectFabricSerialization ./...`; `cd .. && bun tests/scenario_tests.mjs`. |
| C1, S1, G1 | `cd .. && bun tests/consortium_scenarios.ts` against the local two-university test network. |

Status: refactor and local acceptance passed on 2026-12-03. The broader project criteria remain as stated above.

- R1–R2: all 60 original production declarations match the baseline token-for-token apart from the five optional Fabric metadata tags; all 34 original test declarations were preserved. Go race tests, vet, build, and four application tests passed.

- R3: contribution/credential lifecycle and rejection tests passed before and after the split; independent review passed, including added wrong-role/nonmember registration and unauthorized endorsement probes.

- R4: all four serializer cases reproduced the existing failure before the metadata fix, then passed. Local Fabric v1.1, sequence 2 passed T1–T8 plus history and events.

- C1/S1/G1 integration evidence: the extended local suite passed project version preservation, contribution evaluation/endorsement, credential provenance/revocation, governance quorum/duplicate votes, and project retraction. Evidence is in `test-results.md` §6.

The working tree is uncommitted. The committed-HEAD production release review refused that state and was not waived; independent source review and local development acceptance above passed. No production release was requested or performed.

## Project Management evidence

- P1–P3 passed in the focused Go suite. The existing lifecycle and certificate tests passed in the same run.
- T8 passed in the off-chain storage test using matching and tampered bytes.
