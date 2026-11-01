package main

import (
	wailsruntime "github.com/wailsapp/wails/v2/pkg/runtime"

	"alvd/internal/applog"
	"alvd/internal/config"
	"alvd/internal/deploy"
	"alvd/internal/host"
	"alvd/internal/msg"
	"alvd/internal/unattend"
)

// EventAutoProgress is the event the frontend listens to for the progress of the auto deploy.
// Its payload is {"stage": <deploy.Stage>, "state": <deploy.State>}.
const EventAutoProgress = "alvd:auto-progress"

// lockDeploy allows only one deployment at a time; the returned function releases the lock.
func (a *App) lockDeploy() (unlock func(), ok bool) {
	if !a.deployMu.TryLock() {
		return nil, false
	}
	return a.deployMu.Unlock, true
}

// RunRemotePS runs one phase of the recommended deploy on the Hyper-V host:
// Phase.1 creates the VM (build.ps1), Phase.2 configures it (setup.ps1).
//
// Everything that happens is written to a log file. The result returned to the frontend contains
// no PowerShell output: only the summary message and the location of the log file.
func (a *App) RunRemotePS(vars ALVDVariables) ToFrontend {
	unlock, ok := a.lockDeploy()
	if !ok {
		return ToFrontend{Code: msg.Busy}
	}
	defer unlock()

	// Log name and messages that depend on the phase
	action, failCode, successCode := "run-script", msg.Unexpected, ""
	switch vars.CurrentPhase {
	case config.PhaseRecommended1:
		action, failCode, successCode = "create", msg.CreateFailed, msg.CreateSuccess
	case config.PhaseRecommended2:
		action, failCode, successCode = "setup", msg.SetupFailed, msg.SetupSuccess
	}

	lg := applog.New(appVersion, action, a.target.Password, a.vmCred.VMPassword)
	defer lg.Close()

	r := deploy.NewRunner(a.target, a.vmCred, lg)
	if err := deploy.RunPhase(r, vars); err != nil {
		return fail(lg, failCode, err)
	}
	return succeed(lg, true, successCode, nil)
}

// RunAutoDeploy runs the auto deploy: VM creation, unattended OS installation (Autounattend.xml),
// data disk creation and VM setup in one run. The progress is sent as EventAutoProgress events.
// adminPassword is the password of the administrator of the guest OS (set by Autounattend.xml).
func (a *App) RunAutoDeploy(vars ALVDVariables, adminPassword string) ToFrontend {
	unlock, ok := a.lockDeploy()
	if !ok {
		return ToFrontend{Code: msg.Busy}
	}
	defer unlock()

	lg := applog.New(appVersion, "auto-deploy", a.target.Password, adminPassword)
	defer lg.Close()

	a.vmCred = host.VMCredential{VMUsername: unattend.AdministratorAccount, VMPassword: adminPassword}
	r := deploy.NewRunner(a.target, a.vmCred, lg)
	if err := deploy.RunAuto(r, vars, adminPassword, a.emitAutoProgress); err != nil {
		return fail(lg, msg.AutoFailed, err)
	}
	return succeed(lg, true, msg.AutoSuccess, nil)
}

// emitAutoProgress sends the progress of the auto deploy to the frontend.
func (a *App) emitAutoProgress(stage deploy.Stage, state deploy.State) {
	if a.ctx == nil {
		return
	}
	wailsruntime.EventsEmit(a.ctx, EventAutoProgress, map[string]string{"stage": string(stage), "state": string(state)})
}

// TestVMCredential checks that the stored VM credential is accepted by the VM (recommended deploy, Phase.2).
func (a *App) TestVMCredential(vars ALVDVariables) ToFrontend {
	unlock, ok := a.lockDeploy()
	if !ok {
		return ToFrontend{Code: msg.Busy}
	}
	defer unlock()

	lg := applog.New(appVersion, "vm-connection-test", a.target.Password, a.vmCred.VMPassword)
	defer lg.Close()

	r := deploy.NewRunner(a.target, a.vmCred, lg)
	if err := deploy.TestVM(r, vars); err != nil {
		return fail(lg, msg.VMTestError, err)
	}
	return succeed(lg, false, msg.VMTestOK, nil)
}
