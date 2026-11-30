// Fluxos de senha com a API pública do Supabase Auth.
// Não registra credenciais no armazenamento do navegador nem nos logs.
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;
export const PASSWORD_RESET_REDIRECT = 'https://www.afinzer.com.br/redefinir-senha.html';

export function validateNewPassword(password, confirmation, currentPassword = null) {
  if (typeof password !== 'string' || password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    throw new Error('A nova senha deve ter entre 8 e 128 caracteres.');
  }
  if (password !== confirmation) throw new Error('A confirmação não corresponde à nova senha.');
  if (currentPassword !== null && password === currentPassword) {
    throw new Error('A nova senha deve ser diferente da senha atual.');
  }
}

export async function changePasswordWithCurrent({ email, currentPassword, password, confirmation, request }) {
  validateNewPassword(password, confirmation, currentPassword);
  if (!email || !currentPassword) throw new Error('Informe sua senha atual para confirmar a alteração.');
  // Nova autenticação comprova a senha atual e fornece uma sessão recente.
  // Isso também atende a projetos com reautenticação exigida pelo Supabase.
  let verified;
  try {
    verified = await request('/auth/v1/token?grant_type=password', {
      method: 'POST', body: JSON.stringify({ email, password: currentPassword })
    });
  } catch (error) {
    if (error?.status === 429) throw new Error('Muitas tentativas. Aguarde alguns minutos e tente novamente.');
    throw new Error('Não foi possível confirmar a senha atual. Confira e tente novamente.');
  }
  if (!verified?.access_token) throw new Error('Não foi possível confirmar a senha atual.');
  try {
    await request('/auth/v1/user', {
      method: 'PUT', body: JSON.stringify({ password, current_password: currentPassword })
    }, verified.access_token);
  } catch (error) {
    if (error?.status === 429) throw new Error('Muitas tentativas. Aguarde alguns minutos e tente novamente.');
    throw new Error('O servidor não aceitou a nova senha. Escolha uma senha forte e tente novamente.');
  } finally {
    // A sessão temporária de verificação não é reutilizada no aplicativo.
    try { await request('/auth/v1/logout?scope=local', { method: 'POST' }, verified.access_token); }
    catch { /* O servidor mantém a política de expiração das sessões. */ }
  }
}

export async function requestPasswordRecovery({ email, request, redirectTo = PASSWORD_RESET_REDIRECT }) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized || normalized.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new Error('Digite um endereço de e-mail válido.');
  }
  if (redirectTo !== PASSWORD_RESET_REDIRECT) throw new Error('Endereço de retorno não autorizado.');
  try {
    await request(`/auth/v1/recover?redirect_to=${encodeURIComponent(redirectTo)}`, {
      method: 'POST', body: JSON.stringify({ email: normalized })
    });
  } catch (error) {
    if (error?.status === 429) throw new Error('Aguarde alguns minutos antes de pedir outro e-mail.');
    throw new Error('Não foi possível solicitar a recuperação agora. Tente novamente mais tarde.');
  }
}

export function readRecoveryLink(href) {
  const url = new URL(href);
  const fragment = new URLSearchParams(url.hash.replace(/^#/, ''));
  if (fragment.get('type') === 'recovery' && fragment.get('access_token')) {
    return { accessToken: fragment.get('access_token'), refreshToken: fragment.get('refresh_token') };
  }
  if (url.searchParams.get('type') === 'recovery' && url.searchParams.get('token_hash')) {
    return { tokenHash: url.searchParams.get('token_hash') };
  }
  return null;
}

export async function confirmRecoveryLink(link, request) {
  if (!link) throw new Error('Este link não é válido. Solicite outro e-mail de recuperação.');
  let accessToken = link.accessToken;
  if (!accessToken && link.tokenHash) {
    const result = await request('/auth/v1/verify', {
      method: 'POST', body: JSON.stringify({ token_hash: link.tokenHash, type: 'recovery' })
    });
    accessToken = result?.access_token;
  }
  if (!accessToken) throw new Error('O link expirou. Solicite outro e-mail de recuperação.');
  // Mesmo se o endereço contiver um token, só liberamos o formulário após
  // o Supabase confirmar a identidade autenticada.
  const user = await request('/auth/v1/user', { method: 'GET' }, accessToken);
  if (!user?.id) throw new Error('Não foi possível confirmar este link.');
  return accessToken;
}

export async function setPasswordFromRecovery({ accessToken, password, confirmation, request }) {
  validateNewPassword(password, confirmation);
  if (!accessToken) throw new Error('Sua sessão de recuperação expirou. Solicite outro link.');
  await request('/auth/v1/user', { method: 'PUT', body: JSON.stringify({ password }) }, accessToken);
  try { await request('/auth/v1/logout?scope=local', { method: 'POST' }, accessToken); }
  catch { /* A interface deixa de usar o token mesmo se o logout falhar. */ }
}
