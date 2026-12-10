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
    if (source == "vlc" && !(manager?.GetSessions().Any(s => IsVlc(s.SourceAppUserModelId)) ?? false)) {
        Console.WriteLine("O VLC não informou uma sessão de mídia ao Windows neste momento.");
        Console.Write("Deseja abrir uma janela VLC com integração local alternativa? [s/N]: ");
        useVlcHttp = string.Equals(Console.ReadLine()?.Trim(),"s",StringComparison.OrdinalIgnoreCase);
    }
    if (useVlcHttp) {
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
    while (!stop.IsCancellationRequested) {
        Media? media = null;
        try {
            if (useVlcHttp) {
                if (vlc?.HasExited != false) break;
                using var req = new HttpRequestMessage(HttpMethod.Get, $"http://127.0.0.1:{port}/requests/status.json");
                req.Headers.Authorization = new AuthenticationHeaderValue("Basic", Convert.ToBase64String(Encoding.UTF8.GetBytes(":" + password)));
                using var resp = await http.SendAsync(req, stop.Token);
                if (resp.IsSuccessStatusCode) {
                    using var json = JsonDocument.Parse(await resp.Content.ReadAsStringAsync(stop.Token));
                    var root = json.RootElement;
                    if (Get(root,"state") == "playing" && root.TryGetProperty("information",out var info) && info.TryGetProperty("category",out var cat) && cat.TryGetProperty("meta",out var meta)) {
                        var title = Clean(Get(meta,"title"));
                        if (title.Length > 0) media = new Media(title,Clean(Get(meta,"artist")),"vlc","media");
                    }
                }
            } else if (manager != null) {
                var current = manager.GetSessions().FirstOrDefault(s => (source=="vlc"?IsVlc(s.SourceAppUserModelId):AllowedWindows(s.SourceAppUserModelId)) && s.GetPlaybackInfo()?.PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing);
                if (current != null) {
                    var props = await current.TryGetMediaPropertiesAsync();
                    var title = Clean(props.Title);
                    if (title.Length > 0) media = new Media(title,Clean(props.Artist),source,props.PlaybackType==MediaPlaybackType.Video?"video":props.PlaybackType==MediaPlaybackType.Music?"music":"media");
                }
            }
        } catch (OperationCanceledException) when (stop.IsCancellationRequested) { break; }
        catch { /* No stale media after a failed read. */ }
        var display = media == null ? "Nenhuma mídia compatível em reprodução." : $"Reproduzindo: {media.Title}" + (media.Artist.Length>0 ? $" — {media.Artist}" : "") + $" | {media.Source}";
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
