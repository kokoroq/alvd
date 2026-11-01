// Package deploy runs the deployment workflows on the Hyper-V host:
// the recommended deploy (Phase.1 / Phase.2 / VM connection test) and the auto deploy.
//
// Every workflow is built from the same two steps of a Runner: send the assets to the host,
// then run one of the scripts there.
package deploy

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"

	"alvd/assets"
	"alvd/internal/applog"
	"alvd/internal/config"
	"alvd/internal/host"
	"alvd/internal/msg"
	"alvd/internal/pwsh"
)

// commonScript is sent together with every script (the scripts dot-source it).
const commonScript = "alvd-common.ps1"

// ExecFunc runs a PowerShell script on the client machine and records the step in the log.
type ExecFunc func(lg *applog.Log, step, script string) (string, error)

// Runner runs scripts on the Hyper-V host.
type Runner struct {
	Target host.Target
	VM     host.VMCredential
	Log    *applog.Log

	// Exec and Sleep can be replaced (tests); NewRunner sets the real ones.
	Exec  ExecFunc
	Sleep func(time.Duration)
}

// NewRunner creates a Runner that really runs PowerShell.
func NewRunner(target host.Target, vm host.VMCredential, lg *applog.Log) *Runner {
	return &Runner{Target: target, VM: vm, Log: lg, Exec: pwsh.RunStep, Sleep: time.Sleep}
}

// begin checks the target and writes the common header of every workflow to the log.
func (r *Runner) begin(vars config.Variables) error {
	if !r.Target.IsSet() {
		return msg.New(msg.HostNoLogin, nil, "no login information for the Windows Server (Hyper-V) host")
	}
	r.Log.Infof("Target: %s", r.Target.Describe())
	r.Log.Infof("Parameters: %s", config.ForLog(vars))
	return nil
}

// requireVMCredential fails when the credential of the virtual machine is missing.
func (r *Runner) requireVMCredential() error {
	r.Log.Infof("VM user: %s", r.VM.VMUsername)
	if !r.VM.IsSet() {
		return msg.New(msg.VMCredMissing, nil, "no credentials for the Azure Local virtual machine")
	}
	return nil
}

// send saves alvd.json locally and transfers it, the common script, the given scripts and the
// extra files to the Hyper-V host.
func (r *Runner) send(vars config.Variables, extra []host.File, scripts ...string) error {
	path, data, err := config.WriteLocal(vars)
	if err != nil {
		return err
	}
	r.Log.Infof("Saved the configuration file: %s (%d bytes)", path, len(data))

	files := make([]host.File, 0, len(scripts)+len(extra)+2)
	for _, name := range append([]string{commonScript}, scripts...) {
		content, err := assets.Read(name)
		if err != nil {
			return fmt.Errorf("failed to read the asset file %s: %w", name, err)
		}
		files = append(files, host.File{Name: name, Data: content})
	}
	files = append(files, extra...)
	files = append(files, host.File{Name: config.FileName, Data: data})

	for _, f := range files {
		r.Log.Infof("Asset to transfer: %s (%d bytes)", f.Name, len(f.Data))
	}

	// The files are Base64 encoded into the transfer script, which is passed on the command line.
	// Send them in several scripts so that none of them gets near the command line limit.
	batches := r.splitTransfer(files)
	for i, batch := range batches {
		step := "Transfer the assets to the Hyper-V host"
		if len(batches) > 1 {
			step = fmt.Sprintf("%s (%d/%d)", step, i+1, len(batches))
		}
		if err := r.run(step, r.Target.TransferScript(batch)); err != nil {
			return err
		}
	}
	return nil
}

// maxTransferScriptLen is the size a transfer script may reach before the files are split into
// another script. It leaves a wide margin to the limit of pwsh.Run (long host passwords and paths included).
const maxTransferScriptLen = 18000

// splitTransfer groups the files (in order) so that every transfer script stays below
// maxTransferScriptLen. A file that is too large for a script of its own gets one anyway
// (pwsh.Run reports the error).
func (r *Runner) splitTransfer(files []host.File) [][]host.File {
	var batches [][]host.File
	var cur []host.File
	for _, f := range files {
		next := append(append([]host.File(nil), cur...), f)
		if len(cur) > 0 && len(r.Target.TransferScript(next)) > maxTransferScriptLen {
			batches = append(batches, cur)
			cur = []host.File{f}
			continue
		}
		cur = next
	}
	if len(cur) > 0 {
		batches = append(batches, cur)
	}
	return batches
}

// invoke runs a transferred script on the Hyper-V host.
func (r *Runner) invoke(inv host.Invocation) error {
	return r.run("Run "+inv.Script+" on the Hyper-V host", r.Target.InvokeScript(inv))
}

// runScript transfers the assets of one script and runs it.
func (r *Runner) runScript(vars config.Variables, extra []host.File, inv host.Invocation) error {
	if err := r.send(vars, extra, inv.Script); err != nil {
		return err
	}
	return r.invoke(inv)
}

// run executes a client-side script and turns a failure into an error that carries the output.
func (r *Runner) run(step, script string) error {
	_, err := r.runOutput(step, script)
	return err
}

func (r *Runner) runOutput(step, script string) (string, error) {
	out, err := r.Exec(r.Log, step, script)
	if err != nil {
		return out, fmt.Errorf("%s: %w\n%s", step, err, strings.TrimSpace(out))
	}
	return out, nil
}

// removeLocalConfig deletes the local copy of alvd.json (best effort; problems only go to the log).
func (r *Runner) removeLocalConfig() {
	dir, err := config.DataDir()
	if err != nil {
		r.Log.Warnf("Failed to get the settings folder: %v", err)
		return
	}
	path := filepath.Join(dir, config.FileName)
	if err := os.Remove(path); err != nil {
		if !os.IsNotExist(err) {
			r.Log.Warnf("%s could not be deleted: %v", path, err)
		}
		return
	}
	r.Log.Infof("Deleted %s", path)
}
