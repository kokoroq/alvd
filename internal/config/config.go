// Package config holds the parameters of ALVD (alvd.json) shared by the recommended deploy
// and the auto deploy, and the local files written from them.
//
// Compatibility rules of alvd.json (the format is described in docs/alvd.schema.json):
//
//   - alvd.json written by one deploy mode can be loaded by the other.
//   - The file carries "schemaVersion" (an integer, SchemaVersion is the one this build writes).
//     A file without it was written before the version existed and is read as version 1.
//   - Changes that keep old readers working (adding a field) do NOT change the version: fields are only
//     ever added (never renamed, removed or given another meaning), unknown fields are ignored on load
//     and missing fields are treated as empty.
//   - A change that would break old readers (renaming / removing a field, changing a type or a meaning)
//     raises SchemaVersion, and Parse then converts the older versions (see Parse).
//   - A file with a newer version than SchemaVersion is still loaded as far as possible (known fields
//     only); Parsed.Newer tells the caller to warn the user.
package config

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"reflect"
	"regexp"
	"strings"
	"unicode/utf8"

	"alvd/internal/msg"
)

// FileName is the name of the configuration file (locally and on the Hyper-V host).
const FileName = "alvd.json"

// SchemaVersion is the version of the alvd.json format this build writes and fully understands.
// Raise it only for a change that old readers cannot cope with (see the package comment).
const SchemaVersion = 1

// schemaVersionKey is the key of the format version in alvd.json.
const schemaVersionKey = "schemaVersion"

// Values of Variables.CurrentPhase.
const (
	PhaseRecommended1 = "Phase.1" // recommended deploy: create the VM
	PhaseRecommended2 = "Phase.2" // recommended deploy: initial setup
	PhaseAuto         = "Auto"    // auto deploy: all phases in one run
)

// Variables are the parameters for deploying an Azure Local virtual machine.
// The JSON tags are the file format of alvd.json (see the basic design document, appendix A).
// Passwords are never part of it.
type Variables struct {
	// SchemaVersion is the version of the file format. Marshal / ForLog always write SchemaVersion
	// whatever this holds, so callers need not set it; Parse sets it to the version of the file.
	SchemaVersion int `json:"schemaVersion"`

	CurrentPhase string `json:"currentPhase"`

	// *** Virtual switch ***
	SelectSwitch            string `json:"selectSwitch"`
	NewExternalSwitchName   string `json:"newExternalSwitchName"`
	NetworkAdapterName      string `json:"networkAdapterName"`
	ExistExternalSwitchName string `json:"existExternalSwitchName"`

	// *** Paths ***
	VHDXPath     string `json:"vhdxPath"`
	VMConfigPath string `json:"vmConfigPath"`
	ISOPath      string `json:"isoPath"`

	// *** VM profile ***
	NodeName     string `json:"nodeName"`
	VCPUCount    string `json:"vCPUCount"`
	VMMemory     string `json:"vmMemory"`
	BootDiskSize string `json:"bootDiskSize"`
	S2DDiskCount string `json:"s2DDiskCount"`
	S2DDiskSize  string `json:"s2DDiskSize"`

	// *** Guest OS (auto deploy: ComputerName of Autounattend.xml) ***
	ComputerName string `json:"computerName"`

	// *** Network of the VM ***
	IPv4Address    string `json:"ipv4Address"`
	PrefixLength   string `json:"prefixLength"`
	DefaultGateway string `json:"defaultGateway"`
	DNSAddress     string `json:"dnsAddress"`

	// *** NTP client (inside the VM) ***
	// Comma / semicolon / space separated NTP servers. Empty = do not configure.
	NTPServers string `json:"ntpServers"`

	// TimeZone is the Windows time zone ID set in the VM (for example "Tokyo Standard Time").
	// Empty = do not change the time zone. (Added after schemaVersion 1 was defined: a file without it is still valid.)
	TimeZone string `json:"timeZone"`
}

// DataDir returns a writable, per-user directory for locally generated files such as alvd.json.
// Unlike a path relative to the current working directory, this does not depend on where the
// .exe was launched from or whether that folder is write-protected (e.g. Program Files).
func DataDir() (string, error) {
	base, err := os.UserConfigDir()
	if err != nil || strings.TrimSpace(base) == "" {
		// Fall back to the OS temp dir if the per-user config dir is unavailable
		base = os.TempDir()
	}
	dir := filepath.Join(base, "alvd")
	if err := os.MkdirAll(dir, 0755); err != nil {
		return "", fmt.Errorf("failed to create the settings folder (%s): %w", dir, err)
	}
	return dir, nil
}

