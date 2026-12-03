package main

import (
	"encoding/json"
	"fmt"
	"strconv"
	"strings"

	"github.com/hyperledger/fabric-chaincode-go/v2/shim"
	"github.com/hyperledger/fabric-contract-api-go/v2/contractapi"
)

func (p *Project) normalizeVersion() {
	if p.Version == 0 {
		p.Version = 1
	}
}

func legacyUniversityMSP(universityID string) string {
	switch universityID {
	case "UniversityA":
		return "Org1MSP"
	case "UniversityB":
		return "Org2MSP"
	default:
		return ""
	}
}

func (p *Project) originMSP() string {
	if p.OriginMSP != "" {
		return p.OriginMSP
	}
	return legacyUniversityMSP(p.UniversityID)
}

func (p *Project) requireActive() error {
	if p.RetractedAt != "" {
		return fmt.Errorf("project '%s' has been retracted", p.ProjectID)
	}
	return nil
}

// Only project heads use their project ID as a plain state key. Check the
// registration fields as well so legacy rows need no backfill or type marker.
func decodeProjectAtKey(key string, data []byte) (*Project, error) {
	var record struct {
		ID           string `json:"projectId"`
		RegisteredAt string `json:"registeredAt"`
		Hash         string `json:"projectHash"`
	}
	if len(data) == 0 || key == "" || key[0] == 0 {
		return nil, nil
	}
	if err := json.Unmarshal(data, &record); err != nil {
		return nil, nil
	}
	if record.ID != key || record.RegisteredAt == "" || record.Hash == "" {
		return nil, nil
	}
	var project Project
	if err := json.Unmarshal(data, &project); err != nil {
		return nil, err
	}
	project.normalizeVersion()
	return &project, nil
}

func writeProject(stub shim.ChaincodeStubInterface, key string, project *Project) error {
	value, err := json.Marshal(project)
	if err != nil {
		return err
	}
	return stub.PutState(key, value)
}

func projectVersionKey(id string, version int) (string, error) {
	return shim.CreateCompositeKey("projectVersion", []string{id, strconv.Itoa(version)})
}

// ReviseProject saves the previous version and opens a new review for the author.
func (c *ProjectContract) ReviseProject(ctx contractapi.TransactionContextInterface, projectID, title, projectHash, projectURL string) (*Project, error) {
	caller, err := RequireRole(ctx, RoleStudent)
	if err != nil {
		return nil, err
	}
	project, err := c.GetProject(ctx, projectID)
	if err != nil {
		return nil, err
	}
	if err := requireProjectOrigin(caller, project); err != nil {
		return nil, err
	}
	if caller.UserID != project.StudentID {
		return nil, fmt.Errorf("access denied: only the author can revise project '%s'", projectID)
	}
	if err := project.requireActive(); err != nil {
		return nil, err
	}
	if err := validateProjectInputs(projectID, project.StudentID, title, projectHash, projectURL, project.SupervisorID, project.UniversityID); err != nil {
		return nil, err
	}

	key, err := projectVersionKey(projectID, project.Version)
	if err != nil {
		return nil, err
	}
	stub := ctx.GetStub()
	if err := writeProject(stub, key, project); err != nil {
		return nil, fmt.Errorf("archive project '%s' version %d: %w", projectID, project.Version, err)
	}
	project.Version++
	project.Title = title
	project.ProjectHash = strings.ToLower(projectHash)
	project.ProjectURL = projectURL
	project.ApprovalStatus = StatusPending
	project.ApprovalTimestamp = ""
	if err := writeProject(stub, projectID, project); err != nil {
		return nil, fmt.Errorf("save project '%s' revision: %w", projectID, err)
	}
	return project, nil
}

// GetProjectVersion returns the requested version, including the current head.
func (c *ProjectContract) GetProjectVersion(ctx contractapi.TransactionContextInterface, projectID string, version int) (*Project, error) {
	if version < 1 {
		return nil, fmt.Errorf("project version must be positive")
	}
	project, err := c.GetProject(ctx, projectID)
	if err != nil {
		return nil, err
	}
	if project.Version == version {
		return project, nil
	}
	key, err := projectVersionKey(projectID, version)
	if err != nil {
		return nil, err
	}
	data, err := ctx.GetStub().GetState(key)
	if err != nil {
		return nil, err
	}
	if len(data) == 0 {
		return nil, fmt.Errorf("project '%s' version %d does not exist", projectID, version)
	}
	var archived Project
	if err := json.Unmarshal(data, &archived); err != nil {
		return nil, err
	}
	return &archived, nil
}
