package host

import (
	"encoding/base64"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"alvd/internal/msg"
)

func reply(json string) string {
	return "warning: noise\r\n" + browsePrefix + base64.StdEncoding.EncodeToString([]byte(json)) + "\r\n"
}

func TestParseBrowseOutput(t *testing.T) {
	l, err := ParseBrowseOutput(reply(`{"error":"","message":"","path":"D:\\ISO","parent":"D:\\","notFound":true,"selected":"","truncated":false,"entries":[
		{"name":"b.iso","path":"D:\\ISO\\b.iso","isDir":false,"size":5,"modified":"2026-01-02 03:04","label":""},
		{"name":"評価版","path":"D:\\ISO\\評価版","isDir":true,"size":0,"modified":"","label":""},
		{"name":"A.iso","path":"D:\\ISO\\A.iso","isDir":false,"size":9,"modified":"","label":""}]}`), `D:\ISO\x`)
	if err != nil {
		t.Fatal(err)
	}
	if l.Path != `D:\ISO` || l.Parent != `D:\` || !l.NotFound {
		t.Errorf("unexpected listing: %+v", l)
	}
	// folders first, then by name without regard to case; non-ASCII names survive
	var names []string
	for _, e := range l.Entries {
		names = append(names, e.Name)
	}
	if strings.Join(names, ",") != "評価版,A.iso,b.iso" {
		t.Errorf("unexpected order: %v", names)
	}
}

func TestParseBrowseOutputErrors(t *testing.T) {
	cases := map[string]struct {
		out  string
		code string
	}{
		"denied":  {reply(`{"error":"denied","message":"Access is denied","entries":[]}`), msg.BrowseDenied},
		"failed":  {reply(`{"error":"failed","message":"boom","entries":[]}`), msg.BrowseFailed},
		"nothing": {"New-PSSession : connection failed\r\n", msg.BrowseFailed},
		"base64":  {browsePrefix + "!!!\n", msg.BrowseFailed},
		"json":    {reply(`not json`), msg.BrowseFailed},
	}
	for name, c := range cases {
		_, err := ParseBrowseOutput(c.out, `C:\x`)
		if me, ok := msg.As(err); !ok || me.Code != c.code {
			t.Errorf("%s: unexpected error %v", name, err)
		}
	}
}

func TestBrowsePathValidation(t *testing.T) {
	if NormalizeBrowsePath(` "C:\Virtual Hard Disks\" `) != `C:\Virtual Hard Disks\` {
		t.Error("blanks and quotation marks must be removed")
	}
	for _, bad := range []string{"C:\\a\nb", "C:\\a\x00", strings.Repeat("a", 3000)} {
		if me, ok := msg.As(ValidateBrowsePath(bad)); !ok || me.Code != msg.BrowseInvalid {
			t.Errorf("%q must be rejected", bad)
		}
	}
	if err := ValidateBrowsePath(`\\nas\iso\評価版`); err != nil {
		t.Errorf("UNC / non-ASCII paths are valid: %v", err)
	}
}

// The path is a quoted literal and a script argument, never code.
func TestBrowseScriptQuotesThePath(t *testing.T) {
	for name, target := range targets {
		s := target.BrowseScript(`D:\it's; calc "x"`)
		if !strings.Contains(s, `'D:\it''s; calc "x"'`) {
			t.Errorf("%s: the path is not quoted correctly:\n%s", name, s)
		}
		if !strings.Contains(s, "Invoke-ALVD") || !strings.Contains(s, browsePrefix) {
			t.Errorf("%s: unexpected script", name)
		}
		if len(s) > 12000 {
			t.Errorf("%s: the script is too large (%d)", name, len(s))
		}
	}
}

// ---- runs the generated scripts for real (needs pwsh; they are skipped when it is not installed) ----

func pwshPath(t *testing.T) string {
	t.Helper()
	pw, err := exec.LookPath("pwsh")
	if err != nil {
		t.Skip("pwsh is not installed")
	}
	return pw
}

// runPwsh runs a script like pwsh.Run does and returns its output and exit error.
func runPwsh(t *testing.T, script string) (string, error) {
	t.Helper()
	out, err := exec.Command(pwshPath(t), "-NoProfile", "-NonInteractive", "-Command", script).CombinedOutput()
	return string(out), err
}

// withoutAdminCheck removes the administrator check of the local prelude (it needs Windows types).
func withoutAdminCheck(script string) string {
	i := strings.Index(script, "$alvdPrincipal")
	j := strings.Index(script, "function Invoke-ALVD")
	if i < 0 || j < i {
		return script
	}
	return script[:i] + script[j:]
}

