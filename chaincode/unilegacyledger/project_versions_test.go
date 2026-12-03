package main

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/hyperledger/fabric-contract-api-go/v2/contractapi"
)

func projectActor(stub *mockStub, msp, role, id string) *mockTxContext {
	return &mockTxContext{
		stub: stub,
		ci:   &mockClientIdentity{mspID: msp, attrs: map[string]string{"role": role, "userId": id}},
	}
}

func (s *mockStub) DelState(key string) error {
	delete(s.state, key)
	return nil
}

func TestProjectVersionsPreserveLegacyReview(t *testing.T) {
	if _, err := contractapi.NewChaincode(new(ProjectContract)); err != nil {
		t.Fatalf("register project transaction metadata: %v", err)
	}
	c := new(ProjectContract)
	stub := newMockStub()
	hash := sampleSHA256("first")
	legacy, err := json.Marshal(map[string]string{
		"projectId": "legacy", "studentId": "student", "title": "First",
		"projectHash": hash, "projectUrl": "offchain://first",
		"supervisorId": "sup", "universityId": "UniversityA", "approvalStatus": StatusApproved,
		"registeredAt": "2026-12-01T00:00:00Z", "approvalTimestamp": "2026-12-02T00:00:00Z",
	})
	if err != nil {
		t.Fatal(err)
	}
	stub.state["legacy"] = legacy
	student := projectActor(stub, "Org1MSP", "student", "student")
	before, err := c.GetProjectVersion(student, "legacy", 1)
	if err != nil || before.Version != 1 || before.ProjectHash != hash {
		t.Fatalf("legacy version 1: %+v, %v", before, err)
	}
	for _, actor := range []*mockTxContext{
		projectActor(stub, "Org2MSP", "student", "student"),
		projectActor(stub, "Org1MSP", "student", "other"),
	} {
		if _, err := c.ReviseProject(actor, "legacy", "Second", hash, "offchain://second"); err == nil {
			t.Fatal("revision unexpectedly authorized")
		}
	}
	hash2 := sampleSHA256("second")
	revised, err := c.ReviseProject(student, "legacy", "Second", strings.ToUpper(hash2), "offchain://second")
	if err != nil || revised.Version != 2 || revised.ApprovalStatus != StatusPending ||
		revised.ApprovalTimestamp != "" || revised.ProjectHash != hash2 || revised.RegisteredAt != before.RegisteredAt {
		t.Fatalf("revision: %+v, %v", revised, err)
	}
	wrongOrg := projectActor(stub, "Org2MSP", "supervisor", "sup")
	if _, err := c.ApproveProject(wrongOrg, "legacy", StatusApproved); err == nil {
		t.Fatal("same supervisor ID from a different MSP could review")
	}
	supervisor := projectActor(stub, "Org1MSP", "supervisor", "sup")
	if _, err := c.ApproveProject(supervisor, "legacy", StatusRejected); err != nil {
		t.Fatal(err)
	}
	first, err := c.GetProjectVersion(student, "legacy", 1)
	if err != nil || first.ProjectHash != hash || first.ApprovalStatus != StatusApproved ||
		first.ApprovalTimestamp != before.ApprovalTimestamp {
		t.Fatalf("archived approval: %+v, %v", first, err)
	}
	second, err := c.GetProjectVersion(student, "legacy", 2)
	if err != nil || second.ProjectHash != hash2 || second.ApprovalStatus != StatusRejected {
		t.Fatalf("head review: %+v, %v", second, err)
	}
	for _, version := range []int{0, -1, 3} {
		if _, err := c.GetProjectVersion(student, "legacy", version); err == nil {
			t.Fatalf("accepted unknown version %d", version)
		}
	}
}

