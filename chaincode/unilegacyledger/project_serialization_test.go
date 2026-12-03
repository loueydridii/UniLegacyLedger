package main

import (
	"encoding/json"
	"reflect"
	"testing"

	"github.com/hyperledger/fabric-contract-api-go/v2/metadata"
	"github.com/hyperledger/fabric-contract-api-go/v2/serializer"
)

// Exercise Fabric's actual schema generation and return serializer, not just Go methods.
func TestProjectFabricSerialization(t *testing.T) {
	stub := newMockStub()
	student := projectActor(stub, "Org1MSP", "student", "student")
	project, err := new(ProjectContract).RegisterProject(student, "project", "student", "Report", sampleSHA256("report"), "offchain://report", "sup", "UniversityA")
	if err != nil {
		t.Fatal(err)
	}
	legacy := *project
	legacy.OriginMSP = ""
	for _, tc := range []struct {
		name  string
		value any
	}{
		{"new project", project},
		{"legacy project", &legacy},
		{"project list", []*Project{project, &legacy}},
		{"history", []*ProjectHistoryEntry{{TxID: "tx", Project: project}, {TxID: "deleted", IsDelete: true}}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			components := metadata.ComponentMetadata{Schemas: map[string]metadata.ObjectMetadata{}}
			typ := reflect.TypeOf(tc.value)
			schema, err := metadata.GetSchema(typ, &components)
			if err != nil {
				t.Fatal(err)
			}
			meta := metadata.ContractChaincodeMetadata{
				Components: components,
				Contracts: map[string]metadata.ContractMetadata{
					"ProjectContract": {Transactions: []metadata.TransactionMetadata{{Name: "response", Returns: metadata.ReturnMetadata{Schema: schema}}}},
				},
			}
			if err := meta.CompileSchemas(); err != nil {
				t.Fatal(err)
			}
			returns := meta.Contracts["ProjectContract"].Transactions[0].Returns
			actual, err := new(serializer.JSONSerializer).ToString(reflect.ValueOf(tc.value), typ, &returns, &components)
			if err != nil {
				t.Fatalf("Fabric rejected the transaction result: %v", err)
			}
			expected, err := json.Marshal(tc.value)
			if err != nil || actual != string(expected) {
				t.Fatalf("Fabric changed JSON encoding: %s; expected %s; %v", actual, expected, err)
			}
		})
	}
}
