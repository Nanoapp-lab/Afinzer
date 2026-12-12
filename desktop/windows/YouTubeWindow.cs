using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

// Separate opt-in public YouTube window. No access to arbitrary browser tabs,
// host objects, Afinzer cookies, account tokens, or playback controls.
internal sealed class YouTubeWindow : Form {
 readonly WebView2 player=new(){Dock=DockStyle.Fill};
 readonly Label note=new(){Dock=DockStyle.Top,Height=48,Text="YouTube público · Compartilhamento opcional no perfil do Afinzer",TextAlign=ContentAlignment.MiddleCenter};
 bool ready;
 internal static bool Allowed(string? value)=>Uri.TryCreate(value,UriKind.Absolute,out var u)&&u.Scheme=="https"&&u.IsDefaultPort&&string.IsNullOrEmpty(u.UserInfo)&&(u.Host=="www.youtube.com"||u.Host=="music.youtube.com");
 internal YouTubeWindow(){
  Text="Afinzer — YouTube (experimental)";Width=1000;Height=700;StartPosition=FormStartPosition.CenterParent;Controls.Add(player);Controls.Add(note);
  Shown+=async(_,_)=>await Start();
 }
 async Task Start(){
  try{
   var folder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Afinzer","YouTubePublic");
   var env=await CoreWebView2Environment.CreateAsync(null,folder);
   if(IsDisposed)return;
   await player.EnsureCoreWebView2Async(env);
   if(IsDisposed)return;
   var core=player.CoreWebView2;
   core.Settings.AreHostObjectsAllowed=false;core.Settings.AreDevToolsEnabled=false;core.Settings.IsWebMessageEnabled=false;
   core.NavigationStarting+=(_,e)=>{ready=false;if(!Allowed(e.Uri))e.Cancel=true;};
   core.NavigationCompleted+=(_,e)=>ready=e.IsSuccess&&Allowed(player.Source?.AbsoluteUri);
   core.NewWindowRequested+=(_,e)=>e.Handled=true;
   core.PermissionRequested+=(_,e)=>e.State=CoreWebView2PermissionState.Deny;
   core.DownloadStarting+=(_,e)=>e.Cancel=true;
   core.Navigate("https://www.youtube.com/");
  }catch{if(!IsDisposed)note.Text="YouTube indisponível nesta janela. Use apenas uma página pública compatível.";}
 }
 internal async Task<object?> CurrentAsync(){
  if(IsDisposed||!ready||!Allowed(player.Source?.AbsoluteUri))return null;
  try{
   var before=player.Source?.AbsoluteUri;
   // The script reads only media metadata from the explicitly opened YouTube page.
   var json=await player.CoreWebView2.ExecuteScriptAsync("""
   (()=>{if(location.protocol!=='https:'||!['www.youtube.com','music.youtube.com'].includes(location.hostname))return null;
   const music=location.hostname==='music.youtube.com', v=document.querySelector('video');
   if(!v||v.paused||v.ended||v.readyState<2||document.querySelector('.ad-showing')||(!music&&location.pathname!=='/watch'&&!location.pathname.startsWith('/shorts/')))return null;
   const t=music?document.querySelector('ytmusic-player-bar .title')?.textContent:document.querySelector('ytd-watch-metadata h1 yt-formatted-string, ytd-watch-metadata h1, #title h1')?.textContent;
   const a=music?document.querySelector('ytmusic-player-bar .byline')?.textContent:document.querySelector('ytd-watch-metadata ytd-channel-name #text')?.textContent;
   return {title:(t||'').trim().slice(0,160),artist:(a||'').trim().slice(0,160),kind:music?'music':'video'};
   })()
   """).WaitAsync(TimeSpan.FromSeconds(2));
   if(IsDisposed||!ready||!Allowed(player.Source?.AbsoluteUri)||player.Source?.AbsoluteUri!=before)return null;
   using var doc=JsonDocument.Parse(json);
   var r=doc.RootElement;
   if(r.ValueKind!=JsonValueKind.Object)return null;
   var title=MainWindow.Clean(r.GetProperty("title").GetString());
   var artist=MainWindow.Clean(r.GetProperty("artist").GetString());
   return title.Length==0?null:new{source="youtube",title,artist,kind=r.GetProperty("kind").GetString()=="music"?"music":"video"};
  }catch{return null;}
 }
}
