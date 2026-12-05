# UniLegacyLedger — Complete Setup, Deployment & Usage Guide

This guide walks you step by step from a fresh machine to running the **UniLegacyLedger** Hyperledger Fabric consortium network, deploying the Go chaincode, running the Node.js REST API (either natively or in Docker), interacting with all endpoints, and running the automated test suite.

---

## 1. Architecture Overview

UniLegacyLedger implements all four permissioned university consortium smart contracts (**Project Management** with revisions/provenance/retraction, **Contribution Management**, **Skill Credential**, and **Consortium Governance**) on **Hyperledger Fabric**:

```text
┌──────────────────────┐        gRPC + TLS        ┌──────────────────────────────────────┐
│ Client / curl / UI   │ ───────────────────────► │ Hyperledger Fabric (fabric_test)     │
│                      │   Express REST API       │                                      │
│  POST /projects      │   (Node.js + Gateway)    │  • Org1MSP (University A)            │
│  POST /approve       │                          │    - peer0.org1.example.com:7051     │
│  GET  /projects/:id  │                          │    - ca_org1:7054                    │
│  POST /verify        │                          │  • Org2MSP (University B)            │
└──────────┬───────────┘                          │    - peer0.org2.example.com:9051     │
           │                                      │    - ca_org2:8054                    │
           ▼                                      │  • OrdererMSP (Raft)                 │
┌──────────────────────┐                          │    - orderer.example.com:7050        │
│ Off-Chain Repository │                          │  • Channel: unilegacychannel         │
│ (files never stored  │                          │  • Chaincode: unilegacyledger (Go)   │
│  on the blockchain)  │                          └──────────────────────────────────────┘
└──────────────────────┘
```

### Security & Blockchain Best Practices Built In
- **On-chain / Off-chain split**: Full project files are stored off-chain; only metadata and a 64-char SHA-256 `projectHash` are written to the ledger.
- **Certificate-based RBAC**: Chaincode (`access_control.go`) verifies the caller's X.509 ECert attributes (`role` and `userId`) issued by the university's Fabric CA — never trusting unverified HTTP parameters alone.
- **Deterministic ledger state**: Chaincode timestamps come exclusively from `ctx.GetStub().GetTxTimestamp()` so all endorsing peers compute identical write sets.
- **Explicit state machine**: Only `Pending` projects can transition to `Approved` or `Rejected`, and only by the exact `supervisorId` assigned at registration.
- **Secret isolation**: `.env`, MSP keystores (`*.key`), TLS certs (`*.pem`), and `offchain-repo/` are excluded in `.gitignore`.
- **Path traversal & upload limits**: `application/storage/offchain.js` restricts local `filePath` reads to `application/sample-files` and `offchain-repo`, sanitizes `projectId`/filenames, and caps uploads (`MAX_UPLOAD_BYTES`).

---

## 2. Prerequisites & Installing Dependencies

### Required Tools
| Tool | Minimum Version | Purpose |
|---|---|---|
| **Git** | 2.30+ | Clone repositories & Git Bash on Windows |
| **Docker Desktop** (or Docker Engine + Compose v2) | 24.0+ | Run Fabric peers, orderer, CAs, chaincode containers, and API container |
| **Go** | 1.22+ | Build & unit-test `chaincode/unilegacyledger` |
| **Node.js & npm** | Node 20+ | Run the Fabric Gateway REST API and test suites |
| **jq** | 1.6+ | Required by Fabric `test-network` channel scripts |

### Platform Setup Notes

