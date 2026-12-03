package main

import (
	"fmt"

	"github.com/hyperledger/fabric-contract-api-go/v2/contractapi"
)

const (
	RoleStudent                = "student"
	RoleSupervisor             = "supervisor"
	projectUniversityAdminRole = "universityAdmin"
)

// CallerIdentity captures the authenticated Fabric MSP identity and ECert attributes.
type CallerIdentity struct {
	MSPID  string
	UserID string
	Role   string
}

// GetCallerIdentity extracts the submitter's MSP ID, role, and userId from their X.509 certificate.
func GetCallerIdentity(ctx contractapi.TransactionContextInterface) (*CallerIdentity, error) {
	ci := ctx.GetClientIdentity()
	if ci == nil {
		return nil, fmt.Errorf("access denied: missing client identity")
	}

	mspID, err := ci.GetMSPID()
	if err != nil || mspID == "" {
		return nil, fmt.Errorf("access denied: unable to read caller MSP ID: %v", err)
	}

	role, found, err := ci.GetAttributeValue("role")
	if err != nil {
		return nil, fmt.Errorf("access denied: error reading 'role' attribute: %v", err)
	}
	if !found || role == "" {
		return nil, fmt.Errorf("access denied: caller certificate missing required 'role' attribute")
	}

	userID, found, err := ci.GetAttributeValue("userId")
	if err != nil {
		return nil, fmt.Errorf("access denied: error reading 'userId' attribute: %v", err)
	}
	if !found || userID == "" {
		cert, certErr := ci.GetX509Certificate()
		if certErr != nil || cert == nil || cert.Subject.CommonName == "" {
			return nil, fmt.Errorf("access denied: caller certificate missing 'userId' attribute and CommonName")
		}
		userID = cert.Subject.CommonName
	}

	return &CallerIdentity{
		MSPID:  mspID,
		UserID: userID,
		Role:   role,
	}, nil
}

// RequireRole verifies the caller holds the expected role attribute.
func RequireRole(ctx contractapi.TransactionContextInterface, expectedRole string) (*CallerIdentity, error) {
	caller, err := GetCallerIdentity(ctx)
	if err != nil {
		return nil, err
	}
	if caller.Role != expectedRole {
		return nil, fmt.Errorf("access denied: role '%s' required, caller '%s' has role '%s'", expectedRole, caller.UserID, caller.Role)
	}
	return caller, nil
}

func requireProjectOrigin(caller *CallerIdentity, project *Project) error {
	if origin := project.originMSP(); origin == "" || origin != caller.MSPID {
		return fmt.Errorf("access denied: caller MSP '%s' is not the origin of project '%s'", caller.MSPID, project.ProjectID)
	}
	return nil
}

// university requires a university representative belonging to the current consortium.
func university(ctx txContext) (*CallerIdentity, error) {
	a, e := RequireRole(ctx, "university")
	if e != nil {
		return nil, e
	}
	_, e = member(ctx, a.MSPID)
	return a, e
}
