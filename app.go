package main

import (
	"context"
	"sync"

	wailsruntime "github.com/wailsapp/wails/v2/pkg/runtime"

	"alvd/internal/host"
)

// App is the object bound to the frontend (Wails). Its methods are the API of the frontend;
// the work itself is done by the packages below internal/.
type App struct {
	ctx    context.Context
	target host.Target       // Windows Server (Hyper-V) host
	vmCred host.VMCredential // Azure Local virtual machine
	// deployMu allows only one deployment at a time (they take a long time and share the host).
	deployMu sync.Mutex
}

// NewApp creates a new App application struct
func NewApp() *App {
	return &App{}
}

// startup is called when the app starts. The context is saved
// so we can call the runtime methods
func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
}

// OpenURL opens a web URL with the default browser.
func (a *App) OpenURL(url string) {
	wailsruntime.BrowserOpenURL(a.ctx, url)
}

// GetLicense returns the content of this application's own LICENSE file embedded in the binary.
func (a *App) GetLicense() string {
	return appLicense
}

// GetAppVersion returns the application version (wails.json info.productVersion).
func (a *App) GetAppVersion() string {
	return appVersion
}

// GetThirdPartyNotices returns the content of THIRD_PARTY_NOTICES.md embedded in the binary.
func (a *App) GetThirdPartyNotices() string {
	return thirdPartyNotices
}
