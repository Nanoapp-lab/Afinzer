[Setup]
AppId=Afinzer.Desktop.Beta
AppName=Afinzer
AppVersion=0.1.4
AppPublisher=Zetriv Technologies LTDA
AppPublisherURL=https://afinzer.com.br
DefaultDirName={localappdata}\Programs\Afinzer
DefaultGroupName=Afinzer
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\..\desktop-installer
OutputBaseFilename=AfinzerSetup
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
SetupIconFile=afinzer-desktop.ico
LicenseFile=Licenca-Afinzer.txt
InfoBeforeFile=Informacoes-privacidade.txt
UninstallDisplayIcon={app}\Afinzer.exe
CloseApplications=yes
[Languages]
Name: "brazilianportuguese"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"
[Files]
Source: "Licenca-Afinzer.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "Informacoes-privacidade.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\..\desktop-build\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\..\desktop-prereq\MicrosoftEdgeWebview2Setup.exe"; DestDir: "{tmp}"; Flags: deleteafterinstall; Check: NeedsWebView2
[Icons]
Name: "{group}\Afinzer"; Filename: "{app}\Afinzer.exe"; IconFilename: "{app}\Afinzer.exe"
Name: "{autodesktop}\Afinzer"; Filename: "{app}\Afinzer.exe"; IconFilename: "{app}\Afinzer.exe"; Tasks: desktopicon
[Tasks]
Name: "desktopicon"; Description: "Criar atalho na área de trabalho"; Flags: unchecked
[Run]
Filename: "{tmp}\MicrosoftEdgeWebview2Setup.exe"; Parameters: "/silent /install"; Flags: waituntilterminated; Check: NeedsWebView2
Filename: "{app}\Afinzer.exe"; Description: "Abrir Afinzer"; Flags: nowait postinstall skipifsilent
[Code]
function InitializeSetup(): Boolean;
begin
 Result := not WizardSilent;
 if not Result then Log('Instalação silenciosa bloqueada: aceite interativo obrigatório.');
end;
function ValidVersion(Root: Integer): Boolean;
var V: String;
begin
 Result := RegQueryStringValue(Root, 'SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'pv', V) and (V <> '') and (V <> '0.0.0.0');
end;
function NeedsWebView2: Boolean;
begin
 Result := not (ValidVersion(HKLM32) or ValidVersion(HKCU32) or ValidVersion(HKCU64));
end;
