########################################################################
# Azure Local Virtual Deploy tool
#
# Copyright (c) 2026 - present kokoroq
#
#
#                            setup.ps1
#
#
# PLEASE DO NOT EDIT
#
#                                               VERSION: 0.0.4
########################################################################

########################################################################
#                          Read config file
########################################################################

param(
    [Parameter(Mandatory = $true)]
    [System.Management.Automation.PSCredential]$VMCred
)

. ( Join-Path $PSScriptRoot "alvd-common.ps1" )

$ALPARAM = Import-ALVDConfig

########################################################################
#                               VARS 
########################################################################

$NodeName = $ALPARAM.nodeName
$IPAddress = $ALPARAM.ipv4Address
$PREFIXL = $ALPARAM.prefixLength
$DGW = $ALPARAM.defaultGateway
$DNSServer = $ALPARAM.dnsAddress
# NTP servers (comma / semicolon / space separated). Empty = skip NTP configuration
$NTPServerList = @(([string]$ALPARAM.ntpServers) -split '[,;\s]+' | Where-Object { $_ -ne '' })
# Windows time zone ID, e.g. "Tokyo Standard Time". Empty = do not change the time zone
$TimeZone = ([string]$ALPARAM.timeZone).Trim()

########################################################################
#                               BUILD 
########################################################################

# Time zone setting
# Done first (it does not depend on the network) so that an unknown time zone stops the setup
# before anything else has been changed in the VM.
if ( -not [string]::IsNullOrEmpty($TimeZone) ) {
    Write-Output "[CHANGE] Set time zone: $TimeZone"
    Invoke-Command -VMName $NodeName -Credential $VMCred -ErrorAction Stop -ScriptBlock {
        param($Id)
        if ( -not ( Get-TimeZone -ListAvailable | Where-Object { $_.Id -eq $Id } ) ) {
            throw "The time zone '$Id' is not available on this OS. Use a Windows time zone ID (see: Get-TimeZone -ListAvailable)."
        }
        Set-TimeZone -Id $Id -ErrorAction Stop
        Write-Output "Time zone is now: $( ( Get-TimeZone ).Id )"
    } -ArgumentList $TimeZone
}

# Network setting
Write-Output "[GET] vNIC parameter"
$Node1macNIC1 = Get-VMNetworkAdapter -VMName $NodeName -Name "NIC1"
$Node1macNIC1.MacAddress
$Node1finalmacNIC1=$Node1macNIC1.MacAddress|ForEach-Object{($_.Insert(2,"-").Insert(5,"-").Insert(8,"-").Insert(11,"-").Insert(14,"-"))-join " "}
$Node1finalmacNIC1

$Node1macNIC2 = Get-VMNetworkAdapter -VMName $NodeName -Name "NIC2"
$Node1macNIC2.MacAddress
$Node1finalmacNIC2=$Node1macNIC2.MacAddress|ForEach-Object{($_.Insert(2,"-").Insert(5,"-").Insert(8,"-").Insert(11,"-").Insert(14,"-"))-join " "}
$Node1finalmacNIC2

$Node1macNIC3 = Get-VMNetworkAdapter -VMName $NodeName -Name "NIC3"
$Node1macNIC3.MacAddress
$Node1finalmacNIC3=$Node1macNIC3.MacAddress|ForEach-Object{($_.Insert(2,"-").Insert(5,"-").Insert(8,"-").Insert(11,"-").Insert(14,"-"))-join " "}
$Node1finalmacNIC3

$Node1macNIC4 = Get-VMNetworkAdapter -VMName $NodeName -Name "NIC4"
$Node1macNIC4.MacAddress
$Node1finalmacNIC4=$Node1macNIC4.MacAddress|ForEach-Object{($_.Insert(2,"-").Insert(5,"-").Insert(8,"-").Insert(11,"-").Insert(14,"-"))-join " "}
$Node1finalmacNIC4

# Credential of VM node

