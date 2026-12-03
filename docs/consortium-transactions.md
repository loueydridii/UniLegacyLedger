# Consortium transactions

Fabric Gateway uses the qualified transaction names below. Arguments are in order; skills are JSON arrays of nonempty strings. Project transactions retain their existing default contract.

| Transaction | Arguments |
|---|---|
| ContributionContract:RegisterContribution | contributionId, projectId, version, description, evidenceUrl, evidenceHash, claimedSkills, supervisorId |
| ContributionContract:EvaluateContribution | contributionId, decision (Approved or Rejected), verifiedSkills |
| ContributionContract:EndorseContribution | contributionId |
| ContributionContract:GetContribution | contributionId |
| CredentialContract:IssueCredential | credentialId, contributionId, skill |
| CredentialContract:VerifyCredential | credentialId |
| CredentialContract:RevokeCredential | credentialId |
| GovernanceContract:Propose | proposalId, kind, subject |
| GovernanceContract:Vote | proposalId, yes (true or false) |
| GovernanceContract:GetProposal | proposalId |
| GovernanceContract:GetMembers | no arguments |

An enrolled university representative has certificate role `university`. The demo starts with Org1MSP and Org2MSP. Proposal kinds are AddMember, RemoveMember, Policy, FundamentalPolicy and Upgrade. The subject is an MSP ID for membership decisions or the policy/upgrade text for other decisions. Routine policy requires a strict majority. Membership changes, fundamental policy and upgrades require at least two thirds, rounded up. This threshold is the implementation's demonstration agreement. Upgrade approval records a decision; deployment still follows Fabric's organization lifecycle. Concurrent membership changes invalidate outstanding proposals from the previous membership epoch.
