package main

import (
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"math/big"
	"strings"
	"testing"
	"time"

	"github.com/hyperledger/fabric-chaincode-go/v2/pkg/cid"
	"github.com/hyperledger/fabric-chaincode-go/v2/shim"
	"github.com/hyperledger/fabric-contract-api-go/v2/contractapi"
	"github.com/hyperledger/fabric-protos-go-apiv2/ledger/queryresult"
	"google.golang.org/protobuf/types/known/timestamppb"
)

type mockClientIdentity struct {
	cid.ClientIdentity
	mspID string
	attrs map[string]string
	cert  *x509.Certificate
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
	return m.cert, nil
}

type recordedEvent struct {
	Name    string
	Payload []byte
}

type mockStateIterator struct {
	items []*queryresult.KV
	index int
}

func (it *mockStateIterator) HasNext() bool {
	return it.index < len(it.items)
}

func (it *mockStateIterator) Next() (*queryresult.KV, error) {
	item := it.items[it.index]
	it.index++
	return item, nil
}

func (it *mockStateIterator) Close() error {
	return nil
}

type mockHistoryIterator struct {
	items []*queryresult.KeyModification
	index int
}

func (it *mockHistoryIterator) HasNext() bool {
	return it.index < len(it.items)
}

func (it *mockHistoryIterator) Next() (*queryresult.KeyModification, error) {
	item := it.items[it.index]
	it.index++
	return item, nil
}

func (it *mockHistoryIterator) Close() error {
	return nil
}

type mockStub struct {
	shim.ChaincodeStubInterface
	state   map[string][]byte
	history map[string][]*queryresult.KeyModification
	events  []recordedEvent
	txTS    *timestamppb.Timestamp
	txSeq   int
}

func newMockStub() *mockStub {
	return &mockStub{
		state:   make(map[string][]byte),
		history: make(map[string][]*queryresult.KeyModification),
		txTS:    timestamppb.New(time.Date(2026, 12, 2, 12, 0, 0, 0, time.UTC)),
	}
}

func (s *mockStub) GetState(key string) ([]byte, error) {
	return s.state[key], nil
}

func (s *mockStub) PutState(key string, value []byte) error {
	cp := make([]byte, len(value))
	copy(cp, value)
	s.state[key] = cp
	s.txSeq++
	s.history[key] = append(s.history[key], &queryresult.KeyModification{
		TxId:      fmt.Sprintf("tx-%04d", s.txSeq),
		Value:     cp,
		Timestamp: s.txTS,
		IsDelete:  false,
	})
	return nil
}

func (s *mockStub) GetTxTimestamp() (*timestamppb.Timestamp, error) {
	return s.txTS, nil
}

func (s *mockStub) SetEvent(name string, payload []byte) error {
	cp := make([]byte, len(payload))
	copy(cp, payload)
	s.events = append(s.events, recordedEvent{Name: name, Payload: cp})
	return nil
}

func (s *mockStub) GetStateByRange(startKey, endKey string) (shim.StateQueryIteratorInterface, error) {
	items := make([]*queryresult.KV, 0, len(s.state))
	for k, v := range s.state {
		items = append(items, &queryresult.KV{Key: k, Value: v})
	}
	return &mockStateIterator{items: items}, nil
}

