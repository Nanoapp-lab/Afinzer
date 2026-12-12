# Afinzer Proteção — fase 1
Desativado para usuários reais. Nenhum documento, CPF ou selfie é solicitado. Preferências são salvas, mas não devem ser apresentadas como proteção ativa até integração de todas as rotas no servidor.
## Próximas etapas antes da ativação
- Revisão jurídica, fornecedor, retenção e resposta a incidentes.
- Webhook autenticado, idempotente, associação de sessão ao usuário, revogação e prevenção de duplicidade.
- Selo derivado exclusivamente de estado confiável no servidor; não confundir Premium com identidade.
- Aplicar filtros e permissões a Deck, mensagens privadas, salas e conversa às cegas, incluindo RPCs, RLS e Realtime, preservando bloqueios e regras comerciais.
- Verificar maioridade, permitir recurso e recuperação de conta.
- Testar em ambiente isolado com contas fictícias; nunca gravar aprovação fictícia na produção.
- Integrar Android e validar as políticas antes da publicação.
## Critérios de segurança
Usuário A não lê referência privada nem estado privado de B; A não altera o próprio estado de identidade; A não lê ou altera preferências de B; anônimo não acessa tabelas; nenhuma verificação externa é disparada.
