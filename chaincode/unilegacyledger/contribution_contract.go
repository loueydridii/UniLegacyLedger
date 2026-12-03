package main

import (
	"encoding/hex"
	"fmt"
	"strings"

	"github.com/hyperledger/fabric-contract-api-go/v2/contractapi"
)

// ContributionContract manages student evidence, supervisor review, and university endorsement.
type ContributionContract struct{ contractapi.Contract }

type Contribution struct {
	ContributionID string   `json:"contributionId"`
	ProjectID      string   `json:"projectId"`
	Version        int      `json:"version"`
	StudentID      string   `json:"studentId"`
	UniversityID   string   `json:"universityId"`
	Description    string   `json:"description"`
	EvidenceURL    string   `json:"evidenceUrl"`
	EvidenceHash   string   `json:"evidenceHash"`
	ClaimedSkills  []string `json:"claimedSkills"`
	SupervisorID   string   `json:"supervisorId"`
	Status         string   `json:"status"`
	VerifiedSkills []string `json:"verifiedSkills"`
	Endorsed       bool     `json:"endorsed"`
}

// RegisterContribution records a student's evidence against an approved project version.
func (c *ContributionContract) RegisterContribution(ctx txContext, id, projectID string, version int, description, url, digest, claimed, supervisor string) (*Contribution, error) {
	caller, err := RequireRole(ctx, RoleStudent)
	if err != nil {
		return nil, err
	}
	if _, err = member(ctx, caller.MSPID); err != nil {
		return nil, err
	}
	pc := new(ProjectContract)
	head, err := pc.GetProject(ctx, projectID)
	if err != nil {
		return nil, err
	}
	p, err := pc.GetProjectVersion(ctx, projectID, version)
	if err != nil {
		return nil, err
	}
	if head.RetractedAt != "" || p.ApprovalStatus != StatusApproved {
		return nil, fmt.Errorf("invalid project: active, approved version required")
	}
	h, err := hex.DecodeString(digest)
	if err != nil || len(h) != 32 || strings.TrimSpace(description) == "" || strings.TrimSpace(url) == "" || strings.TrimSpace(supervisor) == "" {
		return nil, fmt.Errorf("invalid contribution evidence or supervisor")
	}
	claimedSkills, err := skills(claimed)
	if err != nil {
		return nil, err
	}
	return save(ctx, "contribution", id, &Contribution{ContributionID: id, ProjectID: projectID, Version: version, StudentID: caller.UserID, UniversityID: caller.MSPID, Description: description, EvidenceURL: url, EvidenceHash: strings.ToLower(digest), ClaimedSkills: claimedSkills, SupervisorID: supervisor, Status: StatusPending, VerifiedSkills: []string{}}, true)
}

// GetContribution retrieves a contribution and its review and endorsement state.
func (c *ContributionContract) GetContribution(ctx txContext, id string) (*Contribution, error) {
	return requireRecord[Contribution](ctx, "contribution", id)
}

// EvaluateContribution lets the assigned supervisor review evidence in their university.
func (c *ContributionContract) EvaluateContribution(ctx txContext, id, decision, verified string) (*Contribution, error) {
	caller, err := RequireRole(ctx, RoleSupervisor)
	if err != nil {
		return nil, err
	}
	v, err := c.GetContribution(ctx, id)
	if err != nil {
		return nil, err
	}
	if caller.MSPID != v.UniversityID || caller.UserID != v.SupervisorID {
		return nil, fmt.Errorf("access denied: assigned supervisor required")
	}
	if _, err = member(ctx, caller.MSPID); err != nil {
		return nil, err
	}
	if v.Status != StatusPending || (decision != StatusApproved && decision != StatusRejected) {
		return nil, fmt.Errorf("invalid review transition")
	}
	checked, err := skills(verified)
	if err != nil {
		return nil, err
	}
	if decision == StatusRejected && len(checked) > 0 {
		return nil, fmt.Errorf("invalid skills on rejected contribution")
	}
	for _, s := range checked {
		if !contains(v.ClaimedSkills, s) {
			return nil, fmt.Errorf("invalid unclaimed skill")
		}
	}
	v.Status = decision
	v.VerifiedSkills = checked
	return save(ctx, "contribution", id, v, false)
}

// EndorseContribution lets the responsible university endorse approved evidence.
func (c *ContributionContract) EndorseContribution(ctx txContext, id string) (*Contribution, error) {
	a, e := university(ctx)
	if e != nil {
		return nil, e
	}
	v, e := c.GetContribution(ctx, id)
	if e != nil {
		return nil, e
	}
	if a.MSPID != v.UniversityID {
		return nil, fmt.Errorf("access denied: responsible university required")
	}
	if v.Status != StatusApproved || v.Endorsed {
		return nil, fmt.Errorf("invalid endorsement transition")
	}
	v.Endorsed = true
	return save(ctx, "contribution", id, v, false)
}
