// Caso o projeto Auth use a Site URL padrão em vez do retorno específico,
// levar o token de recuperação até a única página autorizada a processá-lo.
const recoveryHash = new URLSearchParams(location.hash.replace(/^#/, ''));
const recoveryQuery = new URLSearchParams(location.search);
if ((recoveryHash.get('type') === 'recovery' && recoveryHash.get('access_token')) ||
    (recoveryQuery.get('type') === 'recovery' && recoveryQuery.get('token_hash'))) {
  const redirect = new URL('redefinir-senha.html', location.href);
  if (recoveryHash.get('type') === 'recovery' && recoveryHash.get('access_token')) {
    redirect.hash = location.hash;
  } else {
    redirect.searchParams.set('type', 'recovery');
    redirect.searchParams.set('token_hash', recoveryQuery.get('token_hash'));
  }
  location.replace(redirect.href);
}
