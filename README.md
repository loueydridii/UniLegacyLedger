# UniLegacyLedger

A permissioned university consortium blockchain built on **Hyperledger Fabric** for preserving academic project knowledge, tracking provenance, and verifying evaluated student skills.

This repository implements the **Academic Project Registration & Supervisor Approval** scenario specified in [concept.md](concept.md) (Phase 2 of IT440 — Blockchain Technology).

> **New to the project?** Follow the complete step-by-step installation, Docker, `.env`, and API walkthrough in [docs/GUIDE.md](docs/GUIDE.md).

## Repository Structure

```text
UniLegacyLedger/
├── concept.md                         # Technical specification (source of truth)
├── .env.example                       # Environment template (copy to .env; never commit .env)
├── docker-compose.yml                 # Containerized REST API attached to Fabric's fabric_test network
├── README.md                          # Quick-start overview
├── chaincode/
│   └── unilegacyledger/
│       ├── go.mod
│       ├── go.sum
│       ├── main.go                    # Register and start all four Fabric contracts
│       ├── access_control.go          # Shared identity, role, and university authority checks
│       ├── ledger.go                  # Shared record storage, timestamps, and events
│       ├── validation.go              # Project input and skill-list validation
│       ├── project_contract.go        # Project registration, review, queries, and history
│       ├── project_versions.go        # Revisions and historical versions
│       ├── project_provenance.go      # Link consent, links, and retraction
│       ├── contribution_contract.go   # Evidence registration, evaluation, and endorsement
│       ├── credential_contract.go     # Credential issuance, lookup, and revocation
│       ├── governance_contract.go     # Membership, proposals, and voting
│       └── *_test.go                  # Tests beside the contract or project capability they cover
├── application/
│   ├── Dockerfile                     # Non-root Node.js API container image
│   ├── .dockerignore
│   ├── package.json
│   ├── gateway/                       # @hyperledger/fabric-gateway connection & identities
│   ├── storage/                       # Off-chain file storage & SHA-256 hash verification
│   ├── api/                           # Express REST API + SSE chaincode event stream
│   ├── public/                        # Interactive Web Portal UI (http://localhost:3000/)
│   └── sample-files/                  # Sample off-chain project artifact for T8
├── scripts/
│   ├── setup-network.sh               # Starts Fabric test-network (-ca) & enrolls test actors
│   └── deploy-chaincode.sh            # Packages, approves (Org1 & Org2), and commits chaincode
├── tests/
│   ├── scenario_tests.mjs             # Automated end-to-end tests T1–T8
│   ├── consortium_scenarios.ts        # Versions, contributions, credentials, and governance
│   └── kpi_benchmark.mjs              # 5-iteration latency KPI benchmark
└── docs/
    ├── GUIDE.md                       # Complete setup, Docker, and usage guide
    └── test-results.md                # Captured execution evidence & KPI metrics
```

## Quick Start

The chaincode stays in one Go package (`package main`). Each contract file owns its
contract declaration, record types, and transactions. Project versions and provenance
extend `ProjectContract` in focused files. Shared storage and validation helpers stay
separate from domain rules; `main.go` only assembles and starts the contracts.

### 1. Configure Environment
```bash
cp .env.example .env
```

### 2. Run Offline Unit Tests
```bash
cd chaincode/unilegacyledger && go test -v ./... && cd ../..
cd application && npm install && npm test && cd ..
```

### 3. Start Fabric Consortium Network & Deploy Chaincode
```bash
./scripts/setup-network.sh
./scripts/deploy-chaincode.sh
```

### 4. Run the REST API (Host or Docker)
```bash
# Option A: Host Node.js
cd application && npm start

# Option B: Docker Compose (attaches to fabric_test network)
docker compose up --build -d
```

### 5. Run Automated Scenario Tests (`T1`–`T8`) & KPI Benchmark
```bash
node tests/scenario_tests.mjs
node tests/kpi_benchmark.mjs
```

For the extended workflows, run `bun tests/consortium_scenarios.ts` against the
local two-university test network with the university and administrator identities
enrolled. This creates uniquely named test records, records a demonstration policy
decision, and retracts its test project after checking the full workflow.

Captured execution evidence and KPI results are documented in [docs/test-results.md](docs/test-results.md).