# Rename vNIC
Write-Output "[CHANGE] Rename vNIC"
Invoke-Command -VMName $NodeName -Credential $VMCred -ScriptBlock {param($Node1finalmacNIC1) Get-NetAdapter -Physical | Where-Object {$_.MacAddress -eq $Node1finalmacNIC1} | Rename-NetAdapter -NewName "NIC1"} -ArgumentList $Node1finalmacNIC1
Invoke-Command -VMName $NodeName -Credential $VMCred -ScriptBlock {param($Node1finalmacNIC2) Get-NetAdapter -Physical | Where-Object {$_.MacAddress -eq $Node1finalmacNIC2} | Rename-NetAdapter -NewName "NIC2"} -ArgumentList $Node1finalmacNIC2
Invoke-Command -VMName $NodeName -Credential $VMCred -ScriptBlock {param($Node1finalmacNIC3) Get-NetAdapter -Physical | Where-Object {$_.MacAddress -eq $Node1finalmacNIC3} | Rename-NetAdapter -NewName "NIC3"} -ArgumentList $Node1finalmacNIC3
Invoke-Command -VMName $NodeName -Credential $VMCred -ScriptBlock {param($Node1finalmacNIC4) Get-NetAdapter -Physical | Where-Object {$_.MacAddress -eq $Node1finalmacNIC4} | Rename-NetAdapter -NewName "NIC4"} -ArgumentList $Node1finalmacNIC4

# Disable DHCP
Write-Output "[CHANGE] Disable DHCP"
Invoke-Command -VMName $NodeName -Credential $VMCred -ScriptBlock {Set-NetIPInterface -InterfaceAlias "NIC1" -Dhcp Disabled}
Invoke-Command -VMName $NodeName -Credential $VMCred -ScriptBlock {Set-NetIPInterface -InterfaceAlias "NIC2" -Dhcp Disabled}
Invoke-Command -VMName $NodeName -Credential $VMCred -ScriptBlock {Set-NetIPInterface -InterfaceAlias "NIC3" -Dhcp Disabled}
Invoke-Command -VMName $NodeName -Credential $VMCred -ScriptBlock {Set-NetIPInterface -InterfaceAlias "NIC4" -Dhcp Disabled}

# Set network profile
Write-Output "[CHANGE] Change IP config of vNIC1"
Invoke-Command -VMName $NodeName -Credential $VMCred -ScriptBlock {param($IPAddress, $PREFIXL, $DGW) New-NetIPAddress -InterfaceAlias "NIC1" -IPAddress $IPAddress -PrefixLength $PREFIXL -AddressFamily IPv4 -DefaultGateway $DGW} -ArgumentList $IPAddress, $PREFIXL, $DGW
Invoke-Command -VMName $NodeName -Credential $VMCred -ScriptBlock {param($DNSServer) Set-DnsClientServerAddress -InterfaceAlias "NIC1" -ServerAddresses $DNSServer} -ArgumentList $DNSServer

# NTP client setting
if ( $NTPServerList.Count -gt 0 ) {
    Write-Output "[CHANGE] Configure NTP client: $($NTPServerList -join ', ')"
    Disable-ALVDTimeSync -VMName $NodeName

    Invoke-Command -VMName $NodeName -Credential $VMCred -ScriptBlock {
        param($Servers)
        # 0x8 = client mode
        $peers = ($Servers | ForEach-Object { "$_,0x8" }) -join " "
        Set-Service -Name w32time -StartupType Automatic
        if ( (Get-Service -Name w32time).Status -ne 'Running' ) { Start-Service -Name w32time }
        & w32tm.exe /config /manualpeerlist:"$peers" /syncfromflags:manual /reliable:NO /update
        Restart-Service -Name w32time
        & w32tm.exe /resync /force
        if ( $LASTEXITCODE -ne 0 ) {
            Write-Warning "NTP resync did not complete yet (exit code: $LASTEXITCODE). It will sync automatically once the NTP server is reachable."
        }
    } -ArgumentList (,$NTPServerList)
}

# Enable Hyper-V Role
Write-Output "[CHANGE] Enable Hyper-V Role"
Invoke-Command -VMName $NodeName -Credential $VMCred -ScriptBlock {Enable-WindowsOptionalFeature -Online -FeatureName Microsoft-Hyper-V -All }
Invoke-Command -VMName $NodeName -Credential $VMCred -ScriptBlock {Install-WindowsFeature -Name Hyper-V -IncludeManagementTools}

Write-Output "==================="
Write-Output "VM Setup Complete"
Write-Output "==================="
