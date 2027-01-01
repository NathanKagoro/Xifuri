; Makes the installer: iscc /DApp=<folder of build.js> /DVersion=1.0.0 Xifuri.iss

[Setup]
AppId={{6E0B1B0C-6C0D-4B5E-9B7B-5B8B0B2D9A51}
AppName=Xifuri
AppVersion={#Version}
AppPublisher=Xifuri
DefaultDirName={autopf}\Xifuri
DisableProgramGroupPage=yes
DisableDirPage=yes
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
LicenseFile={#App}\LICENSE.txt
OutputBaseFilename=Xifuri-Setup-{#Version}
SetupIconFile=..\..\webapp\public\favicons\favicon-32.ico
UninstallDisplayIcon={app}\service\Xifuri.exe
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
CloseApplications=no

[InstallDelete]
; An update replaces the program. The books are in ProgramData.
Type: filesandordirs; Name: "{app}\server"
Type: filesandordirs; Name: "{app}\webapp"
Type: filesandordirs; Name: "{app}\launcher"
Type: filesandordirs; Name: "{app}\mariadb"
Type: filesandordirs; Name: "{app}\redis"

[Files]
Source: "{#App}\*"; DestDir: "{app}"; Flags: recursesubdirs createallsubdirs ignoreversion

[Icons]
Name: "{autodesktop}\Xifuri"; Filename: "{code:GetEdge}"; Parameters: "--app=http://localhost:8080"; IconFilename: "{app}\app.ico"
Name: "{autoprograms}\Xifuri\Xifuri"; Filename: "{code:GetEdge}"; Parameters: "--app=http://localhost:8080"; IconFilename: "{app}\app.ico"
Name: "{autoprograms}\Xifuri\Restore a backup"; Filename: "{app}\service\restore.cmd"
Name: "{autoprograms}\Xifuri\Set a new password"; Filename: "{app}\service\reset-password.cmd"

[Run]
Filename: "{code:GetEdge}"; Parameters: "--app=http://localhost:8080"; Description: "Open Xifuri"; Flags: postinstall nowait skipifsilent runasoriginaluser

[Code]
function GetEdge(Param: String): String;
begin
  Result := ExpandConstant('{commonpf32}\Microsoft\Edge\Application\msedge.exe');
  if not FileExists(Result) then
    Result := ExpandConstant('{commonpf64}\Microsoft\Edge\Application\msedge.exe');
end;

function RunService(Action: String): Boolean;
var
  Code: Integer;
begin
  Result := Exec(ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe'),
    '-NoProfile -ExecutionPolicy Bypass -File "' +
    ExpandConstant('{app}\service\service.ps1') + '" ' + Action,
    '', SW_HIDE, ewWaitUntilTerminated, Code) and (Code = 0);
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  Code: Integer;
  Service: String;
begin
  Result := '';
  Service := ExpandConstant('{app}\service\Xifuri.exe');
  if FileExists(Service) then
  begin
    Exec(Service, 'stopwait', '', SW_HIDE, ewWaitUntilTerminated, Code);
  end;
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if (CurStep = ssPostInstall) and not RunService('install') then
  begin
    Log('The service could not start.');
    SuppressibleMsgBox('Xifuri is installed but could not start. ' +
      'Restart the computer. If that does not help, see the logs in ' +
      ExpandConstant('{commonappdata}\Xifuri\logs'), mbError, MB_OK, IDOK);
  end;
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if CurUninstallStep = usUninstall then
    RunService('uninstall');
  if CurUninstallStep = usPostUninstall then
    SuppressibleMsgBox('The books and backups are still in ' +
      ExpandConstant('{commonappdata}\Xifuri'), mbInformation, MB_OK, IDOK);
end;
