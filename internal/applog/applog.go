// Package applog writes the log file of ONE user action (create, setup, connection test ...).
// Every action gets its own file: alvd_<action>_<yyyymmdd_hhmmss.mmm>.log
//
// All methods are safe to call on a nil *Log and when the file could not be created
// (they simply do nothing), so logging can never break the real work.
// Everything written to the log is in English.
package applog

import (
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"sync"
	"time"
)

// secretMask replaces secrets (passwords) found in anything written to a log file.
const secretMask = "********"

// longBase64Re matches the huge Base64 blobs that appear when a transfer script is echoed
// back in an error message. They are useless in a log, so they are collapsed.
var longBase64Re = regexp.MustCompile(`[A-Za-z0-9+/]{200,}={0,2}`)

// Dir returns the directory where log files are stored.
//
//	Windows : %LOCALAPPDATA%\Temp\alvd\logs           (not %TEMP%: that one has a per-session
//	          suffix such as ...\Temp\2 on RDP / Windows Server, which would scatter the logs)
//	macOS   : ~/Library/Logs/alvd
//	Linux   : $XDG_STATE_HOME/alvd/logs                (default: ~/.local/state/alvd/logs)
//
// If the preferred location is unavailable, <OS temp dir>\alvd\logs ($Env:TEMP on Windows) is used.
func Dir() (string, error) {
	var candidates []string

	switch runtime.GOOS {
	case "windows":
		// Always the same folder, regardless of the logon session
		if local := strings.TrimSpace(os.Getenv("LOCALAPPDATA")); local != "" {
			candidates = append(candidates, filepath.Join(local, "Temp", "alvd", "logs"))
		}
	case "darwin":
		if home, err := os.UserHomeDir(); err == nil && strings.TrimSpace(home) != "" {
			candidates = append(candidates, filepath.Join(home, "Library", "Logs", "alvd"))
		}
	default:
		if state := strings.TrimSpace(os.Getenv("XDG_STATE_HOME")); state != "" && filepath.IsAbs(state) {
			candidates = append(candidates, filepath.Join(state, "alvd", "logs"))
		} else if home, err := os.UserHomeDir(); err == nil && strings.TrimSpace(home) != "" {
			candidates = append(candidates, filepath.Join(home, ".local", "state", "alvd", "logs"))
		}
	}
	candidates = append(candidates, filepath.Join(os.TempDir(), "alvd", "logs"))

	var lastErr error
	for _, dir := range candidates {
		if err := os.MkdirAll(dir, 0700); err != nil {
			lastErr = err
			continue
		}
		return dir, nil
	}
	return "", lastErr
}

// Log is the log file of one action.
type Log struct {
	mu      sync.Mutex
	file    *os.File
	path    string
	secrets []string
}

// New creates the log file for the given action and writes the header.
// Known secrets (passwords) can be passed so that they are masked in everything that is logged.
func New(version, action string, secrets ...string) *Log {
	l := &Log{}
	l.AddSecrets(secrets...)

	dir, err := Dir()
	if err != nil {
		return l
	}

	name := fmt.Sprintf("alvd_%s_%s.log", action, time.Now().Format("20060102_150405.000"))
	path := filepath.Join(dir, name)
	f, err := os.OpenFile(path, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0600)
	if err != nil {
		return l
	}
	l.file = f
	l.path = path

	l.write("INFO", fmt.Sprintf("ALVD tool v%s - action: %s", version, action))
	l.write("INFO", fmt.Sprintf("Client OS: %s/%s", runtime.GOOS, runtime.GOARCH))
	return l
}

// NewMasking returns a Log that writes no file and only masks secrets (Mask). It is for small,
// repeated actions (browsing the folders of the host) whose failure reason is shown on the screen
// instead of being written to a log file of its own.
func NewMasking(secrets ...string) *Log {
	l := &Log{}
	l.AddSecrets(secrets...)
	return l
}

// AddSecrets registers values (passwords) that must never appear in the log.
func (l *Log) AddSecrets(secrets ...string) {
	if l == nil {
		return
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	for _, s := range secrets {
		if s == "" {
			continue
		}
		l.secrets = append(l.secrets, s)
		// the same value as it appears inside a single-quoted PowerShell literal
		if esc := strings.ReplaceAll(s, "'", "''"); esc != s {
			l.secrets = append(l.secrets, esc)
		}
	}
}

// Path returns the full path of the log file ("" when no log file could be created).
func (l *Log) Path() string {
	if l == nil {
		return ""
	}
	return l.path
}

// Close finishes the log file.
func (l *Log) Close() {
	if l == nil {
		return
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.file != nil {
		_ = l.file.Close()
		l.file = nil
	}
}

// sanitize masks secrets, collapses huge Base64 blobs and makes sure the text is valid UTF-8
// (output of powershell.exe may be in the OEM code page).
// The caller must hold l.mu.
func (l *Log) sanitize(s string) string {
	s = strings.ToValidUTF8(s, "\uFFFD")
	for _, secret := range l.secrets {
		s = strings.ReplaceAll(s, secret, secretMask)
	}
	return longBase64Re.ReplaceAllString(s, "<base64 data omitted>")
}

// Mask returns s with the registered secrets masked (for text that is shown in the UI).
func (l *Log) Mask(s string) string {
	if l == nil {
		return s
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.sanitize(s)
}

func (l *Log) write(level, msg string) {
	if l == nil {
		return
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.file == nil {
		return
	}
	ts := time.Now().Format("2006-01-02 15:04:05.000")
	_, _ = fmt.Fprintf(l.file, "%s [%-5s] %s\n", ts, level, l.sanitize(msg))
}

// Infof / Warnf / Errorf write one line (messages must be English).
func (l *Log) Infof(format string, args ...any) {
	l.write("INFO", fmt.Sprintf(format, args...))
}

func (l *Log) Warnf(format string, args ...any) {
	l.write("WARN", fmt.Sprintf(format, args...))
}

func (l *Log) Errorf(format string, args ...any) {
	l.write("ERROR", fmt.Sprintf(format, args...))
}

// Output writes the captured output of a command as a delimited block.
func (l *Log) Output(title, out string) {
	if l == nil {
		return
	}
	out = strings.TrimRight(strings.ReplaceAll(out, "\r\n", "\n"), "\n")
	if strings.TrimSpace(out) == "" {
		l.write("INFO", fmt.Sprintf("[%s] (no output)", title))
		return
	}
	l.write("INFO", fmt.Sprintf("[%s] ----- output begin -----", title))
	l.mu.Lock()
	if l.file != nil {
		_, _ = fmt.Fprintf(l.file, "%s\n", l.sanitize(out))
	}
	l.mu.Unlock()
	l.write("INFO", fmt.Sprintf("[%s] ----- output end -----", title))
}
