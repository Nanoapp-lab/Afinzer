# Afinzer — site e portal (pré-lançamento)

Site oficial e comunidade global do **Afinzer** (interface beta em português brasileiro), desenvolvido pela **Zetriv Technologies LTDA**. A identidade visual utiliza o símbolo Afinzer em `assets/afinzer-icon.svg`.

## Organização

- Repositório GitHub: `Nanoapp-lab/Afinzer`.
- Projeto Vercel: `afinzer-site`.
- Branch de produção: `main`. A integração Git da Vercel publica os commits enviados a essa branch.
- Branches de recursos: utilizadas para prévias e revisão antes da integração à `main`.
- Páginas: `index.html`, `baixar.html`, `entrar.html`, `conta.html`, `admin.html`, `diretrizes.html`, `privacidade.html` e `exclusao.html`.

O nome do projeto na Vercel, o endereço `*.vercel.app` e o conteúdo do site são configurações distintas. O endereço anterior pode continuar ativo até que o domínio definitivo seja atribuído e os links externos sejam atualizados.

## Publicação

1. Revise a prévia de uma branch e confirme o logotipo, a navegação e as páginas.
2. Integre a branch revisada à `main` no GitHub.
3. Confira em **Vercel → afinzer-site → Deployments** se a implantação de **Production** corresponde ao commit da `main`.
4. Teste o endereço de produção, incluindo a página inicial, acesso à conta e páginas de transparência.
5. Em **Settings → Domains**, configure o novo domínio quando estiver disponível. Preserve o endereço anterior enquanto houver usuários ou links que dependam dele.

## Segurança e lançamento

- O portal usa Supabase Auth e moderação. A operação depende de políticas RLS e da função administrativa instalada no servidor.
- Nomes técnicos anteriores, como `vibeorbit-moderacao` e a chave local de sessão, permanecem por compatibilidade; **não** são a marca apresentada ao público.
- Nunca publique chaves `service_role`, credenciais de administrador ou dados pessoais no repositório.
- As páginas de privacidade, diretrizes e exclusão ainda contêm avisos de prévia e precisam corresponder aos procedimentos reais antes da publicação na Google Play.
- A indexação e as políticas devem ser revisadas antes do lançamento público.

© Afinzer — Designed by Zetriv Technologies LTDA.

## PWA independente das lojas

- Acesse /baixar.html para instalar pelo navegador. O manifest inicia em /entrar.html e usa os balões do logo oficial.
- A Vercel executa os testes Node existentes, gera os ícones PNG e publica a pasta dist. Não há dependências novas, credenciais ou alterações no Supabase.
- O service worker guarda somente /offline.html; todas as informações pessoais continuam online. Não há push nem autenticação persistente nova nesta etapa.
- Verificação local: `node --test *.test.mjs`, `node scripts/build-pwa.mjs`, `node scripts/check-pwa-build.mjs`. Use Node 22+. Teste instalação real Android, Safari iOS e Chrome/Edge desktop após o deploy.

## Mercado Pago — laboratório isolado

Checkout Pro / Orders, aplicação Afinzer Premium. Não há cobrança comercial, alterações nas permissões Free/Premium ou concessão real de assinatura. A página planos.html é informativa; pagamentos-teste.html exige administração. Função afinzer-pagamentos-teste usa apenas MERCADO_PAGO_TEST_ACCESS_TOKEN. Para liberar criação de orders de sandbox, é obrigatório adicionar MERCADO_PAGO_TEST_SELLER_ID (ID da conta vendedora de teste, não ID da aplicação) e MERCADO_PAGO_ENABLE_SANDBOX=true, depois de conferir a credencial de teste. O servidor exige identificação de test_user e país MLB e recusa IDs não ORDTST. Caso a API não retorne esses indicadores, mantém bloqueado até revisão. Não usar credenciais de produção. Valores fictícios, não preços comerciais aprovados. Testar cartão com dados oficiais. O servidor nunca atualiza o plano. Webhook autenticado, histórico persistente, conciliação, assinatura, vencimento, reembolso, impostos e ambiente de produção são etapas separadas antes de cobrar. Rodar node --test billing-sandbox.test.mjs e toda a suíte antes do merge.

## Direção internacional

Uma comunidade global, uma identidade por conta, um Chat Global compartilhado e salas por países, cidades e idiomas criadas sob demanda. Preservar moderação, proteção de adultos e regras Free/Premium. Não criar bancos separados por país. A comunicação pública inclui apresentação em inglês e espanhol; a interface completa multilíngue, país de residência no perfil, descoberta internacional e tradução de mensagens ainda exigem implementação e testes. O lançamento em outros mercados depende de privacidade, moderação, idioma e requisitos locais. Nenhuma alteração de preço, pagamento ou credencial nesta etapa.

## Afinzer Music — conector local Windows (experimental)

Veja `connectors/windows/README.md` e `docs/afinzer-music-produto.md`. Diagnóstico local sem rede; não habilita compartilhamento nem modifica a integração Spotify.
