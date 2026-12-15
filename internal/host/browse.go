package host

import (
	"encoding/base64"
	"encoding/json"
	"fmt"
	"sort"
	"strings"
	"time"
	"unicode"

	"alvd/internal/applog"
	"alvd/internal/msg"
	"alvd/internal/pwsh"
)

// BrowseMaxEntries is the most entries of one folder that are returned (the rest is cut off).
const BrowseMaxEntries = 3000

// browseMaxPathLen is the longest path that is accepted (the Windows limit is 32,767 characters;
// the path is part of a script that is passed on the command line, so it is kept much shorter).
const browseMaxPathLen = 2048

// browseTimeout is how long the host may take to answer (opening a WinRM session can be slow).
const browseTimeout = 90 * time.Second

// browsePrefix starts the line of the script output that carries the result.
const browsePrefix = "ALVD_BROWSE:"

// Entry is a drive, folder or file shown in the folder browser.
type Entry struct {
	Name     string `json:"name"`
	Path     string `json:"path"`
	IsDir    bool   `json:"isDir"`
	Size     int64  `json:"size"`
	Modified string `json:"modified"` // "yyyy-MM-dd HH:mm" in the time zone of the host ("" for drives)
	Label    string `json:"label"`    // volume label of a drive
}

// Listing is the content of one folder of the host.
type Listing struct {
	// Path is the folder that is listed; "" is the list of the drives.
	Path string `json:"path"`
	// Parent is the folder one level up; "" means the list of the drives (only meaningful when Path != "").
	Parent string `json:"parent"`
	// NotFound: the requested path does not exist, Path is its nearest existing parent.
	NotFound bool `json:"notFound"`
	// Selected is the requested path when it is an existing file (it is in Entries).
	Selected string `json:"selected"`
	// Truncated: the folder has more than BrowseMaxEntries entries.
	Truncated bool    `json:"truncated"`
	Entries   []Entry `json:"entries"`
}

// ValidateBrowsePath returns an error when path cannot be browsed (control characters, too long).
func ValidateBrowsePath(path string) error {
	if len(path) > browseMaxPathLen {
		return msg.New(msg.BrowseInvalid, nil, "the path is too long (%d characters)", len(path))
	}
	for _, r := range path {
		if unicode.IsControl(r) {
			return msg.New(msg.BrowseInvalid, nil, "the path contains a control character")
		}
	}
	return nil
}

// NormalizeBrowsePath trims blanks and the quotation marks that Explorer's "Copy as path" adds.
func NormalizeBrowsePath(path string) string {
	return strings.TrimSpace(strings.Trim(strings.TrimSpace(path), `"`))
}

// guarded wraps the generated script (everything that sets $alvdResult, the JSON text) so that EVERY
// failure - opening the session to the host included - is reported as JSON
// ({"error":"failed","message":...}) instead of ending PowerShell with "exit status 1" and no reason.
// The reply is ONE output line: prefix + Base64(UTF-8 JSON). Base64 keeps names that are not ASCII
// (and the localized messages of PowerShell) intact whatever the code page of the console is.
func (t Target) guarded(prefix, invoke string) string {
	var b strings.Builder
	b.WriteString("$alvdResult = $null\ntry {\n")
	b.WriteString(t.Prelude())
	b.WriteString(invoke)
	b.WriteString(`} catch {
    $alvdMessage = ([string]$_.Exception.Message).Trim()
    if ($_.FullyQualifiedErrorId) { $alvdMessage += ' [' + $_.FullyQualifiedErrorId + ']' }
    $alvdResult = ConvertTo-Json -InputObject ([ordered]@{ error = 'failed'; message = $alvdMessage }) -Compress
}
`)
	if !t.IsLocal {
		// the session is closed even when something failed
		b.WriteString("finally {\n    if (Test-Path variable:session) { Remove-PSSession $session -ErrorAction SilentlyContinue }\n}\n")
	}
	b.WriteString("$alvdBytes = [System.Text.Encoding]::UTF8.GetBytes([string]$alvdResult)\n")
	b.WriteString("Write-Output ('" + prefix + "' + [Convert]::ToBase64String($alvdBytes))\n")
	return b.String()
}

