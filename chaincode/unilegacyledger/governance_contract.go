package main

import (
	"fmt"
	"slices"
	"strings"

	"github.com/hyperledger/fabric-contract-api-go/v2/contractapi"
)

// GovernanceContract manages consortium membership, proposals, and university votes.
type GovernanceContract struct{ contractapi.Contract }

type Membership struct {
	Epoch   int      `json:"epoch"`
	Members []string `json:"members"`
}

type Proposal struct {
	ProposalID string   `json:"proposalId"`
	Kind       string   `json:"kind"`
	Subject    string   `json:"subject"`
	Epoch      int      `json:"epoch"`
	Required   int      `json:"required"`
	Yes        []string `json:"yes"`
	No         []string `json:"no"`
	Status     string   `json:"status"`
}

func membership(ctx txContext) (*Membership, error) {
	m, err := lookup[Membership](ctx, "governance", "membership")
	if err == nil && m == nil {
		m = &Membership{Epoch: 1, Members: []string{"Org1MSP", "Org2MSP"}}
	}
	return m, err
}

func member(ctx txContext, msp string) (*Membership, error) {
	m, err := membership(ctx)
	if err != nil {
		return nil, err
	}
	if !slices.Contains(m.Members, msp) {
		return nil, fmt.Errorf("access denied: university is not a consortium member")
	}
	return m, nil
}

func (g *GovernanceContract) GetMembers(ctx txContext) ([]string, error) {
	m, err := membership(ctx)
	if err != nil {
		return nil, err
	}
	return m.Members, nil
}

func (g *GovernanceContract) Propose(ctx txContext, id, kind, subject string) (*Proposal, error) {
	caller, err := RequireRole(ctx, "university")
	if err != nil {
		return nil, err
	}
	m, err := member(ctx, caller.MSPID)
	if err != nil {
		return nil, err
	}
	if strings.TrimSpace(subject) == "" {
		return nil, fmt.Errorf("proposal subject required")
	}
	n := len(m.Members)
	required := (2*n + 2) / 3
	switch kind {
	case "Policy":
		required = n/2 + 1
	case "Upgrade", "FundamentalPolicy":
	case "AddMember":
		if slices.Contains(m.Members, subject) {
			return nil, fmt.Errorf("member already exists")
		}
	case "RemoveMember":
		if n == 1 || !slices.Contains(m.Members, subject) {
			return nil, fmt.Errorf("invalid member removal")
		}
	default:
		return nil, fmt.Errorf("invalid proposal kind")
	}
	return save(ctx, "proposal", id, &Proposal{ProposalID: id, Kind: kind, Subject: subject, Epoch: m.Epoch, Required: required, Yes: []string{}, No: []string{}, Status: "Pending"}, true)
}

func (g *GovernanceContract) GetProposal(ctx txContext, id string) (*Proposal, error) {
	p, err := requireRecord[Proposal](ctx, "proposal", id)
	if err != nil {
		return nil, err
	}
	if p.Status == "Pending" {
		m, err := membership(ctx)
		if err != nil {
			return nil, err
		}
		if p.Epoch != m.Epoch {
			p.Status = "Expired"
		}
	}
	return p, nil
}

func (g *GovernanceContract) Vote(ctx txContext, id string, yes bool) (*Proposal, error) {
	caller, err := RequireRole(ctx, "university")
	if err != nil {
		return nil, err
	}
	m, err := member(ctx, caller.MSPID)
	if err != nil {
		return nil, err
	}
	p, err := g.GetProposal(ctx, id)
	if err != nil {
		return nil, err
	}
	if p.Status != "Pending" || slices.Contains(p.Yes, caller.MSPID) || slices.Contains(p.No, caller.MSPID) {
		return nil, fmt.Errorf("invalid vote: proposal closed or university already voted")
	}
	if yes {
		p.Yes = append(p.Yes, caller.MSPID)
	} else {
		p.No = append(p.No, caller.MSPID)
	}
	if len(p.Yes) >= p.Required {
		p.Status = "Approved"
		if p.Kind == "AddMember" || p.Kind == "RemoveMember" {
			if p.Kind == "AddMember" {
				m.Members = append(m.Members, p.Subject)
				slices.Sort(m.Members)
			} else {
				i := slices.Index(m.Members, p.Subject)
				m.Members = slices.Delete(m.Members, i, i+1)
			}
			m.Epoch++
			if _, err = save(ctx, "governance", "membership", m, false); err != nil {
				return nil, err
			}
		}
	} else if len(m.Members)-len(p.No) < p.Required {
		p.Status = "Rejected"
	}
	return save(ctx, "proposal", id, p, false)
}
