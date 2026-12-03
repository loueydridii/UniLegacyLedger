package main

import (
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"github.com/hyperledger/fabric-chaincode-go/v2/shim"
	"github.com/hyperledger/fabric-contract-api-go/v2/contractapi"
)

type txContext = contractapi.TransactionContextInterface

func recordKey(kind, id string) (string, error) {
	if strings.TrimSpace(id) == "" {
		return "", fmt.Errorf("missing required %s id", kind)
	}
	return shim.CreateCompositeKey(kind, []string{id})
}

func lookup[T any](ctx txContext, kind, id string) (*T, error) {
	key, err := recordKey(kind, id)
	if err != nil {
		return nil, err
	}
	b, err := ctx.GetStub().GetState(key)
	if err != nil || b == nil {
		return nil, err
	}
	var v T
	if err = json.Unmarshal(b, &v); err != nil {
		return nil, err
	}
	return &v, nil
}

func requireRecord[T any](ctx txContext, kind, id string) (*T, error) {
	v, err := lookup[T](ctx, kind, id)
	if err == nil && v == nil {
		err = fmt.Errorf("%s '%s' does not exist", kind, id)
	}
	return v, err
}

func save[T any](ctx txContext, kind, id string, v *T, create bool) (*T, error) {
	key, err := recordKey(kind, id)
	if err != nil {
		return nil, err
	}
	if create {
		existing, err := ctx.GetStub().GetState(key)
		if err != nil {
			return nil, err
		}
		if existing != nil {
			return nil, fmt.Errorf("%s already exists", kind)
		}
	}
	b, err := json.Marshal(v)
	if err != nil {
		return nil, err
	}
	return v, ctx.GetStub().PutState(key, b)
}

func getTxTimestampISO(ctx contractapi.TransactionContextInterface) (string, error) {
	ts, err := ctx.GetStub().GetTxTimestamp()
	if err != nil {
		return "", fmt.Errorf("failed to get transaction timestamp: %w", err)
	}
	if ts == nil {
		return "", fmt.Errorf("transaction timestamp is nil")
	}
	return time.Unix(ts.Seconds, int64(ts.Nanos)).UTC().Format(time.RFC3339), nil
}

func emitJSONEvent(ctx contractapi.TransactionContextInterface, eventName string, payload any) error {
	raw, err := json.Marshal(payload)
	if err != nil {
		return fmt.Errorf("failed to marshal event '%s': %w", eventName, err)
	}
	if err := ctx.GetStub().SetEvent(eventName, raw); err != nil {
		return fmt.Errorf("failed to emit event '%s': %w", eventName, err)
	}
	return nil
}
