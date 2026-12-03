package main

import "testing"

// reviewedProject supplies an actual registered and reviewed version to contract tests.
func reviewedProject(t *testing.T, stub *mockStub) *mockTxContext {
	t.Helper()
	student := projectActor(stub, "Org1MSP", "student", "student")
	projects := new(ProjectContract)
	if _, err := projects.RegisterProject(student, "project", "student", "Report", sampleSHA256("report"), "offchain://report", "sup", "UniversityA"); err != nil {
		t.Fatal(err)
	}
	if _, err := projects.ApproveProject(projectActor(stub, "Org1MSP", "supervisor", "sup"), "project", StatusApproved); err != nil {
		t.Fatal(err)
	}
	return student
}

func TestContributionLifecycle(t *testing.T) {
	stub := newMockStub()
	student := reviewedProject(t, stub)
	c := new(ContributionContract)
	supervisor := projectActor(stub, "Org1MSP", "supervisor", "sup")
	university := projectActor(stub, "Org1MSP", "university", "rep")
	foreign := projectActor(stub, "Org2MSP", "university", "rep")
	digest := sampleSHA256("evidence")
	for _, actor := range []*mockTxContext{supervisor, projectActor(stub, "Org3MSP", "student", "student")} {
		if _, err := c.RegisterContribution(actor, "unauthorized", "project", 1, "Implementation", "offchain://evidence", digest, `["Go"]`, "sup"); err == nil {
			t.Fatal("wrong role or nonmember registered a contribution")
		}
	}
	v, err := c.RegisterContribution(student, "contribution", "project", 1, "Implementation", "offchain://evidence", digest, `["Go"]`, "sup")
	if err != nil {
		t.Fatal(err)
	}
	if v.Status != StatusPending || v.Endorsed || v.Version != 1 || v.StudentID != "student" || v.UniversityID != "Org1MSP" || v.EvidenceHash != digest {
		t.Fatalf("unexpected registration: %+v", v)
	}
	if _, err := c.RegisterContribution(student, "contribution", "project", 1, "Implementation", "offchain://evidence", digest, `["Go"]`, "sup"); err == nil {
		t.Fatal("duplicate contribution accepted")
	}
	if _, err := c.EndorseContribution(university, "contribution"); err == nil {
		t.Fatal("pending contribution endorsed")
	}
	for _, actor := range []*mockTxContext{student, projectActor(stub, "Org1MSP", "supervisor", "other"), projectActor(stub, "Org2MSP", "supervisor", "sup")} {
		if _, err := c.EvaluateContribution(actor, "contribution", StatusApproved, `["Go"]`); err == nil {
			t.Fatal("unauthorized contribution review accepted")
		}
	}
	if _, err := c.EvaluateContribution(supervisor, "contribution", StatusApproved, `["Rust"]`); err == nil {
		t.Fatal("unclaimed skill verified")
	}
	v, err = c.EvaluateContribution(supervisor, "contribution", StatusApproved, `["Go"]`)
	if err != nil || v.Status != StatusApproved || len(v.VerifiedSkills) != 1 || v.VerifiedSkills[0] != "Go" {
		t.Fatalf("review: %+v, %v", v, err)
	}
	if _, err := c.EvaluateContribution(supervisor, "contribution", StatusRejected, `[]`); err == nil {
		t.Fatal("completed review changed")
	}
	if _, err := c.EndorseContribution(foreign, "contribution"); err == nil {
		t.Fatal("foreign university endorsed contribution")
	}
	if _, err := c.EndorseContribution(student, "contribution"); err == nil {
		t.Fatal("student endorsed a contribution")
	}
	if _, err := c.EndorseContribution(university, "contribution"); err != nil {
		t.Fatal(err)
	}
	v, err = c.GetContribution(student, "contribution")
	if err != nil || !v.Endorsed {
		t.Fatalf("stored endorsement: %+v, %v", v, err)
	}
	if _, err := c.EndorseContribution(university, "contribution"); err == nil {
		t.Fatal("repeated endorsement accepted")
	}
}

func TestContributionRequiresReviewedEvidence(t *testing.T) {
	stub := newMockStub()
	student := reviewedProject(t, stub)
	c := new(ContributionContract)
	register := func(id string, version int, digest, claimed string) error {
		_, err := c.RegisterContribution(student, id, "project", version, "Implementation", "offchain://evidence", digest, claimed, "sup")
		return err
	}
	for _, tc := range []struct{ name, digest, claimed string }{
		{"invalid hash", "bad", `["Go"]`},
		{"invalid skills", sampleSHA256("evidence"), `null`},
		{"duplicate skills", sampleSHA256("evidence"), `["Go","Go"]`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if err := register(tc.name, 1, tc.digest, tc.claimed); err == nil {
				t.Fatal("invalid evidence accepted")
			}
		})
	}
	projects := new(ProjectContract)
	if _, err := projects.ReviseProject(student, "project", "Second", sampleSHA256("second"), "offchain://second"); err != nil {
		t.Fatal(err)
	}
	if err := register("pending", 2, sampleSHA256("evidence"), `["Go"]`); err == nil {
		t.Fatal("contribution attached to pending version")
	}
	if err := register("archived", 1, sampleSHA256("evidence"), `["Go"]`); err != nil {
		t.Fatalf("approved historical version rejected: %v", err)
	}
	supervisor := projectActor(stub, "Org1MSP", "supervisor", "sup")
	if _, err := c.EvaluateContribution(supervisor, "archived", StatusRejected, `["Go"]`); err == nil {
		t.Fatal("rejected contribution retained verified skills")
	}
	if _, err := c.EvaluateContribution(supervisor, "archived", StatusRejected, `[]`); err != nil {
		t.Fatal(err)
	}
	if _, err := c.EndorseContribution(projectActor(stub, "Org1MSP", "university", "rep"), "archived"); err == nil {
		t.Fatal("rejected contribution endorsed")
	}
	if _, err := projects.RetractProject(projectActor(stub, "Org1MSP", "universityAdmin", "admin"), "project", "withdrawn"); err != nil {
		t.Fatal(err)
	}
	if err := register("retracted", 1, sampleSHA256("evidence"), `["Go"]`); err == nil {
		t.Fatal("contribution attached to retracted project")
	}
}
