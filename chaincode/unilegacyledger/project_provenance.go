package main

import (
	"fmt"
	"slices"
	"strings"

	"github.com/hyperledger/fabric-chaincode-go/v2/shim"
	"github.com/hyperledger/fabric-contract-api-go/v2/contractapi"
)

func (c *ProjectContract) activeLinkProjects(ctx contractapi.TransactionContextInterface, sourceID, targetID string) (*Project, *Project, error) {
	if sourceID == targetID {
		return nil, nil, fmt.Errorf("cannot link a project to itself")
	}
	source, err := c.GetProject(ctx, sourceID)
	if err != nil {
		return nil, nil, err
	}
	target, err := c.GetProject(ctx, targetID)
	if err != nil {
		return nil, nil, err
	}
	for _, project := range []*Project{source, target} {
		if err := project.requireActive(); err != nil {
			return nil, nil, err
		}
		if project.originMSP() == "" {
			return nil, nil, fmt.Errorf("unknown origin MSP for project '%s'", project.ProjectID)
		}
	}
	if slices.Contains(source.LinkedProjectIDs, targetID) {
		return nil, nil, fmt.Errorf("project '%s' already links to '%s'", sourceID, targetID)
	}
	return source, target, nil
}

// ConsentProjectLink authorizes one incoming link from a different university.
func (c *ProjectContract) ConsentProjectLink(ctx contractapi.TransactionContextInterface, sourceProjectID, targetProjectID string) error {
	caller, err := RequireRole(ctx, projectUniversityAdminRole)
	if err != nil {
		return err
	}
	source, target, err := c.activeLinkProjects(ctx, sourceProjectID, targetProjectID)
	if err != nil {
		return err
	}
	if err := requireProjectOrigin(caller, target); err != nil {
		return err
	}
	if source.originMSP() == target.originMSP() {
		return fmt.Errorf("consent is only needed for a cross-university link")
	}
	key, err := shim.CreateCompositeKey("projectLinkConsent", []string{sourceProjectID, targetProjectID})
	if err != nil {
		return err
	}
	return ctx.GetStub().PutState(key, []byte(caller.MSPID))
}

// LinkProjects records a directional reference authorized by both origins.
func (c *ProjectContract) LinkProjects(ctx contractapi.TransactionContextInterface, sourceProjectID, targetProjectID string) (*Project, error) {
	caller, err := RequireRole(ctx, projectUniversityAdminRole)
	if err != nil {
		return nil, err
	}
	source, target, err := c.activeLinkProjects(ctx, sourceProjectID, targetProjectID)
	if err != nil {
		return nil, err
	}
	if err := requireProjectOrigin(caller, source); err != nil {
		return nil, err
	}
	stub := ctx.GetStub()
	if source.originMSP() != target.originMSP() {
		key, err := shim.CreateCompositeKey("projectLinkConsent", []string{sourceProjectID, targetProjectID})
		if err != nil {
			return nil, err
		}
		consent, err := stub.GetState(key)
		if err != nil {
			return nil, err
		}
		if string(consent) != target.originMSP() {
			return nil, fmt.Errorf("cross-university link requires consent from target MSP '%s'", target.originMSP())
		}
		if err := stub.DelState(key); err != nil {
			return nil, err
		}
	}
	source.LinkedProjectIDs = append(source.LinkedProjectIDs, targetProjectID)
	if err := writeProject(stub, sourceProjectID, source); err != nil {
		return nil, err
	}
	return source, nil
}

// RetractProject records the origin's decision while preserving the project and its history.
func (c *ProjectContract) RetractProject(ctx contractapi.TransactionContextInterface, projectID, reason string) (*Project, error) {
	caller, err := RequireRole(ctx, projectUniversityAdminRole)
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
	if err := project.requireActive(); err != nil {
		return nil, err
	}
	reason = strings.TrimSpace(reason)
	if reason == "" {
		return nil, fmt.Errorf("retraction reason is required")
	}
	project.RetractedAt, err = getTxTimestampISO(ctx)
	if err != nil {
		return nil, err
	}
	project.RetractionReason = reason
	if err := writeProject(ctx.GetStub(), projectID, project); err != nil {
		return nil, err
	}
	return project, nil
}