func TestProjectLinkConsentAndRetraction(t *testing.T) {
	c := new(ProjectContract)
	stub := newMockStub()
	studentA := projectActor(stub, "Org1MSP", "student", "student")
	studentB := projectActor(stub, "Org2MSP", "student", "student")
	repA := projectActor(stub, "Org1MSP", "universityAdmin", "repA")
	repB := projectActor(stub, "Org2MSP", "universityAdmin", "repB")
	hash := sampleSHA256("report")
	for _, record := range []struct {
		actor          *mockTxContext
		id, university string
	}{{studentA, "a", "UniversityA"}, {studentA, "local", "UniversityA"}, {studentB, "b", "UniversityB"}} {
		project, err := c.RegisterProject(record.actor, record.id, "student", "Title", hash, "offchain://report", "sup", record.university)
		if err != nil || project.Version != 1 {
			t.Fatalf("register %s: %+v, %v", record.id, project, err)
		}
	}
	if _, err := c.LinkProjects(repA, "a", "local"); err != nil {
		t.Fatalf("same-MSP link: %v", err)
	}
	if _, err := c.LinkProjects(repA, "a", "b"); err == nil {
		t.Fatal("cross-MSP link succeeded without consent")
	}
	if err := c.ConsentProjectLink(repA, "a", "b"); err == nil {
		t.Fatal("source MSP granted target consent")
	}
	if err := c.ConsentProjectLink(repB, "a", "b"); err != nil {
		t.Fatal(err)
	}
	if _, err := c.LinkProjects(repB, "b", "a"); err == nil {
		t.Fatal("consent was accepted for the reverse direction")
	}
	if _, err := c.LinkProjects(repB, "a", "b"); err == nil {
		t.Fatal("target MSP created the source's link")
	}
	linked, err := c.LinkProjects(repA, "a", "b")
	if err != nil || len(linked.LinkedProjectIDs) != 2 || linked.LinkedProjectIDs[1] != "b" {
		t.Fatalf("link: %+v, %v", linked, err)
	}
	if _, err := c.LinkProjects(repA, "a", "b"); err == nil {
		t.Fatal("duplicate link accepted")
	}
	if _, err := c.RetractProject(repB, "a", "withdrawn"); err == nil {
		t.Fatal("foreign MSP retracted the project")
	}
	if _, err := c.RetractProject(repA, "a", " "); err == nil {
		t.Fatal("blank reason accepted")
	}
	retracted, err := c.RetractProject(repA, "a", "withdrawn")
	if err != nil || retracted.RetractedAt == "" || retracted.RetractionReason != "withdrawn" || retracted.ProjectHash != hash {
		t.Fatalf("retraction: %+v, %v", retracted, err)
	}
	if _, err := c.ReviseProject(studentA, "a", "Title", hash, "offchain://report"); err == nil {
		t.Fatal("retracted project was revised")
	}
	supervisor := projectActor(stub, "Org1MSP", "supervisor", "sup")
	if _, err := c.ApproveProject(supervisor, "a", StatusApproved); err == nil {
		t.Fatal("retracted project was reviewed")
	}
	if _, err := c.LinkProjects(repA, "local", "a"); err == nil {
		t.Fatal("link to retracted project succeeded")
	}
	history, err := c.GetProjectHistory(repA, "a")
	if err != nil || len(history) != 4 || history[0].Project.RetractedAt != "" ||
		history[3].Project.RetractedAt == "" || history[3].IsDelete {
		t.Fatalf("retraction history: %+v, %v", history, err)
	}
}

func TestProjectListingWithMixedState(t *testing.T) {
	c := new(ProjectContract)
	stub := newMockStub()
	student := projectActor(stub, "Org1MSP", "student", "student")
	hash := sampleSHA256("report")
	if _, err := c.RegisterProject(student, "p", "student", "Title", hash, "offchain://report", "sup", "UniversityA"); err != nil {
		t.Fatal(err)
	}
	if _, err := c.ReviseProject(student, "p", "Revised", hash, "offchain://report"); err != nil {
		t.Fatal(err)
	}
	stub.state["contribution"] = []byte(`{"projectId":"p","contributionId":"contribution"}`)
	stub.state["credential"] = []byte(`{"projectId":"credential","credentialId":"credential","registeredAt":"2026-12-01T00:00:00Z"}`)
	stub.state["governance"] = []byte(`3`)
	stub.state["\x00projectLinkConsent\x00p\x00q\x00"] = []byte("Org2MSP")
	projects, err := c.GetAllProjects(student)
	if err != nil || len(projects) != 1 || projects[0].ProjectID != "p" || projects[0].Version != 2 {
		t.Fatalf("mixed listing: %+v, %v", projects, err)
	}
	if exists, err := c.ProjectExists(student, "contribution"); err != nil || exists {
		t.Fatalf("non-project existence: %v, %v", exists, err)
	}
	if _, err := c.RegisterProject(student, "contribution", "student", "Title", hash, "offchain://report", "sup", "UniversityA"); err == nil {
		t.Fatal("registration overwrote a non-project key")
	}
}
