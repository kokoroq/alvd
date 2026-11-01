package main

import (
	"alvd/internal/applog"
	"alvd/internal/config"
	"alvd/internal/host"
	"alvd/internal/msg"
)

// Types of the Wails API. They are defined in the packages that own them.
type (
	// WindowsConnectionCredential is the login information of the Windows Server (Hyper-V) host.
	WindowsConnectionCredential = host.Target
	// AzureLocalVMCredential is the credential of the Azure Local virtual machine.
	AzureLocalVMCredential = host.VMCredential
	// ALVDVariables are the parameters of a deployment (alvd.json).
	ALVDVariables = config.Variables
)

// ToFrontend is the result of an action. It carries message codes, never display text:
// the frontend turns Code / Params into text with the locale files.
type ToFrontend struct {
	Success bool       `json:"success"`
	Code    string     `json:"code"`
	Params  msg.Params `json:"params"`
	// NoticeCode / NoticeParams are an optional second message (for example a hint after a success).
	NoticeCode   string     `json:"noticeCode"`
	NoticeParams msg.Params `json:"noticeParams"`
	// Log is the path of the log file ("" when the action wrote none).
	Log string `json:"log"`
	// Detail is the masked technical reason; only set when a failure has no log file to point to.
	Detail string `json:"detail"`
}

// JSONFileResult is the result of saving / loading a configuration file.
type JSONFileResult struct {
	Success      bool          `json:"success"`
	Code         string        `json:"code"`
	Params       msg.Params    `json:"params"`
	NoticeCode   string        `json:"noticeCode"`
	NoticeParams msg.Params    `json:"noticeParams"`
	Log          string        `json:"log"`
	Detail       string        `json:"detail"`
	JSONPath     string        `json:"jpath"`
	JSONData     ALVDVariables `json:"jdata"`
}

// toJSONFileResult converts a ToFrontend (the file fields are filled in by the caller).
func toJSONFileResult(r ToFrontend) JSONFileResult {
	return JSONFileResult{
		Success: r.Success, Code: r.Code, Params: r.Params,
		NoticeCode: r.NoticeCode, NoticeParams: r.NoticeParams, Log: r.Log, Detail: r.Detail,
	}
}

// succeed logs the success of an action and builds the result.
// showLog: tell the user where the log file is (used for long-running actions).
func succeed(lg *applog.Log, showLog bool, code string, params msg.Params) ToFrontend {
	lg.Infof("Result: SUCCESS")
	res := ToFrontend{Success: true, Code: code, Params: params}
	if showLog {
		res.Log = lg.Path()
	}
	return res
}

// fail logs the failure of an action and builds the result.
// A *msg.Error (for example a validation error) is shown as it is; any other error is shown as the
// summary message `fallback`, and its details are only written to the log.
func fail(lg *applog.Log, fallback string, err error) ToFrontend {
	code, params := fallback, msg.Params(nil)
	if me, ok := msg.As(err); ok {
		code, params = me.Code, me.Params
	}
	lg.Errorf("%v", err)
	lg.Errorf("Result: FAILED")

	res := ToFrontend{Success: false, Code: code, Params: params, Log: lg.Path()}
	if res.Log == "" {
		// no log file: the reason must not get lost
		res.Detail = lg.Mask(err.Error())
	}
	return res
}