// outputTail returns the last lines of the output of a failed PowerShell run (to show WHY it failed),
// or "" when there is none. The caller masks secrets.
func outputTail(out string) string {
	var lines []string
	for _, l := range strings.Split(strings.ReplaceAll(out, "\r", ""), "\n") {
		if l = strings.TrimSpace(l); l != "" {
			lines = append(lines, l)
		}
	}
	if len(lines) > 8 {
		lines = lines[len(lines)-8:]
	}
	tail := strings.Join(lines, "\n")
	if r := []rune(tail); len(r) > 1200 {
		tail = "..." + string(r[len(r)-1200:])
	}
	if tail == "" {
		return ""
	}
	return "\n" + tail
}

// BrowseScript generates the PowerShell script that lists one folder of the host.
// The result is ONE output line: "ALVD_BROWSE:" + Base64(UTF-8 JSON) (see guarded).
// An empty path lists the drives. A path that does not exist falls back to its nearest existing parent.
func (t Target) BrowseScript(path string) string {
	return t.guarded(browsePrefix, fmt.Sprintf(`
$alvdResult = Invoke-ALVD -ScriptBlock {
    param($Path, $Max)
    $ErrorActionPreference = 'Stop'
    $res = [ordered]@{ error = ''; message = ''; path = ''; parent = ''; notFound = $false; selected = ''; truncated = $false; entries = @() }
    $list = New-Object System.Collections.Generic.List[object]
    try {
        $Path = $Path.Trim()
        $dir = ''
        if ($Path -ne '') {
            $dir = $Path
            if ([System.IO.File]::Exists($Path)) {
                $res.selected = [System.IO.Path]::GetFullPath($Path)
                $dir = [System.IO.Path]::GetDirectoryName($res.selected)
            } else {
                while ($dir -and -not ([System.IO.Path]::IsPathRooted($dir) -and [System.IO.Directory]::Exists($dir))) {
                    $res.notFound = $true
                    $dir = [System.IO.Path]::GetDirectoryName($dir)
                }
            }
        }
        if (-not $dir) {
            $res.path = ''
            foreach ($d in [System.IO.DriveInfo]::GetDrives()) {
                if (-not $d.IsReady) { continue }
                $list.Add([ordered]@{ name = $d.Name; path = $d.Name; isDir = $true; size = 0; modified = ''; label = [string]$d.VolumeLabel })
            }
        } else {
            $di = New-Object System.IO.DirectoryInfo($dir)
            $res.path = $di.FullName
            $parent = [System.IO.Path]::GetDirectoryName($di.FullName.TrimEnd('\'))
            if ($parent) { $res.parent = $parent }
            $skip = [System.IO.FileAttributes]::Hidden -bor [System.IO.FileAttributes]::System
            foreach ($fi in $di.EnumerateFileSystemInfos()) {
                if (($fi.Attributes -band $skip) -ne 0) { continue }
                if ($list.Count -ge $Max) { $res.truncated = $true; break }
                $isDir = ($fi.Attributes -band [System.IO.FileAttributes]::Directory) -ne 0
                $size = 0
                if (-not $isDir) { $size = [int64]$fi.Length }
                $list.Add([ordered]@{ name = $fi.Name; path = $fi.FullName; isDir = $isDir; size = $size; modified = $fi.LastWriteTime.ToString('yyyy-MM-dd HH:mm', [System.Globalization.CultureInfo]::InvariantCulture); label = '' })
            }
        }
    } catch {
        # a .NET exception can arrive wrapped (MethodInvocationException ...): look at the inner ones too
        $ex = $_.Exception
        while ($ex.InnerException -and -not ($ex -is [System.UnauthorizedAccessException])) { $ex = $ex.InnerException }
        if ($ex -is [System.UnauthorizedAccessException]) { $res.error = 'denied' } else { $res.error = 'failed' }
        $res.message = $ex.Message
    }
    $res.entries = @($list.ToArray())
    ConvertTo-Json -InputObject $res -Compress -Depth 5
} -ArgumentList %s, %d
`, pwsh.Quote(path), BrowseMaxEntries))
}

