using System.Diagnostics;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Windows.Media;
using Windows.Media.Control;

if (args.Length==1 && args[0]=="--self-test") {
    const string tagged = """{"state":"playing","information":{"category":{"meta":{"title":"Born to Try","artist":"Delta Goodrem"}}}}""";
    const string file = """{"state":"playing","information":{"category":{"meta":{"filename":"Delta Goodrem - Born to Try.mp3"}}}}""";
    const string privatePath = """{"state":"playing","information":{"category":{"meta":{"filename":"C:/Private/song.mp3"}}}}""";
    const string url = """{"state":"playing","information":{"category":{"meta":{"filename":"https://example.org/song.mp3"}}}}""";
    if(ReadVlc(tagged,false)?.Title!="Born to Try" || ReadVlc(tagged,false)?.Artist!="Delta Goodrem" ||
       ReadVlc(file,false)!=null || ReadVlc(file,true)?.Title!="Delta Goodrem - Born to Try" ||
       ReadVlc(privatePath,true)!=null || ReadVlc(url,true)!=null ||
       ReadVlc(tagged.Replace("playing","paused"),true)!=null ||
       ReadVlc("{}",true)!=null || !IsVlc("C:\\Program Files\\VideoLAN\\VLC\\vlc.exe") ||
       !AllowedWindows("Microsoft.ZuneMusic_8wekyb3d8bbwe!Microsoft.ZuneMusic") || AllowedWindows("Spotify.exe"))
       throw new Exception("Media parser self-test failed");
    Console.WriteLine("Media parser self-tests passed.");
    return;
}
Console.OutputEncoding = Encoding.UTF8;
Console.Title = "Afinzer Music — piloto";
Console.WriteLine("Afinzer Music | Somente título e artista. Nenhum áudio ou histórico.");
Console.WriteLine("1 - VLC (leitura pelo Windows; alternativa local opcional)");
Console.WriteLine("2 - Windows Media Player / Media Player");
Console.Write("Escolha 1 ou 2: ");
var choice = Console.ReadLine();
if (choice is not ("1" or "2")) return;
var source = choice == "1" ? "vlc" : "windows";
Console.WriteLine("Para compartilhar, gere o código no seu perfil Afinzer Music, escolhendo a mesma origem.");
Console.Write("Cole o código temporário (Enter para apenas testar localmente): ");
var pair = (Console.ReadLine() ?? "").Trim();
if(pair.Length>0 && (pair.Length!=64 || pair.Any(c=>!(c>='0'&&c<='9'||c>='a'&&c<='f')))){Console.WriteLine("Código inválido.");return;}
using var cloud = new HttpClient(new HttpClientHandler {AllowAutoRedirect=false}){Timeout=TimeSpan.FromSeconds(8)};
cloud.DefaultRequestHeaders.Add("apikey","sb_publishable_RX499hxGk3MI_WRF33POng_HcbiCl1O");
async Task<bool> Publish(Media? media,CancellationToken cancel) {
 using var response=await cloud.PostAsJsonAsync("https://bzjwgvnyfunlwxfzbbbc.supabase.co/rest/v1/rpc/afinzer_music_push",new {p_key=pair,p_source=source,p_title=media?.Title??"",p_artist=media?.Artist??"",p_kind=media?.Kind??"media"},cancel);
 return response.IsSuccessStatusCode && (await response.Content.ReadAsStringAsync(cancel)).Trim()=="true";
}
bool sharing=pair.Length>0;
DateTime lastPublish=DateTime.MinValue;
Media? sent=null;
Console.WriteLine("Aperte Ctrl+C para parar.");
using var stop = new CancellationTokenSource();
Console.CancelKeyPress += (_, e) => { e.Cancel = true; stop.Cancel(); };
using var http = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false, UseProxy = false }) { Timeout = TimeSpan.FromSeconds(4) };
Process? vlc = null;
int port = 0; string? password = null;
GlobalSystemMediaTransportControlsSessionManager? manager = null;
try {
    try { manager = await GlobalSystemMediaTransportControlsSessionManager.RequestAsync(); }
    catch { Console.WriteLine("Sessões de mídia do Windows indisponíveis."); }
    bool useVlcHttp = false;
    bool allowFileName = false;
    if (source == "vlc" && !(manager?.GetSessions().Any(s => IsVlc(s.SourceAppUserModelId)) ?? false)) {
        Console.WriteLine("O VLC não informou uma sessão de mídia ao Windows neste momento.");
        Console.Write("Deseja abrir uma janela VLC com integração local alternativa? [s/N]: ");
        useVlcHttp = string.Equals(Console.ReadLine()?.Trim(),"s",StringComparison.OrdinalIgnoreCase);
    }
    if (useVlcHttp) {
        Console.Write("Se o arquivo não tiver título, autoriza mostrar seu nome sem extensão nem pasta? [s/N]: ");
        allowFileName=string.Equals(Console.ReadLine()?.Trim(),"s",StringComparison.OrdinalIgnoreCase);
        var candidates = new[] { Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "VideoLAN", "VLC", "vlc.exe"), Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "VideoLAN", "VLC", "vlc.exe") };
        var exe = candidates.FirstOrDefault(File.Exists);
        if (exe == null) { Console.WriteLine("VLC não encontrado nos locais padrão."); return; }
        var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start(); port = ((IPEndPoint)listener.LocalEndpoint).Port; listener.Stop();
        password = Convert.ToHexString(RandomNumberGenerator.GetBytes(24));
        var start = new ProcessStartInfo(exe) { UseShellExecute = false };
        foreach (var arg in new[] {"--no-one-instance", "--no-one-instance-when-started-from-file", "--extraintf=http", "--http-host=127.0.0.1", "--http-port=" + port, "--http-password=" + password}) start.ArgumentList.Add(arg);
        vlc = Process.Start(start);
        if (vlc == null) { Console.WriteLine("Não foi possível abrir o VLC."); return; }
        Console.WriteLine("Abra sua música na nova janela do VLC. O conector não altera o VLC anterior.");
    } else {
        Console.WriteLine("O conector consultará as sessões de mídia do Windows. Abra o player escolhido e reproduza uma faixa.");
    }
    string? previous = null;
    string diagnostic = "";
    while (!stop.IsCancellationRequested) {
        Media? media = null;
        try {
            if (useVlcHttp) {
                if (vlc?.HasExited != false) break;
                using var req = new HttpRequestMessage(HttpMethod.Get, $"http://127.0.0.1:{port}/requests/status.json");
                req.Headers.Authorization = new AuthenticationHeaderValue("Basic", Convert.ToBase64String(Encoding.UTF8.GetBytes(":" + password)));
                using var resp = await http.SendAsync(req, stop.Token);
                if (resp.IsSuccessStatusCode) {
                    var json=await resp.Content.ReadAsStringAsync(stop.Token);
                    media=ReadVlc(json,allowFileName);
                    using var state=JsonDocument.Parse(json);
                    diagnostic=Get(state.RootElement,"state")=="playing"?"VLC tocando, mas sem título compartilhável. Confira as informações da mídia.":"VLC aguardando reprodução.";
                } else diagnostic="Interface local do VLC: HTTP "+(int)resp.StatusCode;
            } else if (manager != null) {
                var current = manager.GetSessions().FirstOrDefault(s => (source=="vlc"?IsVlc(s.SourceAppUserModelId):AllowedWindows(s.SourceAppUserModelId)) && s.GetPlaybackInfo()?.PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing);
                diagnostic=current==null?"O Windows não informou reprodução do player escolhido.":"O Windows informou reprodução, mas ainda não há título."; 
                if (current != null) {
                    var props = await current.TryGetMediaPropertiesAsync();
                    var title = Clean(props.Title);
                    if (title.Length > 0) media = new Media(title,Clean(props.Artist),source,props.PlaybackType==MediaPlaybackType.Video?"video":props.PlaybackType==MediaPlaybackType.Music?"music":"media");
                }
            }
        } catch (OperationCanceledException) when (stop.IsCancellationRequested) { break; }
        catch { diagnostic="Não foi possível ler a sessão do player. A música anterior não será mantida."; }
        var display = media == null ? (diagnostic.Length>0?diagnostic:"Nenhuma mídia compatível em reprodução.") : $"Reproduzindo: {media.Title}" + (media.Artist.Length>0 ? $" — {media.Artist}" : "") + $" | {media.Source}";
        if (previous != display) { Console.WriteLine(display); previous = display; }
        if(sharing && (media!=sent || DateTime.UtcNow-lastPublish>TimeSpan.FromSeconds(15))){
            try {
                if(await Publish(media,stop.Token)){sent=media;lastPublish=DateTime.UtcNow;}
                else{sharing=false;Console.WriteLine("Vínculo não confirmado ou expirado. Compartilhamento interrompido; reabra com novo código.");}
            }catch(OperationCanceledException) when(stop.IsCancellationRequested){break;}
            catch{lastPublish=DateTime.UtcNow;Console.WriteLine("Sem conexão; o estado compartilhado expira automaticamente.");}
        }
        try { await Task.Delay(3000,stop.Token); } catch (OperationCanceledException) { break; }
    }
} catch (Exception e) { Console.WriteLine("Não foi possível iniciar o diagnóstico: " + e.GetType().Name); }
finally {
    if(sharing){try{await Publish(null,CancellationToken.None);}catch{}}
    // Only close the temporary VLC instance started by this connector; never kill another VLC.
    try { if(vlc?.HasExited == false) vlc.CloseMainWindow(); } catch {}
    vlc?.Dispose();
}
Console.WriteLine("Diagnóstico encerrado.");
static Media? ReadVlc(string json,bool allowFileName) {
    using var doc=JsonDocument.Parse(json);
    var root=doc.RootElement;
    if(Get(root,"state")!="playing"||!root.TryGetProperty("information",out var info)||!info.TryGetProperty("category",out var cat)||!cat.TryGetProperty("meta",out var meta))return null;
    var title=Clean(Get(meta,"title"));
    if(title.Length==0&&allowFileName){
        var file=Clean(Get(meta,"filename"));
        if(file.IndexOf(':')<0 && new[]{".mp3",".flac",".wav",".m4a",".ogg",".opus",".aac",".mp4",".mkv",".avi",".webm",".mov",".wma"}.Contains(Path.GetExtension(file).ToLowerInvariant()))
            title=Clean(Path.GetFileNameWithoutExtension(file));
    }
    return title.Length==0?null:new Media(title,Clean(Get(meta,"artist")),"vlc","media");
}
static bool IsVlc(string? source) {
    var s=(source??"").ToLowerInvariant();
    return s=="vlc.exe" || s.EndsWith("\\vlc.exe") || s=="videolan.vlc" || s.StartsWith("videolan.vlc_") || s.StartsWith("videolan.vlc.");
}
static bool AllowedWindows(string? source) {
    var s=(source??"").ToLowerInvariant();
    return s.StartsWith("microsoft.zunemusic_") || s.StartsWith("microsoft.windowsmediaplayer_") || s.StartsWith("microsoft.mediaplayer_") || s=="wmplayer.exe" || s.EndsWith("\\wmplayer.exe");
}
static string Get(JsonElement x,string name) => x.TryGetProperty(name,out var p)&&p.ValueKind==JsonValueKind.String ? p.GetString()??"" : "";
static string Clean(string? s) {
    var t=new string((s??"").Where(c=>!char.IsControl(c)).Take(160).ToArray()).Trim();
    if(t.Contains("://")||t.Contains('\\')||t.Contains('/'))return "";
    return t;
}
record Media(string Title,string Artist,string Source,string Kind);
