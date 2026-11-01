########################################################################
# Azure Local Virtual Deploy tool
#
# Copyright (c) 2026 - present kokoroq
#
#
#                        test-vmconnection.ps1
#
#
# PLEASE DO NOT EDIT
#
#                                               VERSION: 0.0.2
########################################################################

param(
    [Parameter(Mandatory = $true)]
    [System.Management.Automation.PSCredential]$Credential
)

. ( Join-Path $PSScriptRoot "alvd-common.ps1" )

$ALPARAM = Import-ALVDConfig
$VMName = $ALPARAM.nodeName

$result = @{
    success = $false
    output = ""
    error = ""
}

try {
    Invoke-Command `
        -VMName $VMName `
        -Credential $Credential `
        -ScriptBlock {
            $true
        } `
        -ErrorAction Stop | Out-Null

    $result.success = $true
    $result.output = "Authentication to the virtual machine succeeded"
}
catch {
    $result.success = $false
    $result.error = $_.Exception.Message
}

$result | ConvertTo-Json | Set-Content `
        -Path "$Env:TEMP\alvd\result_vmconnect.json" `
        -Encoding UTF8
