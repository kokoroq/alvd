package applog

import (
	"io/fs"
	"os"
	"path/filepath"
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

// NewMasking creates no file, but it still masks the secrets and is safe to use everywhere.
func TestNewMaskingWritesNoFile(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("LOCALAPPDATA", dir)
	t.Setenv("XDG_STATE_HOME", dir)
	t.Setenv("HOME", dir)
	lg := NewMasking("S3cret!pw")
	lg.Infof("password is %s", "S3cret!pw")
	lg.Output("step", "S3cret!pw")
	if lg.Path() != "" {
		t.Errorf("no log file is expected, got %q", lg.Path())
	}
	if got := lg.Mask("failed with S3cret!pw"); strings.Contains(got, "S3cret!pw") {
		t.Errorf("the secret was not masked: %q", got)
	}
	lg.Close()
	var files []string
	_ = filepath.WalkDir(dir, func(p string, d fs.DirEntry, err error) error {
		if err == nil && !d.IsDir() {
			files = append(files, p)
		}
		return nil
	})
	if len(files) != 0 {
		t.Errorf("no file must be created: %v", files)
	}
}
