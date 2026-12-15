package deploy

import (
	"fmt"
	"strings"

	"alvd/assets"
	"alvd/internal/config"
	"alvd/internal/host"
	"alvd/internal/msg"
	"alvd/internal/unattend"
)

// Stage is one step of the auto deploy. The values are used by the UI (locale keys auto.stage.<stage>).
type Stage string

const (
	StageCreateVM    Stage = "createVM"    // virtual switch, VM and virtual NICs (build.ps1, without data disks)
	StageUnattendISO Stage = "unattendISO" // ISO image with Autounattend.xml (new-unattend-iso.ps1)
	StageInstallOS   Stage = "installOS"   // unattended OS installation (install-os.ps1)
	StageDataDisks   Stage = "dataDisks"   // data disks (S2D), added after the OS installation (add-datadisks.ps1)
	StageSetup       Stage = "setup"       // network / NTP / Hyper-V role inside the VM (setup.ps1)
)

// AutoStages lists the stages in the order they run.
var AutoStages = []Stage{StageCreateVM, StageUnattendISO, StageInstallOS, StageDataDisks, StageSetup}

// State is the state of a stage.
type State string

const (
	StateRunning State = "running"
	StateDone    State = "done"
	StateFailed  State = "failed"
)

// ProgressFunc is told when a stage starts, ends or fails (may be nil).
type ProgressFunc func(stage Stage, state State)

// autounattendTemplate is the answer file template in the assets.
const autounattendTemplate = "Autounattend.xml"

// ValidateAuto checks the values that are embedded into the generated scripts and Autounattend.xml,
// and everything the auto deploy cannot run without.
func ValidateAuto(vars config.Variables, adminPassword string) error {
	if strings.TrimSpace(vars.NodeName) == "" || strings.TrimSpace(vars.ISOPath) == "" {
		return msg.New(msg.Unexpected, nil, "the node name and the ISO path are required")
	}
	if err := config.ValidateComputerName(vars.ComputerName); err != nil {
		return err
	}
	if strings.TrimSpace(adminPassword) == "" {
		return msg.New(msg.PasswordRequired, nil, "the administrator password is required")
	}
	if err := config.ValidateAdminPassword(adminPassword); err != nil {
		return err
	}
	if err := config.ValidateNTPServers(vars.NTPServers); err != nil {
		return err
	}
	return config.ValidateTimeZone(vars.TimeZone)
}

// RunAuto runs the auto deploy: VM creation (Phase.1 without data disks), unattended OS
// installation, data disk creation and VM setup (Phase.2) in one run.
//
// The data disks (S2D) are created after the OS has been installed: disks that exist during the
// installation would confuse the disk selection of Windows Setup (Autounattend.xml installs to disk 0).
func RunAuto(r *Runner, vars config.Variables, adminPassword string, progress ProgressFunc) error {
	defer r.removeLocalConfig()

	vars.CurrentPhase = config.PhaseAuto
	if err := r.begin(vars); err != nil {
		return err
	}
	r.Log.Infof("Phase: %s", vars.CurrentPhase)
	if err := ValidateAuto(vars, adminPassword); err != nil {
		return err
	}

	// The guest is reached as the built-in administrator whose password Autounattend.xml sets.
	r.VM = host.VMCredential{VMUsername: unattend.AdministratorAccount, VMPassword: adminPassword}

	tmpl, err := assets.Read(autounattendTemplate)
	if err != nil {
		return fmt.Errorf("failed to read the asset file %s: %w", autounattendTemplate, err)
	}
	answerFile, encoded, err := unattend.Render(tmpl, unattend.Params{ComputerName: vars.ComputerName, AdministratorPassword: adminPassword})
	if err != nil {
		return err
	}
	r.Log.AddSecrets(encoded)
	r.Log.Infof("Rendered Autounattend.xml (computer name: %s, %d bytes)", vars.ComputerName, len(answerFile))

	steps := []struct {
		stage Stage
		run   func() error
	}{
		{StageCreateVM, func() error {
			return r.runScript(vars, nil, host.Invocation{Script: "build.ps1", Switches: []string{"DeferDataDisks"}})
		}},
		{StageUnattendISO, func() error {
			extra := []host.File{{Name: autounattendTemplate, Data: answerFile}}
			return r.runScript(vars, extra, host.Invocation{Script: "new-unattend-iso.ps1"})
		}},
		{StageInstallOS, func() error {
			return r.runScript(vars, nil, host.Invocation{Script: "install-os.ps1", CredentialParam: paramVMCred, Credential: r.VM})
		}},
		{StageDataDisks, func() error {
			return r.runScript(vars, nil, host.Invocation{Script: "add-datadisks.ps1"})
		}},
		{StageSetup, func() error {
			return r.runScript(vars, nil, host.Invocation{Script: "setup.ps1", CredentialParam: paramVMCred, Credential: r.VM})
		}},
	}

	for _, step := range steps {
		r.Log.Infof("Stage started: %s", step.stage)
		report(progress, step.stage, StateRunning)
		if err := step.run(); err != nil {
			r.Log.Errorf("Stage failed: %s", step.stage)
			report(progress, step.stage, StateFailed)
			return fmt.Errorf("stage %s: %w", step.stage, err)
		}
		r.Log.Infof("Stage finished: %s", step.stage)
		report(progress, step.stage, StateDone)
	}
	return nil
}

func report(progress ProgressFunc, stage Stage, state State) {
	if progress != nil {
		progress(stage, state)
	}
}
