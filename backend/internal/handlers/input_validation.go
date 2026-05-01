package handlers

import (
	"fmt"
	"strings"
	"unicode"
)

// We keep validation simple and strict to reduce attack surface:
// allow letters (RU/EN), digits, spaces and '-'.
func validateSafeText(field, value string, required bool) error {
	v := strings.TrimSpace(value)
	if v == "" {
		if required {
			return fmt.Errorf("%s is required", field)
		}
		return nil
	}

	for _, r := range v {
		if r == '-' || r == ' ' {
			continue
		}
		if unicode.IsLetter(r) || unicode.IsDigit(r) {
			continue
		}
		return fmt.Errorf("%s contains invalid characters (allowed: letters, digits, space, '-')", field)
	}
	return nil
}