// Marshal returns the content of alvd.json (always stamped with the current SchemaVersion).
func Marshal(v Variables) ([]byte, error) {
	v.SchemaVersion = SchemaVersion
	return json.MarshalIndent(v, "", "    ")
}

// Parsed is the result of Parse.
type Parsed struct {
	// Vars are the loaded variables; Vars.SchemaVersion is the version of the loaded file.
	Vars Variables
	// FileVersion is the schemaVersion written in the file (0 when the file has none).
	FileVersion int
	// Newer is true when the file was written by a newer format than SchemaVersion: only the fields
	// this build knows were loaded and the user should check them.
	Newer bool
}

// Parse reads the content of an alvd.json.
//
//   - A UTF-8 byte order mark (added by some Windows editors / PowerShell) is ignored.
//   - A missing schemaVersion means a file of the first, unversioned format, which is the same as version 1.
//   - schemaVersion must be an integer of 1 or more; anything else is an error.
//   - Unknown fields are ignored; missing fields stay empty.
//   - A newer version is loaded leniently: a known field whose value no longer fits is skipped.
func Parse(data []byte) (Parsed, error) {
	data = bytes.TrimPrefix(data, []byte("\xef\xbb\xbf"))

	var obj map[string]json.RawMessage
	if err := json.Unmarshal(data, &obj); err != nil {
		return Parsed{}, err
	}
	if obj == nil {
		return Parsed{}, errors.New("the file is not a JSON object")
	}

	version, err := readSchemaVersion(obj)
	if err != nil {
		return Parsed{}, err
	}
	delete(obj, schemaVersionKey) // its type was checked above; the rest is decoded as the fields

	res := Parsed{FileVersion: version, Newer: version > SchemaVersion}
	if res.Newer {
		decodeKnownFields(obj, &res.Vars)
	} else {
		body, err := json.Marshal(obj)
		if err != nil {
			return Parsed{}, err
		}
		if err := json.Unmarshal(body, &res.Vars); err != nil {
			return Parsed{}, err
		}
		// Older versions are converted here, oldest first, as soon as a version has been replaced
		// by an incompatible one (none yet: version 0 / 1 are the same format).
	}
	res.Vars.SchemaVersion = version
	if version == 0 {
		res.Vars.SchemaVersion = 1
	}
	return res, nil
}

// readSchemaVersion returns the schemaVersion of the file, or 0 when it has none.
func readSchemaVersion(obj map[string]json.RawMessage) (int, error) {
	raw, ok := obj[schemaVersionKey]
	if !ok {
		return 0, nil
	}
	var n json.Number
	if bytes.HasPrefix(bytes.TrimSpace(raw), []byte(`"`)) { // json.Number would accept "1"
		return 0, fmt.Errorf("invalid %s: it must be an integer of 1 or more", schemaVersionKey)
	}
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.UseNumber()
	if err := dec.Decode(&n); err != nil {
		return 0, fmt.Errorf("invalid %s: it must be an integer of 1 or more", schemaVersionKey)
	}
	version, err := n.Int64()
	if err != nil || version < 1 || version > 1<<31-1 {
		return 0, fmt.Errorf("invalid %s: it must be an integer of 1 or more", schemaVersionKey)
	}
	return int(version), nil
}

// decodeKnownFields fills the fields of v from obj one by one; a value that cannot be decoded is skipped.
func decodeKnownFields(obj map[string]json.RawMessage, v *Variables) {
	rv := reflect.ValueOf(v).Elem()
	for i := 0; i < rv.NumField(); i++ {
		key := strings.Split(rv.Type().Field(i).Tag.Get("json"), ",")[0]
		if raw, ok := obj[key]; ok && key != schemaVersionKey {
			_ = json.Unmarshal(raw, rv.Field(i).Addr().Interface())
		}
	}
}

// WriteLocal writes <settings folder>/alvd.json and returns its path.
func WriteLocal(v Variables) (path string, data []byte, err error) {
	data, err = Marshal(v)
	if err != nil {
		return "", nil, fmt.Errorf("failed to convert the variables to JSON: %w", err)
	}
	dir, err := DataDir()
	if err != nil {
		return "", nil, err
	}
	path = filepath.Join(dir, FileName)
	if err := os.WriteFile(path, data, 0644); err != nil {
		return "", nil, fmt.Errorf("failed to write the configuration file %s: %w", path, err)
	}
	return path, data, nil
}

