package host

import (
	"encoding/base64"
	"fmt"
	"strings"

	"alvd/internal/pwsh"
)

// WorkDirName is the folder (below $Env:TEMP on the Hyper-V host) that receives the assets.
const WorkDirName = "alvd"

// File is an asset that is sent to the Hyper-V host.
type File struct {
	Name string
	Data []byte
}

// TransferScript generates the PowerShell script that opens a session and writes the files to
// $Env:TEMP\alvd on the Hyper-V host (Base64 encoded in the script).
// NOTE: the script contains credentials, so it must never be logged.
func (t Target) TransferScript(files []File) string {
	var s strings.Builder
	s.WriteString(t.Prelude())

	// create folder ($Env:TEMP\alvd is resolved on the target host)
	s.WriteString(fmt.Sprintf(`
Invoke-ALVD -ScriptBlock {
    param($Name)
    $Dir = Join-Path $Env:TEMP $Name
    if (!(Test-Path $Dir)) { New-Item -ItemType Directory -Path $Dir -Force | Out-Null }
} -ArgumentList %s
`, pwsh.Quote(WorkDirName)))
	s.WriteString("Write-Host " + pwsh.Quote("ALVD folder created.") + "\n")

	for _, f := range files {
		s.WriteString(fmt.Sprintf(`
Invoke-ALVD -ScriptBlock {
    param($Name, $B64)
    $Path = Join-Path (Join-Path $Env:TEMP 'alvd') $Name
    [IO.File]::WriteAllBytes($Path, [Convert]::FromBase64String($B64))
} -ArgumentList %s, %s
Write-Host %s
`, pwsh.Quote(f.Name), pwsh.Quote(base64.StdEncoding.EncodeToString(f.Data)), pwsh.Quote("Transferred: "+f.Name)))
	}

	s.WriteString(t.Cleanup())
	s.WriteString("Write-Host " + pwsh.Quote("PowerShell assets are ready.") + "\n")
	return s.String()
}

// Invocation describes how a transferred script is run on the Hyper-V host.
type Invocation struct {
	Script string // file name below $Env:TEMP\alvd, for example "build.ps1"
	// Switches are the names of the switch parameters passed to the script (without "-").
	Switches []string
	// CredentialParam is the name of the script's PSCredential parameter ("" = the script takes none).
	// The credential is built on the host from Credential.
	CredentialParam string
	Credential      VMCredential
}

// InvokeScript generates the PowerShell script that runs a transferred script on the Hyper-V host.
// NOTE: the script may contain credentials, so it must never be logged.
func (t Target) InvokeScript(inv Invocation) string {
	var s strings.Builder
	s.WriteString(t.Prelude())

	switches := make([]string, 0, len(inv.Switches))
	for _, sw := range inv.Switches {
		switches = append(switches, pwsh.Quote(sw))
	}

	s.WriteString(fmt.Sprintf(`
Invoke-ALVD -ScriptBlock {
    param($Name, $Switches, $CredParam, $VMUser, $VMPassPlain)
    $Path = Join-Path (Join-Path $Env:TEMP 'alvd') $Name
    $params = @{}
    foreach ($sw in $Switches) { $params[$sw] = $true }
    if ($CredParam) {
        $vmSecurePass = ConvertTo-SecureString $VMPassPlain -AsPlainText -Force
        $params[$CredParam] = New-Object System.Management.Automation.PSCredential($VMUser, $vmSecurePass)
    }
    & $Path @params
} -ArgumentList %s, @(%s), %s, %s, %s
`, pwsh.Quote(inv.Script), strings.Join(switches, ", "), pwsh.Quote(inv.CredentialParam),
		pwsh.Quote(inv.Credential.VMUsername), pwsh.Quote(inv.Credential.VMPassword)))

	s.WriteString(t.Cleanup())
	s.WriteString("Write-Host " + pwsh.Quote("PowerShell script executed: "+inv.Script) + "\n")
	return s.String()
}

// ReadFileScript generates the PowerShell script that prints a file of $Env:TEMP\alvd on the host
// (nothing when the file does not exist).
func (t Target) ReadFileScript(name string) string {
	return t.Prelude() + fmt.Sprintf(`
$result = Invoke-ALVD -ScriptBlock {
    param($Name)
    $path = Join-Path (Join-Path $Env:TEMP 'alvd') $Name
    if (Test-Path $path) {
        Get-Content -Path $path -Raw
    }
} -ArgumentList %s
`, pwsh.Quote(name)) + t.Cleanup() + "$result\n"
}
