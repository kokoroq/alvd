// Package unattend renders the answer file (Autounattend.xml) of the auto deploy.
package unattend

import (
	"bytes"
	"encoding/base64"
	"encoding/xml"
	"fmt"
	"text/template"
	"unicode/utf16"
)

// AdministratorAccount is the account whose password Autounattend.xml sets.
// It is also the account ALVD uses to reach the guest (PowerShell Direct).
const AdministratorAccount = "Administrator"

// passwordSuffix is appended to the password before it is encoded when PlainText is false.
// (Windows Setup answer file convention: Base64(UTF-16LE(password + "AdministratorPassword")).)
const passwordSuffix = "AdministratorPassword"

// Params are the variables of the Autounattend.xml template.
type Params struct {
	ComputerName          string
	AdministratorPassword string // plain text; encoded by Render
}

// EncodePassword returns the value of <AdministratorPassword><Value> (with PlainText=false).
// Note: this is obfuscation required by the answer file format, not encryption.
func EncodePassword(password string) string {
	units := utf16.Encode([]rune(password + passwordSuffix))
	buf := make([]byte, 0, len(units)*2)
	for _, u := range units {
		buf = append(buf, byte(u), byte(u>>8))
	}
	return base64.StdEncoding.EncodeToString(buf)
}

// Render fills the template ({{.ComputerName}}, {{.AdministratorPassword}}) and returns the XML.
// It also returns the encoded password so that callers can mask it in logs.
func Render(tmpl []byte, p Params) (xmlData []byte, encodedPassword string, err error) {
	t, err := template.New("Autounattend.xml").Option("missingkey=error").Parse(string(tmpl))
	if err != nil {
		return nil, "", fmt.Errorf("failed to parse the Autounattend.xml template: %w", err)
	}

	var name bytes.Buffer
	if err := xml.EscapeText(&name, []byte(p.ComputerName)); err != nil {
		return nil, "", fmt.Errorf("failed to escape the computer name: %w", err)
	}
	encodedPassword = EncodePassword(p.AdministratorPassword)

	var out bytes.Buffer
	err = t.Execute(&out, map[string]string{
		"ComputerName":          name.String(),
		"AdministratorPassword": encodedPassword,
	})
	if err != nil {
		return nil, "", fmt.Errorf("failed to render Autounattend.xml: %w", err)
	}
	return out.Bytes(), encodedPassword, nil
}
