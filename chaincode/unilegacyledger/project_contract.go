package main

import (
	"encoding/hex"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"github.com/hyperledger/fabric-contract-api-go/v2/contractapi"
)

const (
	StatusPending  = "Pending"
	StatusApproved = "Approved"
	StatusRejected = "Rejected"

	EventProjectRegistered = "ProjectRegistered"
	EventProjectReviewed   = "ProjectReviewed"
)

// ProjectContract implements the Project Management scenario (Registration & Approval).
type ProjectContract struct {
	contractapi.Contract
}

// Project represents the minimal on-chain record defined in concept.md §8.
type Project struct {
	ProjectID         string   `json:"projectId"`
	StudentID         string   `json:"studentId"`
	Title             string   `json:"title"`
	ProjectHash       string   `json:"projectHash"`
	ProjectURL        string   `json:"projectUrl"`
	SupervisorID      string   `json:"supervisorId"`
	UniversityID      string   `json:"universityId"`
	ApprovalStatus    string   `json:"approvalStatus"`
	RegisteredAt      string   `json:"registeredAt"`
	ApprovalTimestamp string   `json:"approvalTimestamp"`
	Version           int      `json:"version"`
	OriginMSP         string   `json:"originMsp,omitempty"`
	LinkedProjectIDs  []string `json:"linkedProjectIds,omitempty"`
	RetractedAt       string   `json:"retractedAt,omitempty"`
	RetractionReason  string   `json:"retractionReason,omitempty"`
}

// ProjectHistoryEntry represents a single historical ledger commit for a project key.
type ProjectHistoryEntry struct {
	TxID      string   `json:"txId"`
	Timestamp string   `json:"timestamp"`
	IsDelete  bool     `json:"isDelete"`
	Project   *Project `json:"project,omitempty"`
}

// RegisterProject registers a new academic project on the ledger with Pending status.
func (c *ProjectContract) RegisterProject(
	ctx contractapi.TransactionContextInterface,
	projectID string,
	studentID string,
	title string,
	projectHash string,
	projectURL string,
	supervisorID string,
	universityID string,
) (*Project, error) {
	caller, err := RequireRole(ctx, RoleStudent)
	if err != nil {
		return nil, err
	}

	if err := validateProjectInputs(projectID, studentID, title, projectHash, projectURL, supervisorID, universityID); err != nil {
		return nil, err
	}

	if caller.UserID != studentID {
		return nil, fmt.Errorf("access denied: caller '%s' cannot register project on behalf of student '%s'", caller.UserID, studentID)
	}
	if origin := legacyUniversityMSP(universityID); origin != "" && origin != caller.MSPID {
		return nil, fmt.Errorf("access denied: caller MSP '%s' cannot register for university '%s'", caller.MSPID, universityID)
	}

	existing, err := ctx.GetStub().GetState(projectID)
	if err != nil {
		return nil, err
	}
	if len(existing) != 0 {
		return nil, fmt.Errorf("project '%s' already exists", projectID)
	}

	registeredAt, err := getTxTimestampISO(ctx)
	if err != nil {
		return nil, err
	}

	project := &Project{
		ProjectID:         projectID,
		StudentID:         studentID,
		Title:             title,
		ProjectHash:       strings.ToLower(projectHash),
		ProjectURL:        projectURL,
		SupervisorID:      supervisorID,
		UniversityID:      universityID,
		ApprovalStatus:    StatusPending,
		RegisteredAt:      registeredAt,
		ApprovalTimestamp: "",
		Version:           1,
		OriginMSP:         caller.MSPID,
	}

	if err := writeProject(ctx.GetStub(), projectID, project); err != nil {
		return nil, fmt.Errorf("failed to write project to world state: %w", err)
	}

	if err := emitJSONEvent(ctx, EventProjectRegistered, project); err != nil {
		return nil, err
	}

	return project, nil
}

// ApproveProject allows the assigned supervisor to approve or reject a Pending project.
func (c *ProjectContract) ApproveProject(
	ctx contractapi.TransactionContextInterface,
	projectID string,
	decision string,
) (*Project, error) {
	caller, err := RequireRole(ctx, RoleSupervisor)
	if err != nil {
		return nil, err
	}

	if projectID == "" {
		return nil, fmt.Errorf("projectId is required")
	}
	if decision != StatusApproved && decision != StatusRejected {
		return nil, fmt.Errorf("invalid decision '%s': must be '%s' or '%s'", decision, StatusApproved, StatusRejected)
	}

	project, err := c.GetProject(ctx, projectID)
	if err != nil {
		return nil, err
	}

	if project.SupervisorID != caller.UserID {
		return nil, fmt.Errorf("access denied: supervisor '%s' is not assigned to project '%s' (assigned: '%s')", caller.UserID, projectID, project.SupervisorID)
	}
	if project.originMSP() != "" {
		if err := requireProjectOrigin(caller, project); err != nil {
			return nil, err
		}
	}
	if err := project.requireActive(); err != nil {
		return nil, err
	}

	if project.ApprovalStatus != StatusPending {
		return nil, fmt.Errorf("project '%s' cannot be reviewed: current status is '%s', expected '%s'", projectID, project.ApprovalStatus, StatusPending)
	}

	approvalTimestamp, err := getTxTimestampISO(ctx)
	if err != nil {
		return nil, err
	}

	project.ApprovalStatus = decision
	project.ApprovalTimestamp = approvalTimestamp

	if err := writeProject(ctx.GetStub(), projectID, project); err != nil {
		return nil, fmt.Errorf("failed to update project in world state: %w", err)
	}

	if err := emitJSONEvent(ctx, EventProjectReviewed, project); err != nil {
		return nil, err
	}

	return project, nil
}

