package main

import (
	"log"

	"github.com/hyperledger/fabric-contract-api-go/v2/contractapi"
)

func main() {
	projectContract := new(ProjectContract)
	chaincode, err := contractapi.NewChaincode(projectContract, new(ContributionContract), new(CredentialContract), new(GovernanceContract))
	if err != nil {
		log.Panicf("error creating unilegacyledger chaincode: %v", err)
	}

	if err := chaincode.Start(); err != nil {
		log.Panicf("error starting unilegacyledger chaincode: %v", err)
	}
}
