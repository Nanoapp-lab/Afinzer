import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  PASSWORD_RESET_REDIRECT, validateNewPassword, changePasswordWithCurrent,
  requestPasswordRecovery, readRecoveryLink, confirmRecoveryLink,
  setPasswordFromRecovery
} from './senha-fluxo.mjs';

const contents = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const loginPage = contents('./entrar.html');
const accountPage = contents('./conta.html');
const appPage = contents('./app.html');
const resetPage = contents('./redefinir-senha.html');
assert.match(loginPage, /href="recuperar-senha\.html"/, 'Login oferece recuperação');
assert.match(accountPage, /id="change-password-form"/, 'Conta oferece alteração de senha');
assert.match(appPage, /conta\.html#seguranca/, 'Perfil do app aponta para segurança');
assert.match(resetPage, /autocomplete="new-password"/, 'Formulário de recuperação indica campos de nova senha');

assert.throws(() => validateNewPassword('1234567', '1234567'), /8 e 128/);
assert.throws(() => validateNewPassword('SenhaNova123!', 'diferente'), /confirmação/);
assert.throws(() => validateNewPassword('SenhaNova123!', 'SenhaNova123!', 'SenhaNova123!'), /diferente/);
validateNewPassword('SenhaNova123!', 'SenhaNova123!', 'SenhaAntiga123!');

const calls = [];
const mockRequest = async (path, options, token) => {
  calls.push({ path, method: options.method, body: options.body ? JSON.parse(options.body) : null, token });
  if (path.includes('grant_type=password')) return { access_token: 'token-verificado' };
  if (path === '/auth/v1/user' && options.method === 'GET') return { id: 'user-id' };
  if (path === '/auth/v1/verify') return { access_token: 'token-recovery' };
  return {};
};

await changePasswordWithCurrent({
  email: 'teste@afinzer.com.br', currentPassword: 'SenhaAntiga123!',
  password: 'SenhaNova123!', confirmation: 'SenhaNova123!', request: mockRequest
});
assert.equal(calls[0].path, '/auth/v1/token?grant_type=password');
assert.deepEqual(calls[0].body, { email: 'teste@afinzer.com.br', password: 'SenhaAntiga123!' });
assert.equal(calls[1].path, '/auth/v1/user');
assert.equal(calls[1].method, 'PUT');
assert.equal(calls[1].token, 'token-verificado');
assert.deepEqual(calls[1].body, { password: 'SenhaNova123!', current_password: 'SenhaAntiga123!' });
assert.equal(calls[2].path, '/auth/v1/logout?scope=local');
assert.equal(calls[2].token, 'token-verificado');

const beforeWrongPassword = calls.length;
await assert.rejects(() => changePasswordWithCurrent({
  email: 'teste@afinzer.com.br', currentPassword: 'incorreta',
  password: 'SenhaNova123!', confirmation: 'SenhaNova123!',
  request: async () => { throw Object.assign(new Error('Unauthorized'), { status: 400 }); }
}), /senha atual/);
assert.equal(calls.length, beforeWrongPassword, 'Erro não modifica senha');

await requestPasswordRecovery({ email: '  TESTE@afinzer.com.br ', request: mockRequest });
const recoveryCall = calls.at(-1);
assert.equal(recoveryCall.path, `/auth/v1/recover?redirect_to=${encodeURIComponent(PASSWORD_RESET_REDIRECT)}`);
assert.deepEqual(recoveryCall.body, { email: 'teste@afinzer.com.br' });
await assert.rejects(() => requestPasswordRecovery({
  email: 'sem-arroba', request: mockRequest
}), /e-mail válido/);

const callback = 'https://www.afinzer.com.br/redefinir-senha.html#access_token=segredo&refresh_token=outro&type=recovery';
assert.deepEqual(readRecoveryLink(callback), { accessToken: 'segredo', refreshToken: 'outro' });
assert.equal(readRecoveryLink('https://www.afinzer.com.br/redefinir-senha.html#type=signup&access_token=segredo'), null);
const linkTokenHash = readRecoveryLink('https://www.afinzer.com.br/redefinir-senha.html?type=recovery&token_hash=codigo');
assert.deepEqual(linkTokenHash, { tokenHash: 'codigo' });
assert.equal(await confirmRecoveryLink(readRecoveryLink(callback), mockRequest), 'segredo');
assert.equal(await confirmRecoveryLink(linkTokenHash, mockRequest), 'token-recovery');
assert.equal(calls.at(-1).token, 'token-recovery');
await assert.rejects(() => confirmRecoveryLink(null, mockRequest), /link não é válido/);

await setPasswordFromRecovery({
  accessToken: 'segredo', password: 'OutraSenha123!', confirmation: 'OutraSenha123!', request: mockRequest
});
assert.equal(calls.at(-2).path, '/auth/v1/user');
assert.deepEqual(calls.at(-2).body, { password: 'OutraSenha123!' });
assert.equal(calls.at(-2).token, 'segredo');
assert.equal(calls.at(-1).path, '/auth/v1/logout?scope=local');
assert.equal(calls.at(-1).token, 'segredo');
console.log('OK: troca de senha com senha atual, recuperação via e-mail, link verificado e token não persistido.');
