package config

import (
	"encoding/json"
	"os"
	"strings"
	"testing"

	"alvd/internal/msg"
)

func TestValidateComputerName(t *testing.T) {
	valid := []string{"AL-Node1", "a", "NODE01", "A1", "abcdefghijklmno"} // the last one: 15 characters
	invalid := []string{"", "-node", "node-", "abcdefghijklmnop", "12345", "no de", "node_1", "ノード", "a.b"}
	for _, n := range valid {
		if err := ValidateComputerName(n); err != nil {
			t.Errorf("%q should be valid: %v", n, err)
		}
	}
	for _, n := range invalid {
		err := ValidateComputerName(n)
		if err == nil {
			t.Errorf("%q should be invalid", n)
			continue
		}
		if me, ok := msg.As(err); !ok || me.Code != msg.ComputerNameInvalid {
			t.Errorf("%q: unexpected error %v", n, err)
		}
	}
}

func TestValidateNTPServers(t *testing.T) {
	for _, s := range []string{"", "ntp.nict.jp", "ntp.nict.jp, time.windows.com", "192.168.1.1;pool.ntp.org  a-b.c"} {
		if err := ValidateNTPServers(s); err != nil {
			t.Errorf("%q should be valid: %v", s, err)
		}
	}
	for _, s := range []string{"-bad", "ok.example; $(calc)", "a b'c"} {
		if err := ValidateNTPServers(s); err == nil {
			t.Errorf("%q should be invalid", s)
		}
	}
}

// alvd.json of the previous version (without computerName) must still load, and the file written
// now must stay readable by the previous version (it ignores the unknown field).
func TestJSONCompatibility(t *testing.T) {
	old := `{"currentPhase":"Phase.2","selectSwitch":"new","nodeName":"AZL-Node01","vCPUCount":"8","s2DDiskCount":"4","ntpServers":"ntp.nict.jp"}`
	var v Variables
	if err := json.Unmarshal([]byte(old), &v); err != nil {
		t.Fatal(err)
	}
	if v.NodeName != "AZL-Node01" || v.S2DDiskCount != "4" || v.ComputerName != "" {
		t.Fatalf("unexpected content: %+v", v)
	}

	v.ComputerName = "AL-Node1"
	data, _ := Marshal(v)
	var generic map[string]any
	if err := json.Unmarshal(data, &generic); err != nil {
		t.Fatal(err)
	}
	for _, key := range []string{"currentPhase", "selectSwitch", "newExternalSwitchName", "networkAdapterName",
		"existExternalSwitchName", "vhdxPath", "vmConfigPath", "isoPath", "nodeName", "vCPUCount", "vmMemory",
		"bootDiskSize", "s2DDiskCount", "s2DDiskSize", "ipv4Address", "prefixLength", "defaultGateway",
		"dnsAddress", "ntpServers", "computerName", "schemaVersion"} {
		if _, ok := generic[key]; !ok {
			t.Errorf("key %q is missing in alvd.json", key)
		}
	}
	if strings.Contains(string(data), "assword") {
		t.Error("alvd.json must never contain a password")
	}
}

func TestMarshalWritesSchemaVersion(t *testing.T) {
	// whatever the caller holds, the file carries the current version
	for _, in := range []int{0, 1, 99} {
		data, err := Marshal(Variables{SchemaVersion: in, NodeName: "n"})
		if err != nil {
			t.Fatal(err)
		}
		var generic map[string]any
		if err := json.Unmarshal(data, &generic); err != nil {
			t.Fatal(err)
		}
		if got, ok := generic["schemaVersion"].(float64); !ok || int(got) != SchemaVersion {
			t.Errorf("input %d: schemaVersion = %v, want %d", in, generic["schemaVersion"], SchemaVersion)
		}
	}
	if !strings.Contains(ForLog(Variables{}), `"schemaVersion":1`) {
		t.Error("ForLog should show the schema version")
	}
}

func TestParse(t *testing.T) {
	t.Run("unversioned file (before schemaVersion existed) is version 1", func(t *testing.T) {
		p, err := Parse([]byte(`{"currentPhase":"Phase.2","nodeName":"AZL-Node01"}`))
		if err != nil || p.Newer || p.FileVersion != 0 || p.Vars.SchemaVersion != 1 || p.Vars.NodeName != "AZL-Node01" {
			t.Fatalf("unexpected: %+v, %v", p, err)
		}
	})
	t.Run("round trip of the current format", func(t *testing.T) {
		data, _ := Marshal(Variables{NodeName: "n1", ComputerName: "AL-Node1", NTPServers: "ntp.nict.jp"})
		p, err := Parse(data)
		if err != nil || p.Newer || p.FileVersion != SchemaVersion || p.Vars.ComputerName != "AL-Node1" || p.Vars.NTPServers != "ntp.nict.jp" {
			t.Fatalf("unexpected: %+v, %v", p, err)
		}
	})
	t.Run("UTF-8 BOM is ignored", func(t *testing.T) {
		p, err := Parse(append([]byte("\xef\xbb\xbf"), `{"schemaVersion":1,"nodeName":"n"}`...))
		if err != nil || p.Vars.NodeName != "n" {
			t.Fatalf("unexpected: %+v, %v", p, err)
		}
	})
	t.Run("unknown fields are ignored", func(t *testing.T) {
		p, err := Parse([]byte(`{"schemaVersion":1,"nodeName":"n","somethingNew":{"a":1}}`))
		if err != nil || p.Newer || p.Vars.NodeName != "n" {
			t.Fatalf("unexpected: %+v, %v", p, err)
		}
	})
	t.Run("newer version: loaded leniently and flagged", func(t *testing.T) {
		// a future format may change the type of a known field; that field is skipped, the rest is kept
		p, err := Parse([]byte(`{"schemaVersion":7,"nodeName":"n","vCPUCount":8,"vmMemory":"16","extra":[1]}`))
		if err != nil {
			t.Fatal(err)
		}
		if !p.Newer || p.FileVersion != 7 || p.Vars.NodeName != "n" || p.Vars.VMMemory != "16" || p.Vars.VCPUCount != "" {
			t.Fatalf("unexpected: %+v", p)
		}
	})
	t.Run("a wrongly typed field of the current version is an error", func(t *testing.T) {
		if _, err := Parse([]byte(`{"schemaVersion":1,"vCPUCount":8}`)); err == nil {
			t.Error("expected an error")
		}
	})
	t.Run("invalid schemaVersion", func(t *testing.T) {
		for _, v := range []string{`"1"`, `0`, `-1`, `1.5`, `null`, `true`, `[1]`, `99999999999`} {
			if _, err := Parse([]byte(`{"schemaVersion":` + v + `}`)); err == nil {
				t.Errorf("schemaVersion %s should be rejected", v)
			}
		}
	})
	t.Run("not an object", func(t *testing.T) {
		for _, in := range []string{``, `null`, `[]`, `"x"`, `{`} {
			if _, err := Parse([]byte(in)); err == nil {
				t.Errorf("%q should be rejected", in)
			}
		}
	})
}

