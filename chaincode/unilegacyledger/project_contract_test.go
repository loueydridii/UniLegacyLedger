package main

import (
	"crypto/sha256"
	"crypto/x509"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/hyperledger/fabric-chaincode-go/v2/pkg/cid"
	"github.com/hyperledger/fabric-chaincode-go/v2/shim"
	"github.com/hyperledger/fabric-contract-api-go/v2/contractapi"
	"google.golang.org/protobuf/types/known/timestamppb"
)

type mockClientIdentity struct {
	cid.ClientIdentity
	mspID string
	attrs map[string]string
}

func (m *mockClientIdentity) GetID() (string, error) {
	return "x509::" + m.attrs["userId"], nil
}

func (m *mockClientIdentity) GetMSPID() (string, error) {
	return m.mspID, nil
}

func (m *mockClientIdentity) GetAttributeValue(attrName string) (string, bool, error) {
	v, ok := m.attrs[attrName]
	return v, ok, nil
}

func (m *mockClientIdentity) GetX509Certificate() (*x509.Certificate, error) {
	return nil, nil
}

type mockStub struct {
	shim.ChaincodeStubInterface
	state map[string][]byte
	txTS  *timestamppb.Timestamp
}

func newMockStub() *mockStub {
	return &mockStub{
		state: make(map[string][]byte),
		txTS:  timestamppb.New(time.Date(2026, 12, 2, 12, 0, 0, 0, time.UTC)),
	}
}

func (s *mockStub) GetState(key string) ([]byte, error) {
	return s.state[key], nil
}

func (s *mockStub) PutState(key string, value []byte) error {
	cp := make([]byte, len(value))
	copy(cp, value)
	s.state[key] = cp
	return nil
}

func (s *mockStub) GetTxTimestamp() (*timestamppb.Timestamp, error) {
	return s.txTS, nil
}

type mockTxContext struct {
	contractapi.TransactionContext
	stub *mockStub
	ci   cid.ClientIdentity
}

func (m *mockTxContext) GetStub() shim.ChaincodeStubInterface {
	return m.stub
}

func (m *mockTxContext) GetClientIdentity() cid.ClientIdentity {
	return m.ci
}

func sampleSHA256(content string) string {
	sum := sha256.Sum256([]byte(content))
	return hex.EncodeToString(sum[:])
}

