package main

import (
	"fmt"

	"github.com/hyperledger/fabric-contract-api-go/v2/contractapi"
)

// CredentialContract issues and revokes credentials backed by endorsed contributions.
type CredentialContract struct{ contractapi.Contract }

type Credential struct {
	CredentialID   string `json:"credentialId"`
	ContributionID string `json:"contributionId"`
	StudentID      string `json:"studentId"`
	ProjectID      string `json:"projectId"`
	Version        int    `json:"version"`
	Skill          string `json:"skill"`
	Issuer         string `json:"issuer"`
	Revoked        bool   `json:"revoked"`
}

// IssueCredential lets the responsible university attest an endorsed, verified skill.
func (c *CredentialContract) IssueCredential(ctx txContext, id, contributionID, skill string) (*Credential, error) {
	a, e := university(ctx)
	if e != nil {
		return nil, e
	}
	v, e := new(ContributionContract).GetContribution(ctx, contributionID)
	if e != nil {
		return nil, e
	}
	if a.MSPID != v.UniversityID {
		return nil, fmt.Errorf("access denied: issuing university required")
	}
	if !v.Endorsed || v.Status != StatusApproved || !contains(v.VerifiedSkills, skill) {
		return nil, fmt.Errorf("invalid evidence for credential")
	}
	return save(ctx, "credential", id, &Credential{CredentialID: id, ContributionID: contributionID, StudentID: v.StudentID, ProjectID: v.ProjectID, Version: v.Version, Skill: skill, Issuer: a.MSPID}, true)
}

// VerifyCredential returns the recorded issuer, evidence references, and revocation status.
func (c *CredentialContract) VerifyCredential(ctx txContext, id string) (*Credential, error) {
	return requireRecord[Credential](ctx, "credential", id)
}

// RevokeCredential lets the original issuing university mark a credential revoked.
func (c *CredentialContract) RevokeCredential(ctx txContext, id string) (*Credential, error) {
	a, e := RequireRole(ctx, "university")
	if e != nil {
		return nil, e
	}
	v, e := c.VerifyCredential(ctx, id)
	if e != nil {
		return nil, e
	}
	if v.Issuer != a.MSPID {
		return nil, fmt.Errorf("access denied: original issuer required")
	}
	if v.Revoked {
		return nil, fmt.Errorf("invalid repeated revocation")
	}
	v.Revoked = true
	return save(ctx, "credential", id, v, false)
}
