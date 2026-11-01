########################################################################
# Azure Local Virtual Deploy tool
#
# Copyright (c) 2026 - present kokoroq
#
#
#                          alvd-common.ps1
#
# Functions shared by the other ALVD scripts (dot-sourced by them).
#
# PLEASE DO NOT EDIT
#
#                                               VERSION: 0.0.2
########################################################################

# Reads the parameters that ALVD sent to the Hyper-V host (alvd.json).
function Import-ALVDConfig {
    $JSONFilePath = "$Env:TEMP\alvd\alvd.json"

    if (-not (Test-Path -Path $JSONFilePath -PathType Leaf)) {
        Write-Error "The JSON file cannot be found: $JSONFilePath"
        exit 1
    }

    return (Get-Content -Path $JSONFilePath -Raw -Encoding UTF8 | ConvertFrom-Json)
}

# Disables the time synchronization with the Hyper-V host.
function Disable-ALVDTimeSync {
    param([Parameter(Mandatory = $true)][string]$VMName)

    # Match by service ID (the display name is localized, e.g. Japanese hosts)
    Get-VMIntegrationService -VMName $VMName | Where-Object { $_.Id -like "*\2497F4DE-E9FA-4204-80E4-4B75C46419C0" } | Disable-VMIntegrationService
}

# Creates the data disks (S2D) and attaches them to the VM.
function New-ALVDDataDisks {
    param(
        [Parameter(Mandatory = $true)][string]$VMName,
        [Parameter(Mandatory = $true)][string]$Path,
        [Parameter(Mandatory = $true)][int]$Count,
        [Parameter(Mandatory = $true)][int64]$SizeGB
    )

    for ( $i = 0; $i -lt $Count; $i++ ) {
        $S2DVHDXName = "s2d_" + $i + "_" + $VMName + ".vhdx"
        Write-Output "[CREATE] Data disk: $i"
        New-VHD -Path ( Join-Path $Path $S2DVHDXName ) -SizeBytes ( $SizeGB * 1GB )
        Write-Output "[CHANGE] Add data disk: $i"
        Add-VMHardDiskDrive -VMName $VMName -Path ( Join-Path $Path $S2DVHDXName )
    }
}

# Returns the path of the ISO image that carries Autounattend.xml (auto deploy).
function Get-ALVDUnattendIsoPath {
    param([Parameter(Mandatory = $true)]$Config)

    return ( Join-Path $Config.vmConfigPath ( "unattend_" + $Config.nodeName + ".iso" ) )
}

# Reads the state of the Windows installation inside the VM (PowerShell Direct).
# Throws while the guest cannot be reached (Setup is running or the OS is restarting).
function Get-ALVDGuestSetupState {
    param(
        [Parameter(Mandatory = $true)][string]$VMName,
        [Parameter(Mandatory = $true)][System.Management.Automation.PSCredential]$Credential
    )

    return ( Invoke-Command -VMName $VMName -Credential $Credential -ErrorAction Stop -ScriptBlock {
            $Setup = Get-ItemProperty -Path "HKLM:\SYSTEM\Setup" -ErrorAction Stop
            $Image = Get-ItemProperty -Path "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Setup\State" -ErrorAction Stop
            $Boot = ( Get-CimInstance -ClassName Win32_OperatingSystem -ErrorAction Stop ).LastBootUpTime

            [pscustomobject]@{
                ComputerName          = $Env:COMPUTERNAME
                ImageState            = [string]$Image.ImageState
                SystemSetupInProgress = [int]$Setup.SystemSetupInProgress
                OOBEInProgress        = [int]$Setup.OOBEInProgress
                BootTime              = $Boot.ToString("o")
                # programs of Windows Setup / OOBE / servicing that are still running (e.g. behind the
                # "Installing 100%. Please keep your computer on." screen)
                BusyProcesses         = @( Get-Process -Name "oobe*", "msoobe*", "windeploy", "setuphost", "setupcl", "wsetup*", "sysprep*", "TiWorker" -ErrorAction SilentlyContinue | ForEach-Object { $_.ProcessName } | Sort-Object -Unique )
                # a restart that is still required to finish installing (pending servicing / updates)
                RebootPending         = [bool]( ( Test-Path -LiteralPath "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Component Based Servicing\RebootPending" ) -or
                                                ( Test-Path -LiteralPath "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Component Based Servicing\RebootInProgress" ) -or
                                                ( Test-Path -LiteralPath "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Component Based Servicing\PackagesPending" ) -or
                                                ( Test-Path -LiteralPath "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\WindowsUpdate\Auto Update\RebootRequired" ) )
            }
        } )
}

