# Operação de segurança e conformidade — Afinzer
Minuta interna 1.0 — 10/12/2026. Não é comprovação de implementação nem parecer jurídico.

## Aceite multiplataforma (projeto técnico)
- Manter versões imutáveis dos termos e diretrizes, com data de vigência, URL estável e SHA-256 do documento exato. Publicar apenas versões revisadas.
- Exigir leitura acessível e aceite afirmativo dos termos e diretrizes; informar a política de privacidade sem transformar o aceite contratual em consentimento genérico LGPD.
- Para site, Windows e Android: endpoint autenticado recebe identificador da versão; servidor confere versão vigente, identidade e sessão; gera horário e registra por conta. Origem da plataforma é informativa, não prova forte do dispositivo.
- Tabela de eventos em schema privado, RLS e privilégios mínimos; cliente não pode alterar, apagar nem registrar aceite por terceiros. Acesso administrativo restrito e auditado; retenção documentada e compatível com LGPD. Não armazenar senha, token ou fingerprint.
- Novo aceite para mudança material; exibir termos anteriores e oferecer saída/exclusão sem coerção. Revogação de consentimento musical e demais consentimentos opcionais não deve bloquear o serviço básico.
- Não bloquear usuários existentes nem aplicar migração em produção até que documentos, atendimento e testes estejam completos.

## Denúncias, notificações e contestação
- Disponibilizar canal público a não usuários e canal interno de denúncia/bloqueio, com protocolo e identificador do conteúdo; confirmar contatos responsáveis.
- Priorizar risco imediato, exploração de menores, divulgação íntima não autorizada, ameaças e demais crimes graves; aplicar indisponibilização e comunicação às autoridades conforme o regime legal aplicável. Não exigir ordem judicial em toda hipótese. Distinguir chats públicos e privados.
- Não solicitar redistribuição de conteúdo ilegal. Preservar somente o necessário, com acesso restrito e orientação de autoridade quando cabível. Notificar decisão e oferecer contestação quando possível, sem expor denunciante ou prejudicar investigação.
- Registrar recebimento, triagem, decisão, responsável, fundamento, data e recurso. Não prometer monitoramento permanente sem equipe suficiente.
- Avaliar e implementar deveres estruturais e transparência exigidos pelo STF (Tema 987), inclusive canais permanentes de atendimento.

## Incidentes de dados
1. Conter incidente, restringir acessos comprometidos, revogar credenciais e preservar evidências mínimas.
2. Identificar categorias, titulares afetados, alcance, riscos e medidas de mitigação.
3. Avaliar comunicação obrigatória à ANPD e aos titulares. Para incidente com risco ou dano relevante, regra geral de três dias úteis conforme Resolução CD/ANPD 15/2024, observados regimes específicos aplicáveis.
4. Registrar decisões, comunicações, correção, restauração e revisão preventiva. Não divulgar dados sensíveis em logs ou repositórios.
Fonte: https://www.gov.br/anpd/pt-br/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis

## Portas de aprovação
- Identificação legal verificada, contato público efetivamente atendido, política de retenção e transferências definida.
- Aferição etária proporcional e confiável; não liberar com mera declaração se insuficiente. Não coletar biometria ou documento sem avaliação.
- Dados sensíveis: inventariar e bloquear coleta/exposição até base legal e controles validados.
- Testes com duas contas: acesso indevido negado, bloqueio funciona, denúncia e recurso funcionam, suspensão impede envio, aceite de outra conta negado, aceite antigo não substitui vigente, revogação musical funciona.
- Exclusão de conta dentro e fora do aplicativo, com confirmação segura e exceções de retenção fundamentadas.
- Backup e restauração, auditoria RLS, dependências, assinatura do instalador e testes de privacidade.
- Beta sem cobrança; não publicar como conformidade completa. Aplicar regras de consumo e condições específicas antes de pagamentos.
