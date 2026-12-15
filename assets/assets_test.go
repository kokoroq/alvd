package assets

import (
	"strings"
	"testing"
)

// Everything the workflows send to the Hyper-V host must be embedded.
func TestAssetsAreEmbedded(t *testing.T) {
	for _, name := range []string{
		"alvd-common.ps1", "build.ps1", "setup.ps1", "test-vmconnection.ps1",
		"new-unattend-iso.ps1", "install-os.ps1", "add-datadisks.ps1", "Autounattend.xml",
	} {
		data, err := Read(name)
		if err != nil || len(data) == 0 {
			t.Errorf("%s is not embedded (%v)", name, err)
		}
	}
}

// Every script that uses the shared functions has to dot-source the common script,
// and the common script has to define what the scripts call.
func TestScriptsUseTheCommonScript(t *testing.T) {
	common, _ := Read("alvd-common.ps1")
	for _, fn := range []string{"Import-ALVDConfig", "Disable-ALVDTimeSync", "New-ALVDDataDisks", "Get-ALVDUnattendIsoPath", "Get-ALVDGuestSetupState", "Wait-ALVDOSReady"} {
		if !strings.Contains(string(common), "function "+fn) {
			t.Errorf("alvd-common.ps1 does not define %s", fn)
		}
	}
	for _, name := range []string{"build.ps1", "setup.ps1", "test-vmconnection.ps1", "new-unattend-iso.ps1", "install-os.ps1", "add-datadisks.ps1"} {
		data, _ := Read(name)
		text := string(data)
		if !strings.Contains(text, `alvd-common.ps1`) {
			t.Errorf("%s does not load alvd-common.ps1", name)
		}
		// the duplicated code must stay in the common script
		if strings.Contains(text, `alvd.json"`) || strings.Contains(text, "Disable-VMIntegrationService") {
			t.Errorf("%s repeats code of alvd-common.ps1", name)
		}
	}
}

// install-os.ps1 must wait for the completion of Windows Setup (not only for a successful login),
// otherwise the VM setup starts while the OS is still being installed and restarted.
func TestInstallOSWaitsForSetupCompletion(t *testing.T) {
	data, _ := Read("install-os.ps1")
	if !strings.Contains(string(data), "Wait-ALVDOSReady") {
		t.Error("install-os.ps1 does not wait with Wait-ALVDOSReady")
	}
	common, _ := Read("alvd-common.ps1")
	for _, want := range []string{"IMAGE_STATE_COMPLETE", "SystemSetupInProgress", "OOBEInProgress", "BootTime"} {
		if !strings.Contains(string(common), want) {
			t.Errorf("alvd-common.ps1 does not check %s", want)
		}
	}
}

// setup.ps1 sets the time zone from alvd.json (timeZone) and stops on an unknown one.
func TestSetupConfiguresTheTimeZone(t *testing.T) {
	data, _ := Read("setup.ps1")
	text := string(data)
	for _, want := range []string{"$ALPARAM.timeZone", "Get-TimeZone -ListAvailable", "Set-TimeZone -Id", "-ErrorAction Stop"} {
		if !strings.Contains(text, want) {
			t.Errorf("setup.ps1 does not contain %q", want)
		}
	}
	// an empty value must leave the time zone alone
	if !strings.Contains(text, "IsNullOrEmpty($TimeZone)") {
		t.Error("setup.ps1 must skip the time zone when it is empty")
	}
}
