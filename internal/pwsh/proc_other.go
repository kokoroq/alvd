//go:build !windows

package pwsh

import "os/exec"

// hideWindow does nothing: there is no console window to hide on this OS.
func hideWindow(cmd *exec.Cmd) {}
