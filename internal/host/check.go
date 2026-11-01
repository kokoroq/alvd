package host

import (
	"fmt"
	"strings"

	"alvd/internal/applog"
	"alvd/internal/msg"
	"alvd/internal/pwsh"
)

// lastLine returns the last non-empty line of a command output.
func lastLine(out string) string {
	lines := strings.Split(strings.TrimSpace(out), "\n")
	return strings.TrimSpace(lines[len(lines)-1])
}

// CheckLocalHyperV verifies that this PC can be used as the Hyper-V host:
// running as Administrator, Hyper-V management service (vmms) present and running,
// and the Hyper-V PowerShell module available.
func CheckLocalHyperV(lg *applog.Log) error {
	script := `$ErrorActionPreference = 'Stop'
$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { Write-Output 'NOT_ADMIN'; exit 0 }
$svc = Get-Service -Name vmms -ErrorAction SilentlyContinue
if ($null -eq $svc) { Write-Output 'NO_HYPERV'; exit 0 }
if ($svc.Status -ne 'Running') { Write-Output 'VMMS_STOPPED'; exit 0 }
if (-not (Get-Command Get-VM -ErrorAction SilentlyContinue)) { Write-Output 'NO_HYPERV_MODULE'; exit 0 }
Write-Output 'OK'`

	out, err := pwsh.RunStep(lg, "Check the local Hyper-V host", script)
	if err != nil {
		return msg.New(msg.LocalCheckError, nil, "an error occurred while checking the local host: %v", err)
	}

	result := lastLine(out)
	lg.Infof("Local Hyper-V check result: %s", result)
	switch result {
	case "OK":
		return nil
	case "NOT_ADMIN":
		return msg.New(msg.LocalNotAdmin, nil, "administrator rights are required to operate Hyper-V on the local host")
	case "NO_HYPERV":
		return msg.New(msg.LocalNoHyperV, nil, "Hyper-V (vmms) was not found on this PC")
	case "VMMS_STOPPED":
		return msg.New(msg.LocalVMMSStopped, nil, "the Hyper-V Virtual Machine Management service (vmms) is stopped")
	case "NO_HYPERV_MODULE":
		return msg.New(msg.LocalNoModule, nil, "the Hyper-V PowerShell module was not found")
	}
	return msg.New(msg.LocalCheckUnknown, nil, "could not determine the result of the local host check: %q", result)
}

// EnsureTrustedHost makes sure host is listed in this PC's WinRM client TrustedHosts.
//   - already listed (or "*")  : nothing to do
//   - not listed, run as admin : appended (existing entries are kept)
//   - not listed, not admin    : not an error (domain / Kerberos hosts work without it);
//     a notice with the manual command is returned instead
//
// The returned notice is nil when there is nothing to tell the user.
func EnsureTrustedHost(lg *applog.Log, host string) (*msg.Message, error) {
	script := fmt.Sprintf(`$ErrorActionPreference = 'Stop'
$h = %s
$isAdmin = (New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
function Get-TH { (Get-Item WSMan:\localhost\Client\TrustedHosts).Value }
try {
    $cur = Get-TH
} catch {
    if (-not $isAdmin) { Write-Output 'NOT_ADMIN'; exit 0 }
    Start-Service -Name WinRM
    $cur = Get-TH
}
$list = @(([string]$cur) -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ })
if (($list -contains '*') -or @($list | Where-Object { $_ -ieq $h }).Count -gt 0) { Write-Output 'ALREADY'; exit 0 }
if (-not $isAdmin) { Write-Output 'NOT_ADMIN'; exit 0 }
Set-Item -Path WSMan:\localhost\Client\TrustedHosts -Value $h -Concatenate -Force
Write-Output 'ADDED'`, pwsh.Quote(host))

	out, err := pwsh.RunStep(lg, "Check/update TrustedHosts", script)
	if err != nil {
		return nil, msg.New(msg.TrustedFailed, nil, "failed to check/update TrustedHosts: %v", err)
	}

	result := lastLine(out)
	switch result {
	case "ADDED":
		lg.Infof("TrustedHosts: added %s", host)
		return &msg.Message{Code: msg.TrustedAdded, Params: msg.Params{"host": host}}, nil
	case "ALREADY":
		lg.Infof("TrustedHosts: %s is already listed", host)
		return nil, nil
	case "NOT_ADMIN":
		lg.Warnf("TrustedHosts: %s is not listed and ALVD is not running as administrator (not added)", host)
		return &msg.Message{Code: msg.TrustedNotAdmin, Params: msg.Params{"host": host}}, nil
	}
	return nil, msg.New(msg.TrustedUnknown, nil, "could not determine the TrustedHosts check result: %q", result)
}

// TestTCP tests the TCP connection to the host (the WinRM port).
func TestTCP(lg *applog.Log, t Target) error {
	script := fmt.Sprintf(
		"Test-NetConnection -ComputerName %s -Port %s | Select-Object -ExpandProperty TcpTestSucceeded",
		pwsh.Quote(t.Host), pwsh.Quote(t.Port),
	)

	out, err := pwsh.RunStep(lg, "Test-NetConnection", script)
	if err != nil {
		return msg.New(msg.ConnTestError, nil, "the connection test could not be executed: %v", err)
	}
	if strings.Contains(strings.TrimSpace(out), "True") {
		lg.Infof("TCP connection to %s:%s succeeded", t.Host, t.Port)
		return nil
	}
	return msg.New(msg.ConnFailed, nil, "TCP connection to %s:%s failed", t.Host, t.Port)
}
