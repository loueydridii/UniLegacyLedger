# API transaction contract

The existing API accepts `x-actor-id` to select a configured Fabric identity. Mutations return `txId`, `blockNumber` as a string, and `durationMs`; queries return `durationMs`. Errors have an `error` string.

## Existing project endpoints

| Method and path | Request | Response |
| --- | --- | --- |
| POST /projects | `projectId`, `studentId`, `title`, `supervisorId`, `universityId`, and one of multipart `file`, `filePath`, `fileContent`, or `projectHash` plus `projectUrl` | 201 with `project` and transaction metadata |
| POST /projects/:id/approve | `decision` | `project` and transaction metadata |
| GET /projects | | `projects`, `durationMs` |
| GET /projects/:id | | `project`, `durationMs` |
| GET /projects/:id/history | | `projectId`, `history`, `durationMs` |
| POST /projects/:id/verify | multipart `file`, `filePath`, or `fileContent` | `projectId`, `approvalStatus`, `matches`, `computedHash`, `onChainHash`, `durationMs` |

For a supplied file, the API computes the hash and stores the bytes under a content-addressed `offchain://` reference. A supplied hash or URL must match the stored artifact. Existing ledger references remain valid.

## Project versions and provenance

| Method and path | JSON body | Response field | Fabric transaction |
| --- | --- | --- | --- |
| POST /projects/:id/revisions | `title` and an artifact in the same forms as registration | `project` | ReviseProject |
| GET /projects/:id/versions/:version | | `project` | GetProjectVersion |
| POST /projects/:id/versions/:version/verify | `file`, `filePath`, or `fileContent` | verification fields as above, plus `version` | GetProjectVersion |
| POST /projects/:id/link-consents | `targetProjectId` | `result` | ConsentProjectLink |
| POST /projects/:id/links | `targetProjectId` | `project` | LinkProjects |
| POST /projects/:id/retract | `reason` | `project` | RetractProject |

Consent is submitted by the target administrator for the source `:id` and target `targetProjectId`. Link and retract use the source administrator. Configure `x-actor-id` as `universityAdmin1` or `universityAdmin2` as appropriate.

## Contributions, credentials and governance

| Method and path | JSON body | Response field |
| --- | --- | --- |
| POST /contributions | `contributionId`, `projectId`, `version`, `description`, `evidenceUrl`, `evidenceHash`, `claimedSkills` array, `supervisorId` | `contribution` |
| POST /contributions/:id/evaluate | `decision`, `verifiedSkills` array | `contribution` |
| POST /contributions/:id/endorse | | `contribution` |
| GET /contributions/:id | | `contribution` |
| POST /credentials | `credentialId`, `contributionId`, `skill` | `credential` |
| GET /credentials/:id/verify | | `credential` |
| POST /credentials/:id/revoke | | `credential` |
| POST /governance/proposals | `proposalId`, `kind`, `subject` | `proposal` |
| POST /governance/proposals/:id/votes | `yes` boolean | `proposal` |
| GET /governance/proposals/:id | | `proposal` |
| GET /governance/members | | `members` |

Mutations return the named response field and transaction metadata. Queries return the named field and `durationMs`. Skills arrays are JSON-encoded for Fabric. The `university1` and `university2` actors have the university role. Transaction semantics and permission rules are in [project-transactions.md](project-transactions.md) and [consortium-transactions.md](consortium-transactions.md).
