using System.Buffers.Binary;
using System.Text.Json;
using Windows.Media.Control;
using Windows.Media;

// Native Messaging host: one framed, bounded request, one reply, no network.
// Registration must allow only actual store IDs; no policy-based installation.
internal static class Program {
 static async Task<int> Main(string[] args){
  if(args.Length==1&&args[0]=="--self-test"){
   if(!Allowed("""{"type":"read-current","consent":true}""")||Allowed("""{"type":"read-current","consent":false}""")||Allowed("""{"type":"run","consent":true}""")||MainWindow.Clean(@"C:\private\song.mp3")!=""||VlcFallback.Title("Song - VLC media player")!="Song"||Source("chrome.exe")!=null)return 1;
   return 0;
  }
  try{
   using var input=Console.OpenStandardInput();using var output=Console.OpenStandardOutput();
   using var deadline=new CancellationTokenSource(TimeSpan.FromSeconds(12));
   var header=new byte[4];await input.ReadExactlyAsync(header,deadline.Token);
   var size=BinaryPrimitives.ReadUInt32LittleEndian(header);
   if(size==0||size>1024)return 1;
   var data=new byte[(int)size];await input.ReadExactlyAsync(data,deadline.Token);
   object response=Allowed(System.Text.Encoding.UTF8.GetString(data))?await Read().WaitAsync(TimeSpan.FromSeconds(9)):new{media=(object?)null,diagnostic="native-denied"};
   var payload=JsonSerializer.SerializeToUtf8Bytes(response);BinaryPrimitives.WriteUInt32LittleEndian(header,(uint)payload.Length);
   await output.WriteAsync(header,deadline.Token);await output.WriteAsync(payload,deadline.Token);await output.FlushAsync(deadline.Token);return 0;
  }catch{return 1;}
 }
 static bool Allowed(string raw){try{using var d=JsonDocument.Parse(raw);var r=d.RootElement;return r.ValueKind==JsonValueKind.Object&&r.EnumerateObject().Count()==2&&r.TryGetProperty("type",out var t)&&t.ValueKind==JsonValueKind.String&&t.GetString()=="read-current"&&r.TryGetProperty("consent",out var c)&&c.ValueKind==JsonValueKind.True;}catch{return false;}}
 static string? Source(string? id){
  var x=(id??"").ToLowerInvariant();
  if(x=="spotify.exe"||x.EndsWith(@"\spotify.exe")||x=="spotify"||x.StartsWith("spotifyab.spotifymusic_"))return "spotify";
  if(x=="vlc.exe"||x.EndsWith(@"\vlc.exe")||x.StartsWith("videolan.vlc"))return "vlc";
  if(x=="wmplayer.exe"||x.EndsWith(@"\wmplayer.exe")||x.StartsWith("microsoft.zunemusic_")||x.StartsWith("microsoft.windowsmediaplayer_")||x.StartsWith("microsoft.mediaplayer_"))return "windows";
  return null;
 }
 static async Task<object> Read(){
  var tracks=new List<object>();
  try{
   var manager=await GlobalSystemMediaTransportControlsSessionManager.RequestAsync();
   foreach(var s in manager.GetSessions()){
    try{
     if(Source(s.SourceAppUserModelId) is not string source||s.GetPlaybackInfo()?.PlaybackStatus!=GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing)continue;
     var p=await s.TryGetMediaPropertiesAsync();var title=MainWindow.Clean(p.Title);
     if(title.Length==0||s.GetPlaybackInfo()?.PlaybackStatus!=GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing)continue;
     tracks.Add(new{source,title,artist=MainWindow.Clean(p.Artist),kind=p.PlaybackType==MediaPlaybackType.Video?"video":"music"});
    }catch{}
   }
  }catch{}
  if(tracks.Count==1)return new{media=tracks[0],diagnostic="captured-native"};
  if(tracks.Count>1)return new{media=(object?)null,diagnostic="web-multiple"};
  foreach(var source in new[]{"vlc","windows"}){
   var f=await VlcFallback.ReadAsync(source);
   if(f.title.Length>0)tracks.Add(new{source,title=f.title,artist="",kind="media"});
  }
  return tracks.Count==1?new{media=tracks[0],diagnostic="captured-native"}:new{media=(object?)null,diagnostic=tracks.Count>1?"web-multiple":"native-no-metadata"};
 }
}
internal static class MainWindow {
 internal static string Clean(string? value){
  var t=new string((value??"").Where(c=>!char.IsControl(c)).Take(160).ToArray()).Trim();
  return t.Contains('/')||t.Contains('\\')||t.Contains("://")?"":t;
 }
}
