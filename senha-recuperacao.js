import {
  PASSWORD_RESET_REDIRECT, requestPasswordRecovery, readRecoveryLink,
  confirmRecoveryLink, setPasswordFromRecovery
} from './senha-fluxo.mjs';

// Chave pública do projeto: nunca usar service_role ou secrets no navegador.
const API_BASE = 'https://bzjwgvnyfunlwxfzbbbc.supabase.co';
const PUBLIC_KEY = 'sb_publishable_RX499hxGk3MI_WRF33POng_HcbiCl1O';
const SESSION_KEY = 'vibeorbit_portal_session_v1';
const $ = id => document.getElementById(id);

async function request(path, options = {}, token = null) {
  const headers = { apikey: PUBLIC_KEY, Accept: 'application/json', ...options.headers };
  if (options.body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${API_BASE}${path}`, {
    ...options, headers, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer'
  });
  if (!response.ok) {
    const error = new Error('A autenticação não foi confirmada.');
    error.status = response.status;
    throw error;
  }
  return response.status === 204 ? null : response.json().catch(() => null);
}

function showStatus(id, message, error = false, success = false) {
  const node = $(id);
  node.textContent = message;
  node.className = success ? 'portal-alert success portal-status' :
    error ? 'portal-alert error portal-status' : 'portal-status';
}

function initRequest() {
  $('recovery-request-form').addEventListener('submit', async event => {
    event.preventDefault();
    const button = $('recovery-request-submit');
    button.disabled = true;
    showStatus('recovery-request-status', 'Solicitando o e-mail de recuperação…');
    try {
      await requestPasswordRecovery({
        email: $('recovery-email').value, request, redirectTo: PASSWORD_RESET_REDIRECT
      });
      // Não revelar se o e-mail existe no banco de usuários.
      showStatus('recovery-request-status',
        'Se o e-mail estiver cadastrado, enviaremos um link para redefinir a senha. Verifique também o spam.', false, true);
    } catch (error) {
      showStatus('recovery-request-status', error.message || 'Não foi possível solicitar o e-mail.', true);
    } finally { button.disabled = false; }
  });
}

async function initReset() {
  // A URL contém um segredo temporário: removê-lo do endereço imediatamente.
  const link = readRecoveryLink(location.href);
  history.replaceState(null, '', location.pathname);
  if (!link) {
    showStatus('recovery-reset-status', 'Este link está ausente ou é inválido. Solicite outro e-mail de recuperação.', true);
    return;
  }
  let accessToken = null;
  try {
    accessToken = await confirmRecoveryLink(link, request);
    $('recovery-reset-form').hidden = false;
    showStatus('recovery-reset-status', 'Link confirmado. Escolha uma nova senha com pelo menos 8 caracteres.');
  } catch {
    showStatus('recovery-reset-status', 'Não foi possível confirmar este link. Ele pode ter expirado. Solicite outro e-mail.', true);
    return;
  }
  $('recovery-reset-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = $('recovery-reset-submit');
    button.disabled = true;
    showStatus('recovery-reset-status', 'Salvando sua nova senha…');
    try {
      await setPasswordFromRecovery({
        accessToken,
        password: $('recovery-password').value,
        confirmation: $('recovery-password-confirm').value,
        request
      });
      accessToken = null;
      sessionStorage.removeItem(SESSION_KEY);
      form.reset();
      form.hidden = true;
      $('recovery-login-link').hidden = false;
      showStatus('recovery-reset-status', 'Senha alterada com sucesso! Entre novamente com sua nova senha.', false, true);
    } catch (error) {
      showStatus('recovery-reset-status', error.message?.includes('nova senha') || error.message?.includes('confirmação')
        ? error.message : 'Não foi possível salvar a senha. O link pode ter expirado. Solicite outro se necessário.', true);
    } finally { button.disabled = false; }
  });
}

if (document.body.dataset.passwordPage === 'request') initRequest();
if (document.body.dataset.passwordPage === 'reset') void initReset();
