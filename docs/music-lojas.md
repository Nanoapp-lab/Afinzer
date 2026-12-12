# Afinzer Music 0.2.0 — candidato às lojas
Os ZIPs de submissão serão artefatos de CI, não downloads de instalação do público. Não altere a versão beta em produção até validar esta candidata nos três navegadores. O identificador da Mozilla proposto é music@afinzer.com.br; Chrome/Edge atribuem IDs após cadastro. Não confundir extensão publicada com extensão pré-carregada.
## Cadastro
- Chrome: https://chrome.google.com/webstore/devconsole/ (conta Zetriv, 2FA, confirmar taxa antes de pagar).
- Edge: https://partner.microsoft.com/dashboard (conta de desenvolvedor e validação).
- Firefox: https://addons.mozilla.org/developers/ (AMO, assinatura/revisão).
Submeter pacote correspondente, imagens reais do produto, descrição, idioma pt-BR, política de privacidade https://afinzer.com.br/music-privacidade.html (precisa estar publicada antes da submissão), explicar conta Afinzer necessária, fornecer conta de teste ao revisor via campos seguros da loja, sem credenciais no repositório.
## Texto sugerido
Afinzer Music compartilha, sob sua autorização, título e artista da mídia que você está reproduzindo no perfil Afinzer. Suporta YouTube, YouTube Music e Spotify Web. O leitor opcional Windows precisa de um conector separado, em teste. Sem gravação de áudio, histórico de navegação ou instalação do aplicativo completo.
## Permissões
scripting: leitura de metadados da aba autorizada com áudio; content script somente no perfil Afinzer; hosts opcionais restritos aos três sites; nativeMessaging opcional, apenas para o host br.com.afinzer.music; Firefox declara coleta opcional de atividade/conteúdo. Não solicitar acesso a todas as páginas. Testar revisão de consentimento, reprodução, anúncios, múltiplas abas, pausa, fechamento, revogação, logout e perfis bloqueados. Avaliar declarações de privacidade com responsável legal. A versão atual 0.1.0 segue disponível no site; não substituir por links de lojas inexistentes.
## Conector Windows
A compilação gera um executável experimental sem assinatura própria, separado do programa Afinzer. Não abrir portas locais, não usar políticas de extensão forçada, não alterar a segurança do Chrome. O instalador final deve registrar manifestos Native Messaging em HKCU para os IDs reais aprovados de cada loja, oferecer consentimento/licença e desinstalação. Não publicar ou orientar instalação sem esses IDs. O leitor GSMTC e o fallback de título/indicador de áudio não solucionam o WMP clássico com título genérico; COM remoto precisa de desenvolvimento e teste específicos. Não alegar suporte universal.
