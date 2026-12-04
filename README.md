# UniLegacyLedger

A permissioned university consortium blockchain built on **Hyperledger Fabric** for preserving academic project knowledge, tracking cross-institution provenance, verifying evaluated student skills, and managing shared university governance.

> **New to the project?** Follow the complete step-by-step installation, Docker, `.env`, and API walkthrough in [docs/GUIDE.md](docs/GUIDE.md). The full academic specification, architecture, test evidence, and Phase 3 evaluation are documented in [UniLegacyLedger tech doc V3.pdf](UniLegacyLedger%20tech%20doc%20V3.pdf) (also mirrored in `docs/report/`).

## Repository Structure

```text
UniLegacyLedger/
├── .env.example                       # Environment template (copy to .env; never commit .env)
├── docker-compose.yml                 # Containerized REST API attached to Fabric's fabric_test network
├── README.md                          # Project overview and quick start
├── UniLegacyLedger tech doc V3.pdf    # Complete technical design, development, and evaluation report
├── chaincode/
│   └── unilegacyledger/
│       ├── go.mod / go.sum
│       ├── main.go                    # Register and start all four Fabric contracts
│       ├── access_control.go          # Shared X.509 ECert identity, role, and MSP authority checks
│       ├── ledger.go                  # Shared record storage, deterministic timestamps, and events
│       ├── validation.go              # Project input and skill-list validation
│       ├── project_contract.go        # Project registration, review, queries, and history
│       ├── project_versions.go        # Project revisions and immutable historical versions
│       ├── project_provenance.go      # Cross-university link consent, provenance links, and retraction
│       ├── contribution_contract.go   # Student evidence registration, evaluation, and endorsement
│       ├── credential_contract.go     # Skill credential issuance, verification, and revocation
│       ├── governance_contract.go     # Consortium membership, proposals, and voting
│       └── *_test.go                  # Unit tests beside each contract (78.8% statement coverage)
├── application/
│   ├── Dockerfile                     # Non-root Node.js API container image
│   ├── package.json
│   ├── gateway/                       # @hyperledger/fabric-gateway connection & identities (8 actors)
│   ├── storage/                       # Content-addressed off-chain file storage & SHA-256 verification
│   ├── api/                           # Express REST API (all 4 contracts + hash verification)
│   ├── public/                        # Archival Web Workbench UI (http://localhost:3000/) + platform logo
│   └── sample-files/                  # Sample off-chain project artifact for T8
├── scripts/
│   ├── setup-network.sh               # Starts Fabric test-network (-ca) & enrolls all 8 test actors
│   └── deploy-chaincode.sh            # Packages, approves (Org1 & Org2), and commits Go chaincode
├── tests/
│   ├── scenario_tests.mjs             # Automated end-to-end tests T1–T8
│   ├── consortium_scenarios.ts        # Revisions, contributions, credentials, governance, retraction
│   └── kpi_benchmark.mjs              # 5-iteration latency KPI benchmark
└── docs/
    ├── GUIDE.md                       # Complete setup, Docker, and usage guide
    ├── api-transactions.md            # REST API transaction contract
    ├── project-transactions.md        # Project versioning, provenance, and retraction spec
    ├── consortium-transactions.md     # Contribution, credential, and governance transaction spec
    └── report/                        # LaTeX source for the technical report
```

## Quick Start

### 1. Configure Environment
```bash
cp .env.example .env
```

### 2. Run Offline Unit Tests
```bash
cd chaincode/unilegacyledger && go test -v -cover ./... && cd ../..
cd application && npm install && npm test && cd ..
```

### 3. Start Fabric Consortium Network & Deploy Chaincode
```bash
./scripts/setup-network.sh
./scripts/deploy-chaincode.sh
```

This starts the two-university Fabric network (`Org1MSP` = University A, `Org2MSP` = University B) on `unilegacychannel`, enrolls all 8 X.509 test identities (`student1`, `sup1`, `researcher1`, `university1`, `universityAdmin1`, `sup2`, `university2`, `universityAdmin2`), and deploys all four Go smart contracts in the `unilegacyledger` chaincode.

### 4. Run the Web Workbench & REST API (Host or Docker)
```bash
# Option A: Host Node.js
cd application && npm start

# Option B: Docker Compose (attaches to fabric_test network)
docker compose up --build -d
```

Open **`http://localhost:3000/`** to use the five-workspace portal (**Projects Ledger**, **Hash Verifier**, **Contributions**, **Credentials**, **Governance**) with Light/Dark themes and the Fabric Identity switcher (each identity includes an info tooltip detailing its system responsibilities).

### 5. Run Automated Tests & KPI Benchmark
```bash
node tests/scenario_tests.mjs          # T1–T8 project registration, approval, RBAC, and T8 hash checks
bun tests/consortium_scenarios.ts      # Revisions, contributions, credentials, governance, retraction
node tests/kpi_benchmark.mjs           # 5-iteration latency KPI benchmark
```
