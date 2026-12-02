# UniLegacyLedger — Development Kickoff Prompt

Paste this whole file as your first message to Claude Code (or hand it to whoever starts
the build). Keep `concept.md` in the same repo — it's the spec this prompt points to.

---

## Context

This is Phase 2 ("Development") of a university blockchain course project (IT440).
Phase 1 (design) is finished and written up: `concept.md` in this repo is the full
technical spec — participants, assets, four smart contracts, data model, consensus,
and the one scenario selected for implementation. Read it before writing any code.

The course explicitly allows implementing **only one scenario**: it does not require all
four contracts to be built out. The selected scenario is **Academic Project Registration
and Supervisor Approval** (concept.md §8).

## Your Task

Build a working, testable Hyperledger Fabric implementation of that one scenario, plus a
thin client application and a test suite, and produce the evidence (logs/output) needed
to finish the report's "Testing and Results" section and seed Phase 3 ("Evaluation"),
which is currently a placeholder.

## Required Skills / Knowledge Areas

- **Go** — chaincode is written with `contractapi` (`hyperledger/fabric-contract-api-go`)
- **Hyperledger Fabric fundamentals** — MSPs, organizations, channels, peers, ordering
  service, world state, endorsement policies
- **Fabric test-network operation** — Docker / docker-compose, `fabric-samples`
  test-network scripts, channel creation, chaincode packaging/approval/commit lifecycle
- **Fabric Gateway SDK** (Node.js `fabric-gateway` package) for the client application
- **Node.js + Express** for the REST API layer
- **Git / GitHub** — this repo is the "code / GitHub link" deliverable
- **SHA-256 hashing** — for the off-chain file-integrity check (`projectHash`)
- **Basic software testing** — writing and running the T1–T8 scenario tests and
  recording pass/fail evidence
- **Markdown** — for README and test-evidence documentation

## Repository Structure to Create

```
unilegacyledger/
├── concept.md                     # already exists — the spec
├── README.md                      # setup + run instructions
├── chaincode/
│   └── unilegacyledger/
│       ├── go.mod
│       ├── main.go
│       ├── project_contract.go    # RegisterProject, ApproveProject, GetProject
│       └── access_control.go      # shared identity/role checks
├── application/
│   ├── package.json
│   ├── gateway/                   # fabric-gateway connection setup
│   └── api/                       # Express REST endpoints
├── tests/
│   └── scenario_tests.*           # automates T1–T8 from concept.md §10
└── docs/
    └── test-results.md            # captured evidence (logs, timestamps, pass/fail)
```

## Step-by-Step Plan

1. **Environment** — clone `fabric-samples`, bring up `test-network` with two orgs
   representing two universities (e.g. Org1 = University A, Org2 = University B), create
   a channel (e.g. `unilegacychannel`).
2. **Chaincode skeleton** — Go module using `contractapi`; define a `Project` struct
   matching the minimal record in concept.md §8 (not the full §4.1 attribute list — just
   what the scenario needs); implement `RegisterProject`, `ApproveProject`, `GetProject`
   per the pseudocode in concept.md §8.
3. **Access control** — enforce that only the submitting student can register, and only
   the *assigned* supervisor (matched against `supervisorId`) can approve; reject
   everything else.
4. **Deploy** — package, install, approve (both orgs), and commit the chaincode on the
   test-network.
5. **Client application** — Node.js app using `fabric-gateway`; expose:
   - `POST /projects` → RegisterProject
   - `POST /projects/:id/approve` → ApproveProject
   - `GET /projects/:id` → GetProject
6. **Hash integrity check** — compute SHA-256 of a sample off-chain file and confirm it
   matches the `projectHash` stored on the ledger (T8).
7. **Automated tests** — implement T1–T8 from concept.md §10 against the deployed
   chaincode (via the Gateway client or `peer chaincode invoke/query`); capture
   pass/fail for each.
8. **Evidence capture** — save transaction logs, CLI/API output, and screenshots into
   `docs/test-results.md`. This evidence is what goes into the report's §8.3 and feeds
   the Phase 3 KPIs (e.g. transaction success rate, correct-rejection rate for
   unauthorized/duplicate/out-of-order transactions, hash-verification success rate).
9. **Package for submission** — push to GitHub with a clear top-level `README.md`
   (prerequisites, how to bring up the network, how to deploy chaincode, how to run the
   client and the tests).

## Everything That Must Be Accounted For (Deliverables Checklist)

- [ ] Chaincode implementing the one selected scenario, end-to-end
- [ ] Deployable and runnable on the Fabric test-network, with documented steps
- [ ] All 8 scenario test cases (T1–T8) executed, with recorded pass/fail results
- [ ] Execution evidence (logs/screenshots) saved for the report's §8.3 ("Testing and
      Results") — this section currently says results "should be added after deploying"
- [ ] Phase 3 filled in using real data: §9.1 Key Performance Indicators, §9.2
      Methodology and Results, §9.3 Limitations — these are currently empty placeholders
- [ ] GitHub repository with a working README (this satisfies "share the code
      implementation or the GitHub link")
- [ ] Final report submitted in both an editable format (LaTeX/Word/Overleaf link) and PDF

## Constraints

- Stay inside the one scenario — don't try to also build out Contribution, Credential, or
  Governance contracts unless the core scenario is done and there's time left.
- Never put full project files on-chain — only hashes and the metadata listed in
  concept.md §8.
- Status transitions must be explicit, auditable transactions — no silent overwrites of
  an already-approved record.