func TestProjectLifecycleScenarios(t *testing.T) {
	contract := new(ProjectContract)
	stub := newMockStub()

	studentCtx := &mockTxContext{
		stub: stub,
		ci: &mockClientIdentity{
			mspID: "Org1MSP",
			attrs: map[string]string{"role": "student", "userId": "student1"},
		},
	}
	assignedSupCtx := &mockTxContext{
		stub: stub,
		ci: &mockClientIdentity{
			mspID: "Org1MSP",
			attrs: map[string]string{"role": "supervisor", "userId": "sup1"},
		},
	}
	otherSupCtx := &mockTxContext{
		stub: stub,
		ci: &mockClientIdentity{
			mspID: "Org2MSP",
			attrs: map[string]string{"role": "supervisor", "userId": "sup2"},
		},
	}
	unauthorizedCtx := &mockTxContext{
		stub: stub,
		ci: &mockClientIdentity{
			mspID: "Org1MSP",
			attrs: map[string]string{"role": "researcher", "userId": "researcher1"},
		},
	}

	validHash := sampleSHA256("UniLegacyLedger project report v1")

	// T1: Register project with valid student identity
	proj, err := contract.RegisterProject(
		studentCtx,
		"PROJ-2026-001",
		"student1",
		"Consortium Knowledge Preservation",
		validHash,
		"https://repo.univ-a.tn/projects/PROJ-2026-001.pdf",
		"sup1",
		"UniversityA",
	)
	if err != nil {
		t.Fatalf("T1 failed: unexpected error: %v", err)
	}
	if proj.ApprovalStatus != StatusPending {
		t.Fatalf("T1 failed: expected status %s, got %s", StatusPending, proj.ApprovalStatus)
	}
	if proj.ApprovalTimestamp != "" {
		t.Fatalf("T1 failed: expected empty approvalTimestamp, got %s", proj.ApprovalTimestamp)
	}

	// T2: Register an existing projectId -> rejected
	_, err = contract.RegisterProject(
		studentCtx,
		"PROJ-2026-001",
		"student1",
		"Duplicate Project",
		validHash,
		"https://repo.univ-a.tn/projects/PROJ-2026-001.pdf",
		"sup1",
		"UniversityA",
	)
	if err == nil || !strings.Contains(err.Error(), "already exists") {
		t.Fatalf("T2 failed: expected duplicate error, got %v", err)
	}

	// T3: Register using an unauthorized identity -> access denied
	_, err = contract.RegisterProject(
		unauthorizedCtx,
		"PROJ-2026-002",
		"researcher1",
		"Unauthorized Project",
		validHash,
		"https://repo.univ-a.tn/projects/PROJ-2026-002.pdf",
		"sup1",
		"UniversityA",
	)
	if err == nil || !strings.Contains(err.Error(), "access denied") {
		t.Fatalf("T3 failed: expected access denied error, got %v", err)
	}

	// T5: Approve using a different supervisor -> rejected
	_, err = contract.ApproveProject(otherSupCtx, "PROJ-2026-001", StatusApproved)
	if err == nil || !strings.Contains(err.Error(), "not assigned") {
		t.Fatalf("T5 failed: expected unassigned supervisor error, got %v", err)
	}

	// T4: Approve by assigned supervisor -> status updated
	stub.txTS = timestamppb.New(time.Date(2026, 12, 2, 13, 0, 0, 0, time.UTC))
	approved, err := contract.ApproveProject(assignedSupCtx, "PROJ-2026-001", StatusApproved)
	if err != nil {
		t.Fatalf("T4 failed: unexpected error: %v", err)
	}
	if approved.ApprovalStatus != StatusApproved || approved.ApprovalTimestamp == "" {
		t.Fatalf("T4 failed: unexpected approved project state: %+v", approved)
	}

	// T6: Approve a project that is not Pending -> rejected
	_, err = contract.ApproveProject(assignedSupCtx, "PROJ-2026-001", StatusRejected)
	if err == nil || !strings.Contains(err.Error(), "expected 'Pending'") {
		t.Fatalf("T6 failed: expected non-pending error, got %v", err)
	}

	// T7: Retrieve existing project -> correct metadata returned
	fetched, err := contract.GetProject(unauthorizedCtx, "PROJ-2026-001")
	if err != nil {
		t.Fatalf("T7 failed: unexpected error: %v", err)
	}
	rawFetched, _ := json.Marshal(fetched)
	if fetched.ProjectHash != validHash || fetched.ApprovalStatus != StatusApproved {
		t.Fatalf("T7 failed: unexpected metadata: %s", string(rawFetched))
	}

	// Extra: Student spoofing another studentId -> rejected
	_, err = contract.RegisterProject(
		studentCtx,
		"PROJ-2026-003",
		"student2",
		"Spoofed Student",
		validHash,
		"https://repo.univ-a.tn/projects/PROJ-2026-003.pdf",
		"sup1",
		"UniversityA",
	)
	if err == nil || !strings.Contains(err.Error(), "cannot register project on behalf of") {
		t.Fatalf("expected student spoofing rejection, got %v", err)
	}

	// Extra: Invalid hash format -> rejected
	_, err = contract.RegisterProject(
		studentCtx,
		"PROJ-2026-004",
		"student1",
		"Bad Hash",
		"not-a-sha256",
		"https://repo.univ-a.tn/projects/PROJ-2026-004.pdf",
		"sup1",
		"UniversityA",
	)
	if err == nil || !strings.Contains(fmt.Sprint(err), "invalid projectHash") {
		t.Fatalf("expected invalid projectHash error, got %v", err)
	}
}
