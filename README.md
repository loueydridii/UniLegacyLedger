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
│       ├── main.go                    # Chaincode entrypoint (contractapi)
│       ├── access_control.go          # Shared identity & role checks (student / supervisor)
│       ├── project_contract.go        # RegisterProject, ApproveProject, GetProject, GetProjectHistory
│       └── project_contract_test.go   # Go unit tests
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
│   └── kpi_benchmark.mjs              # 5-iteration latency KPI benchmark
└── docs/
    ├── GUIDE.md                       # Complete setup, Docker, and usage guide
    └── test-results.md                # Captured execution evidence & KPI metrics
```

## Quick Start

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

Captured execution evidence and KPI results are documented in [docs/test-results.md](docs/test-results.md).
