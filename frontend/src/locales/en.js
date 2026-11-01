// English messages. Keys are shared with ja.js. {name} placeholders are replaced by t(key, {name: ...}).
export default {
    // --- common ---
    'common.eg': 'e.g.',
    'common.select': 'Please select',
    'common.required': 'This field is required',
    'common.digits': 'Enter half-width digits only',
    'common.min1': 'Enter a value of 1 or more',
    'common.ipv4': 'Enter a valid IPv4 address (e.g. 192.168.1.10)',
    'common.prefix': 'Enter a value between 0 and 32',
    'common.ntp':
        'Enter NTP servers as host names or IP addresses (separate multiple entries with commas or spaces): {value}',
    'common.language': 'Language',

    // --- App / navbar ---
    'nav.server': 'Connected server',
    'nav.notConnected': 'Not connected',
    'nav.connected': 'Connected',
    'nav.localhost': 'localhost (local)',

    // --- ConnectionPage ---
    'conn.title': 'Windows Server (Hyper-V) Login',
    'conn.desc1':
        'Enter the connection details of the Windows Server (Hyper-V) host where Azure Local will be deployed',
    'conn.desc2':
        'Deploying Azure Local to a virtual environment is available on Windows Server 2022, Windows 11, or later',
    'conn.moreBefore': 'For details, see ',
    'conn.moreLink': 'Deploy a virtual Azure Local system | Microsoft Learn',
    'conn.moreAfter': '.',
    'conn.learnUrl': 'https://learn.microsoft.com/en-us/azure/azure-local/deploy/deployment-virtual',
    'conn.target': 'Target',
    'conn.targetAria': 'Select the target',
    'conn.modeRemote': 'Remote host',
    'conn.modeLocal': 'Local host',
    'conn.localUnsupported': 'The local host option is only available on Windows',
    'conn.localInfo':
        'Builds the Azure Local evaluation VM directly on Hyper-V on this PC. No host name or credentials are required.',
    'conn.localReq1a': 'ALVD must be ',
    'conn.localReq1b': 'run as administrator',
    'conn.localReq1c': '',
    'conn.localReq2': 'Hyper-V must be enabled on this PC',
    'conn.host': 'Host name / IP address',
    'conn.hostPh': 'e.g. 192.168.1.10 or server01.domain.local',
    'conn.port': 'Port',
    'conn.useSSL': 'Use WinRM over HTTPS (SSL)',
    'conn.username': 'User name',
    'conn.usernamePh': 'e.g. DOMAIN\\administrator',
    'conn.password': 'Password',
    'conn.test': 'Test connection',
    'conn.saveNext': 'Save and continue',
    'conn.busy': 'Processing...',

    // --- ALVDMainPage: tabs / sections / fields ---
    'main.menu': 'Menu',
    'main.back': 'Back to connection settings',
    'tab1.label': '1. Create',
    'tab1.title': 'Create the VM for Azure Local',
    'tab2.label': '2. Initial Setup',
    'tab2.title': 'Initial setup of the VM for Azure Local',

    's.vswitch': 'Virtual switch',
    'f.selectSwitch': 'Virtual switch',
    'f.selectSwitch.existing': 'Use an existing virtual switch',
    'f.selectSwitch.new': 'Create a new external switch',
    'f.existExternalSwitchName': 'Existing external switch name',
    'f.existExternalSwitchName.ph': 'e.g. Existing_vSwitch01',
    'f.newExternalSwitchName': 'New external switch name',
    'f.newExternalSwitchName.ph': 'e.g. New_vSwitch01',
    'f.networkAdapterName': 'Network adapter name',
    'f.networkAdapterName.ph': 'e.g. Ethernet',

    's.paths': 'Configuration file paths',
    'f.vhdxPath': 'VHDX path',
    'f.vmConfigPath': 'VM configuration file path',
    'f.isoPath': 'ISO path',

    's.profile': 'VM profile',
    'f.nodeName': 'Node name',
    'f.vCPUCount': 'Number of vCPUs',
    'f.vmMemory': 'Memory (GB)',
    'f.bootDiskSize': 'Boot disk size (GB)',
    'f.s2DDiskCount': 'Number of S2D disks',
    'f.s2DDiskSize': 'S2D disk size (GB)',

    's.vmcred': 'Azure Local virtual machine credentials',
    'f.vmUsername': 'Virtual machine user name',
    'f.vmPassword': 'Virtual machine password',

    's.network': 'Network settings',
    'f.ipv4Address': 'IPv4 address',
    'f.prefixLength': 'Subnet mask prefix length',
    'f.defaultGateway': 'Default gateway',
    'f.dnsAddress': 'DNS address',

    's.ntp': 'NTP client settings',
    'f.ntpServers': 'NTP servers (optional)',
    'f.ntpServers.ph': 'e.g. ntp.nict.jp, time.windows.com',
    'f.ntpServers.help':
        'Time source for the NTP client (Windows Time) inside the VM. Separate multiple servers with commas or spaces. Leave empty to skip.',

    // --- ALVDMainPage: actions ---
    'main.saveAs': 'Save as',
    'main.open': 'Open file',
    'main.vmTest': 'Test VM connection',
    'main.deploying': 'Deploying...',
    'main.start': 'Start creation',
    'main.finish': 'Finish',
    'main.errFields': 'There are errors in your input. Please check the fields highlighted in red.',
    'main.errFieldsNode':
        'There are errors in your input. Please check the node name on the "1. Create" tab and the fields highlighted in red.',

    // --- Third-party notices ---
    'notices.link': 'Licenses',
    'notices.title': 'License & Third-Party Notices',
    'notices.close': 'Close',
    'notices.loading': 'Loading...',
    'notices.loadError': 'Failed to load the third-party notices.',
    'notices.empty': 'Nothing to display.',
    'notices.appSection': 'ALVD license',
    'notices.thirdPartySection': 'Third-party notices',
    'notices.appLoadError': 'Failed to load the license of ALVD license.',
    'notices.thirdPartyLoadError': 'Failed to load the third-party notices.',

    // --- language / app ---
    'lang.label': 'English',
    'app.title': 'ALVD tool',
    'app.copyright': '© 2026 - present kokoroq.',

    // --- common (added) ---
    'common.logFile': 'Log file: ',
    'common.cancel': 'Cancel',
    'common.computerName':
        'Enter a computer name of up to 15 letters, digits and hyphens (no leading / trailing hyphen, not digits only)',
    'common.passwordComplexity':
        'Use at least 14 characters, including at least one upper case letter, one lower case letter, one digit and one special character',
    'common.passwordMismatch': 'The passwords do not match',

    // --- navbar: deploy mode ---
    'nav.mode.recommended': 'Recommended deploy',
    'nav.mode.auto': 'Auto deploy',

    // --- ConnectionPage: deploy mode ---
    'conn.deployMode': 'Deploy method',
    'conn.deployModeAria': 'Select the deploy method',
    'conn.mode.recommended': 'Recommended deploy',
    'conn.mode.recommended.desc':
        'Runs the VM creation and the initial setup as two steps. You install the OS manually.',
    'conn.mode.auto': 'Auto deploy',
    'conn.mode.auto.desc':
        'Runs the VM creation, the unattended OS installation and the initial setup in one run, from a single input screen.',
    'conn.mode.auto.warn': 'The auto deploy is a method that is not described on Microsoft Learn and is not supported.',

    // --- Auto deploy warning dialog (OVL-02) ---
    'autoWarn.title': 'Notice about the auto deploy',
    'autoWarn.lead': 'Please understand the following before you use the auto deploy.',
    'autoWarn.item1':
        'This method is not described in "Deploy a virtual Azure Local system | Microsoft Learn" and is not a supported method.',
    'autoWarn.item2':
        'The OS is installed unattended with Autounattend.xml. The boot disk of the VM is initialized, and the computer name and the administrator password you enter are set in the guest OS.',
    'autoWarn.item3': 'Use it only to build test and learning environments.',
    'autoWarn.confirm': 'I understand the above',
    'autoWarn.proceed': 'Understood, continue',

    // --- AutoDeployPage (SCR-03) ---
    'auto.title': 'Auto deploy',
    'auto.banner':
        'This method is not described on Microsoft Learn and is not supported. Use it only in test and learning environments.',
    'auto.desc':
        'Runs the VM creation, the unattended OS installation, the S2D disk addition and the initial setup in one run with the values below.',
    'auto.time':
        'The OS installation takes a while (about 20 to 40 minutes, 90 minutes at most). Do not close this screen until it finishes.',
    'auto.progress': 'Progress',
    'auto.stage.createVM': 'Create the VM (virtual switch, boot disk, vNICs)',
    'auto.stage.unattendISO': 'Create and attach the ISO with the answer file (Autounattend.xml)',
    'auto.stage.installOS': 'Install the OS unattended',
    'auto.stage.dataDisks': 'Create and attach the S2D disks',
    'auto.stage.setup': 'Initial setup of the VM (network, NTP, Hyper-V)',
    'auto.state.pending': 'Pending',
    'auto.state.running': 'Running',
    'auto.state.done': 'Done',
    'auto.state.failed': 'Failed',
    'auto.start': 'Start auto deploy',
    'auto.running': 'Deploying...',
    's.guest': 'Guest OS (Autounattend.xml)',
    'f.computerName': 'Computer name',
    'f.computerName.ph': 'e.g. AL-Node1',
    'f.computerName.help': 'The computer name of the guest OS. It is set separately from the VM name (node name).',
    'f.adminAccount': 'Administrator account',
    'f.adminPassword': 'Administrator password',
    'f.adminPassword.help':
        'The password of Administrator in the guest OS. It is not saved to the configuration file (json). Use at least 14 characters, including an upper case letter, a lower case letter, a digit and a special character.',
    'f.adminPasswordConfirm': 'Administrator password (confirm)',
    'main.dialog.save': 'Select where to save the configuration file (json)',
    'main.dialog.open': 'Select the configuration file (json) to load',

    // --- Messages returned by the backend (codes: internal/msg/codes.go) ---
    'msg.busy': 'Another deployment is running. Please wait until it finishes.',
    'msg.unexpected': 'An unexpected error occurred.',
    'msg.host.noLogin': 'No login information for the Windows Server (Hyper-V) host.',
    'msg.conn.required': 'Host name, user name and password are required.',
    'msg.conn.none': 'No connection settings have been entered.',
    'msg.conn.verified': 'Connection settings verified.',
    'msg.conn.success': 'Connection succeeded. ( Hostname->  {host}:{port})',
    'msg.conn.failed': 'Connection failed.',
    'msg.conn.testError': 'An error occurred during the connection test.',
    'msg.local.windowsOnly': 'Building on the local host is only available on Windows. Please select a remote host.',
    'msg.local.verified': 'Local Hyper-V host verified.',
    'msg.local.available': 'Local Hyper-V is available. (Administrator rights / Hyper-V management service OK)',
    'msg.local.notAdmin':
        'Administrator rights are required to operate Hyper-V on the local host. Please restart ALVD with "Run as administrator".',
    'msg.local.noHyperV': 'Hyper-V (vmms) was not found on this PC. Enable the Hyper-V role/feature and restart.',
    'msg.local.vmmsStopped':
        'The Hyper-V Virtual Machine Management service (vmms) is stopped. Please start the service.',
    'msg.local.noModule':
        'The Hyper-V PowerShell module was not found. Enable "Hyper-V Module for Windows PowerShell".',
    'msg.local.checkError': 'An error occurred while checking the local host.',
    'msg.local.checkUnknown': 'Could not determine the result of the local host check.',
    'msg.trusted.added': 'Added {host} to TrustedHosts.',
    'msg.trusted.notAdmin':
        '[Note] {host} is not in TrustedHosts. If the connection fails, restart ALVD with "Run as administrator", or run this in an elevated PowerShell: Set-Item WSMan:\\localhost\\Client\\TrustedHosts -Value \'{host}\' -Concatenate -Force',
    'msg.trusted.failed': 'Failed to check/update TrustedHosts.',
    'msg.trusted.unknown': 'Could not determine the TrustedHosts check result.',
    'msg.vm.credRequired': 'The user name and password of the Azure Local virtual machine are required.',
    'msg.vm.credVerified': 'VM credentials verified.',
    'msg.vm.credMissing': 'No credentials for the Azure Local virtual machine.',
    'msg.vmtest.error': 'An error occurred during the VM connection test.',
    'msg.vmtest.ok': 'Connection to the VM verified.',
    'msg.vmtest.authFailed': 'Authentication to the VM failed: {reason}',
    'msg.vmtest.parseFailed': 'Failed to parse the result.',
    'msg.vmtest.timeout': 'Could not get the VM connection test result (timeout).',
    'msg.ntp.invalid': 'Invalid NTP server: {value}',
    'msg.computerName.invalid':
        'The computer name is not valid. Use up to 15 letters, digits and hyphens (not digits only).',
    'msg.password.required': 'Enter the administrator password.',
    'msg.password.complexity':
        'The administrator password must have at least 14 characters, including at least one upper case letter, one lower case letter, one digit and one special character.',
    'msg.phase.unsupported': 'Unsupported phase: {phase}',
    'msg.json.saveCancelled': 'Save was cancelled.',
    'msg.json.saveFailed': 'An error occurred while saving the JSON file: {detail}',
    'msg.json.saved': 'Saved to {path} ({bytes} bytes)',
    'msg.json.loadCancelled': 'Load was cancelled.',
    'msg.json.loadFailed': 'Failed to load the JSON: {detail}',
    'msg.json.loaded': 'Loaded {path}',
    'msg.json.newerSchema':
        'This file was saved by a newer version of ALVD (schemaVersion {fileVersion}; supported: {supported}). Only the settings this version knows were loaded; please check the values.',
    'msg.create.failed': 'Creation failed.',
    'msg.create.success': 'Creation succeeded. Please install the OS on the Hyper-V host.',
    'msg.setup.failed': 'Setup failed.',
    'msg.setup.success': 'Setup completed. Please configure Azure Arc.',
    'msg.auto.failed': 'The auto deploy failed.',
    'msg.auto.success': 'The auto deploy completed. Please configure Azure Arc.',
}
