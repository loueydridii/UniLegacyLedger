# Project Management transactions

Go signatures omit the first argument, `ctx contractapi.TransactionContextInterface`.

| Transaction | Arguments | Return |
|---|---|---|
| `ReviseProject` | `projectID, title, projectHash, projectURL string` | `(*Project, error)` |
| `GetProjectVersion` | `projectID string, version int` | `(*Project, error)` |
| `ConsentProjectLink` | `sourceProjectID, targetProjectID string` | `error` |
| `LinkProjects` | `sourceProjectID, targetProjectID string` | `(*Project, error)` |
| `RetractProject` | `projectID, reason string` | `(*Project, error)` |

Registration and review retain their existing positional signatures. `ApproveProject` reviews the current head. `Project.Version` is an `int` serialized as `version`. Registration starts at 1 and legacy rows read as version 1. The originating student can revise an active project, retaining its student, supervisor, university, and original registration time. Revision archives the prior version and sets the new head to `Pending` with an empty approval timestamp. Submit the integer version as a decimal string through Fabric Gateway. Query the head with `GetProject` and an exact version with `GetProjectVersion`. Consumers requiring an active project should also check the head's `retractedAt`.

The project administrator certificate role is `universityAdmin`, as enrolled by the network setup. Authority is scoped to the project origin MSP. Legacy records resolve `UniversityA` to `Org1MSP` and `UniversityB` to `Org2MSP`. Original registrations for other university IDs remain readable and retain legacy review behavior. The new mutation transactions require a resolvable origin.

Links point from source to target and appear in the source's `linkedProjectIds`. The source administrator creates the link. If the MSPs differ, the target administrator must first grant consent for that exact direction and pair, and the link transaction consumes it. Both projects must be active. An administrator can retract an active project in their own MSP with a nonblank reason. Retraction records `retractedAt` and `retractionReason`, keeps the record readable, and blocks further review, revision, and new links. Existing links and historical versions remain readable.
