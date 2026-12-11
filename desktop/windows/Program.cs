using System.Diagnostics;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Windows.Media;
using Windows.Media.Control;

internal static class Program {
 [STAThread] static void Main(string[] args) {
  if(args.Length==1 && args[0]=="--self-test") {
   if(!MainWindow.Trusted("https://afinzer.com.br/app.html")||MainWindow.Trusted("https://afinzer.com.br.evil.example/app.html")||MainWindow.Trusted("http://afinzer.com.br/app.html")||MainWindow.SourceKind("Spotify.exe")!="spotify"||MainWindow.SourceKind("chrome.exe")!=null||!YouTubeWindow.Allowed("https://www.youtube.com/watch?v=test")||YouTubeWindow.Allowed("https://www.youtube.com.evil.example/watch")||MainWindow.SourceKind(@"C:\Program Files\VideoLAN\VLC\vlc.exe")!="vlc"||MainWindow.SourceKind("Microsoft.ZuneMusic_8wekyb3d8bbwe!Microsoft.ZuneMusic")!="windows"||MainWindow.Clean("https://private.example")!=""||VlcFallback.Title("foo fighters - times like these (acoustic) - Reprodutor de mídia VLC")!="foo fighters - times like these (acoustic)"||VlcFallback.Title("VLC media player")!=""||VlcFallback.Title(@"C:\private\track.mp3 - VLC media player")!=""||VlcFallback.Title("track.mp3 - VLC media player")!="track"||VlcFallback.Title("Song - Windows Media Player","windows")!="Song"||VlcFallback.Title("Windows Media Player","windows")!="") Environment.ExitCode=1;
   return;
  }
  ApplicationConfiguration.Initialize(); Application.Run(new MainWindow());
 }
}
internal sealed class MainWindow : Form {
 readonly WebView2 browser = new(){Dock=DockStyle.Fill};
 readonly Label loading=new(){Dock=DockStyle.Fill,TextAlign=ContentAlignment.MiddleCenter,Text="Afinzer • Conectando à comunidade…",ForeColor=Color.White,BackColor=Color.FromArgb(36,23,48)};
 bool reading=false;
 YouTubeWindow? youtube;
 GlobalSystemMediaTransportControlsSessionManager? manager;
 public MainWindow(){
  Icon=System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath) ?? SystemIcons.Application;
  Text="Afinzer — Uma comunidade global"; Width=1180; Height=820; MinimumSize=new Size(640,480); StartPosition=FormStartPosition.CenterScreen;
  BackColor=Color.FromArgb(36,23,48); Controls.Add(browser); Controls.Add(loading);loading.BringToFront();
  Shown+=async(_,_)=>await Start();
 }
 internal static bool Trusted(string? value) => Uri.TryCreate(value,UriKind.Absolute,out var u)&&u.Scheme=="https"&&u.IsDefaultPort&&string.IsNullOrEmpty(u.UserInfo)&&(u.Host=="afinzer.com.br"||u.Host=="www.afinzer.com.br");
 static bool DownloadPage(string? value)=>Trusted(value)&&new Uri(value!).AbsolutePath is "/downloads/AfinzerSetup.exe" or "/downloads/SHA256.txt";
 static bool AppPage(string? value)=>Trusted(value)&&new Uri(value!).AbsolutePath=="/app.html";
 async Task Start(){
  try{
   var folder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Afinzer","WebView");
   var env=await CoreWebView2Environment.CreateAsync(null,folder);
   await browser.EnsureCoreWebView2Async(env);
   var core=browser.CoreWebView2; core.Settings.AreHostObjectsAllowed=false;core.Settings.AreDevToolsEnabled=false;core.Settings.IsWebMessageEnabled=true;
   core.NavigationStarting+=(_,e)=>{if(DownloadPage(e.Uri)){e.Cancel=true;if(e.IsUserInitiated)OpenExternal(e.Uri);return;}if(!Trusted(e.Uri)){e.Cancel=true; if(e.IsUserInitiated)OpenExternal(e.Uri);}};
   core.NewWindowRequested+=(_,e)=>{e.Handled=true;if(e.IsUserInitiated){if(DownloadPage(e.Uri))OpenExternal(e.Uri);else if(Trusted(e.Uri))core.Navigate(e.Uri);else OpenExternal(e.Uri);}};
   core.PermissionRequested+=(_,e)=>{e.State=CoreWebView2PermissionState.Deny;};
   core.WebMessageReceived+=async(_,e)=>await Receive(e);
   core.NavigationCompleted+=(_,e)=>{loading.Visible=!e.IsSuccess;if(!e.IsSuccess)loading.Text="Não foi possível conectar. Verifique a internet e reabra o Afinzer.";};
   core.Navigate("https://afinzer.com.br/entrar.html");
  }catch{loading.Text="Não foi possível iniciar o Afinzer. Confira o WebView2 Runtime e a conexão com a internet.";}
 }
 static void OpenExternal(string? url){
  if(Uri.TryCreate(url,UriKind.Absolute,out var u)&&u.Scheme=="https"&&string.IsNullOrEmpty(u.UserInfo)){
   try{Process.Start(new ProcessStartInfo(u.AbsoluteUri){UseShellExecute=true});}catch{}
  }
 }
 async Task Receive(CoreWebView2WebMessageReceivedEventArgs e){
  if(Trusted(e.Source)&&Trusted(browser.Source?.AbsoluteUri)&&new Uri(e.Source).AbsolutePath=="/aceite.html"&&browser.Source?.AbsolutePath=="/aceite.html"){
   try{using var message=JsonDocument.Parse(e.WebMessageAsJson);if(message.RootElement.ValueKind==JsonValueKind.Object&&message.RootElement.TryGetProperty("type",out var action)&&action.GetString()=="afinzer-legal-decline") Close();}catch{}
   return;
  }
  if(!AppPage(e.Source)||!AppPage(browser.Source?.AbsoluteUri)||reading)return;
  try{
   using var doc=JsonDocument.Parse(e.WebMessageAsJson);var r=doc.RootElement;
   if(r.ValueKind!=JsonValueKind.Object||!r.TryGetProperty("type",out var type))return;
   if(type.GetString()=="afinzer-youtube-open"){
    if(r.TryGetProperty("consent",out var allowed)&&allowed.ValueKind==JsonValueKind.True){
     if(youtube==null||youtube.IsDisposed){youtube=new YouTubeWindow();youtube.Show(this);}
     else youtube.Activate();
    }
    return;
   }
   if(type.GetString()!="afinzer-media-read"||!r.TryGetProperty("id",out var id)||!Guid.TryParse(id.GetString(),out var req))return;
   reading=true; object? media=null; var diagnostic="no-session";
   if(r.TryGetProperty("allowYouTube",out var yt)&&yt.ValueKind==JsonValueKind.True&&youtube is {IsDisposed:false}){
    media=await youtube.CurrentAsync();if(media!=null)diagnostic="captured-youtube-window";
   }
   if(media==null)try{
    manager??=await GlobalSystemMediaTransportControlsSessionManager.RequestAsync();
    // Windows chooses a foreground media session, not necessarily the player that is playing.
    // Prefer that session if supported, then inspect all other available sessions.
    var preferred=manager.GetCurrentSession()?.SourceAppUserModelId;
    var sessions=manager.GetSessions().OrderByDescending(s=>s.SourceAppUserModelId==preferred);
    foreach(var session in sessions){
     if(SourceKind(session.SourceAppUserModelId) is not string source)continue;
     if(session.GetPlaybackInfo()?.PlaybackStatus!=GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing){
      if(diagnostic=="no-session")diagnostic="not-playing";
      continue;
     }
     diagnostic="no-metadata";
     try{
      var p=await session.TryGetMediaPropertiesAsync();var title=Clean(p.Title);
      if(title.Length==0||session.GetPlaybackInfo()?.PlaybackStatus!=GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing)continue;
      if(!manager.GetSessions().Any(s=>s.SourceAppUserModelId==session.SourceAppUserModelId))continue;
      media=new{source,title,artist=Clean(p.Artist),kind=p.PlaybackType==MediaPlaybackType.Video?"video":p.PlaybackType==MediaPlaybackType.Music?"music":"media"};
      diagnostic="captured";break;
     }catch{diagnostic="metadata-error";}
    }
   }catch{manager=null;diagnostic="windows-error";}
   if(media==null&&r.TryGetProperty("allowPlayerWindow",out var consent)&&consent.ValueKind==JsonValueKind.True){
    foreach(var source in new[]{"vlc","windows"}){
     var fallback=await VlcFallback.ReadAsync(source);
     if(fallback.title.Length>0){media=new{source,title=fallback.title,artist="",kind="media"};diagnostic=fallback.diagnostic;break;}
     if(diagnostic is "no-session" or "windows-error" or "vlc-no-title")diagnostic=fallback.diagnostic;
    }
   }
   if(!IsDisposed&&AppPage(browser.Source?.AbsoluteUri))browser.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new{type="afinzer-media-result",id=req.ToString(),media,diagnostic,version="0.1.4",youtubeWindow=true}));
  }catch{}finally{reading=false;}
 }
 internal static string? SourceKind(string? s){
  var x=(s??"").ToLowerInvariant();
  if(x=="vlc.exe"||x.EndsWith(@"\vlc.exe")||x=="videolan.vlc"||x.StartsWith("videolan.vlc_")||x.StartsWith("videolan.vlc."))return "vlc";
  if(x=="microsoft.windowsmediaplayer"||x=="microsoft.mediaplayer"||x=="microsoft.zunemusic"||x.StartsWith("microsoft.zunemusic_")||x.StartsWith("microsoft.windowsmediaplayer_")||x.StartsWith("microsoft.mediaplayer_")||x=="wmplayer.exe"||x.EndsWith(@"\wmplayer.exe"))return "windows";
  if(x=="spotify.exe"||x.EndsWith(@"\spotify.exe")||x.StartsWith("spotifyab.spotifymusic_")||x=="spotify")return "spotify";
  return null; // Generic browser sessions are never identified as YouTube.
 }
 internal static string Clean(string? value){
  var t=new string((value??"").Where(c=>!char.IsControl(c)).Take(160).ToArray()).Trim();
  return t.Contains("://")||t.Contains('/')||t.Contains('\\')?"":t;
 }
}