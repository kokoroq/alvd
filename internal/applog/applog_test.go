package applog

import (
	"os"
	"strings"
	"testing"
)

func TestSecretsAreMasked(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("XDG_STATE_HOME", dir)
	t.Setenv("HOME", dir)
	t.Setenv("LOCALAPPDATA", dir)

	lg := New("1.2.3", "unit-test", "S3cret'Pass")
	lg.AddSecrets("another-secret")
	lg.Infof("password is S3cret'Pass and in a literal 'S3cret''Pass', also another-secret")
	lg.Output("step", "output with S3cret'Pass\nand a blob "+strings.Repeat("QUJD", 80))
	lg.Close()

	data, err := os.ReadFile(lg.Path())
	if err != nil {
		t.Fatal(err)
	}
	text := string(data)
	for _, secret := range []string{"S3cret'Pass", "S3cret''Pass", "another-secret"} {
		if strings.Contains(text, secret) {
			t.Errorf("the log contains the secret %q:\n%s", secret, text)
		}
	}
	if strings.Contains(text, "QUJDQUJD") || !strings.Contains(text, "<base64 data omitted>") {
		t.Errorf("long Base64 data must be collapsed:\n%s", text)
	}
	if !strings.Contains(text, "ALVD tool v1.2.3 - action: unit-test") {
		t.Errorf("the header is missing:\n%s", text)
	}
}

func TestNilLogIsSafe(t *testing.T) {
	var lg *Log
	lg.Infof("x")
	lg.Errorf("x")
	lg.Output("a", "b")
	lg.AddSecrets("s")
	lg.Close()
	if lg.Path() != "" || lg.Mask("abc") != "abc" {
		t.Error("a nil log must do nothing")
	}
}
