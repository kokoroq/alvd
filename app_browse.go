package main

import (
	"alvd/internal/applog"
	"alvd/internal/host"
	"alvd/internal/msg"
)

// BrowseResult is the result of BrowseRemote.
type BrowseResult struct {
	Success bool       `json:"success"`
	Code    string     `json:"code"`
	Params  msg.Params `json:"params"`
	// Detail is the masked technical reason of a failure.
	Detail  string       `json:"detail"`
	Listing host.Listing `json:"listing"`
}

// BrowseRemote lists the drives (path "") or the content of one folder of the Hyper-V host, so that
// the UI can let the user pick a folder / file with the mouse. It works for the local host too.
// A path that does not exist falls back to its nearest existing parent (Listing.NotFound).
//
// A failure is not written to a log file of its own (browsing is a series of small, repeated
// actions): the reason is returned in Detail.
func (a *App) BrowseRemote(path string) BrowseResult {
	lg := applog.NewMasking(a.target.Password) // no log file: see the comment above
	defer lg.Close()

	if !a.target.IsSet() {
		err := msg.New(msg.HostNoLogin, nil, "no login information for the Windows Server (Hyper-V) host")
		return BrowseResult{Code: msg.HostNoLogin, Detail: err.Error()}
	}
	listing, err := host.Browse(lg, a.target, path)
	if err != nil {
		code, params := msg.BrowseFailed, msg.Params(nil)
		if me, ok := msg.As(err); ok {
			code, params = me.Code, me.Params
		}
		lg.Errorf("%v", err)
		lg.Errorf("Result: FAILED")
		return BrowseResult{Code: code, Params: params, Detail: lg.Mask(err.Error())}
	}
	lg.Infof("Result: SUCCESS (%d entries)", len(listing.Entries))
	if listing.Entries == nil {
		listing.Entries = []host.Entry{}
	}
	return BrowseResult{Success: true, Listing: listing}
}

// NetworkResult is the result of ListHostNetwork.
type NetworkResult struct {
	Success bool             `json:"success"`
	Code    string           `json:"code"`
	Params  msg.Params       `json:"params"`
	Detail  string           `json:"detail"`
	Network host.HostNetwork `json:"network"`
}

// ListHostNetwork reads the existing virtual switches and the physical network adapters of the
// Hyper-V host, so that the UI can offer them as choices (the fields stay editable by hand).
func (a *App) ListHostNetwork() NetworkResult {
	lg := applog.NewMasking(a.target.Password) // no log file: the reason is returned in Detail
	defer lg.Close()

	if !a.target.IsSet() {
		err := msg.New(msg.HostNoLogin, nil, "no login information for the Windows Server (Hyper-V) host")
		return NetworkResult{Code: msg.HostNoLogin, Detail: err.Error()}
	}
	network, err := host.ListNetwork(lg, a.target)
	if err != nil {
		code, params := msg.NetworkFailed, msg.Params(nil)
		if me, ok := msg.As(err); ok {
			code, params = me.Code, me.Params
		}
		lg.Errorf("%v", err)
		lg.Errorf("Result: FAILED")
		return NetworkResult{Code: code, Params: params, Detail: lg.Mask(err.Error())}
	}
	lg.Infof("Result: SUCCESS (%d switches, %d adapters)", len(network.Switches), len(network.Adapters))
	return NetworkResult{Success: true, Network: network}
}