// GetProject retrieves a project record by its projectId.
func (c *ProjectContract) GetProject(ctx contractapi.TransactionContextInterface, projectID string) (*Project, error) {
	if projectID == "" {
		return nil, fmt.Errorf("projectId is required")
	}

	data, err := ctx.GetStub().GetState(projectID)
	if err != nil {
		return nil, fmt.Errorf("failed to read world state for project '%s': %w", projectID, err)
	}
	project, err := decodeProjectAtKey(projectID, data)
	if err != nil {
		return nil, fmt.Errorf("failed to unmarshal project '%s': %w", projectID, err)
	}
	if project == nil {
		return nil, fmt.Errorf("project '%s' does not exist", projectID)
	}
	return project, nil
}

// ProjectExists returns true if a project with the given projectId is stored in world state.
func (c *ProjectContract) ProjectExists(ctx contractapi.TransactionContextInterface, projectID string) (bool, error) {
	if projectID == "" {
		return false, fmt.Errorf("projectId is required")
	}
	data, err := ctx.GetStub().GetState(projectID)
	if err != nil {
		return false, fmt.Errorf("failed to check project existence for '%s': %w", projectID, err)
	}
	project, err := decodeProjectAtKey(projectID, data)
	return project != nil, err
}

// GetProjectHistory returns the immutable ledger modification history for a projectId.
func (c *ProjectContract) GetProjectHistory(ctx contractapi.TransactionContextInterface, projectID string) ([]*ProjectHistoryEntry, error) {
	if projectID == "" {
		return nil, fmt.Errorf("projectId is required")
	}

	iter, err := ctx.GetStub().GetHistoryForKey(projectID)
	if err != nil {
		return nil, fmt.Errorf("failed to query history for project '%s': %w", projectID, err)
	}
	defer iter.Close()

	var history []*ProjectHistoryEntry
	for iter.HasNext() {
		mod, err := iter.Next()
		if err != nil {
			return nil, fmt.Errorf("failed iterating history for project '%s': %w", projectID, err)
		}

		entry := &ProjectHistoryEntry{
			TxID:      mod.TxId,
			Timestamp: time.Unix(mod.Timestamp.Seconds, int64(mod.Timestamp.Nanos)).UTC().Format(time.RFC3339),
			IsDelete:  mod.IsDelete,
		}
		if len(mod.Value) > 0 {
			var proj Project
			if err := json.Unmarshal(mod.Value, &proj); err != nil {
				return nil, fmt.Errorf("failed unmarshaling history record: %w", err)
			}
			proj.normalizeVersion()
			entry.Project = &proj
		}
		history = append(history, entry)
	}
	return history, nil
}

// GetAllProjects lists all projects stored on the ledger.
func (c *ProjectContract) GetAllProjects(ctx contractapi.TransactionContextInterface) ([]*Project, error) {
	iter, err := ctx.GetStub().GetStateByRange("", "")
	if err != nil {
		return nil, fmt.Errorf("failed to list projects: %w", err)
	}
	defer iter.Close()

	projects := []*Project{}
	for iter.HasNext() {
		kv, err := iter.Next()
		if err != nil {
			return nil, fmt.Errorf("failed iterating projects: %w", err)
		}
		project, err := decodeProjectAtKey(kv.Key, kv.Value)
		if err != nil {
			return nil, fmt.Errorf("failed unmarshaling project '%s': %w", kv.Key, err)
		}
		if project != nil {
			projects = append(projects, project)
		}
	}
	return projects, nil
}

func validateProjectInputs(projectID, studentID, title, projectHash, projectURL, supervisorID, universityID string) error {
	required := []struct{ field, value string }{
		{"projectId", projectID},
		{"studentId", studentID},
		{"title", title},
		{"projectHash", projectHash},
		{"projectUrl", projectURL},
		{"supervisorId", supervisorID},
		{"universityId", universityID},
	}
	for _, input := range required {
		if strings.TrimSpace(input.value) == "" {
			return fmt.Errorf("missing required field '%s'", input.field)
		}
	}
	if len(projectHash) != 64 {
		return fmt.Errorf("invalid projectHash length (%d): expected 64-character SHA-256 hex digest", len(projectHash))
	}
	if _, err := hex.DecodeString(projectHash); err != nil {
		return fmt.Errorf("invalid projectHash: must be valid hexadecimal SHA-256 digest")
	}
	return nil
}

func getTxTimestampISO(ctx contractapi.TransactionContextInterface) (string, error) {
	ts, err := ctx.GetStub().GetTxTimestamp()
	if err != nil {
		return "", fmt.Errorf("failed to get transaction timestamp: %w", err)
	}
	if ts == nil {
		return "", fmt.Errorf("transaction timestamp is nil")
	}
	return time.Unix(ts.Seconds, int64(ts.Nanos)).UTC().Format(time.RFC3339), nil
}

func emitJSONEvent(ctx contractapi.TransactionContextInterface, eventName string, payload any) error {
	raw, err := json.Marshal(payload)
	if err != nil {
		return fmt.Errorf("failed to marshal event '%s': %w", eventName, err)
	}
	if err := ctx.GetStub().SetEvent(eventName, raw); err != nil {
		return fmt.Errorf("failed to emit event '%s': %w", eventName, err)
	}
	return nil
}
