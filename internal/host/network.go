package host

import (
	"encoding/json"
	"sort"
	"strings"

	"alvd/internal/applog"
	"alvd/internal/msg"
	"alvd/internal/pwsh"
)

// networkPrefix starts the line of the script output that carries the result.
const networkPrefix = "ALVD_NETWORK:"

// VSwitch is a virtual switch that already exists on the Hyper-V host.
type VSwitch struct {
	Name    string `json:"name"`
	Type    string `json:"type"`    // External / Internal / Private
	Adapter string `json:"adapter"` // description of the physical adapter of an external switch
}

// NetAdapter is a physical network adapter of the Hyper-V host.
type NetAdapter struct {
	Name        string `json:"name"` // the value of -NetAdapterName
	Description string `json:"description"`
	Status      string `json:"status"`
	LinkSpeed   string `json:"linkSpeed"`
	UsedBy      string `json:"usedBy"` // name of the virtual switch that already uses the adapter ("" = free)
}

// HostNetwork is what the screens offer as choices.
type HostNetwork struct {
	Switches []VSwitch    `json:"switches"`
	Adapters []NetAdapter `json:"adapters"`
}

// NetworkScript generates the PowerShell script that reads the virtual switches and the physical
// network adapters of the host. The result is ONE output line: "ALVD_NETWORK:" + Base64(UTF-8 JSON) (see guarded).
func (t Target) NetworkScript() string {
	return t.guarded(networkPrefix, `
$alvdResult = Invoke-ALVD -ScriptBlock {
    $ErrorActionPreference = 'Stop'
    $res = [ordered]@{ error = ''; message = ''; switches = @(); adapters = @() }
    try {
        $used = @{}
        $switches = New-Object System.Collections.Generic.List[object]
        foreach ($s in @(Get-VMSwitch)) {
            $desc = [string]$s.NetAdapterInterfaceDescription
            if ($desc) { $used[$desc] = $s.Name }
            $switches.Add([ordered]@{ name = $s.Name; type = [string]$s.SwitchType; adapter = $desc })
        }
        $adapters = New-Object System.Collections.Generic.List[object]
        foreach ($a in @(Get-NetAdapter -Physical)) {
            $by = ''
            if ($used.ContainsKey([string]$a.InterfaceDescription)) { $by = $used[[string]$a.InterfaceDescription] }
            $adapters.Add([ordered]@{ name = $a.Name; description = [string]$a.InterfaceDescription; status = [string]$a.Status; linkSpeed = [string]$a.LinkSpeed; usedBy = $by })
        }
        $res.switches = @($switches.ToArray())
        $res.adapters = @($adapters.ToArray())
    } catch {
        $res.error = 'failed'; $res.message = $_.Exception.Message
    }
    ConvertTo-Json -InputObject $res -Compress -Depth 5
}
`)
}

type networkReply struct {
	Error   string `json:"error"`
	Message string `json:"message"`
	HostNetwork
}

// ParseNetworkOutput reads the output of NetworkScript. External switches come first, then by name.
func ParseNetworkOutput(out string) (HostNetwork, error) {
	raw, err := extractPayload(out, networkPrefix)
	if err != nil {
		return HostNetwork{}, err
	}
	var reply networkReply
	if err := json.Unmarshal(raw, &reply); err != nil {
		return HostNetwork{}, msg.Wrap(msg.NetworkFailed, nil, err, "the network information is not valid JSON")
	}
	if reply.Error != "" {
		return HostNetwork{}, msg.New(hostFailureCode(reply.Message, msg.NetworkFailed), msg.Params{"detail": reply.Message}, "failed to read the network of the host: %s", reply.Message)
	}
	n := reply.HostNetwork
	sort.SliceStable(n.Switches, func(i, j int) bool {
		ei, ej := n.Switches[i].Type == "External", n.Switches[j].Type == "External"
		if ei != ej {
			return ei
		}
		return strings.ToLower(n.Switches[i].Name) < strings.ToLower(n.Switches[j].Name)
	})
	sort.SliceStable(n.Adapters, func(i, j int) bool {
		return strings.ToLower(n.Adapters[i].Name) < strings.ToLower(n.Adapters[j].Name)
	})
	if n.Switches == nil {
		n.Switches = []VSwitch{}
	}
	if n.Adapters == nil {
		n.Adapters = []NetAdapter{}
	}
	return n, nil
}

// ListNetwork reads the virtual switches and physical network adapters of the host.
func ListNetwork(lg *applog.Log, t Target) (HostNetwork, error) {
	out, err := pwsh.RunStepTimeout(lg, "List the virtual switches and network adapters of the host", t.NetworkScript(), browseTimeout)
	if err != nil {
		// PowerShell itself failed (it was killed, or could not even parse the script): show its output
		return HostNetwork{}, msg.Wrap(msg.NetworkFailed, nil, err, "PowerShell did not return the network information%s", outputTail(out))
	}
	return ParseNetworkOutput(out)
}
