package deploy

import (
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"alvd/internal/applog"
	"alvd/internal/config"
	"alvd/internal/host"
	"alvd/internal/msg"
)

const (
	hostPassword  = "HostPassw0rd!x"
	adminPassword = "Adm1n!Passw0rd#2026"
)

// call is one PowerShell script that the runner asked to run.
type call struct{ step, script string }

type fake struct {
	calls  []call
	failOn string // step name (substring) that fails
	reply  map[string]string
}

func (f *fake) exec(_ *applog.Log, step, script string) (string, error) {
	f.calls = append(f.calls, call{step, script})
	if f.failOn != "" && strings.Contains(step, f.failOn) {
		return "boom", errors.New("exit status 1")
	}
	for key, out := range f.reply {
		if strings.Contains(step, key) {
			return out, nil
		}
	}
	return "", nil
}

func (f *fake) steps() []string {
	var s []string
	for _, c := range f.calls {
		s = append(s, c.step)
	}
	return s
}

// newRunner isolates the log and settings folders in a temp directory and returns the log path.
func newRunner(t *testing.T, f *fake) (*Runner, *applog.Log) {
	t.Helper()
	dir := t.TempDir()
	t.Setenv("XDG_STATE_HOME", dir)
	t.Setenv("XDG_CONFIG_HOME", filepath.Join(dir, "cfg"))
	t.Setenv("HOME", dir)
	t.Setenv("LOCALAPPDATA", dir)
	t.Setenv("APPDATA", filepath.Join(dir, "cfg"))
	lg := applog.New("test", "deploy-test", hostPassword, adminPassword)
	t.Cleanup(lg.Close)
	r := NewRunner(host.Target{Host: "hv01", Port: "5985", Username: "admin", Password: hostPassword},
		host.VMCredential{VMUsername: "u", VMPassword: "p"}, lg)
	r.Exec = f.exec
	r.Sleep = func(time.Duration) {}
	return r, lg
}

