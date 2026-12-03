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

## Project Management evidence

- P1–P3 passed in the focused Go suite. The existing lifecycle and certificate tests passed in the same run.
- T8 passed in the off-chain storage test using matching and tampered bytes.
