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
Console.WriteLine("1 - VLC (abre uma instância de teste local)");
Console.WriteLine("2 - Windows Media Player / Media Player");
Console.Write("Escolha 1 ou 2: ");
var choice = Console.ReadLine();
if (choice is not ("1" or "2")) return;
var source = choice == "1" ? "vlc" : "windows";
Console.WriteLine("Por enquanto, o diagnóstico local não envia nenhuma informação ao site.");
Console.WriteLine("Aperte Ctrl+C para parar.");
using var stop = new CancellationTokenSource();
Console.CancelKeyPress += (_, e) => { e.Cancel = true; stop.Cancel(); };
using var http = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false, UseProxy = false }) { Timeout = TimeSpan.FromSeconds(4) };
Process? vlc = null;
int port = 0; string? password = null;
GlobalSystemMediaTransportControlsSessionManager? manager = null;
try {
    if (source == "vlc") {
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
        manager = await GlobalSystemMediaTransportControlsSessionManager.RequestAsync();
        Console.WriteLine("Abra o Media Player do Windows e inicie uma faixa.");
    }
    string? previous = null;
    while (!stop.IsCancellationRequested) {
        Media? media = null;
        try {
            if (source == "vlc") {
                if (vlc?.HasExited != false) break;
                using var req = new HttpRequestMessage(HttpMethod.Get, $"http://127.0.0.1:{port}/requests/status.json");
                req.Headers.Authorization = new AuthenticationHeaderValue("Basic", Convert.ToBase64String(Encoding.UTF8.GetBytes(":" + password)));
                using var resp = await http.SendAsync(req, stop.Token);
                if (resp.IsSuccessStatusCode) {
                    using var json = JsonDocument.Parse(await resp.Content.ReadAsStringAsync(stop.Token));
                    var root = json.RootElement;
                    if (Get(root,"state") == "playing" && root.TryGetProperty("information",out var info) && info.TryGetProperty("category",out var cat) && cat.TryGetProperty("meta",out var meta)) {
                        var title = Clean(Get(meta,"title"));
                        if (title.Length > 0) media = new Media(title,Clean(Get(meta,"artist")),"vlc");
                    }
                }
            } else if (manager != null) {
                var current = manager.GetSessions().FirstOrDefault(s => AllowedWindows(s.SourceAppUserModelId) && s.GetPlaybackInfo()?.PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing);
                if (current != null) {
                    var props = await current.TryGetMediaPropertiesAsync();
                    var title = Clean(props.Title);
                    if (title.Length > 0 && (props.PlaybackType == MediaPlaybackType.Music || props.PlaybackType == MediaPlaybackType.Video))
                        media = new Media(title,Clean(props.Artist),"windows");
                }
            }
        } catch (OperationCanceledException) when (stop.IsCancellationRequested) { break; }
        catch { /* No stale media after a failed read. */ }
        var display = media == null ? "Nenhuma mídia compatível em reprodução." : $"Reproduzindo: {media.Title}" + (media.Artist.Length>0 ? $" — {media.Artist}" : "") + $" | {media.Source}";
        if (previous != display) { Console.WriteLine(display); previous = display; }
        try { await Task.Delay(3000,stop.Token); } catch (OperationCanceledException) { break; }
    }
} catch (Exception e) { Console.WriteLine("Não foi possível iniciar o diagnóstico: " + e.GetType().Name); }
finally {
    // Only close the temporary VLC instance started by this connector; never kill another VLC.
    try { if(vlc?.HasExited == false) vlc.CloseMainWindow(); } catch {}
    vlc?.Dispose();
}
Console.WriteLine("Diagnóstico encerrado.");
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
record Media(string Title,string Artist,string Source);