// docs/alvd.schema.json describes the same properties as the struct.
func TestSchemaFileMatchesVariables(t *testing.T) {
	data, err := os.ReadFile("../../docs/alvd.schema.json")
	if err != nil {
		t.Fatal(err)
	}
	var schema struct {
		Required   []string                  `json:"required"`
		Properties map[string]map[string]any `json:"properties"`
	}
	if err := json.Unmarshal(data, &schema); err != nil {
		t.Fatal(err)
	}
	out, _ := Marshal(Variables{})
	var generic map[string]any
	_ = json.Unmarshal(out, &generic)
	for key := range generic {
		if _, ok := schema.Properties[key]; !ok {
			t.Errorf("%q is written to alvd.json but missing in the schema", key)
		}
	}
	for key := range schema.Properties {
		if _, ok := generic[key]; !ok {
			t.Errorf("%q is in the schema but not written to alvd.json", key)
		}
	}
	if len(schema.Required) != 1 || schema.Required[0] != "schemaVersion" {
		t.Errorf("required = %v, want [schemaVersion]", schema.Required)
	}
}

func TestValidateAdminPassword(t *testing.T) {
	valid := []string{"ro0t$MCSEN2026", "Adm1n!Passw0rd#2026", "Abcdefghijkl1!", "Abcd1!" + strings.Repeat("😀", 8), "Abcdefghijkl1~", "Abcdefghijkl1_"}
	invalid := []string{
		"", "Abcdefghijk1!", // 13 characters
		"abcdefghijkl1!", "ABCDEFGHIJKL1!", "Abcdefghijklm!", "Abcdefghijklm1", // one kind missing
		"Abcdefghijkl1あ", "Abcdefghijkl1 ", // not ASCII symbols
		"Abcd1!" + strings.Repeat("😀", 6), // 12 characters, 18 UTF-16 units
	}
	for _, p := range valid {
		if err := ValidateAdminPassword(p); err != nil {
			t.Errorf("%q should be valid: %v", p, err)
		}
	}
	for _, p := range invalid {
		err := ValidateAdminPassword(p)
		if err == nil {
			t.Errorf("%q should be invalid", p)
			continue
		}
		if me, ok := msg.As(err); !ok || me.Code != msg.PasswordComplexity {
			t.Errorf("%q: unexpected error %v", p, err)
		}
		if strings.Contains(err.Error(), p) && p != "" {
			t.Errorf("the error must not contain the password: %v", err)
		}
	}
}

func TestValidateTimeZone(t *testing.T) {
	for _, ok := range []string{"", "  ", "Tokyo Standard Time", "UTC", "UTC+12", "UTC-11", "Pacific Standard Time (Mexico)", "W. Europe Standard Time", "Mid-Atlantic Standard Time"} {
		if err := ValidateTimeZone(ok); err != nil {
			t.Errorf("%q must be accepted: %v", ok, err)
		}
	}
	for _, bad := range []string{"Tokyo'; Remove-Item x", "a$(b)", "-Tokyo", "Tokyo\nTime", "東京", strings.Repeat("a", 80)} {
		err := ValidateTimeZone(bad)
		if me, ok := msg.As(err); !ok || me.Code != msg.TimeZoneInvalid {
			t.Errorf("%q must be rejected with TimeZoneInvalid, got %v", bad, err)
		}
	}
}

// timeZone is an added field: a file written before it existed must still be read.
func TestTimeZoneIsOptionalInTheFile(t *testing.T) {
	old, err := Parse([]byte(`{"schemaVersion":1,"nodeName":"n","ntpServers":"ntp.nict.jp"}`))
	if err != nil || old.Vars.TimeZone != "" || old.Newer {
		t.Fatalf("unexpected result: %+v, %v", old, err)
	}
	data, _ := Marshal(Variables{TimeZone: "Tokyo Standard Time"})
	got, err := Parse(data)
	if err != nil || got.Vars.TimeZone != "Tokyo Standard Time" {
		t.Fatalf("the time zone did not survive a round trip: %+v, %v", got, err)
	}
}
