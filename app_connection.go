package main

import (
	"runtime"
	"strings"

	"alvd/internal/applog"
	"alvd/internal/host"
	"alvd/internal/msg"
)

// SaveCredential verifies and stores the login information of the Windows Server (Hyper-V) host.
func (a *App) SaveCredential(crd WindowsConnectionCredential) ToFrontend {
	lg := applog.New(appVersion, "connect", crd.Password)
	defer lg.Close()

	// Local host mode: build on the Hyper-V of this PC. No WinRM / credentials needed.
	if crd.IsLocal {
		lg.Infof("Target: local host (Hyper-V on this PC)")
		if err := checkLocalSupported(); err != nil {
			return fail(lg, msg.Unexpected, err)
		}
		if err := host.CheckLocalHyperV(lg); err != nil {
			return fail(lg, msg.LocalCheckError, err)
		}
		a.target = host.Target{Host: host.LocalLabel, IsLocal: true}
		lg.Infof("Local Hyper-V host verified")
		return succeed(lg, false, msg.LocalVerified, nil)
	}

	crd.Host = strings.TrimSpace(crd.Host)
	if crd.Host == "" || strings.TrimSpace(crd.Username) == "" || strings.TrimSpace(crd.Password) == "" {
		return fail(lg, msg.ConnRequired, msg.New(msg.ConnRequired, nil, "validation failed: host name, user name and password are required"))
	}
	if crd.Port == "" {
		crd.Port = "5985"
		if crd.UseSSL {
			crd.Port = "5986"
		}
	}
	lg.Infof("Target: %s", crd.Describe())

	// WinRM over HTTP to a non-domain host requires the host to be in the client's
	// TrustedHosts list. Add it automatically (HTTPS does not need this).
	res := ToFrontend{Success: true, Code: msg.ConnVerified}
	if !crd.UseSSL && runtime.GOOS == "windows" {
		notice, err := host.EnsureTrustedHost(lg, crd.Host)
		if err != nil {
			return fail(lg, msg.TrustedFailed, err)
		}
		if notice != nil {
			res.NoticeCode, res.NoticeParams = notice.Code, notice.Params
		}
	}
	a.target = crd
	lg.Infof("Connection settings stored")
	lg.Infof("Result: SUCCESS")
	return res
}

// GetCredential returns the stored credential with the password masked.
func (a *App) GetCredential() WindowsConnectionCredential {
	return a.target.Masked()
}

// TestConnection tests connectivity to the Windows Server (Hyper-V) host.
func (a *App) TestConnection() ToFrontend {
	lg := applog.New(appVersion, "connection-test", a.target.Password)
	defer lg.Close()

	if !a.target.IsSet() {
		return fail(lg, msg.ConnNone, msg.New(msg.ConnNone, nil, "no connection settings have been entered"))
	}
	lg.Infof("Target: %s", a.target.Describe())

	if a.target.IsLocal {
		if err := checkLocalSupported(); err != nil {
			return fail(lg, msg.Unexpected, err)
		}
		if err := host.CheckLocalHyperV(lg); err != nil {
			return fail(lg, msg.LocalCheckError, err)
		}
		lg.Infof("Local Hyper-V is available (administrator rights / Hyper-V management service OK)")
		return succeed(lg, false, msg.LocalAvailable, nil)
	}

	if err := host.TestTCP(lg, a.target); err != nil {
		return fail(lg, msg.ConnTestError, err)
	}
	return succeed(lg, false, msg.ConnSuccess, msg.Params{"host": a.target.Host, "port": a.target.Port})
}

// checkLocalSupported fails when the local host mode is used on an OS other than Windows.
func checkLocalSupported() error {
	if runtime.GOOS == "windows" {
		return nil
	}
	return msg.New(msg.LocalWindowsOnly, nil, "local host mode is only available on Windows (client OS: %s)", runtime.GOOS)
}

// VMLogin stores the credential of the Azure Local virtual machine (the counterpart of SaveCredential).
func (a *App) VMLogin(vmcrd AzureLocalVMCredential) ToFrontend {
	lg := applog.New(appVersion, "vm-login", vmcrd.VMPassword)
	defer lg.Close()

	if !vmcrd.IsSet() {
		return fail(lg, msg.VMCredRequired, msg.New(msg.VMCredRequired, nil, "validation failed: user name and password of the Azure Local virtual machine are required"))
	}
	a.vmCred = vmcrd
	lg.Infof("VM credentials stored (user: %s)", vmcrd.VMUsername)
	return succeed(lg, false, msg.VMCredVerified, nil)
}

// GetVMCredential returns the stored VM credential with the password masked.
func (a *App) GetVMCredential() AzureLocalVMCredential {
	masked := a.vmCred
	if masked.VMPassword != "" {
		masked.VMPassword = "********"
	}
	return masked
}
