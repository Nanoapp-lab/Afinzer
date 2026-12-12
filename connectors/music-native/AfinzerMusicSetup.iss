; Candidato. Compilar apenas com IDs oficiais conhecidos, sem políticas de instalação forçada.
#ifndef ApprovedFirefox
 #define ApprovedFirefox 0
#endif
#ifndef EdgeExtensionId
 #define EdgeExtensionId ""
#endif
#ifndef ChromeExtensionId
 #define ChromeExtensionId ""
#endif
#if ApprovedFirefox == 0 && EdgeExtensionId == "" && ChromeExtensionId == ""
 #error "Nenhuma extensão oficial aprovada. Não gerar instalador público."
#endif
[Setup]
AppId=Zetriv.AfinzerMusic.Native
AppName=Afinzer Music - Leitor Windows
AppVersion=0.2.0
AppPublisher=Zetriv Technologies LTDA
AppPublisherURL=https://afinzer.com.br
DefaultDirName={localappdata}\Programs\AfinzerMusic
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\..\music-native-installer
OutputBaseFilename=AfinzerMusicSetup
Compression=lzma2
SolidCompression=yes
UninstallDisplayIcon={app}\AfinzerMusic.exe
LicenseFile=license.txt
DisableProgramGroupPage=yes
[Languages]
Name: "brazilianportuguese"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"
[Files]
Source: "..\..\music-native-build\AfinzerMusic.exe"; DestDir: "{app}"; Flags: ignoreversion
[Registry]
#if EdgeExtensionId != ""
Root: HKCU; Subkey: "Software\Microsoft\Edge\NativeMessagingHosts\br.com.afinzer.music"; ValueType: string; ValueName: ""; ValueData: "{app}\edge.json"; Flags: uninsdeletekey
#endif
#if ChromeExtensionId != ""
Root: HKCU; Subkey: "Software\Google\Chrome\NativeMessagingHosts\br.com.afinzer.music"; ValueType: string; ValueName: ""; ValueData: "{app}\chrome.json"; Flags: uninsdeletekey
#endif
#if ApprovedFirefox == 1
Root: HKCU; Subkey: "Software\Mozilla\NativeMessagingHosts\br.com.afinzer.music"; ValueType: string; ValueName: ""; ValueData: "{app}\firefox.json"; Flags: uninsdeletekey
#endif
[UninstallDelete]
Type: files; Name: "{app}\edge.json"
Type: files; Name: "{app}\chrome.json"
Type: files; Name: "{app}\firefox.json"
[Code]
function EscapePath(S: String): String;
begin
  StringChangeEx(S, '\', '\\', True);
  Result := S;
end;
function WriteHost(Name, Field, Allowed: String): Boolean;
var P, Json: String;
begin
  P := EscapePath(ExpandConstant('{app}\AfinzerMusic.exe'));
  Json := '{"name":"br.com.afinzer.music","description":"Afinzer Music","path":"' + P + '","type":"stdio","' + Field + '":["' + Allowed + '"]}';
  Result := SaveStringToFile(ExpandConstant('{app}\' + Name + '.json'), Json, False);
end;
function InitializeSetup(): Boolean;
begin
  Result := not WizardSilent;
  if not Result then MsgBox('O leitor exige autorização expressa.', mbError, MB_OK);
end;
procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssPostInstall then begin
#if EdgeExtensionId != ""
    if not WriteHost('edge','allowed_origins','chrome-extension://{#EdgeExtensionId}/') then RaiseException('Falha ao registrar leitor Edge.');
#endif
#if ChromeExtensionId != ""
    if not WriteHost('chrome','allowed_origins','chrome-extension://{#ChromeExtensionId}/') then RaiseException('Falha ao registrar leitor Chrome.');
#endif
#if ApprovedFirefox == 1
    if not WriteHost('firefox','allowed_extensions','music@afinzer.com.br') then RaiseException('Falha ao registrar leitor Firefox.');
#endif
  end;
end;
