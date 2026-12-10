# Afinzer Music Connector — Windows (prévia técnica)

Objetivo: detectar metadados da sessão de mídia atual do Windows, independentemente de uma API de streaming, e futuramente permitir compartilhamento opt-in no Afinzer.

## Diagnóstico local

Requisitos: Windows 10/11 compatível com a API de sessões de mídia; SDK .NET 8 para compilar. O SDK pode ser obtido gratuitamente em https://dotnet.microsoft.com/download/dotnet/8.0. Não executar como administrador. Nesta etapa não há instalador, autoinicialização, comunicação com o site ou envio de dados.

No PowerShell, dentro de `connectors/windows/AfinzerMusic`:

```powershell
dotnet run --project AfinzerMusic.csproj
```

Abra uma música em um player compatível, pause, retome, troque a faixa e feche. A saída deve mostrar somente a sessão atual classificada pelo Windows como Music, com título e artista quando disponíveis. Se YouTube ou um navegador não sinalizar Music, o diagnóstico deve recusar a publicação. O campo de origem é um identificador do aplicativo, não confirmação do serviço de streaming. Sessões explicitamente identificadas como Spotify são excluídas. Nenhum dado é enviado. Não há suporte garantido a todos os players.

## Critérios antes de integrar ao site

- Testar Windows 10/11, Edge, Chrome, YouTube Music e Media Player, incluindo pausa e ausência de sessão.
- Consentimento granular e indicação visível de compartilhamento, com revogação imediata; sessão expira ao perder contato.
- Verificar termos de cada serviço e não publicar dados Spotify por caminho alternativo.
- Não capturar áudio, arquivos, cookies, senhas, histórico, URLs, imagens de álbum ou títulos de vídeos não musicais.
- Pareamento com sessão Afinzer autenticada, sem expor token de conta ao conector; validar autorização no servidor e respeitar bloqueios, moderação e visibilidade.
- Um único registro temporário por usuário, sem histórico musical; expiração server-side.
- Compartilhamento Free/Premium; sem custo por API musical. Monitorar consumo de infraestrutura.
- Exibir somente dados confirmados em perfil, Deck e salas. Desativar em logout, pausa e desconexão.
- Testes com duas contas adultas autorizadas; não criar contas fictícias no banco de produção.
- Android e integração web ficam em etapas separadas. Não habilitar Spotify antes da autorização.

Referência Microsoft: https://learn.microsoft.com/pt-br/uwp/api/windows.media.control.globalsystemmediatransportcontrolssessionmanager
