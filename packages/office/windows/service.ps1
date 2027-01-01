# Puts the service in Windows, or takes it out. Run by the installer.
param([Parameter(Mandatory)][ValidateSet('install', 'uninstall')] $Action)

$ErrorActionPreference = 'Stop'
$service = Join-Path $PSScriptRoot 'DamanaAccounting.exe'
$data = Join-Path $env:ProgramData 'DamanaAccounting'
$account = 'NT SERVICE\DamanaAccounting'

New-Item -ItemType Directory -Force (Join-Path $data 'logs') | Out-Null
Start-Transcript (Join-Path $data 'logs\install.log') | Out-Null

function Invoke-Program {
  $program = $args[0]
  # Always a list. PowerShell would pass one word letter by letter.
  [string[]] $rest = @($args | Select-Object -Skip 1)
  & $program @rest | Out-Host
  if ($LASTEXITCODE -ne 0) { throw "$program $rest ended with $LASTEXITCODE" }
}

& netsh advfirewall firewall delete rule name="Damana Accounting" | Out-Null

if ($Action -eq 'uninstall') {
  & $service stopwait | Out-Host
  & $service uninstall | Out-Host
  exit 0
}

if (-not (Get-Service DamanaAccounting -ErrorAction SilentlyContinue)) {
  Invoke-Program $service install
}
# An account of its own, with no rights on the rest of the computer.
Invoke-Program sc.exe config DamanaAccounting obj= $account
# Starts after Windows itself is ready.
Invoke-Program sc.exe config DamanaAccounting start= delayed-auto

# The books are only for the service and the administrators.
Invoke-Program icacls.exe $data /inheritance:r /grant:r `
  '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F' "${account}:(OI)(CI)F" /Q

# Office WiFi is often marked as public, so the rule goes by address instead:
# only computers on the same network can connect.
Invoke-Program netsh advfirewall firewall add rule name="Damana Accounting" dir=in `
  action=allow protocol=TCP localport=8080 remoteip=localsubnet profile=any

Invoke-Program $service start
