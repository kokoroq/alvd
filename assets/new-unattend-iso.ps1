########################################################################
# Azure Local Virtual Deploy tool
#
# Copyright (c) 2026 - present kokoroq
#
#
#                        new-unattend-iso.ps1
#
# Auto deploy: creates an ISO image that contains Autounattend.xml and
# attaches it to the VM as a second DVD drive.
# The image is created with IMAPI2FS (Image Mastering API v2), the image
# creation component of Windows.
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
$WorkDir = Join-Path $Env:TEMP "alvd"
$XmlSource = Join-Path $WorkDir "Autounattend.xml"
$StageDir = Join-Path $WorkDir "unattend"
$IsoPath = Get-ALVDUnattendIsoPath -Config $ALPARAM

# FsiFileSystems: ISO9660 (1) + Joliet (2). Windows Setup reads the long file name from Joliet.
$FileSystems = 3
$VolumeName = "ALVD_UNATTEND"

# IMAPI2FS returns the image as a COM IStream. PowerShell cannot read it directly,
# so this small helper copies the stream to a file.
$StreamWriterSource = @"
using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;

namespace ALVD
{
    public static class IsoStreamWriter
    {
        public static void Write(object comStream, string path, int blockSize, int totalBlocks)
        {
            IStream stream = (IStream)comStream;
            IntPtr bytesReadPtr = Marshal.AllocHGlobal(sizeof(int));
            try
            {
                using (FileStream file = new FileStream(path, FileMode.Create, FileAccess.Write))
                {
                    byte[] buffer = new byte[blockSize];
                    for (int i = 0; i < totalBlocks; i++)
                    {
                        stream.Read(buffer, blockSize, bytesReadPtr);
                        int bytesRead = Marshal.ReadInt32(bytesReadPtr);
                        file.Write(buffer, 0, bytesRead);
                    }
                    file.Flush();
                }
            }
            finally
            {
                Marshal.FreeHGlobal(bytesReadPtr);
            }
        }
    }
}
"@

########################################################################
#                               BUILD
########################################################################

# Pre-checks
if ( -not ( Test-Path -Path $XmlSource -PathType Leaf ) ) {
    Write-Error "The answer file cannot be found: $XmlSource"
    exit 1
}
if ( -not ( Get-VM -Name $NodeName -ErrorAction SilentlyContinue ) ) {
    Write-Error "The VM '$NodeName' cannot be found."
    exit 1
}
if ( Test-Path -Path $IsoPath ) {
    Remove-Item -Path $IsoPath -Force
}

try {
    Write-Output "[CREATE] Unattend ISO: $IsoPath"
    if ( -not ( 'ALVD.IsoStreamWriter' -as [type] ) ) {
        Add-Type -TypeDefinition $StreamWriterSource
    }

    # Stage the answer file: the ISO gets the content of this folder at its root
    if ( Test-Path -Path $StageDir ) {
        Remove-Item -Path $StageDir -Recurse -Force
    }
    New-Item -Path $StageDir -ItemType Directory -Force | Out-Null
    Copy-Item -Path $XmlSource -Destination ( Join-Path $StageDir "Autounattend.xml" )

    $Image = New-Object -ComObject IMAPI2FS.MsftFileSystemImage
    $Image.FileSystemsToCreate = $FileSystems
    $Image.VolumeName = $VolumeName
    $Image.Root.AddTree($StageDir, $false)
    $Result = $Image.CreateResultImage()
    [ALVD.IsoStreamWriter]::Write($Result.ImageStream, $IsoPath, $Result.BlockSize, $Result.TotalBlocks)
}
finally {
    # The answer file holds the (encoded) administrator password: never leave it behind
    Remove-Item -Path $XmlSource -Force -ErrorAction SilentlyContinue
    Remove-Item -Path $StageDir -Recurse -Force -ErrorAction SilentlyContinue
}

Write-Output "[CREATE] DVD drive for the unattend ISO"
Add-VMDvdDrive -VMName $NodeName -Path $IsoPath

Write-Output "==========================="
Write-Output "Unattend ISO Attached"
Write-Output "==========================="
