//go:build windows

package pwsh

import (
	"os/exec"
	"syscall"
)

// createNoWindow is the CREATE_NO_WINDOW process creation flag.
const createNoWindow = 0x08000000

// hideWindow makes sure that the PowerShell console is never shown (ALVD is a GUI application;
// without this flag every powershell.exe it starts opens a console window in front of ALVD).
func hideWindow(cmd *exec.Cmd) {
	cmd.SysProcAttr = &syscall.SysProcAttr{
		HideWindow:    true,
		CreationFlags: createNoWindow,
	}
}