# Waits until the OS installation (Windows Setup incl. every restart of it) has really finished,
# and returns the computer name of the guest.
#
# Being able to log in with the administrator credential is NOT enough: PowerShell Direct already
# works while Setup is still in its specialize / OOBE phases and the OS is restarted several times.
# The installation counts as finished only when
#   - Windows reports the image state IMAGE_STATE_COMPLETE and neither the system setup nor the OOBE is in progress,
#   - no Setup / OOBE / servicing program (TiWorker, ...) is running and no restart is pending
#     (the guest can be reachable and report COMPLETE while the "Installing 100%. Please keep your computer on."
#     screen is still shown), and
#   - all of this stays so, without a restart of the guest, for $StableSeconds.
function Wait-ALVDOSReady {
    param(
        [Parameter(Mandatory = $true)][string]$VMName,
        [Parameter(Mandatory = $true)][System.Management.Automation.PSCredential]$Credential,
        [int]$TimeoutMinutes = 90,
        [int]$PollSeconds = 20,
        [int]$StableSeconds = 120,
        # The OS installation must have written at least $StartCheckBytes to the boot disk after
        # $StartCheckMinutes; otherwise the VM has not booted from the installation media (0 = no check).
        [int]$StartCheckMinutes = 0,
        [string]$BootVhdPath = "",
        [int64]$StartCheckBytes = 1GB
    )

    $Started = Get-Date
    $Deadline = $Started.AddMinutes($TimeoutMinutes)
    $LastReport = $Started
    $StableSince = $null
    $StableBootTime = $null
    $LastReason = "the guest is not reachable yet"

    while ( ( Get-Date ) -lt $Deadline ) {
        $VmState = ( Get-VM -Name $VMName ).State
        if ( $VmState -eq "Off" ) {
            throw "The VM was turned off during the OS installation."
        }

        $Info = $null
        try {
            $Info = Get-ALVDGuestSetupState -VMName $VMName -Credential $Credential
        }
        catch {
            $LastReason = "the guest is not reachable (Setup is running or the OS is restarting)"
        }

        if ( $null -ne $Info ) {
            $Procs = @( $Info.BusyProcesses )
            $Complete = ( $Info.ImageState -eq "IMAGE_STATE_COMPLETE" ) -and ( $Info.SystemSetupInProgress -eq 0 ) -and ( $Info.OOBEInProgress -eq 0 ) -and ( $Procs.Count -eq 0 ) -and ( -not $Info.RebootPending )
            if ( -not $Complete ) {
                $StableSince = $null
                $LastReason = "Windows Setup is still running (image state: {0}, system setup: {1}, OOBE: {2}, running: {3}, restart pending: {4})" -f $Info.ImageState, $Info.SystemSetupInProgress, $Info.OOBEInProgress, ( $Procs -join "," ), $Info.RebootPending
            }
            elseif ( ( $null -eq $StableSince ) -or ( $Info.BootTime -ne $StableBootTime ) ) {
                # first time complete, or the guest restarted: start counting again
                $StableSince = Get-Date
                $StableBootTime = $Info.BootTime
                $LastReason = "waiting for the guest to stay idle for $StableSeconds seconds"
                Write-Host "[WAIT] Windows Setup reports completion. Confirming that the OS stays idle for $StableSeconds seconds."
            }
            elseif ( ( ( Get-Date ) - $StableSince ).TotalSeconds -ge $StableSeconds ) {
                return $Info.ComputerName
            }
        }
        else {
            $StableSince = $null
        }

        $Elapsed = ( Get-Date ) - $Started
        if ( ( $StartCheckMinutes -gt 0 ) -and ( $Elapsed.TotalMinutes -ge $StartCheckMinutes ) -and ( -not [string]::IsNullOrEmpty($BootVhdPath) ) ) {
            if ( ( Get-VHD -Path $BootVhdPath ).FileSize -lt $StartCheckBytes ) {
                throw "The OS installation did not start: the boot disk is still empty after $StartCheckMinutes minutes. The VM probably did not boot from the installation media."
            }
        }
        if ( ( ( Get-Date ) - $LastReport ).TotalMinutes -ge 5 ) {
            Write-Host ( "[WAIT] Still waiting... elapsed {0} minutes (VM state: {1}; {2})" -f [int]$Elapsed.TotalMinutes, $VmState, $LastReason )
            $LastReport = Get-Date
        }
        Start-Sleep -Seconds $PollSeconds
    }

    throw "The OS did not become ready within $TimeoutMinutes minutes ($LastReason)."
}
