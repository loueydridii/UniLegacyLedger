package main

import "testing"

func TestCredentialLifecycle(t *testing.T) {
	stub := newMockStub()
	student := reviewedProject(t, stub)
	contributions := new(ContributionContract)
	credentials := new(CredentialContract)
	university := projectActor(stub, "Org1MSP", "university", "rep")
	foreign := projectActor(stub, "Org2MSP", "university", "rep")
	if _, err := contributions.RegisterContribution(student, "evidence", "project", 1, "Implementation", "offchain://evidence", sampleSHA256("evidence"), `["Go"]`, "sup"); err != nil {
		t.Fatal(err)
	}
	if _, err := credentials.IssueCredential(university, "credential", "evidence", "Go"); err == nil {
		t.Fatal("credential issued before evaluation")
	}
	if _, err := contributions.EvaluateContribution(projectActor(stub, "Org1MSP", "supervisor", "sup"), "evidence", StatusApproved, `["Go"]`); err != nil {
		t.Fatal(err)
	}
	if _, err := credentials.IssueCredential(university, "credential", "evidence", "Go"); err == nil {
		t.Fatal("credential issued before endorsement")
	}
	if _, err := contributions.EndorseContribution(university, "evidence"); err != nil {
		t.Fatal(err)
	}
	for _, actor := range []*mockTxContext{student, foreign} {
		if _, err := credentials.IssueCredential(actor, "credential", "evidence", "Go"); err == nil {
			t.Fatal("unauthorized credential issuance accepted")
		}
	}
	if _, err := credentials.IssueCredential(university, "credential", "evidence", "Rust"); err == nil {
		t.Fatal("credential issued for unverified skill")
	}
	if _, err := credentials.IssueCredential(university, "credential", "evidence", "Go"); err != nil {
		t.Fatal(err)
	}
	if _, err := credentials.IssueCredential(university, "credential", "evidence", "Go"); err == nil {
		t.Fatal("duplicate credential accepted")
	}
	v, err := credentials.VerifyCredential(student, "credential")
	if err != nil || v.Issuer != "Org1MSP" || v.ContributionID != "evidence" || v.ProjectID != "project" || v.Version != 1 || v.StudentID != "student" || v.Skill != "Go" || v.Revoked {
		t.Fatalf("credential provenance: %+v, %v", v, err)
	}
	for _, actor := range []*mockTxContext{student, foreign} {
		if _, err := credentials.RevokeCredential(actor, "credential"); err == nil {
			t.Fatal("unauthorized revocation accepted")
		}
	}
	if _, err := credentials.RevokeCredential(university, "credential"); err != nil {
		t.Fatal(err)
	}
	v, err = credentials.VerifyCredential(student, "credential")
	if err != nil || !v.Revoked || v.ContributionID != "evidence" || v.Issuer != "Org1MSP" {
		t.Fatalf("revoked record: %+v, %v", v, err)
	}
	if _, err := credentials.RevokeCredential(university, "credential"); err == nil {
		t.Fatal("repeated revocation accepted")
	}
	if _, err := credentials.VerifyCredential(student, "missing"); err == nil {
		t.Fatal("missing credential verified")
	}
}
