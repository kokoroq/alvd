package msg

// Message codes. Every value is a key of frontend/src/locales/*.js (checked by codes_test.go).
const (
	// --- common ---
	Busy       = "msg.busy"
	Unexpected = "msg.unexpected"

	// --- connection / host ---
	HostNoLogin       = "msg.host.noLogin"
	ConnRequired      = "msg.conn.required"
	ConnNone          = "msg.conn.none"
	ConnVerified      = "msg.conn.verified"
	ConnSuccess       = "msg.conn.success"
	ConnFailed        = "msg.conn.failed"
	ConnTestError     = "msg.conn.testError"
	LocalWindowsOnly  = "msg.local.windowsOnly"
	LocalVerified     = "msg.local.verified"
	LocalAvailable    = "msg.local.available"
	LocalNotAdmin     = "msg.local.notAdmin"
	LocalNoHyperV     = "msg.local.noHyperV"
	LocalVMMSStopped  = "msg.local.vmmsStopped"
	LocalNoModule     = "msg.local.noModule"
	LocalCheckError   = "msg.local.checkError"
	LocalCheckUnknown = "msg.local.checkUnknown"
	TrustedAdded      = "msg.trusted.added"
	TrustedNotAdmin   = "msg.trusted.notAdmin"
	TrustedFailed     = "msg.trusted.failed"
	TrustedUnknown    = "msg.trusted.unknown"

	// --- VM credential / VM connection test ---
	VMCredRequired    = "msg.vm.credRequired"
	VMCredVerified    = "msg.vm.credVerified"
	VMCredMissing     = "msg.vm.credMissing"
	VMTestError       = "msg.vmtest.error"
	VMTestOK          = "msg.vmtest.ok"
	VMTestAuthFailed  = "msg.vmtest.authFailed"
	VMTestParseFailed = "msg.vmtest.parseFailed"
	VMTestTimeout     = "msg.vmtest.timeout"

	// --- validation ---
	NTPInvalid          = "msg.ntp.invalid"
	TimeZoneInvalid     = "msg.timezone.invalid"
	ComputerNameInvalid = "msg.computerName.invalid"
	PasswordRequired    = "msg.password.required"
	PasswordComplexity  = "msg.password.complexity"
	PhaseUnsupported    = "msg.phase.unsupported"

	// --- browsing the folders of the host ---
	BrowseInvalid = "msg.browse.invalid"
	BrowseDenied  = "msg.browse.denied"
	BrowseFailed  = "msg.browse.failed"
	NetworkFailed = "msg.network.failed"
	// HostAccessDenied: the host refused the sign-in of the WinRM session (user name / password / rights).
	HostAccessDenied = "msg.host.accessdenied"
	// --- JSON files ---
	JSONSaveCancelled = "msg.json.saveCancelled"
	JSONSaveFailed    = "msg.json.saveFailed"
	JSONSaved         = "msg.json.saved"
	JSONLoadCancelled = "msg.json.loadCancelled"
	JSONLoadFailed    = "msg.json.loadFailed"
	JSONLoaded        = "msg.json.loaded"
	JSONNewerSchema   = "msg.json.newerSchema"

	// --- recommended deploy (Phase.1 / Phase.2) ---
	CreateFailed  = "msg.create.failed"
	CreateSuccess = "msg.create.success"
	SetupFailed   = "msg.setup.failed"
	SetupSuccess  = "msg.setup.success"

	// --- auto deploy ---
	AutoFailed  = "msg.auto.failed"
	AutoSuccess = "msg.auto.success"
)
