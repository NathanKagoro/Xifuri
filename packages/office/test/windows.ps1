# Runs after office.test.js, on the installed app.
$ErrorActionPreference = 'Stop'
$api = 'http://127.0.0.1:8080/api'

function Wait-App {
  foreach ($try in 1..120) {
    try { Invoke-RestMethod "$api/auth/meta" | Out-Null; return } catch { Start-Sleep 2 }
  }
  throw 'The app did not come back.'
}

# The account and the password of office.test.js.
function Assert-Books {
  $body = @{ email = 'owner@example.co.tz'; password = 'second-password' } | ConvertTo-Json
  $session = Invoke-RestMethod "$api/auth/signin" -Method Post -Body $body -ContentType 'application/json'
  $headers = @{ Authorization = "Bearer $($session.access_token)"; 'organization-id' = $session.organization_id }
  $names = (Invoke-RestMethod "$api/customers" -Headers $headers).data.display_name
  if ($names -notcontains 'Mteja Mmoja') { throw "The books are gone: $names" }
}

'Memory in use'
$used = Get-Process | Where-Object Path -Like 'C:\Program Files\Damana Accounting\*'
$used | ForEach-Object { "$($_.ProcessName) $([int]($_.WorkingSet64 / 1MB)) MB" }
"Together $([int](($used | Measure-Object WorkingSet64 -Sum).Sum / 1MB)) MB, highest $([int](($used | Measure-Object PeakWorkingSet64 -Sum).Sum / 1MB)) MB"
"On disk $([int]((Get-ChildItem 'C:\Program Files\Damana Accounting' -Recurse -File | Measure-Object Length -Sum).Sum / 1MB)) MB, installer $([int]((Get-ChildItem out\*.exe).Length / 1MB)) MB"

'The database crashes'
Stop-Process -Name mariadbd -Force
Start-Sleep 5
Wait-App
Assert-Books

'The launcher and everything else crash'
Get-Process | Where-Object Path -Like 'C:\Program Files\Damana Accounting\*' | Stop-Process -Force
Start-Sleep 5
Wait-App
Assert-Books

'Other users of the computer cannot read the books'
$rules = (Get-Acl C:\ProgramData\DamanaAccounting\config.json).Access.IdentityReference.Value
if ($rules -match 'Users|Everyone') { throw "Too many can read: $rules" }

'An update keeps the books'
$setup = (Get-ChildItem out\*.exe).FullName
$run = Start-Process $setup '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART' -Wait -PassThru
if ($run.ExitCode -ne 0) { throw "The update ended with $($run.ExitCode)" }
Wait-App
Assert-Books

'An uninstall keeps the books too'
Start-Process 'C:\Program Files\Damana Accounting\unins000.exe' '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART' -Wait
Start-Sleep 5
if (Get-Service DamanaAccounting -ErrorAction SilentlyContinue) { throw 'The service is still there.' }
if (-not (Test-Path C:\ProgramData\DamanaAccounting\database)) { throw 'The books are gone.' }

'Installing again finds them'
$run = Start-Process $setup '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART' -Wait -PassThru
if ($run.ExitCode -ne 0) { throw "The installer ended with $($run.ExitCode)" }
Wait-App
Assert-Books
'Done'