#### Windows (PowerShell + Git Bash)
1. Install **Docker Desktop** and start it before running any Fabric scripts.
2. Install **Git for Windows** (includes Git Bash at `D:\Git\bin\bash.exe` or `C:\Program Files\Git\bin\bash.exe`), **Node.js LTS**, **Go**, and **jq**:
   ```powershell
   winget install --id Git.Git -e
   winget install --id OpenJS.NodeJS.LTS -e
   winget install --id GoLang.Go -e
   winget install --id jqlang.jq -e
   ```
   *(If you do not have admin rights, `scripts/setup-network.sh` and `scripts/deploy-chaincode.sh` also auto-detect portable `go` and `jq` installed under `%LOCALAPPDATA%\Programs\`.)*
3. Note on Git Bash: the scripts automatically wrap `docker` with `MSYS_NO_PATHCONV=1` and `MSYS2_ENV_CONV_EXCL="DOCKER_SOCK"` so Windows paths and container mounts work without manual tweaks.

#### Linux / macOS / WSL2 (Ubuntu)
```bash
sudo apt-get update && sudo apt-get install -y git curl jq
# Ensure Docker, Go 1.22+, and Node.js 20+ are installed and on PATH
```

### Install Hyperledger Fabric Samples, Binaries & Docker Images
Place `fabric-samples` next to `UniLegacyLedger` (or set `FABRIC_SAMPLES_DIR` in `.env`):

```bash
cd ..
git clone --depth 1 https://github.com/hyperledger/fabric-samples.git
cd fabric-samples
curl -sSL https://raw.githubusercontent.com/hyperledger/fabric/main/scripts/install-fabric.sh -o install-fabric.sh
chmod +x install-fabric.sh
./install-fabric.sh docker binary
```

### Install Project Dependencies
```bash
cd ../UniLegacyLedger

# 1. Node.js REST API & Gateway SDK
cd application
npm install
cd ..

# 2. Go chaincode dependencies
cd chaincode/unilegacyledger
go mod tidy
cd ../..
```

---

## 3. Environment Configuration (`.env`)

Never hardcode secrets or environment-specific paths in code or commit `.env` files.

1. Copy the template:
   ```bash
   cp .env.example .env
   ```
2. Review `.env`:
   ```dotenv
   PORT=3000
   MAX_UPLOAD_BYTES=10485760

   FABRIC_CHANNEL=unilegacychannel
   FABRIC_CHAINCODE=unilegacyledger
   FABRIC_TEST_NETWORK_DIR=../fabric-samples/test-network

   # Use localhost when running Node.js on your host machine;
   # docker-compose.yml automatically overrides these to peer0.org1/org2 inside Docker.
   ORG1_PEER_ENDPOINT=localhost:7051
   ORG2_PEER_ENDPOINT=localhost:9051
   ```
3. Optional local CA enrollment secret overrides (`CA_STUDENT1_SECRET`, `CA_SUP1_SECRET`, `CA_SUP2_SECRET`, `CA_RESEARCHER1_SECRET`) can also be set in `.env` before running `setup-network.sh`; if omitted, ephemeral random secrets are generated automatically during enrollment.

---

## 4. Starting the Blockchain Network & Deploying Chaincode

### Step 1: Run Offline Unit Tests First
```bash
cd chaincode/unilegacyledger && go test -v ./... && cd ../..
npm --prefix application test
```

### Step 2: Start Fabric Network & Enroll University Actors
From **Git Bash** (Windows) or bash (Linux/macOS/WSL2):
```bash
./scripts/setup-network.sh
```
This brings up `ca_org1`, `ca_org2`, `ca_orderer`, `peer0.org1`, `peer0.org2`, and `orderer.example.com`, creates `unilegacychannel`, configures anchor peers, and enrolls all 8 consortium identities:
- `student1` (`Org1MSP`, `role=student`)
- `sup1` (`Org1MSP`, `role=supervisor`)
- `researcher1` (`Org1MSP`, `role=researcher`)
- `university1` (`Org1MSP`, `role=university`)
- `universityAdmin1` (`Org1MSP`, `role=universityAdmin`)
- `sup2` (`Org2MSP`, `role=supervisor`)
- `university2` (`Org2MSP`, `role=university`)
- `universityAdmin2` (`Org2MSP`, `role=universityAdmin`)

### Step 3: Package, Approve & Commit the Chaincode
```bash
./scripts/deploy-chaincode.sh
```

---

## 5. Running the REST API (Two Options)

### Option A: Run Natively with Node.js (Recommended for Local Dev)
```bash
cd application
npm start
# Web Portal & API listening on http://localhost:3000
```

### Option B: Run in Docker (`docker-compose.yml`)
Once `setup-network.sh` has started the `fabric_test` Docker network:
```bash
docker compose up --build -d
docker compose logs -f unilegacyledger-api
```
Open the interactive Web Portal at **http://localhost:3000/** or verify health:
```bash
curl http://localhost:3000/health
# {"status":"ok","service":"unilegacyledger-api"}
```
To stop the containerized API:
```bash
docker compose down
```

---

## 6. Using the Project (End-to-End API Walkthrough)

All requests identify the calling Fabric identity using the `x-actor-id` header (`student1`, `sup1`, `sup2`, `researcher1`).

### 1. Register a Project (`POST /projects` as `student1`)
Upload an off-chain file (automatically hashed with SHA-256 and saved off-chain):
```bash
curl -X POST http://localhost:3000/projects \
  -H "x-actor-id: student1" \
  -F "projectId=PROJ-DEMO-001" \
  -F "studentId=student1" \
  -F "title=Decentralized Academic Archive" \
  -F "supervisorId=sup1" \
  -F "universityId=UniversityA" \
  -F "file=@application/sample-files/project-report-v1.txt"
```
Expected: HTTP `201`, `approvalStatus: "Pending"`, `txId`, and `blockNumber`.

### 2. Query Project Metadata (`GET /projects/:id`)
```bash
curl http://localhost:3000/projects/PROJ-DEMO-001 -H "x-actor-id: researcher1"
```

### 3. Supervisor Approval (`POST /projects/:id/approve` as `sup1`)
- Calling with an unassigned supervisor (`sup2`) returns HTTP `403`.
- Calling with assigned supervisor (`sup1`):
```bash
curl -X POST http://localhost:3000/projects/PROJ-DEMO-001/approve \
  -H "Content-Type: application/json" \
  -H "x-actor-id: sup1" \
  -d '{"decision":"Approved"}'
```
Expected: HTTP `200`, `approvalStatus: "Approved"`, populated `approvalTimestamp`.

### 4. Inspect Immutable Audit History (`GET /projects/:id/history`)
```bash
curl http://localhost:3000/projects/PROJ-DEMO-001/history -H "x-actor-id: researcher1"
```
Returns every committed state transition (`Pending` → `Approved`) with transaction IDs and timestamps.

### 5. Verify Off-Chain File Integrity (`POST /projects/:id/verify`)
```bash
curl -X POST http://localhost:3000/projects/PROJ-DEMO-001/verify \
  -H "x-actor-id: researcher1" \
  -F "file=@application/sample-files/project-report-v1.txt"
```
Returns `"matches": true` iff the SHA-256 hash matches the immutable on-chain `projectHash`.

---

## 7. Automated Testing & Benchmarking

```bash
# Run T1–T8 end-to-end acceptance tests against live Fabric network
node tests/scenario_tests.mjs

# Run extended consortium scenarios (versions, contributions, credentials, governance, retraction)
bun tests/consortium_scenarios.ts

# Run 5-iteration latency KPI benchmark
node tests/kpi_benchmark.mjs
```

See the full captured evidence and Phase 3 evaluation in the technical report PDF (`UniLegacyLedger tech doc V2.pdf`) and the transaction specs in [api-transactions.md](api-transactions.md), [project-transactions.md](project-transactions.md), and [consortium-transactions.md](consortium-transactions.md).

---

## 8. Stopping & Cleaning Up the Network

```bash
# Stop API container if running
docker compose down

# Tear down Fabric peers, orderer, CAs, and volumes
cd ../fabric-samples/test-network
./network.sh down
```
*(On Windows Git Bash, run `MSYS_NO_PATHCONV=1 ./network.sh down`.)*

---

## 9. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `error during connect ... dockerDesktopLinuxEngine` | Docker Desktop is stopped | Start Docker Desktop and wait until it shows Engine running |
| `can't cd to /data` in Git Bash | MSYS rewrote `/data` volume path | Run scripts via `./scripts/setup-network.sh` (includes `docker()` wrapper) or prefix `MSYS_NO_PATHCONV=1` |
| `jq: command not found` | `jq` missing on PATH | Install `jq` (`winget install jqlang.jq` / `apt install jq`) |
| `Unknown actor` or missing MSP cert error | `setup-network.sh` hasn't been run or `.env` `FABRIC_TEST_NETWORK_DIR` is wrong | Check `.env` points to `fabric-samples/test-network` and re-run `./scripts/setup-network.sh` |
| `docker compose up` cannot find `fabric_test` | Fabric network not started | Run `./scripts/setup-network.sh` before `docker compose up` |