// mockHyperV stands in for the cmdlets that only exist on a Hyper-V host.
const mockHyperV = `
function Get-VMSwitch {
  [pscustomobject]@{ Name='ExtSwitch'; SwitchType='External'; NetAdapterInterfaceDescription='Intel(R) I350' }
  [pscustomobject]@{ Name='Int1'; SwitchType='Internal'; NetAdapterInterfaceDescription=$null }
}
function Get-NetAdapter { param([switch]$Physical)
  [pscustomobject]@{ Name='Ethernet'; InterfaceDescription='Intel(R) I350'; Status='Up'; LinkSpeed='1 Gbps' }
  [pscustomobject]@{ Name='Ethernet 2'; InterfaceDescription='Realtek'; Status='Up'; LinkSpeed='10 Gbps' }
}
`

func TestBrowseScriptRunsWithPwsh(t *testing.T) {
	dir := t.TempDir()
	_ = os.MkdirAll(filepath.Join(dir, "評価版"), 0o755)
	_ = os.WriteFile(filepath.Join(dir, "a.iso"), []byte("12345"), 0o644)
	out, err := runPwsh(t, withoutAdminCheck(Target{IsLocal: true}.BrowseScript(dir+"/missing")))
	if err != nil {
		t.Fatalf("pwsh failed: %v\n%s", err, out)
	}
	l, err := ParseBrowseOutput(out, dir)
	if err != nil || !l.NotFound || len(l.Entries) != 2 || !l.Entries[0].IsDir || l.Entries[0].Name != "評価版" {
		t.Errorf("unexpected result: %+v, %v", l, err)
	}
}

func TestNetworkScriptRunsWithPwsh(t *testing.T) {
	out, err := runPwsh(t, mockHyperV+withoutAdminCheck(Target{IsLocal: true}.NetworkScript()))
	if err != nil {
		t.Fatalf("pwsh failed: %v\n%s", err, out)
	}
	n, err := ParseNetworkOutput(out)
	if err != nil || len(n.Switches) != 2 || len(n.Adapters) != 2 {
		t.Fatalf("unexpected result: %+v, %v", n, err)
	}
	if n.Switches[0].Name != "ExtSwitch" || n.Adapters[0].UsedBy != "ExtSwitch" || n.Adapters[1].UsedBy != "" {
		t.Errorf("unexpected content: %+v", n)
	}
}

