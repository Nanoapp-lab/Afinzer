using Windows.Media.Control;
using Windows.Media;
using System.Text;

Console.OutputEncoding = Encoding.UTF8;
Console.Title = "Afinzer Music — diagnóstico local";
Console.WriteLine("Afinzer Music | Diagnóstico local, sem envio pela internet.");
Console.WriteLine("Somente metadados de sessões de mídia compatíveis. Spotify está fora desta fase.");
Console.WriteLine("Pressione Ctrl+C para encerrar. Nenhum áudio, senha, arquivo ou histórico é coletado.");
using var stop = new CancellationTokenSource();
Console.CancelKeyPress += (_, e) => { e.Cancel = true; stop.Cancel(); };
GlobalSystemMediaTransportControlsSessionManager manager;
try { manager = await GlobalSystemMediaTransportControlsSessionManager.RequestAsync(); }
catch (Exception e) { Console.WriteLine("API de mídia indisponível: " + e.GetType().Name); return; }
string? previous = null;
while (!stop.IsCancellationRequested) {
    string display = "Nenhuma música compatível em reprodução.";
    try {
        var current = manager.GetCurrentSession();
        // Não escolher aleatoriamente outra sessão: priorizar a sessão de mídia ativa do Windows.
        if (current != null && current.GetPlaybackInfo()?.PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing) {
            var source = current.SourceAppUserModelId ?? "";
            // Não contornar a integração Spotify nem compartilhar mídia de origem indeterminada.
            // Navegadores e outros players são elegíveis para diagnóstico local, não publicação automática.
            if (!source.Contains("spotify", StringComparison.OrdinalIgnoreCase)) {
                var media = await current.TryGetMediaPropertiesAsync();
                if (media.PlaybackType == MediaPlaybackType.Music && !string.IsNullOrWhiteSpace(media.Title)) {
                    display = $"Ouvindo agora: {Clean(media.Title)} — {Clean(media.Artist)} | Aplicativo: {Clean(source)}";
                } else {
                    display = "Sessão ativa sem classificação musical confirmada; não será tratada como música.";
                }
            } else display = "Spotify: aguardando integração autorizada.";
        }
    } catch { display = "Sessão de mídia indisponível. Nenhuma informação será compartilhada."; }
    if (!string.Equals(previous, display, StringComparison.Ordinal)) {
        Console.WriteLine(display);
        previous = display;
    }
    try { await Task.Delay(TimeSpan.FromSeconds(3), stop.Token); } catch (OperationCanceledException) { break; }
}
Console.WriteLine("Diagnóstico encerrado.");
static string Clean(string? text) => new string((text ?? "").Where(c => !char.IsControl(c)).Take(200).ToArray());
