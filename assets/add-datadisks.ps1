########################################################################
# Azure Local Virtual Deploy tool
#
# Copyright (c) 2026 - present kokoroq
#
#
#                          add-datadisks.ps1
#
# Auto deploy: creates the data disks (S2D) and attaches them to the VM
# after the OS has been installed.
#
# PLEASE DO NOT EDIT
#
#                                               VERSION: 0.0.1
########################################################################

$ErrorActionPreference = "Stop"
. ( Join-Path $PSScriptRoot "alvd-common.ps1" )

$ALPARAM = Import-ALVDConfig

########################################################################
#                               VARS
########################################################################

$NodeName = $ALPARAM.nodeName
$VHDXPath = $ALPARAM.vhdxPath
# The GUI saves numbers as JSON strings: cast them (see build.ps1)
$S2DDiskCount = [int]$ALPARAM.s2DDiskCount
$S2DDiskSize = [int64]$ALPARAM.s2DDiskSize

########################################################################
#                               BUILD
########################################################################

if ( -not ( Get-VM -Name $NodeName -ErrorAction SilentlyContinue ) ) {
    Write-Error "The VM '$NodeName' cannot be found."
    exit 1
}

New-ALVDDataDisks -VMName $NodeName -Path $VHDXPath -Count $S2DDiskCount -SizeGB $S2DDiskSize

Write-Output "==========================="
Write-Output "Data Disks Attached"
Write-Output "==========================="
