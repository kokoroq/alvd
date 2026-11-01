// Package assets embeds the files that ALVD sends to the Hyper-V host:
// the PowerShell scripts and the Autounattend.xml template.
package assets

import "embed"

//go:embed *.ps1 Autounattend.xml
var files embed.FS

// Read returns the content of an embedded asset (for example "build.ps1").
func Read(name string) ([]byte, error) {
	return files.ReadFile(name)
}
