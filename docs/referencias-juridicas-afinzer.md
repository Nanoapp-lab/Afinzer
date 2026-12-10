# Afinzer — Referências jurídicas e critérios de lançamento
Pesquisa de 10/12/2026. Documento interno, não é parecer jurídico nem declaração de conformidade.

## Referências de mercado
- Tinder: https://policies.tinder.com/terms/intl/pt-br/ — conduta, elegibilidade, conteúdo, limites de responsabilidade, interações fora do serviço.
- Tinder Brasil: https://policies.tinder.com/privacy/br/pt-br/ — categorias de dados, finalidades, bases legais, destinatários, retenção e direitos.
- Bumble: https://bumble.com/pt/terms e https://bumble.com/pt-br/guidelines — maioridade, regras de conduta, sanções.
- Discord: https://discord.com/guidelines — segurança e moderação de comunidades; não importar requisitos etários ou cláusulas de jurisdição estrangeira.
- Bate-Papo UOL: https://app.servicos.uol.com.br/aplicativo/uol/batepapo/_template/termos/ e https://faq.uol.com.br/uolpd/quais-sao-as-boas-praticas-para-utilizar-e-nao-perder-o-acesso-ao-batepapo-uol/ — regras para salas, denúncias e restrições.
Não reproduzir cláusulas de isenção absoluta nem textos proprietários.

## Normas e guias
- CDC, arts. 14, 25 e 51: https://planalto.gov.br/ccivil_03/leis/l8078compilado.htm
- LGPD, inclusive arts. 6, 9, 11, 18, 33, 46 e 48: https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm
- Marco Civil da Internet, art. 15: https://planalto.gov.br/ccivil_03/_ato2011-2014/2014/lei/l12965.htm — avaliar incidência da guarda de registros de acesso por seis meses, distinta da retenção do conteúdo das mensagens.
- STF Tema 987: https://portal.stf.jus.br/jurisprudenciaRepercussao/verAndamentoProcesso.asp?incidente=5160549&numeroTema=987 — distinguir salas públicas de comunicações privadas, implementar resposta diligente a notificações e conteúdo ilícito conforme regime aplicável; não pressupor imunidade geral.
- ECA Digital: https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/l15211.htm e Decreto 12.880/2026. Guia de aferição da ANPD publicado em 09/12/2026, adaptação até 17/03/2027 conforme cronograma anunciado, sem afastar obrigações vigentes: https://www.gov.br/anpd/pt-br/assuntos/noticias/anpd-publica-guia-sobre-mecanismos-de-afericao-de-idade-e-estende-prazo-para-plataformas-se-adaptarem-a-implantacao-dessas-solucoes
- ANPD segurança para pequenos agentes: https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia-orientativo-sobre-seguranca-da-informacao-para-agentes-de-tratamento-de-pequeno-porte
- Play Console UGC: https://support.google.com/googleplay/android-developer/answer/9876937?hl=pt-br
- Play Console dados/exclusão: https://support.google.com/googleplay/android-developer/answer/10144311?hl=pt-BR
- Play Console proteção infantil: https://support.google.com/googleplay/android-developer/answer/9878809?hl=pt-BR

## Critérios verificáveis antes de lançamento público
- [ ] Confirmar nome empresarial, CNPJ, endereço e canais oficiais ativos (incluindo privacidade e segurança infantil).
- [ ] Publicar termos de serviço próprios e política de privacidade fiel ao inventário de dados.
- [ ] Aceite versionado por conta, com data/hora do servidor e versão/hash do documento, sem registrar segredos; exigir novo aceite de mudanças materiais.
- [ ] Avaliar risco etário e implementar mecanismo confiável e proporcional; autodeclaração isolada não basta para conteúdo/serviço legalmente proibido a menores.
- [ ] Validar denúncias, bloqueios, resposta prioritária a crimes graves, contestação e registros de decisões; sem promessas de monitoramento 24h não comprovadas.
- [ ] Testar exclusão de conta e canal externo de solicitação, acesso/correção de dados e retenção justificada.
- [ ] Inventariar dados sensíveis (religião, vida sexual quando coletada), fornecedores, transferências, bases legais, logs, cookies e armazenamento local. Não coletar documento ou biometria sem avaliação.
- [ ] Consentimento musical separado e revogável; testar desligamento e expiração da publicação. Não prometer ausência absoluta de logs nem criptografia ponta a ponta sem verificação.
- [ ] Validar RLS, autorização de planos, sessões, backups, resposta a incidentes, assinatura digital e integridade do instalador.
- [ ] Revisar contratos de pagamento antes de cobrar; manter Beta sem cobrança.
- [ ] Testar mesmos fluxos no site, Windows e Android. Não confundir compilação aprovada com conformidade jurídica.
