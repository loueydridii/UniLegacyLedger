# UniLegacyLedger — Technical Concept

Reference spec for implementation. Derived directly from the Phase 1/2 design already
written in the technical report (IT440, Blockchain Technology). Keep this file in the
repo root and treat it as the source of truth while coding — if the chaincode and this
file ever disagree, update this file too.

## 1. Overview

UniLegacyLedger is a **permissioned consortium blockchain** connecting independent
universities to preserve academic project knowledge, trace cross-institution provenance,
and verify students' practical skills through credentials backed by evaluated
contributions. Each university keeps control of its own repository and validation
process; the shared ledger records only what's needed for cross-university verification.

## 2. Problem & Objectives

- Academic projects are fragmented across separate institutional repositories.
- Project origin, authorship, and version history are hard to verify across universities.
- Individual student contributions inside group projects lack clear evidence.
- Employers cannot easily verify whether a claimed skill was institutionally evaluated.

Objectives: preserve project records and history; establish reliable provenance; enable
discovery/reuse of prior work; record and verify individual contributions; support
credential issuance/verification; preserve institutional autonomy; ensure integrity and
traceability of on-chain records.

## 3. Business Network

### 3.1 Network Type — Permissioned Consortium

Selected over Public (no control over membership) and Private (single-org governance).
Justification: shared governance (no single university controls the network), controlled
access (only authorized universities/users transact), institutional autonomy (each
university keeps its own repositories and validation authority). One vote per member
university; majority approval for routine decisions; a higher threshold (defined in the
consortium agreement) for changes affecting institutional rights or core academic rules.

### 3.2 Participants and Roles

| Participant | Responsibilities |
|---|---|
| Universities | Manage institutional records, approve projects/contributions, issue credentials, participate in governance. |
| Academic Supervisors | Review projects, evaluate contributions, validate demonstrated skills. |
| Students | Submit projects, register contributions, provide evidence, share credentials. |
| Researchers | Discover approved projects, consult provenance (read-only). |
| Employers | Verify credentials explicitly shared by students (issuer, status). |
| Auditors | Inspect authorized records/transaction history, read-only. |
| Consortium | Collective governance of member universities; shared network policy. |

## 4. Domain Model — Core Assets

Exactly two core business assets. No other entity (credentials, governance records) is a
third core asset — they are operational ledger records managed by their own contracts.

### 4.1 Academic Project

| Attribute | Type | Description |
|---|---|---|
| projectId | string | Unique project identifier |
| studentId | string / array | Author(s) |
| title | string | Project title |
| description | string | Project summary |
| projectUrl | string | Off-chain project location |
| projectHash | string | Hash for file-integrity verification |
| claimedSkills[] | array | Skills declared by students |
| supervisorId | string | Assigned supervisor |
| approvalStatus | string | Pending / Approved / Rejected |
| verifiedSkills[] | array | Skills validated by supervisor |
| approvalTimestamp | timestamp | Approval date/time |
| universityId | string | Originating university |
| department | string | Academic department |
| academicYear | string | Academic year |
| projectType | string | Project classification |
| endorsementStatus | string | Institutional endorsement status |
| registeredAt | timestamp | Ledger registration date |
| contributable | boolean | Whether further contributions are allowed |

Provenance is **part of this asset** (origin, authorship, approval history, version
references, links to prior projects) — not a separate asset or contract.

### 4.2 Contribution

| Attribute | Type | Description |
|---|---|---|
| contributionId | string | Unique contribution identifier |
| projectId | string | Associated project |
| studentId | string | Contributing student |
| description | string | Work performed |
| contributionUrl | string | Off-chain evidence location |
| contributionHash | string | Hash for evidence-integrity verification |
| claimedSkills[] | array | Skills declared by student |
| contributionAccepted | boolean | Whether accepted as part of the project |
| supervisorId | string | Evaluating supervisor |
| contributionApproved | boolean | Supervisor approval status |
| verifiedSkills[] | array | Skills validated through evaluation |
| attestationStatus | string | Attestation status |
| universityId | string | Responsible university |
| endorsementStatus | string | Institutional endorsement status |

### 4.3 On-Chain / Off-Chain Split (Hybrid Storage)

| Category | On-Chain | Off-Chain |
|---|---|---|
| Project data | Identifiers, metadata, hashes, approval status | Reports, source code, datasets |
| Contribution data | Identifiers, evidence hashes, evaluation status | Complete contribution evidence |
| Credentials | Issuer references, verification status | Credential presentation data |
| Governance | Membership and policy decisions | Internal administrative documents |

Complete files never go on-chain. Hashes let anyone confirm a retrieved off-chain file
matches the registered version.

## 5. Smart Contracts (4 logical contracts, one modular chaincode)

### 5.1 Shared Access Control
Not a separate contract — applied across all four: authenticated identity, university
affiliation, assigned role, endorsement policy.

### 5.2 Project Management Contract
Register/submit projects, approve/reject, update + version history, provenance
references, authorized retraction. Validated by the originating university / assigned
supervisor.