// browseReply is the JSON the script prints.
type browseReply struct {
	Error   string `json:"error"`
	Message string `json:"message"`
	Listing
}

// ParseBrowseOutput reads the output of BrowseScript. requested is the path that was asked for
// (used in error messages). A failure of the folder itself (no access ...) is a *msg.Error.
func ParseBrowseOutput(out, requested string) (Listing, error) {
	raw, err := extractPayload(out, browsePrefix)
	if err != nil {
		return Listing{}, err
	}
	var reply browseReply
	if err := json.Unmarshal(raw, &reply); err != nil {
		return Listing{}, msg.Wrap(msg.BrowseFailed, nil, err, "the folder listing is not valid JSON")
	}
	switch reply.Error {
	case "":
	case "denied":
		return Listing{}, msg.New(msg.BrowseDenied, msg.Params{"path": requested}, "access to %q was denied: %s", requested, reply.Message)
	default:
		return Listing{}, msg.New(hostFailureCode(reply.Message, msg.BrowseFailed), msg.Params{"detail": reply.Message}, "failed to list %q: %s", requested, reply.Message)
	}
	SortEntries(reply.Entries)
	return reply.Listing, nil
}

// hostFailureCode picks the message code for a failure that PowerShell reported while opening the
// session to the host or reading from it. A refused sign-in (AccessDenied,PSSessionOpenFailed) gets
// its own code, because the user can fix it (user name, password, rights) and the text says how.
func hostFailureCode(message, fallback string) string {
	m := strings.ToLower(message)
	if strings.Contains(m, "pssessionopenfailed") && (strings.Contains(m, "accessdenied") || strings.Contains(m, "access is denied")) {
		return msg.HostAccessDenied
	}
	return fallback
}

// extractPayload finds the last output line that starts with prefix and decodes its Base64 (UTF-8 JSON).
func extractPayload(out, prefix string) ([]byte, error) {
	var payload string
	for _, line := range strings.Split(out, "\n") {
		if line = strings.TrimSpace(line); strings.HasPrefix(line, prefix) {
			payload = strings.TrimPrefix(line, prefix)
		}
	}
	if payload == "" {
		return nil, msg.New(msg.BrowseFailed, nil, "the host did not return the expected result")
	}
	raw, err := base64.StdEncoding.DecodeString(payload)
	if err != nil {
		return nil, msg.Wrap(msg.BrowseFailed, nil, err, "the result of the host is not valid Base64")
	}
	return raw, nil
}

// SortEntries puts folders first, then sorts by name (case-insensitive).
func SortEntries(entries []Entry) {
	sort.SliceStable(entries, func(i, j int) bool {
		if entries[i].IsDir != entries[j].IsDir {
			return entries[i].IsDir
		}
		return strings.ToLower(entries[i].Name) < strings.ToLower(entries[j].Name)
	})
}

// Browse lists one folder of the host (see BrowseScript).
func Browse(lg *applog.Log, t Target, path string) (Listing, error) {
	path = NormalizeBrowsePath(path)
	if err := ValidateBrowsePath(path); err != nil {
		return Listing{}, err
	}
	lg.Infof("Browse: %q", path)
	out, err := pwsh.RunStepTimeout(lg, "List a folder of the host", t.BrowseScript(path), browseTimeout)
	if err != nil {
		// PowerShell itself failed (it was killed, or could not even parse the script): show its output
		return Listing{}, msg.Wrap(msg.BrowseFailed, nil, err, "PowerShell did not return a folder listing%s", outputTail(out))
	}
	return ParseBrowseOutput(out, path)
}
