package main

import (
	"testing"

	"github.com/hyperledger/fabric-contract-api-go/v2/contractapi"
)

func TestMembershipDecision(t *testing.T) {
	if _, err := contractapi.NewChaincode(new(ProjectContract), new(ContributionContract), new(CredentialContract), new(GovernanceContract)); err != nil {
		t.Fatal(err)
	}
	s := newMockStub()
	rep := func(org string) *mockTxContext {
		return &mockTxContext{stub: s, ci: &mockClientIdentity{mspID: org, attrs: map[string]string{"userId": "admin", "role": "university"}}}
	}
	a, b := rep("Org1MSP"), rep("Org2MSP")
	g := new(GovernanceContract)
	if _, err := member(a, "Org3MSP"); err == nil {
		t.Fatal("unknown member admitted")
	}
	if _, err := g.Propose(a, "join", "AddMember", "Org3MSP"); err != nil {
		t.Fatal(err)
	}
	if _, err := g.Vote(a, "join", true); err != nil {
		t.Fatal(err)
	}
	if _, err := g.Vote(a, "join", true); err == nil {
		t.Fatal("duplicate vote counted")
	}
	if _, err := member(a, "Org3MSP"); err == nil {
		t.Fatal("member admitted before threshold")
	}
	if _, err := g.Vote(b, "join", true); err != nil {
		t.Fatal(err)
	}
	if _, err := member(a, "Org3MSP"); err != nil {
		t.Fatal(err)
	}
	if _, err := g.Vote(b, "join", true); err == nil {
		t.Fatal("accepted vote after decision")
	}
}