### 5.3 Contribution Management Contract
Register contributions + evidence, associate with project/student, evaluate and
accept/reject, record verified skills, manage endorsement. Only evaluated + endorsed
contributions can back a credential.

### 5.4 Skill Credential Contract
Issue/verify/revoke credentials. Issued by an authorized university, backed by approved
contributions and supervisor-verified skills. Employers verify issuer, references, status.
Not a third core asset — operational attestation.

### 5.5 Consortium Governance Contract
University membership, membership changes, policy proposals/decisions, voting, network
upgrade approvals. One vote per university; majority for routine decisions, higher
threshold for fundamental changes; chaincode upgrades additionally follow Fabric
organizational lifecycle approval. Committed ledger history is never rewritten.

## 6. Consensus & Endorsement (Hyperledger Fabric)

Endorse → Order → Validate/Commit. Invalid transactions may remain visible in block
history but never update world state.

| Operation | Required authority |
|---|---|
| Project registration | Originating university |
| Project approval | Originating university + authorized supervisor |
| Contribution approval | Contributor's university + assigned supervisor |
| Cross-university reference | Relevant universities on both sides |
| Credential issuance/revocation | Issuing university |
| Governance decisions | Member universities per consortium agreement |
| Chaincode upgrades | Organizations required by Fabric lifecycle policy |

## 7. Trust & Risk Model

| Risk | Mitigation |
|---|---|
| False academic information | Institutional review, supervisor approval |
| Unauthorized transactions | Authenticated identities, role-based permissions |
| Modified project files | Cryptographic hash verification |
| Invalid credentials | Official verification + revocation checks |
| Data exposure | Off-chain storage, restricted access, Private Data Collections |
| Unilateral governance changes | Shared voting, higher approval thresholds |
| Loss of academic files | Institutional backup/repository procedures |

The ledger guarantees tamper-evidence and traceability, not the truth of submitted
academic claims — that responsibility stays with universities and supervisors.

## 8. Selected Implementation Scenario — Project Registration & Approval

This is the **one scenario** to implement end-to-end (course requirement: one SC/scenario
is sufficient).

**Flow:**
1. Student submits project metadata + a SHA-256 hash of the off-chain project file.
2. `RegisterProject` checks the submitter's identity/role and required fields.
3. Project is written to the ledger with `approvalStatus = Pending`.
4. Assigned supervisor reviews the project off-chain.
5. Supervisor calls `ApproveProject` with a decision.
6. Chaincode verifies the caller is the *assigned* supervisor and the project is still
   `Pending`.
7. Status is updated (`Approved` / `Rejected`) and `approvalTimestamp` is recorded.

**Minimal on-chain record for this scenario:**

| Attribute | Description |
|---|---|
| projectId | Unique project identifier |
| studentId | Submitting student |
| title | Project title |
| projectHash | Hash of the stored project file |
| projectUrl | Off-chain repository reference |
| supervisorId | Assigned supervisor |
| universityId | Institution responsible |
| approvalStatus | Pending / Approved / Rejected |
| registeredAt | Registration timestamp |
| approvalTimestamp | Approval decision timestamp |

**Chaincode logic (pseudocode):**

```
RegisterProject(project):
    Verify student identity
    Check required project fields
    Check projectId does not already exist
    Set approvalStatus = "Pending"
    Store project on the ledger

ApproveProject(projectId, decision):
    Verify supervisor identity
    Retrieve project from the ledger
    Check supervisor is assigned to project
    Check approvalStatus == "Pending"
    Validate decision
    Update approvalStatus
    Record approvalTimestamp
    Save updated project
```

## 9. Technology Stack

| Technology | Purpose |
|---|---|
| Hyperledger Fabric | Permissioned network + ledger |
| Go | Chaincode implementation |
| Fabric Gateway | Application ↔ network interaction |
| Node.js | Backend application / transaction submission |
| REST API | Communication between frontend/backend |
| Off-chain repository | Full documents and files |

## 10. Test Plan (acceptance criteria for the implemented scenario)

| ID | Action | Expected result |
|---|---|---|
| T1 | Register a project with valid information | Created with `Pending` status |
| T2 | Register an existing projectId | Rejected |
| T3 | Register using an unauthorized identity | Access denied |
| T4 | Approve a project as its assigned supervisor | Status updated |
| T5 | Approve a project as a different supervisor | Rejected |
| T6 | Approve a project that is not `Pending` | Rejected |
| T7 | Retrieve an existing project | Correct metadata returned |
| T8 | Verify stored hash against submitted file | Integrity check succeeds iff hashes match |

## 11. Scope Boundaries

In scope: project registration/approval, contribution registration/evaluation,
provenance/version tracking, credential verification, consortium membership/governance,
access control.

Out of scope: replacing university repositories, automatically judging academic quality,
independently guaranteeing the truth of submitted claims. UniLegacyLedger records and
verifies institutional decisions — it does not make them.
