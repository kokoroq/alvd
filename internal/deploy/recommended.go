package deploy

import (
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"alvd/internal/config"
	"alvd/internal/host"
	"alvd/internal/msg"
)

// PSCredential parameters of the scripts that talk to the VM.
const (
	paramVMCred     = "VMCred"
	paramCredential = "Credential"
)

// RunPhase runs one phase of the recommended deploy on the Hyper-V host:
// Phase.1 creates the VM (build.ps1), Phase.2 configures it (setup.ps1).
func RunPhase(r *Runner, vars config.Variables) error {
	defer r.removeLocalConfig()
	r.Log.Infof("Phase: %s", vars.CurrentPhase)

	if err := r.begin(vars); err != nil {
		return err
	}

	switch vars.CurrentPhase {
	case config.PhaseRecommended1:
		return r.runScript(vars, nil, host.Invocation{Script: "build.ps1"})

	case config.PhaseRecommended2:
		if err := r.requireVMCredential(); err != nil {
			return err
		}
		if err := config.ValidateNTPServers(vars.NTPServers); err != nil {
			return err
		}
		if err := config.ValidateTimeZone(vars.TimeZone); err != nil {
			return err
		}
		return r.runScript(vars, nil, host.Invocation{
			Script:          "setup.ps1",
			CredentialParam: paramVMCred,
			Credential:      r.VM,
		})
	}
	return msg.New(msg.PhaseUnsupported, msg.Params{"phase": vars.CurrentPhase}, "unsupported phase: %s", vars.CurrentPhase)
}

// vmTestResultFile is written by test-vmconnection.ps1 on the Hyper-V host.
const vmTestResultFile = "result_vmconnect.json"

const (
	vmTestMaxRetries = 2
	vmTestWait       = 15 * time.Second
)

// vmTestResult is the content of result_vmconnect.json.
type vmTestResult struct {
	Success bool   `json:"success"`
	Error   string `json:"error"`
}

// TestVM checks that the credential of the VM is accepted (PowerShell Direct).
// A failure of the authentication itself is reported as a *msg.Error.
func TestVM(r *Runner, vars config.Variables) error {
	defer r.removeLocalConfig()

	if !r.Target.IsSet() {
		return msg.New(msg.HostNoLogin, nil, "no login information for the Windows Server (Hyper-V) host")
	}
	r.Log.Infof("Target: %s", r.Target.Describe())
	r.Log.Infof("VM name: %s, VM user: %s", vars.NodeName, r.VM.VMUsername)
	if !r.VM.IsSet() {
		return msg.New(msg.VMCredMissing, nil, "no credentials for the Azure Local virtual machine")
	}

	err := r.runScript(vars, nil, host.Invocation{
		Script:          "test-vmconnection.ps1",
		CredentialParam: paramCredential,
		Credential:      r.VM,
	})
	if err != nil {
		return err
	}

	r.Log.Infof("Waiting %s for the test script to finish", vmTestWait)
	r.Sleep(vmTestWait)

	for i := 0; i < vmTestMaxRetries; i++ {
		step := fmt.Sprintf("Read the test result (attempt %d/%d)", i+1, vmTestMaxRetries)
		out, err := r.runOutput(step, r.Target.ReadFileScript(vmTestResultFile))
		if err != nil {
			return err
		}

		data := strings.TrimSpace(out)
		if data != "" {
			var result vmTestResult
			if err := json.Unmarshal([]byte(data), &result); err != nil {
				r.Log.Errorf("Failed to parse the test result: %v", err)
				return msg.New(msg.VMTestParseFailed, nil, "failed to parse the test result: %v", err)
			}
			if result.Success {
				r.Log.Infof("Authentication to the VM succeeded")
				return nil
			}
			// result.Error is the (host-localized) reason reported by the test script
			reason := strings.TrimSpace(result.Error)
			return msg.New(msg.VMTestAuthFailed, msg.Params{"reason": reason}, "authentication to the VM failed: %s", reason)
		}

		if i < vmTestMaxRetries-1 {
			r.Log.Infof("The test result is not available yet; retrying in %s", vmTestWait)
			r.Sleep(vmTestWait)
		}
	}
	return msg.New(msg.VMTestTimeout, nil, "could not get the VM connection test result (timeout)")
}
