########################################################################
# Azure Local Virtual Deploy tool
#
# Copyright (c) 2026 - present kokoroq
#
#
#                            build.ps1
#
#
# PLEASE DO NOT EDIT
#
#                                               VERSION: 0.0.3
########################################################################

########################################################################
#                          Read config file
########################################################################

param(
    # Do not create / attach the data disks (S2D) now.
    # The auto deploy adds them after the OS has been installed (add-datadisks.ps1).
    [switch]$DeferDataDisks
)

$ErrorActionPreference = "Stop"
. ( Join-Path $PSScriptRoot "alvd-common.ps1" )

$ALPARAM = Import-ALVDConfig

########################################################################
#                               VARS 
########################################################################

$SelectSwitch = $ALPARAM.selectSwitch
$NewSwitch = $ALPARAM.newExternalSwitchName
$PNICName = $ALPARAM.networkAdapterName
$ExistSwitch = $ALPARAM.existExternalSwitchName
$VHDXPath = $ALPARAM.vhdxPath
$VMConfigPath = $ALPARAM.vmConfigPath
$ISOPath = $ALPARAM.isoPath
$NodeName = $ALPARAM.nodeName
# The GUI saves numbers as JSON strings. Cast them to integers; otherwise
# "127" * 1GB is treated as string repetition and fails.
$VCPUCount = [int]$ALPARAM.vCPUCount
$VMMemory = [int64]$ALPARAM.vmMemory
$BootDiskSize = [int64]$ALPARAM.bootDiskSize
$S2DDiskCount = [int]$ALPARAM.s2DDiskCount
$S2DDiskSize = [int64]$ALPARAM.s2DDiskSize

########################################################################
#                               BUILD 
########################################################################

# Pre-checks
if ( Get-VM -Name $NodeName -ErrorAction SilentlyContinue ) {
    Write-Error "A VM named '$NodeName' already exists. Remove it or change the node name."
    exit 1
}
if ( -not [string]::IsNullOrEmpty($ISOPath) -and -not ( Test-Path -Path $ISOPath -PathType Leaf ) ) {
    Write-Error "The ISO file cannot be found: $ISOPath"
    exit 1
}
# New-VHD / New-VM do not create missing folders
foreach ( $dir in @($VHDXPath, $VMConfigPath) ) {
    if ( -not ( Test-Path -Path $dir -PathType Container ) ) {
        Write-Output "[CREATE] Folder: $dir"
        New-Item -Path $dir -ItemType Directory -Force | Out-Null
    }
}

# Switch Config
if ( $SelectSwitch -eq  "new" ) {
    Write-Output "[CREATE] External vSwitch for Azure Local"
    New-VMSwitch -Name $NewSwitch -SwitchType External -NetAdapterName $PNICName -AllowManagementOS $true
}

# Create VM
Write-Output "[CREATE] Boot disk"
New-VHD -Path ( Join-Path $VHDXPath "OS_$NodeName.vhdx" ) -SizeBytes ( $BootDiskSize * 1GB )
Write-Output "[CREATE] VM"
New-VM -Name $NodeName -MemoryStartupBytes ( $VMMemory * 1GB ) -VHDPath ( Join-Path $VHDXPath "OS_$NodeName.vhdx" ) -Generation 2 -Path $VMConfigPath
Write-Output "[CHANGE] VM dynamic memory"
Set-VMMemory -VMName $NodeName -DynamicMemoryEnabled $false
Write-Output "[CHANGE] Disable VM checkpoint"
Set-VM -VMName $NodeName -CheckpointType Disabled

# Config vNIC
Write-Output "[REMOVE] Default vNIC"
Get-VMNetworkAdapter -VMName $NodeName | Remove-VMNetworkAdapter
Write-Output "[CREATE] vNIC for Azure Local"
Add-VmNetworkAdapter -VmName $NodeName -Name "NIC1"
Add-VmNetworkAdapter -VmName $NodeName -Name "NIC2"
Add-VmNetworkAdapter -VmName $NodeName -Name "NIC3"
Add-VmNetworkAdapter -VmName $NodeName -Name "NIC4"
Write-Output "[CHANGE] Connect all vNIC to vSwitch"
if ( $SelectSwitch -eq  "new" ) {
    Get-VmNetworkAdapter -VmName $NodeName | Connect-VmNetworkAdapter -SwitchName $NewSwitch
} else {
    Get-VmNetworkAdapter -VmName $NodeName | Connect-VmNetworkAdapter -SwitchName $ExistSwitch
}
Write-Output "[CHANGE] Enable vNIC MacAddressSpoofing"
Get-VmNetworkAdapter -VmName $NodeName | Set-VmNetworkAdapter -MacAddressSpoofing On -AllowTeaming On
Write-Output "[CHANGE] Enable VLAN Trunk"
Get-VmNetworkAdapter -VmName $NodeName | Set-VMNetworkAdapterVlan -Trunk -NativeVlanId 0 -AllowedVlanIdList 0-1000

# Change VM Setting
# Create a local guardian for lab/testing if one doesn't already exist
$Guardian = Get-HgsGuardian -Name "UntrustedGuardian" -ErrorAction SilentlyContinue

if ( $null -eq $Guardian ) {
    Write-Output "[CREATE] Untrusted HGS Key"
    New-HgsGuardian -Name "UntrustedGuardian" -GenerateCertificates
}

Write-Output "[CHANGE] Set HGS Key to VM"
$owner = Get-HgsGuardian -Name "UntrustedGuardian"
$kp = New-HgsKeyProtector -Owner $owner -AllowUntrustedRoot
Set-VMKeyProtector -VMName $NodeName -KeyProtector $kp.RawData

Write-Output "[CHANGE] Enable vTPM"
Enable-VmTpm -VMName $NodeName

# Config VM Size
Write-Output "[CHANGE] VM processor"
Set-VmProcessor -VMName $NodeName -Count $VCPUCount
# Boot disk (OS_<NodeName>.vhdx) is already attached by New-VM -VHDPath
if ( -not $DeferDataDisks ) {
    New-ALVDDataDisks -VMName $NodeName -Path $VHDXPath -Count $S2DDiskCount -SizeGB $S2DDiskSize
}

# Change VM Setting 2
Write-Output "[CHANGE] Disable host synchronization of time"
Disable-ALVDTimeSync -VMName $NodeName
Write-Output "[CHANGE] Enable Expose virtualization extensions"
Set-VMProcessor -VMName $NodeName -ExposeVirtualizationExtensions $true
Write-Output "[CREATE] DVD drive"
# Let Hyper-V pick a free location (a fixed location collides with data disks when there are 5 or more)
Add-VMDvdDrive -VMName $NodeName
Write-Output "[CHANGE] Set ISO media"
$Dvd = Get-VMDvdDrive -VMName $NodeName
if ( -not [string]::IsNullOrEmpty($ISOPath) ) {
    Set-VMDvdDrive -VMDvdDrive $Dvd -Path $ISOPath
}
Set-VMFirmware -VMName $NodeName -FirstBootDevice $Dvd

Write-Output "==================="
Write-Output "VM Build Complete"
Write-Output "==================="