// Whatever goes wrong (no Hyper-V module, the session cannot be opened, not an administrator ...),
// the script must still END NORMALLY and say why - not die with "exit status 1" and no reason.
func TestScriptsReportEveryFailureWithItsReason(t *testing.T) {
	pwshPath(t)
	secret := "S3cret-Pass-123"
	cases := map[string]string{
		// the cmdlets do not exist on this machine
		"no Hyper-V module": withoutAdminCheck(Target{IsLocal: true}.NetworkScript()),
		// the administrator check / Windows types of the local prelude fail on this OS
		"local prelude fails": Target{IsLocal: true}.NetworkScript(),
		// the session to the host cannot be opened
		"session fails": Target{Host: "127.0.0.1", Port: "5985", Username: "Administrator", Password: secret}.NetworkScript(),
	}
	for name, script := range cases {
		out, err := runPwsh(t, script)
		if err != nil {
			t.Errorf("%s: PowerShell must end normally, got %v\n%s", name, err, out)
			continue
		}
		_, perr := ParseNetworkOutput(out)
		me, ok := msg.As(perr)
		if !ok || me.Code != msg.NetworkFailed || me.Params["detail"] == "" {
			t.Errorf("%s: the reason is missing: %v", name, perr)
		}
		if strings.Contains(out, secret) {
			t.Errorf("%s: the password must not be in the output", name)
		}
	}
	// the same for the folder listing
	out, err := runPwsh(t, Target{Host: "127.0.0.1", Port: "5985", Username: "u", Password: secret}.BrowseScript(`D:\`))
	if err != nil {
		t.Fatalf("PowerShell must end normally: %v\n%s", err, out)
	}
	if _, perr := ParseBrowseOutput(out, `D:\`); msgCode(perr) != msg.BrowseFailed {
		t.Errorf("the reason is missing: %v", perr)
	}
}

func msgCode(err error) string {
	if me, ok := msg.As(err); ok {
		return me.Code
	}
	return ""
}

func TestOutputTail(t *testing.T) {
	if outputTail("") != "" || outputTail(" \r\n ") != "" {
		t.Error("nothing to show")
	}
	got := outputTail("a\r\nb\r\n\r\nc\r\nd\r\ne\r\nf\r\ng\r\nh\r\ni\r\nj\r\n")
	if !strings.HasPrefix(got, "\n") || strings.Contains(got, "\na\n") || !strings.HasSuffix(got, "j") {
		t.Errorf("only the last lines are expected: %q", got)
	}
	if len([]rune(outputTail(strings.Repeat("x", 5000)))) > 1300 {
		t.Error("the tail must be cut")
	}
}

func netOut(json string) string {
	return "noise\r\n" + networkPrefix + base64.StdEncoding.EncodeToString([]byte(json)) + "\r\n"
}

func TestParseNetworkOutput(t *testing.T) {
	n, err := ParseNetworkOutput(netOut(`{"error":"","message":"","switches":[
		{"name":"vSwitch-内部","type":"Internal","adapter":""},
		{"name":"b-ext","type":"External","adapter":"Intel(R) I350"},
		{"name":"A-ext","type":"External","adapter":""}],
		"adapters":[{"name":"Ethernet 2","description":"d","status":"Up","linkSpeed":"1 Gbps","usedBy":"b-ext"},
		{"name":"Ethernet","description":"d","status":"Up","linkSpeed":"10 Gbps","usedBy":""}]}`))
	if err != nil {
		t.Fatal(err)
	}
	var sw []string
	for _, s := range n.Switches {
		sw = append(sw, s.Name)
	}
	// external switches first, then by name; non-ASCII names survive
	if strings.Join(sw, ",") != "A-ext,b-ext,vSwitch-内部" {
		t.Errorf("unexpected order: %v", sw)
	}
	if n.Adapters[0].Name != "Ethernet" || n.Adapters[1].UsedBy != "b-ext" {
		t.Errorf("unexpected adapters: %+v", n.Adapters)
	}
}

func TestParseNetworkOutputEmptyAndErrors(t *testing.T) {
	n, err := ParseNetworkOutput(netOut(`{"error":"","message":"","switches":[],"adapters":[]}`))
	if err != nil || n.Switches == nil || n.Adapters == nil {
		t.Errorf("empty lists must be empty arrays, not null: %+v, %v", n, err)
	}
	for name, out := range map[string]string{
		"failed":  netOut(`{"error":"failed","message":"Get-VMSwitch is not recognized"}`),
		"nothing": "Hyper-V module is missing\r\n",
		"json":    netOut(`x`),
	} {
		if _, err := ParseNetworkOutput(out); err == nil {
			t.Errorf("%s: an error is expected", name)
		}
	}
	// the message of a failure is carried to the screen
	_, err = ParseNetworkOutput(netOut(`{"error":"failed","message":"boom"}`))
	if me, ok := msg.As(err); !ok || me.Code != msg.NetworkFailed || me.Params["detail"] != "boom" {
		t.Errorf("unexpected error: %v", err)
	}
}

func TestNetworkScriptReadsOnly(t *testing.T) {
	for name, target := range targets {
		s := target.NetworkScript()
		if !strings.Contains(s, "Get-VMSwitch") || !strings.Contains(s, "Get-NetAdapter -Physical") || !strings.Contains(s, networkPrefix) {
			t.Errorf("%s: unexpected script", name)
		}
		for _, forbidden := range []string{"New-VMSwitch", "Remove-VMSwitch", "Set-VMSwitch", "Set-NetAdapter", "Disable-NetAdapter", "Enable-NetAdapter", "Rename-NetAdapter"} {
			if strings.Contains(s, forbidden) {
				t.Errorf("%s: the script must only read (%s)", name, forbidden)
			}
		}
	}
}

// A refused sign-in has its own code (the screen explains what to check); other failures keep theirs.
func TestRefusedSignInGetsItsOwnCode(t *testing.T) {
	denied := "Connecting to remote server 192.0.2.10 failed with the following error message : Access is denied. [AccessDenied,PSSessionOpenFailed]"
	if _, err := ParseNetworkOutput(netOut(`{"error":"failed","message":"` + denied + `"}`)); msgCode(err) != msg.HostAccessDenied {
		t.Errorf("network: unexpected %v", err)
	}
	if _, err := ParseBrowseOutput(reply(`{"error":"failed","message":"`+denied+`"}`), `D:\`); msgCode(err) != msg.HostAccessDenied {
		t.Errorf("browse: unexpected %v", err)
	}
	// a folder that cannot be read, and any other failure, are not a sign-in problem
	if _, err := ParseBrowseOutput(reply(`{"error":"denied","message":"Access to the path is denied."}`), `D:\x`); msgCode(err) != msg.BrowseDenied {
		t.Errorf("folder: unexpected %v", err)
	}
	if _, err := ParseNetworkOutput(netOut(`{"error":"failed","message":"The term Get-VMSwitch is not recognized"}`)); msgCode(err) != msg.NetworkFailed {
		t.Errorf("other: unexpected %v", err)
	}
}