func (s *mockStub) GetHistoryForKey(key string) (shim.HistoryQueryIteratorInterface, error) {
	return &mockHistoryIterator{items: s.history[key]}, nil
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
	if len(stub.events) != 1 || stub.events[0].Name != EventProjectRegistered {
		t.Fatalf("expected %s event, got %+v", EventProjectRegistered, stub.events)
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

	// T4: Approve by assigned supervisor -> status updated + event emitted
	stub.txTS = timestamppb.New(time.Date(2026, 12, 2, 13, 0, 0, 0, time.UTC))
	approved, err := contract.ApproveProject(assignedSupCtx, "PROJ-2026-001", StatusApproved)
	if err != nil {
		t.Fatalf("T4 failed: unexpected error: %v", err)
	}
	if approved.ApprovalStatus != StatusApproved || approved.ApprovalTimestamp == "" {
		t.Fatalf("T4 failed: unexpected approved project state: %+v", approved)
	}
	if len(stub.events) != 2 || stub.events[1].Name != EventProjectReviewed {
		t.Fatalf("expected %s event, got %+v", EventProjectReviewed, stub.events)
	}
	var reviewedPayload Project
	if err := json.Unmarshal(stub.events[1].Payload, &reviewedPayload); err != nil || reviewedPayload.ApprovalStatus != StatusApproved {
		t.Fatalf("unexpected ProjectReviewed payload: %s", string(stub.events[1].Payload))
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

	// Audit history & list queries
	history, err := contract.GetProjectHistory(unauthorizedCtx, "PROJ-2026-001")
	if err != nil || len(history) != 2 {
		t.Fatalf("expected 2 history entries, got %d (err=%v)", len(history), err)
	}
	all, err := contract.GetAllProjects(unauthorizedCtx)
	if err != nil || len(all) != 1 {
		t.Fatalf("expected 1 project from GetAllProjects, got %d (err=%v)", len(all), err)
	}

	// Extra: Rejected workflow works cleanly
	_, err = contract.RegisterProject(
		studentCtx,
		"PROJ-2026-002",
		"student1",
		"Incomplete Draft",
		validHash,
		"offchain://PROJ-2026-002/draft.pdf",
		"sup1",
		"UniversityA",
	)
	if err != nil {
		t.Fatalf("expected second registration to succeed: %v", err)
	}
	rejected, err := contract.ApproveProject(assignedSupCtx, "PROJ-2026-002", StatusRejected)
	if err != nil || rejected.ApprovalStatus != StatusRejected {
		t.Fatalf("expected Rejected status, got %+v (err=%v)", rejected, err)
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

	// Extra: Invalid hash format & missing fields -> rejected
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

	_, err = contract.RegisterProject(studentCtx, "PROJ-2026-005", "student1", "", validHash, "url", "sup1", "UniversityA")
	if err == nil || !strings.Contains(err.Error(), "missing required field") {
		t.Fatalf("expected missing required field error, got %v", err)
	}

	// Extra: Invalid decision -> rejected
	_, err = contract.ApproveProject(assignedSupCtx, "PROJ-2026-001", "InvalidDecision")
	if err == nil || !strings.Contains(err.Error(), "invalid decision") {
		t.Fatalf("expected invalid decision error, got %v", err)
	}
}

func TestAccessControlEdgeCases(t *testing.T) {
	contract := new(ProjectContract)
	stub := newMockStub()

	missingRoleCtx := &mockTxContext{
		stub: stub,
		ci:   &mockClientIdentity{mspID: "Org1MSP", attrs: map[string]string{"userId": "u1"}},
	}
	if _, err := contract.RegisterProject(missingRoleCtx, "P1", "u1", "T", sampleSHA256("x"), "u", "s", "U"); err == nil {
		t.Fatalf("expected missing role error")
	}

	key, _ := rsa.GenerateKey(rand.Reader, 1024)
	tmpl := &x509.Certificate{
		SerialNumber: big.NewInt(1),
		Subject:      pkix.Name{CommonName: "cn-student"},
	}
	der, _ := x509.CreateCertificate(rand.Reader, tmpl, tmpl, &key.PublicKey, key)
	cert, _ := x509.ParseCertificate(der)

	cnFallbackCtx := &mockTxContext{
		stub: stub,
		ci: &mockClientIdentity{
			mspID: "Org1MSP",
			attrs: map[string]string{"role": "student"},
			cert:  cert,
		},
	}
	proj, err := contract.RegisterProject(cnFallbackCtx, "P-CN", "cn-student", "CN Fallback", sampleSHA256("cn"), "offchain://cn", "sup1", "UniversityA")
	if err != nil || proj.StudentID != "cn-student" {
		t.Fatalf("expected CN fallback registration to succeed, got %+v (err=%v)", proj, err)
	}
}
