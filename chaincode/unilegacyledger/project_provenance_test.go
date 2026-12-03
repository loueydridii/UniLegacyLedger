package main

import "testing"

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
