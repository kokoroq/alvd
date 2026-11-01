package host

import (
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

var targets = map[string]Target{
	"remote": {Host: "hv01.example.local", Port: "5985", Username: `DOM\admin`, Password: `p'a"ss$word`},
	"ssl":    {Host: "hv01", Port: "5986", Username: "admin", Password: "pw", UseSSL: true},
	"local":  {IsLocal: true},
}

func scripts(t Target) map[string]string {
	cred := VMCredential{VMUsername: "Administrator", VMPassword: `it's "complex" $1`}
	return map[string]string{
		"transfer":   t.TransferScript([]File{{Name: "a.ps1", Data: []byte("Write-Host 'x'")}, {Name: "alvd.json", Data: []byte(`{"a":"日本語"}`)}}),
		"invoke":     t.InvokeScript(Invocation{Script: "build.ps1"}),
		"invokeSw":   t.InvokeScript(Invocation{Script: "build.ps1", Switches: []string{"DeferDataDisks"}}),
		"invokeCred": t.InvokeScript(Invocation{Script: "setup.ps1", CredentialParam: "VMCred", Credential: cred}),
		"read":       t.ReadFileScript("result_vmconnect.json"),
	}
}

func TestPreludeByTarget(t *testing.T) {
	if p := targets["remote"].Prelude(); !strings.Contains(p, "New-PSSession -ComputerName 'hv01.example.local'") || strings.Contains(p, "-UseSSL") {
		t.Errorf("unexpected remote prelude:\n%s", p)
	}
	if p := targets["ssl"].Prelude(); !strings.Contains(p, "-UseSSL -SessionOption") {
		t.Errorf("SSL options are missing:\n%s", p)
	}
	local := targets["local"]
	if p := local.Prelude(); strings.Contains(p, "New-PSSession") || !strings.Contains(p, "Administrator") {
		t.Errorf("unexpected local prelude:\n%s", p)
	}
	if local.Cleanup() != "" || targets["remote"].Cleanup() == "" {
		t.Error("only a remote target has a session to close")
	}
}

func TestQuotingKeepsSecretsInsideLiterals(t *testing.T) {
	s := scripts(targets["remote"])["invokeCred"]
	if !strings.Contains(s, `'it''s "complex" $1'`) {
		t.Errorf("the VM password is not quoted correctly:\n%s", s)
	}
	if !strings.Contains(s, `'p''a"ss$word'`) {
		t.Errorf("the host password is not quoted correctly:\n%s", s)
	}
}

func TestMasked(t *testing.T) {
	if m := targets["remote"].Masked(); m.Password != "********" || targets["remote"].Password == "********" {
		t.Error("Masked must return a masked copy")
	}
}

// Every generated script must be valid PowerShell (checked with the PowerShell parser when available).
func TestGeneratedScriptsParse(t *testing.T) {
	pwsh, err := exec.LookPath("pwsh")
	if err != nil {
		t.Skip("pwsh is not installed")
	}
	dir := t.TempDir()
	for tn, target := range targets {
		for name, script := range scripts(target) {
			path := filepath.Join(dir, tn+"_"+name+".ps1")
			if err := os.WriteFile(path, []byte(script), 0600); err != nil {
				t.Fatal(err)
			}
			check := `$e = $null; $t = $null; [void][System.Management.Automation.Language.Parser]::ParseFile('` + path + `', [ref]$t, [ref]$e); if ($e.Count) { $e | ForEach-Object { $_.Message + ' (line ' + $_.Extent.StartLineNumber + ')' }; exit 1 }`
			if out, err := exec.Command(pwsh, "-NoProfile", "-Command", check).CombinedOutput(); err != nil {
				t.Errorf("%s/%s: not valid PowerShell: %s", tn, name, out)
			}
		}
	}
}

// The generated invocation has to pass switches and the credential to the script as parameters.
// It is executed with PowerShell: only the Invoke-ALVD prelude is replaced (no Windows needed).
func TestInvokeScriptRuns(t *testing.T) {
	pwsh, err := exec.LookPath("pwsh")
	if err != nil {
		t.Skip("pwsh is not installed")
	}
	tmp := t.TempDir()
	if err := os.MkdirAll(filepath.Join(tmp, "alvd"), 0700); err != nil {
		t.Fatal(err)
	}
	probe := `param([switch]$DeferDataDisks, [System.Management.Automation.PSCredential]$VMCred)
$pass = if ($VMCred) { $VMCred.GetNetworkCredential().Password } else { '' }
"switch=$DeferDataDisks user=$($VMCred.UserName) pass=$pass"`
	if err := os.WriteFile(filepath.Join(tmp, "alvd", "probe.ps1"), []byte(probe), 0600); err != nil {
		t.Fatal(err)
	}

	target := targets["remote"]
	cred := VMCredential{VMUsername: "Administrator", VMPassword: `it's "x" $1`}
	cases := []struct {
		inv  Invocation
		want string
	}{
		{Invocation{Script: "probe.ps1"}, "switch=False user= pass="},
		{Invocation{Script: "probe.ps1", Switches: []string{"DeferDataDisks"}}, "switch=True user= pass="},
		{Invocation{Script: "probe.ps1", CredentialParam: "VMCred", Credential: cred}, `switch=False user=Administrator pass=it's "x" $1`},
	}
	for _, c := range cases {
		script := target.InvokeScript(c.inv)
		// replace the prelude (session) by a local Invoke-ALVD and drop the session cleanup
		script = strings.Replace(script, target.Prelude(), "function Invoke-ALVD { param([scriptblock]$ScriptBlock, [object[]]$ArgumentList) Invoke-Command -ScriptBlock $ScriptBlock -ArgumentList $ArgumentList }\n", 1)
		script = strings.Replace(script, target.Cleanup(), "", 1)
		cmd := exec.Command(pwsh, "-NoProfile", "-Command", "$ErrorActionPreference='Stop'\n"+script)
		cmd.Env = append(os.Environ(), "TEMP="+tmp)
		out, err := cmd.CombinedOutput()
		if err != nil || !strings.Contains(string(out), c.want) {
			t.Errorf("want %q in the output (err=%v):\n%s", c.want, err, out)
		}
	}
}
