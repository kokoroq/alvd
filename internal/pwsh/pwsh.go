// Package pwsh runs PowerShell on the client machine and builds PowerShell literals.
package pwsh

import (
	"fmt"
	"os/exec"
	"runtime"
	"strings"
	"time"

	"alvd/internal/applog"
)

// maxScriptLen is the largest script that is passed on the command line.
// The Windows limit is 32,767 characters and every double quote is escaped (doubled in size),
// so scripts stay well below it. Generators split their work into several scripts instead.
const maxScriptLen = 28000

// Quote wraps a string as a single-quoted PowerShell literal, escaping embedded quotes.
func Quote(s string) string {
	return "'" + strings.ReplaceAll(s, "'", "''") + "'"
}

// Run runs a PowerShell script on the local (client) machine and returns its combined output.
func Run(script string) (string, error) {
	if len(script) > maxScriptLen {
		return "", fmt.Errorf("the PowerShell script is too large (%d bytes, limit %d)", len(script), maxScriptLen)
	}

	var command string
	var args []string

	switch runtime.GOOS {
	case "windows":
		command = "powershell.exe"
		args = []string{"-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", script}
	case "darwin", "linux":
		command = "pwsh"
		args = []string{"-NoProfile", "-NonInteractive", "-command", script}
	default:
		return "", fmt.Errorf("unsupported OS: %s", runtime.GOOS)
	}

	cmd := exec.Command(command, args...)
	hideWindow(cmd) // never show the PowerShell window in front of ALVD
	out, err := cmd.CombinedOutput()
	return string(out), err
}

// RunStep runs a script and records the step in the log.
// The script itself is NEVER logged (it contains credentials and Base64 payloads) -
// only the step name, the elapsed time and the captured output are.
func RunStep(lg *applog.Log, step, script string) (string, error) {
	lg.Infof("PowerShell step started: %s", step)
	start := time.Now()
	out, err := Run(script)
	elapsed := time.Since(start).Round(time.Millisecond)
	if err != nil {
		lg.Errorf("PowerShell step failed: %s (%v, elapsed %s)", step, err, elapsed)
	} else {
		lg.Infof("PowerShell step finished: %s (elapsed %s)", step, elapsed)
	}
	lg.Output(step, out)
	return out, err
}