// ForLog returns the variables as one-line JSON for log files.
func ForLog(v Variables) string {
	v.SchemaVersion = SchemaVersion
	b, err := json.Marshal(v)
	if err != nil {
		return fmt.Sprintf("(failed to convert to JSON: %v)", err)
	}
	return string(b)
}

// ---- Validation of values that are embedded into scripts / XML ----

// ntpHostRe accepts a host name or an IPv4 address (no spaces, no option-like tokens)
var ntpHostRe = regexp.MustCompile(`^[A-Za-z0-9]([A-Za-z0-9.\-]{0,251}[A-Za-z0-9])?$`)

// SplitNTPServers splits the user input into individual servers.
func SplitNTPServers(s string) []string {
	return strings.FieldsFunc(s, func(r rune) bool {
		return r == ',' || r == ';' || r == ' ' || r == '\t' || r == '\n' || r == '\r'
	})
}

// ValidateNTPServers returns an error when any entered NTP server is not a valid host name / IP.
func ValidateNTPServers(s string) error {
	for _, srv := range SplitNTPServers(s) {
		if !ntpHostRe.MatchString(srv) {
			return msg.New(msg.NTPInvalid, msg.Params{"value": srv}, "invalid NTP server: %s", srv)
		}
	}
	return nil
}

// timeZoneRe accepts a Windows time zone ID such as "Tokyo Standard Time", "UTC+12" or
// "Pacific Standard Time (Mexico)": letters, digits, spaces and . ( ) + - only.
// Whether the ID really exists is checked by setup.ps1 inside the VM (Get-TimeZone -ListAvailable).
var timeZoneRe = regexp.MustCompile(`^[A-Za-z0-9]([A-Za-z0-9 .()+\-]{0,62}[A-Za-z0-9)])?$`)

// ValidateTimeZone returns an error when s is not a possible Windows time zone ID. Empty is valid (not configured).
func ValidateTimeZone(s string) error {
	s = strings.TrimSpace(s)
	if s == "" || timeZoneRe.MatchString(s) {
		return nil
	}
	return msg.New(msg.TimeZoneInvalid, msg.Params{"value": s}, "invalid time zone: %q", s)
}

// computerNameRe is a NetBIOS computer name: 1-15 characters, letters / digits / hyphen,
// neither starting nor ending with a hyphen.
var computerNameRe = regexp.MustCompile(`^[A-Za-z0-9]([A-Za-z0-9-]{0,13}[A-Za-z0-9])?$`)

// allDigitsRe matches names that consist only of digits (not allowed for a computer name).
var allDigitsRe = regexp.MustCompile(`^[0-9]+$`)

// ValidateComputerName returns an error when name cannot be used as the computer name of Windows.
func ValidateComputerName(name string) error {
	if !computerNameRe.MatchString(name) || allDigitsRe.MatchString(name) {
		return msg.New(msg.ComputerNameInvalid, nil, "invalid computer name: %q", name)
	}
	return nil
}

// AdminPasswordMinLength is the minimum length (in characters) of the administrator password.
const AdminPasswordMinLength = 14

var (
	upperRe   = regexp.MustCompile(`[A-Z]`)
	lowerRe   = regexp.MustCompile(`[a-z]`)
	digitRe   = regexp.MustCompile(`[0-9]`)
	specialRe = regexp.MustCompile("[!-/:-@\\[-`{-~]") // ASCII symbols (non-alphanumeric, no space)
)

// ValidateAdminPassword checks the password of the administrator of the guest OS. It must
//   - have at least AdminPasswordMinLength characters, and
//   - contain an upper case letter, a lower case letter, a digit and a special character (an ASCII symbol).
//
// (The same rule as adminPassword in frontend/src/lib/validators.js.) The password is never part of the error.
func ValidateAdminPassword(password string) error {
	if utf8.RuneCountInString(password) < AdminPasswordMinLength ||
		!upperRe.MatchString(password) || !lowerRe.MatchString(password) ||
		!digitRe.MatchString(password) || !specialRe.MatchString(password) {
		return msg.New(msg.PasswordComplexity, nil, "the administrator password does not meet the complexity rule")
	}
	return nil
}
