# Recuperação de senha no site Afinzer

O site utiliza Supabase Auth existente, sem novas tabelas ou alteração de planos.

## Configuração de produção (conferir no dashboard do Supabase)

1. Abra **Authentication → URL Configuration** do projeto `bzjwgvnyfunlwxfzbbbc`.
2. Configure a **Site URL** principal como `https://www.afinzer.com.br`.
3. Inclua esta URL exata em **Redirect URLs**:
   `https://www.afinzer.com.br/redefinir-senha.html`
4. Em **Authentication → Email Templates → Reset Password**, mantenha um link de
   verificação usando `{{ .ConfirmationURL }}`. Se existir template personalizado,
   verifique se não substitui o destino da recuperação por outra página.
5. Confira o provedor de e-mail e os limites de envio antes de abrir para o público.

## Conferência manual com conta de teste

1. Em `entrar.html`, clique **Esqueceu sua senha?** e solicite um e-mail de teste.
2. Abra o link no e-mail: o formulário `redefinir-senha.html` deve aceitar apenas
   o token temporário validado pelo Supabase.
3. Defina uma nova senha, confirme e entre normalmente com ela.
4. Em **Perfil → Alterar minha senha**, confirme a senha atual antes de alterar.
5. Confira que a senha antiga deixa de autenticar e que o Android continua usando
   a mesma conta com a nova senha.

Se a Redirect URL não estiver autorizada, Supabase pode retornar o usuário à
Site URL padrão. O site também encaminha tokens de recuperação recebidos na
página inicial, no login e no app para `redefinir-senha.html`.

Não enviar senhas, tokens ou links de recuperação a suporte técnico nem publicá-los
em tickets, prints ou logs.
