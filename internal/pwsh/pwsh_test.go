package pwsh

import (
	"os/exec"
	"strings"
	"testing"
)

func TestQuote(t *testing.T) {
	cases := map[string]string{
		"plain":        "'plain'",
		"it's":         "'it''s'",
		`a "b" $c`:     `'a "b" $c'`,
		"":             "''",
		"ノード '1'":      "'ノード ''1'''",
		"line1\nline2": "'line1\nline2'",
	}
	for in, want := range cases {
		if got := Quote(in); got != want {
			t.Errorf("Quote(%q) = %q, want %q", in, got, want)
		}
	}
}

// Quote must give back exactly the same string when PowerShell evaluates it.
func TestQuoteRoundTrip(t *testing.T) {
	pwsh, err := exec.LookPath("pwsh")
	if err != nil {
		t.Skip("pwsh is not installed")
	}
	for _, in := range []string{"p'a\"ss$word`n", "'''", "日本語 ' test", "$(Get-Date)", "a;b|c&d"} {
		out, err := exec.Command(pwsh, "-NoProfile", "-Command", "[Console]::Out.Write("+Quote(in)+")").Output()
		if err != nil || string(out) != in {
			t.Errorf("round trip of %q failed: got %q (%v)", in, out, err)
		}
	}
}

func TestRunRejectsHugeScripts(t *testing.T) {
	_, err := Run(strings.Repeat("a", maxScriptLen+1))
	if err == nil || !strings.Contains(err.Error(), "too large") {
		t.Errorf("a script above the command line limit must be rejected, got %v", err)
	}
}
