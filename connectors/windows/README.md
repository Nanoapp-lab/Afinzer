# Afinzer Music — piloto de captura local

- Windows: execute AfinzerMusic.exe do artefato Windows x64 após a compilação. Selecione VLC ou Windows Media Player. Para VLC, uma instância separada é aberta com interface HTTP restrita a 127.0.0.1, porta aleatória e senha aleatória temporária. Abra a faixa nela. Encerre com Ctrl+C; feche a janela de teste se ela permanecer aberta.
- Windows Media Player: requer que o player exponha a sessão de mídia do Windows; apenas identificadores de players Microsoft conhecidos são aceitos.
- YouTube: extensão de diagnóstico para Chrome/Edge, carregada em modo desenvolvedor a partir de connectors/youtube. Clique na extensão na aba do YouTube/YouTube Music e em Ver mídia atual. Não lê outras abas, não faz requisições de rede. Para vídeos comuns, artista representa o canal quando disponível.
- Não envia dados ao Afinzer, não grava histórico e não usa Spotify. Não existe compartilhamento no perfil nesta etapa. Compatibilidade e compilação reais ainda precisam ser verificadas.
- Não instalar como administrador, não abrir firewall, não desligar proteções. O binário experimental não é assinado.
- Próxima etapa: publicação opt-in com código de pareamento exclusivo, validade curta, limpeza ao pausar, acesso restrito à conta e bloqueios. Não usar dados de Spotify por rota alternativa.

Fontes: https://learn.microsoft.com/uwp/api/windows.media.control.globalsystemmediatransportcontrolssession ; https://github.com/videolan/vlc/blob/master/share/lua/http/requests/status.json
