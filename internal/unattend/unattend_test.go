package unattend

import (
	"bytes"
	"os"
	"strings"
	"testing"

	"alvd/assets"
)

// The password of testdata/sample.xml (the Autounattend.xml the template was made from).
const (
	samplePassword = "ro0t$MCSEN2026"
	sampleName     = "AL-Node1"
)

func TestEncodePasswordMatchesSample(t *testing.T) {
	sample, err := os.ReadFile("testdata/sample.xml")
	if err != nil {
		t.Fatal(err)
	}
	if got := EncodePassword(samplePassword); !bytes.Contains(sample, []byte("<Value>"+got+"</Value>")) {
		t.Fatalf("encoded password %q is not the value used by the sample answer file", got)
	}
}

// Rendering the template with the sample values must give back the sample file byte for byte:
// nothing but the two variables may differ from the answer file the user provided.
func TestRenderReproducesSample(t *testing.T) {
	sample, err := os.ReadFile("testdata/sample.xml")
	if err != nil {
		t.Fatal(err)
	}
	tmpl, err := assets.Read("Autounattend.xml")
	if err != nil {
		t.Fatal(err)
	}
	got, encoded, err := Render(tmpl, Params{ComputerName: sampleName, AdministratorPassword: samplePassword})
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(got, sample) {
		t.Fatal("the rendered answer file differs from the sample")
	}
	if encoded != EncodePassword(samplePassword) {
		t.Fatalf("unexpected encoded password: %q", encoded)
	}
}

func TestRenderVariables(t *testing.T) {
	tmpl, _ := assets.Read("Autounattend.xml")
	got, encoded, err := Render(tmpl, Params{ComputerName: "NODE-02", AdministratorPassword: "p@ss'w<o>rd&\"1"})
	if err != nil {
		t.Fatal(err)
	}
	text := string(got)
	if !strings.Contains(text, "<ComputerName>NODE-02</ComputerName>") {
		t.Error("the computer name was not applied")
	}
	if !strings.Contains(text, "<Value>"+encoded+"</Value>") {
		t.Error("the password was not applied")
	}
	if strings.Contains(text, "{{") || strings.Contains(text, "p@ss") {
		t.Error("a placeholder is left, or the plain password leaked into the XML")
	}
}

func TestRenderEscapesComputerName(t *testing.T) {
	tmpl, _ := assets.Read("Autounattend.xml")
	got, _, err := Render(tmpl, Params{ComputerName: "A<&>B", AdministratorPassword: "x"})
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(got), "<ComputerName>A&lt;&amp;&gt;B</ComputerName>") {
		t.Error("the computer name was not XML-escaped")
	}
}
