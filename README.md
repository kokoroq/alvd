# ALVD tool

![Main screen](./images/main.png)

**Build an Azure Local evaluation VM on Hyper-V**

A desktop application that automates everything from creating an Azure Local evaluation VM on Hyper-V to the initial network configuration, all from a GUI

[Overview](#overview) / 
[Features](#key-features) / 
[Installation](#installation) / 
[Usage](#usage) / 
[Development](#development) / 

</div>

---

## Overview

**ALVD** prepares these routine tasks in advance as PowerShell scripts, then transfers and runs them on a remote host via WinRM (PowerShell Remoting) based on the parameters you enter in the GUI, automating the construction of your test environment.

> [!WARNING]
> This tool is intended for **building test and learning environments**.  
> For details, see [Deploy a virtual Azure Local system | Microsoft Learn](https://learn.microsoft.com/en-us/azure/azure-local/deploy/deployment-virtual)

## Key Features

| Feature | Description |
|---|---|
| Connection test | Enter the WinRM connection details for a Windows Server (Hyper-V) host and verify connectivity beforehand (supports both HTTP and HTTPS) |
| Automatic VM creation | Build an Azure Local evaluation VM simply by entering the virtual switch, disk path, and VM profile (vCPU / memory / disk size, etc.) |
| Automatic VM configuration | Automatically renames network adapters, configures static IP/DNS, and enables the Hyper-V role |
| Auto deploy | From a single input screen, runs the VM creation, the unattended OS installation (Autounattend.xml), the S2D disk addition and the VM setup in one run. **Not described on Microsoft Learn and not supported** (see below) |
| Save / load settings | Save the parameters you entered as JSON and load them anytime for reuse (the same file works for both deploy methods) |

## Screenshots

![1. Create](./images/ui1.png)
![2. Initial Setup](./images/ui2.png)

## How It Works

```mermaid
flowchart LR
    A[GUI input] -->|Convert to JSON| B[Local PC]
    B -->|WinRM: New-PSSession| C[Windows Server\nHyper-V host]
    B -->|Script transfer\nBase64| C
    C -->|build.ps1| D[Create Azure Local evaluation VM]
    C -->|setup.ps1| E[Configure network inside VM]
    C -->|new-unattend-iso.ps1\ninstall-os.ps1\nauto deploy only| F[Unattended OS installation]
```

1. The parameters entered in the GUI (`ALVDVariables`) are converted to JSON and saved in the local settings directory
2. Connect to the Hyper-V host with `New-PSSession`, then Base64-encode and transfer the required scripts and JSON
3. Run the scripts (`build.ps1` / `setup.ps1`) in the remote session
4. Feed the results back to the GUI and, on success, proceed to the next phase

There are two deploy methods, chosen on the connection screen:

| Deploy method | Flow |
|---|---|
| **Recommended deploy** | Phase 1 (create the VM) → install the OS by hand → Phase 2 (initial setup) |
| **Auto deploy** | Phase 1 without data disks → unattended OS installation → S2D disks created and attached → Phase 2, all in one run |

> [!WARNING]
> The **auto deploy** is a method that is **not described on Microsoft Learn and not supported**. A notice has to be confirmed before it can be used. Use it only for test and learning environments.

In the auto deploy, the ISO image that carries `Autounattend.xml` is created on the Hyper-V host with IMAPI2 (the image mastering API of Windows) and attached to the VM as a second DVD drive; the installation is finished when the administrator credential is accepted by PowerShell Direct. The S2D disks are created only after that, so that they cannot disturb the disk selection of Windows Setup. The computer name and the administrator password are the variables of `Autounattend.xml` and are entered on the screen (the password is never saved to the JSON file).

## Requirements

**Client PC (where ALVD runs)**
- Windows (`powershell.exe`) / macOS and Linux (PowerShell 7 `pwsh` required)

> [!WARNING]
> macOS and Linux have not been tested.

**Target Windows Server (Hyper-V) host**
- Windows Server 2022 / Windows 11 or later
- PowerShell Remoting (WinRM) enabled (remote host only)
- Hyper-V role enabled

**When using the local host (Hyper-V on the PC running ALVD)**
- Windows only
- ALVD must be launched with **Run as administrator**
- WinRM is not required

## Installation

### Using the prebuilt binary

Download the executable for Windows from [Releases](../../releases).

- Windows: `alvd.exe`

### Building from source

The following software is required to build.

- [Go](https://go.dev/) 1.25 or later
- [Node.js](https://nodejs.org/) 22 or later (LTS only)
- [Wails](https://wails.io/) v2

```bash
# Clone the repository
git clone https://github.com/kokoroq/alvd.git
cd alvd

# Download Libraries and Tools
cd frontend
npm install

# Install dependencies & build
cd ..
wails build
```

The build output is placed in `build/bin/`.

## Usage

Preparation. (Remote host only) If PowerShell Remoting is not yet enabled on the **Hyper-V host**, run the following command:
```powershell
Enable-PSRemoting -Force
```

1. Launch the app and, on the **connection screen**, choose the target and the **deploy method**.
   - **Remote host**: enter the Hyper-V host's hostname/IP, port, and credentials, then connect
   - **Local host**: no input needed. Build directly on the Hyper-V of the PC running ALVD (requires launching ALVD as administrator)
   - **Recommended deploy**: steps 2 to 4 below
   - **Auto deploy**: enter all parameters on the one screen (including the computer name and the administrator password of the guest OS) and click "Start auto deploy". Steps 2 to 4 are done for you; go to step 5 when it has finished
2. In the **"1. Create" tab**, enter the virtual switch, disk path, and VM profile (vCPU / memory / disk size, etc.) to be used for the Azure Local evaluation VM, then click "Start creation"
3. On the **Hyper-V host**, start the created VM and install Azure Stack HCI OS (after the OS installation, change the hostname if necessary)
4. In the **"2. Initial Setup" tab**, enter the VM's credentials, IPv4/DNS settings and (optionally) NTP servers and the time zone, then click "Done" - the time zone, network and NTP client configuration and the enabling of the Hyper-V role are then performed automatically
5. Refer to the [Azure Local documentation](https://learn.microsoft.com/en-us/azure/azure-local/deploy/deployment-introduction) to perform Azure Arc registration and Azure Local deployment

Your input can be saved and reused anytime as JSON via "Save As / Open File". The file format is the same for both deploy methods, so a file saved with one method can be opened with the other.

## Logs

| OS | Log folder |
|---|---|
| Windows | `%LOCALAPPDATA%\Temp\alvd\logs` |
| macOS | `~/Library/Logs/alvd` |
| Linux | `$XDG_STATE_HOME/alvd/logs` (default: `~/.local/state/alvd/logs`) |

File name: `alvd_<action>_<yyyymmdd_hhmmss.mmm>.log` (e.g. `alvd_create_20260101_120000.123.log`)

## Project Structure

```
alvd/
├── main.go                     # Entry point (launches Wails)
├── app.go, app_*.go, dto.go    # API called from the frontend (thin: the work is done in internal/)
├── internal/
│   ├── msg/                      # Message codes returned to the UI (the texts are in the locale files)
│   ├── applog/                   # Log files
│   ├── pwsh/                     # Runs PowerShell on the client PC
│   ├── host/                     # Hyper-V host: session, asset transfer, script invocation, pre-checks
│   ├── config/                   # Parameters (alvd.json) and their validation
│   ├── unattend/                 # Renders Autounattend.xml
│   └── deploy/                   # Workflows: recommended deploy, auto deploy
├── assets/                     # Files transferred to and used on the Hyper-V host (embedded in the binary)
│   ├── alvd-common.ps1           # Functions shared by the scripts
│   ├── build.ps1                 # Create the Azure Local evaluation VM
│   ├── setup.ps1                 # Configure network inside the VM & enable the Hyper-V role
│   ├── test-vmconnection.ps1     # Verify authentication/connection to the VM
│   ├── new-unattend-iso.ps1      # (auto deploy) ISO image with Autounattend.xml
│   ├── install-os.ps1            # (auto deploy) Unattended OS installation
│   ├── add-datadisks.ps1         # (auto deploy) Create and attach the S2D disks
│   └── Autounattend.xml          # (auto deploy) Answer file template
├── frontend/src/
│   ├── App.jsx                    # Screen navigation control
│   ├── i18n.jsx                   # Language handling (finds locales/*.js by itself)
│   ├── locales/                   # ALL display texts, one file per language
│   ├── components/                # Screens (ConnectionPage, RecommendedDeployPage, AutoDeployPage ...)
│   │   └── common/                  # Parts shared by the screens
│   ├── hooks/                     # State shared by the deploy screens
│   └── lib/                       # Field definitions, validators, helpers
└── build/                       # Wails build artifacts & platform-specific resources
```

## Development

```bash
# Live development mode (with frontend hot reload)
wails dev
```

Connect to `http://localhost:34115` to call Go-side functions directly from the browser's DevTools. Build settings are managed in `wails.json`.

Checks (run them before a release):

```bash
go test ./...                          # backend (the scripts are checked with pwsh when it is installed)
cd frontend
npm test                               # screens and helpers
npm run check:locales                  # all display texts are in src/locales/*.js, all languages are complete
npm run format:check                   # code style (Prettier); `npm run format` fixes it. Go: `gofmt -l .`
```

### Adding a language

Copy `frontend/src/locales/ja.js` to `<code>.js` (for example `fr.js`) and translate the values; set `'lang.label'` to the name of the language. The language shows up in the selector by itself. The backend only returns message codes (`internal/msg/codes.go`), so no Go code has to be changed. `npm run check:locales` tells you which keys are still missing.

## Language

**[Japanese - 日本語](./docs/README_ja.md)**

## License

ALVD is distributed under `MIT License`. See [LICENSE](./LICENSE)  
This application uses third-party libraries, tools, and other resources. See [THIRD_PARTY_NOTICES](./THIRD_PARTY_NOTICES.md)  

<div align="center">
Copyright © 2026 - present <a href="https://github.com/kokoroq">kokoroq</a>
</div>
