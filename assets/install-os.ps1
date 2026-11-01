########################################################################
# Azure Local Virtual Deploy tool
#
# Copyright (c) 2026 - present kokoroq
#
#
#                            install-os.ps1
#
# Auto deploy: starts the VM, lets Windows Setup install the OS with
# Autounattend.xml and waits until the OS installation has really
# finished (Windows Setup is complete and the OS stays up).
#
# PLEASE DO NOT EDIT
#
#                                               VERSION: 0.0.2
########################################################################

param(
    [Parameter(Mandatory = $true)]
    [System.Management.Automation.PSCredential]$VMCred
)

$ErrorActionPreference = "Stop"
. ( Join-Path $PSScriptRoot "alvd-common.ps1" )

$ALPARAM = Import-ALVDConfig

########################################################################
#                               VARS
########################################################################

$NodeName = $ALPARAM.nodeName
$ComputerName = $ALPARAM.computerName
$IsoPath = Get-ALVDUnattendIsoPath -Config $ALPARAM

# Generation 2 VMs show "Press any key to boot from CD or DVD..." for a few seconds.
# A key is sent every second for this long after the VM has been started.
$KeyPressSeconds = 30
$KeyCodeSpace = 32
# Give up when the OS does not accept the credential within this time
$TimeoutMinutes = 90
$PollSeconds = 20
# The OS installation must have written at least this much to the boot disk after $StartCheckMinutes;
# otherwise the VM has not booted from the installation media.
$StartCheckMinutes = 15
$StartCheckBytes = 1GB
# The OS installation counts as finished when Windows Setup reports completion and the guest
# has been idle (no restart, no Setup / servicing activity) for this long (see Wait-ALVDOSReady in alvd-common.ps1)
$StableSeconds = 180

########################################################################
#                               BUILD
########################################################################

# Pre-checks
$Vm = Get-VM -Name $NodeName -ErrorAction SilentlyContinue
if ( $null -eq $Vm ) {
    Write-Error "The VM '$NodeName' cannot be found."
    exit 1
}
if ( $Vm.State -ne "Off" ) {
    Write-Error "The VM '$NodeName' must be turned off before the OS installation (state: $( $Vm.State ))."
    exit 1
}
$BootVhdPath = ( Get-VMHardDiskDrive -VMName $NodeName | Select-Object -First 1 ).Path

Write-Output "[CHANGE] Start VM"
Start-VM -Name $NodeName

# Hyper-V keyboard (WMI): answers the "Press any key" prompt of the installation media
Write-Output "[CHANGE] Send key presses for the boot prompt ($KeyPressSeconds seconds)"
$VmId = ( Get-VM -Name $NodeName ).VMId.ToString().ToUpper()
for ( $i = 0; $i -lt $KeyPressSeconds; $i++ ) {
    try {
        $Keyboard = Get-CimInstance -Namespace "root\virtualization\v2" -ClassName Msvm_Keyboard -Filter "SystemName='$VmId'"
        Invoke-CimMethod -InputObject $Keyboard -MethodName TypeKey -Arguments @{ keyCode = [uint32]$KeyCodeSpace } | Out-Null
    }
    catch {
        Write-Warning "Could not send a key press: $( $_.Exception.Message )"
    }
    Start-Sleep -Seconds 1
}

# Wait for the OS: PowerShell Direct already accepts the credential while Setup is still restarting
# the OS (specialize / OOBE), so the completion of Windows Setup itself is awaited
Write-Output "[WAIT] OS installation (up to $TimeoutMinutes minutes)"
$ActualName = Wait-ALVDOSReady -VMName $NodeName -Credential $VMCred `
    -TimeoutMinutes $TimeoutMinutes -PollSeconds $PollSeconds -StableSeconds $StableSeconds `
    -StartCheckMinutes $StartCheckMinutes -BootVhdPath $BootVhdPath -StartCheckBytes $StartCheckBytes

Write-Output "[WAIT] The OS is ready (computer name: $ActualName)"
if ( $ActualName -ne $ComputerName ) {
    Write-Warning "The computer name '$ActualName' differs from the requested '$ComputerName'. Autounattend.xml may not have been applied."
}

# The ISO holds the (encoded) administrator password: detach and delete it
Write-Output "[REMOVE] Unattend ISO"
try {
    Get-VMDvdDrive -VMName $NodeName | Where-Object { $_.Path -eq $IsoPath } | Remove-VMDvdDrive
    if ( Test-Path -Path $IsoPath ) {
        Remove-Item -Path $IsoPath -Force
    }
}
catch {
    Write-Warning "Could not remove the unattend ISO ($IsoPath): $( $_.Exception.Message ). Delete it manually."
}

# Eject the installation media so that the VM never boots into Setup again
Write-Output "[CHANGE] Eject the OS installation media"
try {
    Get-VMDvdDrive -VMName $NodeName | Set-VMDvdDrive -Path $null
}
catch {
    Write-Warning "Could not eject the installation media: $( $_.Exception.Message )"
}

Write-Output "==========================="
Write-Output "OS Install Complete"
Write-Output "==========================="
