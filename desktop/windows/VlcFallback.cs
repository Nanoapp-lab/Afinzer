using System.Diagnostics;
using NAudio.CoreAudioApi;

internal static class VlcFallback {
 // Read only: no file paths, media files, audio samples, or player commands.
 // A VLC window title alone is not evidence of playback. Require a fresh
 // positive peak-meter observation from that very process.
 internal static string Title(string? value) {
  var raw=(value??"").Trim();
  foreach(var suffix in new[]{" - VLC media player"," - Reprodutor de mídia VLC"," - Reprodutor multimédia VLC"," - Reprodutor de multimídia VLC"," - VLC"}) {
   if(!raw.EndsWith(suffix,StringComparison.OrdinalIgnoreCase))continue;
   var title=raw[..^suffix.Length].Trim();
   if(title.Length==0||title.Length>160||title.Any(char.IsControl)||title.Contains('/')||title.Contains('\\')||title.Contains(':')||title.Contains('@'))return "";
   foreach(var ext in new[]{".mp3",".flac",".wav",".m4a",".aac",".ogg",".opus",".mp4",".mkv",".avi",".webm",".wma"}) {
    if(title.EndsWith(ext,StringComparison.OrdinalIgnoreCase)){title=title[..^ext.Length].Trim();break;}
   }
   return MainWindow.Clean(title);
  }
  return "";
 }
 internal static async Task<(string title,string diagnostic)> ReadAsync() {
  var processes=Process.GetProcessesByName("vlc");
  try{
   var candidates=new Dictionary<int,string>();
   foreach(var p in processes)try{
    if(p.SessionId!=Process.GetCurrentProcess().SessionId)continue;
    var title=Title(p.MainWindowTitle);
    if(title.Length>0)candidates[p.Id]=title;
   }catch{}
   if(candidates.Count==0)return ("","vlc-no-title");
   // Run audio enumeration on an MTA worker. Only scalar peak values are
   // consulted; they stay in memory and are not sent or retained.
   var audible=await Task.Run(()=>{
    var ids=new HashSet<int>();
    using var enumerator=new MMDeviceEnumerator();
    var devices=enumerator.EnumerateAudioEndPoints(DataFlow.Render,DeviceState.Active);
    foreach(var device in devices)using(device){
     try{
      var sessions=device.AudioSessionManager.Sessions;
      for(int i=0;i<sessions.Count;i++)using(var session=sessions[i]){
       try{
        var pid=checked((int)session.GetProcessID);
        if(!candidates.ContainsKey(pid))continue;
        for(int sample=0;sample<5;sample++){
         if(session.AudioMeterInformation.MasterPeakValue>0.0001f){ids.Add(pid);break;}
         Thread.Sleep(60);
        }
       }catch{}
      }
     }catch{}
    }
    return ids;
   });
   if(audible.Count!=1)return ("",audible.Count>1?"vlc-ambiguous":"vlc-no-sound");
   var chosen=audible.Single();
   var process=processes.Single(p=>p.Id==chosen);
   process.Refresh();
   if(process.HasExited||Title(process.MainWindowTitle)!=candidates[chosen])return ("","vlc-no-title");
   return(candidates[chosen],"captured-vlc-window");
  }catch{return ("","vlc-meter-error");}
  finally{foreach(var p in processes)p.Dispose();}
 }
}