func autoVars() config.Variables {
	return config.Variables{
		SelectSwitch: "new", NewExternalSwitchName: "vSwitch", NetworkAdapterName: "Ethernet",
		VHDXPath: `D:\VHD\`, VMConfigPath: `D:\VM\`, ISOPath: `D:\ISO\AzureLocal.iso`,
		NodeName: "AZL-Node01", VCPUCount: "8", VMMemory: "32", BootDiskSize: "127", S2DDiskCount: "4", S2DDiskSize: "1024",
		ComputerName: "AL-Node1", IPv4Address: "192.168.1.100", PrefixLength: "24", DefaultGateway: "192.168.1.1",
		DNSAddress: "192.168.1.1", NTPServers: "ntp.nict.jp",
	}
}

func TestRunAutoOrderAndProgress(t *testing.T) {
	f := &fake{}
	r, _ := newRunner(t, f)

	var events []string
	err := RunAuto(r, autoVars(), adminPassword, func(s Stage, st State) { events = append(events, string(s)+":"+string(st)) })
	if err != nil {
		t.Fatal(err)
	}

	// scripts that are run on the host, in order
	var ran []string
	for _, s := range f.steps() {
		if strings.HasPrefix(s, "Run ") {
			ran = append(ran, strings.TrimSuffix(strings.TrimPrefix(s, "Run "), " on the Hyper-V host"))
		}
	}
	want := []string{"build.ps1", "new-unattend-iso.ps1", "install-os.ps1", "add-datadisks.ps1", "setup.ps1"}
	if strings.Join(ran, ",") != strings.Join(want, ",") {
		t.Errorf("scripts ran in the wrong order: %v", ran)
	}

	// the data disks are created after the OS installation, not by build.ps1
	if !strings.Contains(callScript(f, "Run build.ps1"), "'DeferDataDisks'") {
		t.Error("build.ps1 must be run with -DeferDataDisks")
	}

	if len(events) != 2*len(AutoStages) || events[0] != "createVM:running" || events[len(events)-1] != "setup:done" {
		t.Errorf("unexpected progress events: %v", events)
	}
	if r.VM.VMUsername != "Administrator" || r.VM.VMPassword != adminPassword {
		t.Errorf("the VM credential must be the administrator: %+v", r.VM)
	}
}

func callScript(f *fake, step string) string {
	for _, c := range f.calls {
		if c.step == step+" on the Hyper-V host" {
			return c.script
		}
	}
	return ""
}

func TestRunAutoStopsAtFailedStage(t *testing.T) {
	f := &fake{failOn: "install-os.ps1"}
	r, _ := newRunner(t, f)

	var events []string
	err := RunAuto(r, autoVars(), adminPassword, func(s Stage, st State) { events = append(events, string(s)+":"+string(st)) })
	if err == nil {
		t.Fatal("expected an error")
	}
	if _, isMsg := msg.As(err); isMsg {
		t.Error("a script failure is not a user-facing validation error")
	}
	if got := events[len(events)-1]; got != "installOS:failed" {
		t.Errorf("last event = %s", got)
	}
	for _, s := range f.steps() {
		if strings.Contains(s, "add-datadisks") || strings.Contains(s, "setup.ps1") {
			t.Errorf("no later stage may run after a failure: %s", s)
		}
	}
}

func TestRunAutoValidation(t *testing.T) {
	cases := map[string]func(*config.Variables, *string){
		"computerName": func(v *config.Variables, _ *string) { v.ComputerName = "bad name" },
		"ntp":          func(v *config.Variables, _ *string) { v.NTPServers = "a b; $(x)" },
		"password":     func(_ *config.Variables, p *string) { *p = "  " },
		"weakPassword": func(_ *config.Variables, p *string) { *p = "Abcdefgh1!" }, // shorter than 14 characters
		"timeZone":     func(v *config.Variables, _ *string) { v.TimeZone = "Tokyo'; calc" },
	}
	wantCode := map[string]string{"computerName": msg.ComputerNameInvalid, "ntp": msg.NTPInvalid, "password": msg.PasswordRequired, "weakPassword": msg.PasswordComplexity, "timeZone": msg.TimeZoneInvalid}
	for name, mutate := range cases {
		f := &fake{}
		r, _ := newRunner(t, f)
		vars, pw := autoVars(), adminPassword
		mutate(&vars, &pw)
		err := RunAuto(r, vars, pw, nil)
		me, ok := msg.As(err)
		if !ok || me.Code != wantCode[name] {
			t.Errorf("%s: unexpected error %v", name, err)
		}
		if len(f.calls) != 0 {
			t.Errorf("%s: nothing may run on the host when the input is invalid", name)
		}
	}
}

// Passwords may be part of the scripts that are sent to the host, but never of the log.
func TestSecretsNeverReachTheLog(t *testing.T) {
	f := &fake{}
	r, lg := newRunner(t, f)
	if err := RunAuto(r, autoVars(), adminPassword, nil); err != nil {
		t.Fatal(err)
	}
	path := lg.Path()
	lg.Close()
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	for _, secret := range []string{hostPassword, adminPassword} {
		if strings.Contains(string(data), secret) {
			t.Errorf("the log contains a password:\n%s", data)
		}
	}
}

// Every script that is passed on the command line must stay below the limit of pwsh.Run
// (also with the longest values the UI accepts).
func TestScriptSizesStayBelowTheLimit(t *testing.T) {
	f := &fake{}
	r, _ := newRunner(t, f)
	r.Target.Password = strings.Repeat("p", 64)
	vars := autoVars()
	vars.VHDXPath = `D:\` + strings.Repeat("VeryLongFolder\\", 8)
	vars.VMConfigPath = vars.VHDXPath
	vars.ISOPath = vars.VHDXPath + "AzureLocal.iso"

	if err := RunAuto(r, vars, adminPassword, nil); err != nil {
		t.Fatal(err)
	}
	vars.CurrentPhase = config.PhaseRecommended2
	if err := RunPhase(r, vars); err != nil {
		t.Fatal(err)
	}
	vars.CurrentPhase = config.PhaseRecommended1
	if err := RunPhase(r, vars); err != nil {
		t.Fatal(err)
	}

	largest := 0
	for _, c := range f.calls {
		if n := len(c.script); n > largest {
			largest = n
		}
	}
	t.Logf("largest script: %d bytes", largest)
	if largest > 26000 {
		t.Errorf("the largest script (%d bytes) is too close to the command line limit", largest)
	}
}

func TestRunPhaseRecommended(t *testing.T) {
	f := &fake{}
	r, _ := newRunner(t, f)
	vars := autoVars()
	vars.CurrentPhase = config.PhaseRecommended1
	if err := RunPhase(r, vars); err != nil {
		t.Fatal(err)
	}
	// the assets are sent in one or more transfer scripts (split by size), followed by build.ps1
	got := f.steps()
	if len(got) < 2 || got[len(got)-1] != "Run build.ps1 on the Hyper-V host" {
		t.Errorf("unexpected steps: %v", got)
	}
	for _, step := range got[:len(got)-1] {
		if !strings.HasPrefix(step, "Transfer the assets to the Hyper-V host") {
			t.Errorf("unexpected step before build.ps1: %q (all steps: %v)", step, got)
		}
	}
	if strings.Contains(callScript(f, "Run build.ps1"), "DeferDataDisks") {
		t.Error("the recommended deploy creates the data disks in build.ps1")
	}

	// Phase.2 needs the VM credential and valid NTP servers
	vars.CurrentPhase = config.PhaseRecommended2
	r.VM = host.VMCredential{}
	if me, ok := msg.As(RunPhase(r, vars)); !ok || me.Code != msg.VMCredMissing {
		t.Error("Phase.2 without a VM credential must fail with VMCredMissing")
	}
	r.VM = host.VMCredential{VMUsername: "Administrator", VMPassword: "pw"}
	vars.NTPServers = "bad one!"
	if me, ok := msg.As(RunPhase(r, vars)); !ok || me.Code != msg.NTPInvalid {
		t.Error("Phase.2 with an invalid NTP server must fail with NTPInvalid")
	}
	vars.NTPServers = "ntp.nict.jp"
	vars.TimeZone = "bad;zone"
	if me, ok := msg.As(RunPhase(r, vars)); !ok || me.Code != msg.TimeZoneInvalid {
		t.Error("Phase.2 with an invalid time zone must fail with TimeZoneInvalid")
	}
	vars.CurrentPhase = "Phase.9"
	if me, ok := msg.As(RunPhase(r, vars)); !ok || me.Code != msg.PhaseUnsupported {
		t.Error("an unknown phase must fail with PhaseUnsupported")
	}
}

func TestRunPhaseNeedsTarget(t *testing.T) {
	f := &fake{}
	r, _ := newRunner(t, f)
	r.Target = host.Target{}
	if me, ok := msg.As(RunPhase(r, config.Variables{CurrentPhase: config.PhaseRecommended1})); !ok || me.Code != msg.HostNoLogin {
		t.Error("a missing target must fail with HostNoLogin")
	}
}

func TestTestVM(t *testing.T) {
	vars := autoVars()
	run := func(reply string) error {
		f := &fake{reply: map[string]string{"Read the test result": reply}}
		r, _ := newRunner(t, f)
		r.VM = host.VMCredential{VMUsername: "Administrator", VMPassword: "pw"}
		return TestVM(r, vars)
	}

	if err := run(`{"success": true, "output": "", "error": ""}`); err != nil {
		t.Errorf("success expected: %v", err)
	}
	me, ok := msg.As(run(`{"success": false, "output": "", "error": "The credential is invalid."}`))
	if !ok || me.Code != msg.VMTestAuthFailed || me.Params["reason"] != "The credential is invalid." {
		t.Errorf("unexpected error: %v", me)
	}
	if me, ok := msg.As(run("not json")); !ok || me.Code != msg.VMTestParseFailed {
		t.Errorf("unexpected error: %v", me)
	}
	if me, ok := msg.As(run("")); !ok || me.Code != msg.VMTestTimeout {
		t.Errorf("unexpected error: %v", me)
	}
}
