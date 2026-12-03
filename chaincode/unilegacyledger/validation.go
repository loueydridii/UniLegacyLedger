package main

import (
	"encoding/hex"
	"encoding/json"
	"fmt"
	"strings"
)

func contains(values []string, s string) bool {
	for _, v := range values {
		if v == s {
			return true
		}
	}
	return false
}

// skills decodes a skill list and rejects empty or duplicate entries.
func skills(raw string) ([]string, error) {
	var values []string
	if json.Unmarshal([]byte(raw), &values) != nil || values == nil {
		return nil, fmt.Errorf("invalid skill list")
	}
	seen := map[string]bool{}
	for i, s := range values {
		s = strings.TrimSpace(s)
		if s == "" || seen[s] {
			return nil, fmt.Errorf("invalid empty or duplicate skill")
		}
		values[i] = s
		seen[s] = true
	}
	return values, nil
}

func validateProjectInputs(projectID, studentID, title, projectHash, projectURL, supervisorID, universityID string) error {
	required := []struct{ field, value string }{
		{"projectId", projectID},
		{"studentId", studentID},
		{"title", title},
		{"projectHash", projectHash},
		{"projectUrl", projectURL},
		{"supervisorId", supervisorID},
		{"universityId", universityID},
	}
	for _, input := range required {
		if strings.TrimSpace(input.value) == "" {
			return fmt.Errorf("missing required field '%s'", input.field)
		}
	}
	if len(projectHash) != 64 {
		return fmt.Errorf("invalid projectHash length (%d): expected 64-character SHA-256 hex digest", len(projectHash))
	}
	if _, err := hex.DecodeString(projectHash); err != nil {
		return fmt.Errorf("invalid projectHash: must be valid hexadecimal SHA-256 digest")
	}
	return nil
}
