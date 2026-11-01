package msg

import (
	"os"
	"path/filepath"
	"reflect"
	"regexp"
	"testing"
)

// The backend only sends message codes; the texts are in the locale files of the frontend.
// Every code must exist in every language, and the codes must be unique.
func TestCodesExistInEveryLocale(t *testing.T) {
	codes := codeValues(t)
	if len(codes) < 40 {
		t.Fatalf("only %d codes found: the regular expression of this test is probably outdated", len(codes))
	}

	files, err := filepath.Glob("../../frontend/src/locales/*.js")
	if err != nil || len(files) == 0 {
		t.Fatalf("no locale files found (%v)", err)
	}
	keyRe := regexp.MustCompile(`(?m)^\s*'([^']+)':`)
	for _, file := range files {
		data, err := os.ReadFile(file)
		if err != nil {
			t.Fatal(err)
		}
		keys := map[string]bool{}
		for _, m := range keyRe.FindAllStringSubmatch(string(data), -1) {
			keys[m[1]] = true
		}
		for _, code := range codes {
			if !keys[code] {
				t.Errorf("%s: no text for the message code %q", filepath.Base(file), code)
			}
		}
	}
}

// codeValues returns the values of the string constants of codes.go.
func codeValues(t *testing.T) []string {
	t.Helper()
	data, err := os.ReadFile("codes.go")
	if err != nil {
		t.Fatal(err)
	}
	var codes []string
	seen := map[string]bool{}
	for _, m := range regexp.MustCompile(`=\s*"(msg\.[^"]+)"`).FindAllStringSubmatch(string(data), -1) {
		if seen[m[1]] {
			t.Errorf("duplicate message code %q", m[1])
		}
		seen[m[1]] = true
		codes = append(codes, m[1])
	}
	return codes
}

func TestAs(t *testing.T) {
	inner := New(NTPInvalid, Params{"value": "x"}, "invalid NTP server: %s", "x")
	wrapped := Wrap(Unexpected, nil, inner, "outer")
	got, ok := As(wrapped)
	if !ok || got != wrapped {
		t.Fatalf("As must return the outermost *Error, got %v", got)
	}
	if _, ok := As(os.ErrNotExist); ok {
		t.Error("a plain error is not a *msg.Error")
	}
	if !reflect.DeepEqual(inner.Params, Params{"value": "x"}) || inner.Error() != "invalid NTP server: x" {
		t.Errorf("unexpected content: %+v", inner)
	}
}
