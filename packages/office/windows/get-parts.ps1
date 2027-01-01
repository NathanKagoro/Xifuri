# Adds the database, Redis, Node and the service to the folder of build.js.
param([Parameter(Mandatory)] $App)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$temp = Join-Path $env:RUNNER_TEMP 'parts'
New-Item -ItemType Directory -Force $temp | Out-Null

function Get-Part($Url, $Sha256) {
  $file = Join-Path $temp (Split-Path $Url -Leaf)
  Invoke-WebRequest $Url -OutFile $file
  $hash = (Get-FileHash $file -Algorithm SHA256).Hash
  if ($hash -ne $Sha256) { throw "$Url is not the expected file: $hash" }
  return $file
}

function Expand-Part($File, $Name) {
  $folder = Join-Path $temp $Name
  Expand-Archive $File $folder
  Move-Item (Get-ChildItem $folder -Directory | Select-Object -First 1).FullName (Join-Path $App $Name)
}

# MariaDB, GPL-2.0
Expand-Part (Get-Part `
  'https://archive.mariadb.org/mariadb-10.11.20/winx64-packages/mariadb-10.11.20-winx64.zip' `
  'aad30008fd9ce30c12366edc6414920d8596e69d7db94de50c63642a6e2982c3') 'mariadb'

# The app needs none of these, and they are most of the size.
Get-ChildItem (Join-Path $App 'mariadb') -Recurse -Include *.pdb, *.lib | Remove-Item
Remove-Item -Recurse -Force (Join-Path $App 'mariadb\include') -ErrorAction SilentlyContinue

# Redis 7.2, BSD-3-Clause. Redis itself has no Windows version, so this is the
# one of the redis-windows project.
Expand-Part (Get-Part `
  'https://github.com/redis-windows/redis-windows/releases/download/7.2.16/Redis-7.2.16-Windows-x64-msys2.zip' `
  'bcbfda1dda027beaea4d616f8992f9b6353613c1b1f4d0e4a6776940bb036347') 'redis'

# WinSW, MIT
$service = New-Item -ItemType Directory (Join-Path $App 'service')
Copy-Item (Get-Part `
  'https://github.com/winsw/winsw/releases/download/v2.12.0/WinSW-x64.exe' `
  '05b82d46ad331cc16bdc00de5c6332c1ef818df8ceefcd49c726553209b3a0da') (Join-Path $service 'DamanaAccounting.exe')
foreach ($file in 'DamanaAccounting.xml', 'service.ps1', 'restore.cmd', 'reset-password.cmd') {
  Copy-Item (Join-Path $PSScriptRoot $file) $service
}

New-Item -ItemType Directory (Join-Path $App 'node') | Out-Null
Copy-Item (Get-Command node).Source (Join-Path $App 'node\node.exe')
Copy-Item (Join-Path $PSScriptRoot '..\..\webapp\public\favicons\favicon-32.ico') (Join-Path $App 'app.ico')
