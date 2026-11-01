// Package host describes the Hyper-V host ALVD builds on and generates the PowerShell
// that talks to it (session, asset transfer, script invocation, pre-checks).
package host

import (
	"fmt"
	"strings"

	"alvd/internal/pwsh"
)

// LocalLabel is the name shown in the UI when the local PC is the target.
const LocalLabel = "localhost"

// Target is the Windows Server (Hyper-V) host (the JSON tags are the Wails API).
type Target struct {
	Host     string `json:"host"`
	Port     string `json:"port"`
	Username string `json:"username"`
	Password string `json:"password"`
	UseSSL   bool   `json:"useSSL"`
	// IsLocal is true when Hyper-V on this PC (the machine ALVD runs on) is the target.
	// In that case no WinRM session / credential is used; scripts run directly.
	IsLocal bool `json:"isLocal"`
}

// VMCredential is the credential of the Azure Local virtual machine (the JSON tags are the Wails API).
type VMCredential struct {
	VMUsername string `json:"vmUsername"`
	VMPassword string `json:"vmPassword"`
}

// IsSet reports whether both the user name and the password are present.
func (c VMCredential) IsSet() bool {
	return strings.TrimSpace(c.VMUsername) != "" && strings.TrimSpace(c.VMPassword) != ""
}

// IsSet reports whether a build target (local PC or remote host) has been set.
func (t Target) IsSet() bool {
	return t.IsLocal || t.Host != ""
}

// Describe returns an English description of the target for log files (no password).
func (t Target) Describe() string {
	if t.IsLocal {
		return "local host (Hyper-V on this PC)"
	}
	return fmt.Sprintf("remote host %s:%s (user: %s, SSL: %t)", t.Host, t.Port, t.Username, t.UseSSL)
}

// Masked returns the target with the password masked (for the UI).
func (t Target) Masked() Target {
	if t.Password != "" {
		t.Password = "********"
	}
	return t
}

// Prelude returns the PowerShell header shared by every generated script.
// It defines Invoke-ALVD, which runs a script block on the target Hyper-V host:
//   - remote: through a WinRM PSSession ($session)
//   - local : directly on this PC (no session, no credential)
func (t Target) Prelude() string {
	var b strings.Builder
	b.WriteString(`$ErrorActionPreference = "Stop"` + "\n")

	if t.IsLocal {
		b.WriteString(fmt.Sprintf(`
$alvdPrincipal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $alvdPrincipal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw %s
}
function Invoke-ALVD {
    param([scriptblock]$ScriptBlock, [object[]]$ArgumentList)
    Invoke-Command -ScriptBlock $ScriptBlock -ArgumentList $ArgumentList
}
`, pwsh.Quote("Administrator rights are required to operate Hyper-V on the local host. Please run ALVD as administrator.")))
		return b.String()
	}

	b.WriteString(fmt.Sprintf("$securePass = ConvertTo-SecureString %s -AsPlainText -Force\n", pwsh.Quote(t.Password)))
	b.WriteString(fmt.Sprintf("$cred = New-Object System.Management.Automation.PSCredential(%s, $securePass)\n", pwsh.Quote(t.Username)))
	b.WriteString(fmt.Sprintf("$session = New-PSSession -ComputerName %s -Credential $cred %s\n", pwsh.Quote(t.Host), t.sslOptions()))
	b.WriteString(`function Invoke-ALVD {
    param([scriptblock]$ScriptBlock, [object[]]$ArgumentList)
    Invoke-Command -Session $session -ScriptBlock $ScriptBlock -ArgumentList $ArgumentList
}
`)
	return b.String()
}

// Cleanup returns the PowerShell statement that closes the session (nothing for local).
func (t Target) Cleanup() string {
	if t.IsLocal {
		return ""
	}
	return "Remove-PSSession $session\n"
}

// sslOptions returns the New-PSSession options needed for WinRM over HTTPS.
func (t Target) sslOptions() string {
	if t.UseSSL {
		return `-UseSSL -SessionOption (New-PSSessionOption -SkipCACheck -SkipCNCheck)`
	}
	return ""
}
