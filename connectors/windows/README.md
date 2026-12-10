# Afinzer Music — piloto de compartilhamento

No Afinzer: Perfil → Afinzer Music → escolha VLC, Media Player ou YouTube → autorize → gere e copie o código. O código é uma permissão temporária de publicar somente a mídia atual; não é senha da conta. Não envie a terceiros. A página precisa continuar aberta, e o pareamento dura no máximo duas horas.

Windows: baixe o artefato Windows x64 da compilação correspondente a esta branch, extraia todos os arquivos e execute AfinzerMusic.exe (experimental, não assinado). Escolha a origem e cole o código. VLC abre uma instância separada em loopback com porta e senha aleatórias; abra a mídia nela. Encerre com Ctrl+C. Sem firewall, sem privilégios administrativos, sem arquivos ou áudio enviados. Media Player depende da API de mídia do Windows.

YouTube / YouTube Music: carregue a pasta connectors/youtube em Chrome ou Edge, em modo desenvolvedor, somente após revisar a origem. Abra uma aba normal de YouTube, clique na extensão, cole o código e confirme. A extensão só lê a aba escolhida, não outras abas ou histórico. Ao recarregar a aba, autorize novamente. Vídeos comuns mostram o canal quando disponível. Não captura anúncios intencionalmente.

A publicação só fica visível a adultos autenticados, expira em 40 segundos sem atualização, respeita bloqueios e oculto. O servidor mantém um registro por conta; a mídia anterior é sobrescrita e dados expirados são limpos na renovação ou próximo pareamento. A sessão de conta nunca sai do site. Não altera o Spotify oficial, pagamentos, planos ou preços. Não é garantia de compatibilidade com todos os players. Antes de ativar para usuários, aplicar e verificar a migração docs/afinzer-music-pilot.sql e realizar testes reais em Windows/Chrome com duas contas consentindo.

Revisão: leitura prioritária de sessões GSMTC para VLC e Media Player. Quando VLC não expõe sessão, a alternativa local continua opcional. O leitor pode usar o nome de um arquivo de mídia sem pasta nem extensão exclusivamente após autorização explícita. A compilação testa metadados, pausa, arquivos sem tags e rejeição de caminhos e URLs. A compatibilidade com o aparelho real ainda precisa ser comprovada.
