import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DECK_REFRESH_MS, initDiscoveries, planDeckRenewal } from './deck-conexoes.js';

const deckStyles = readFileSync(new URL('./app.css', import.meta.url), 'utf8');
assert.match(deckStyles, /\.deck-cover\{[^}]*object-fit:contain/, 'A foto principal deve aparecer inteira, sem recorte do rosto');
assert.match(deckStyles, /\.deck-cover-backdrop\{[^}]*filter:blur/, 'O fundo suavizado deve preencher as margens do retrato');

const referenceTime = Date.parse('2026-11-30T12:00:00Z');
const hoursAgo = hours => new Date(referenceTime - hours * 60 * 60 * 1000).toISOString();
const renewal = planDeckRenewal({
  profiles: [
    { id: 'novo' }, { id: 'curtido-antigo' }, { id: 'passado-antigo' },
    { id: 'curtido-recente' }, { id: 'passado-recente' }, { id: 'bloqueado' }, { id: 'eu' }
  ], uid: 'eu', nowMs: referenceTime,
  outgoing: [
    { destinatario_id: 'curtido-antigo', created_at: hoursAgo(25) },
    { destinatario_id: 'curtido-recente', created_at: hoursAgo(23) },
    { destinatario_id: 'passado-antigo', created_at: hoursAgo(26) }
  ],
  passes: [
    { descartado_id: 'passado-antigo', created_at: hoursAgo(25) },
    { descartado_id: 'passado-recente', created_at: hoursAgo(1) }
  ],
  blocked: new Set(['bloqueado'])
});
assert.deepEqual(renewal.people.map(item => item.id), ['novo', 'curtido-antigo', 'passado-antigo']);
assert.equal(renewal.nextRefreshAt, referenceTime + 60 * 60 * 1000, 'Curtida recente renova depois de 24h');
assert.equal(DECK_REFRESH_MS, 86_400_000);
const exactly24h = planDeckRenewal({ profiles: [{ id: 'alguem' }], uid: 'eu', nowMs: referenceTime,
  outgoing: [{ destinatario_id: 'alguem', created_at: hoursAgo(24) }] });
assert.deepEqual(exactly24h.people.map(item => item.id), ['alguem'], 'Ao completar 24h o perfil pode voltar');

class FakeNode {
  constructor(tag = 'div') {
    this.tag = tag; this.children = []; this.listeners = {};
    this.attributes = {}; this.dataset = {}; this.textContent = '';
    this.className = ''; this.disabled = false;
    this.classList = { toggle: () => {} };
  }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(key, value) { this.attributes[key] = value; }
  addEventListener(name, fn) { this.listeners[name] = fn; }
  fire(name, event = {}) { return this.listeners[name]?.(event); }
  showModal() { this.open = true; }
  close() { this.open = false; }
}
const roots = new Map();
const tabButtons = ['recebidas', 'enviadas', 'reciprocas'].map(tab => {
  const el = new FakeNode('button'); el.dataset.connectionTab = tab; return el;
});
globalThis.document = {
  createElement: tag => new FakeNode(tag),
  createTextNode: text => { const el = new FakeNode('text'); el.textContent = text; return el; },
  getElementById: id => { if (!roots.has(id)) roots.set(id, new FakeNode()); return roots.get(id); },
  querySelectorAll: selector => selector === '[data-connection-tab]' ? tabButtons : []
};
globalThis.window = { confirm: () => true, prompt: () => 'Comportamento inadequado' };
const people = [
  { id: 'pessoa-a', nome: 'Ana', idade_publica: 29, cidade_atual: 'São Paulo', cidade_natal: 'Santos', profissao: 'Professora', empresa: 'Escola Alfa', escolaridade: 'Superior completo', filhos: 'Não', fumante: 'Não', bebida: 'Socialmente', religiao: 'Católica', is_online: true, foto_url: 'demo://retrato/9', fotos_perfil: [], mensagem_dia: 'Gosto de conversar.', hobbies: ['Música'], idiomas: ['Português'] },
  { id: 'pessoa-b', nome: 'Bia', idade_publica: 31, cidade_atual: 'Recife', genero: 'Feminino', buscando: 'Amizades', altura: 165, cidade_natal: 'Olinda', profissao: 'Designer', empresa: 'Empresa Beta', escolaridade: 'Superior completo', filhos: 'Não', fumante: 'Não', bebida: 'Socialmente', religiao: 'Católica', idiomas: ['Português', 'Inglês'], musica_atual: 'Música teste', artista_atual: 'Artista teste', is_online: false, foto_url: 'https://bzjwgvnyfunlwxfzbbbc.supabase.co/storage/v1/object/public/fotos/bia1.jpg', fotos_perfil: ['https://bzjwgvnyfunlwxfzbbbc.supabase.co/storage/v1/object/public/fotos/bia1.jpg', 'https://bzjwgvnyfunlwxfzbbbc.supabase.co/storage/v1/object/public/fotos/bia2.jpg'], hobbies: ['Leitura'] }
];
let sent = [];
let passed = [];
let likes = 0;
let hidden = false;
let isPremium = false;
const api = {
  user: { id: 'pessoa-usuaria' },
  authenticated: async (path, opts = {}) => {
    if (path.includes('/perfis_app?')) return people;
    if (path.includes('/sintonias?')) return sent;
    if (path.includes('/bloqueios_usuario?')) return [];
    if (path.includes('/descartes_deck?') && opts.method !== 'POST') return passed;
    if (path.includes('/descartes_deck?') && opts.method === 'POST') {
      const descartado_id = JSON.parse(opts.body).descartado_id;
      const row = { descartado_id, created_at: new Date().toISOString() };
      passed = passed.filter(item => item.descartado_id !== descartado_id).concat(row);
      return [row];
    }
    if (path.includes('/usuarios?')) return [{ id: 'pessoa-a', disponibilidade_publica: 'Ocupado' }];
    return null;
  }
};
const rpc = async (name, params = {}) => {
  if (name === 'curtir_usuario') {
    likes++;
    sent.unshift({ destinatario_id: params.p_destinatario_id, status: 'pendente', created_at: new Date().toISOString() });
    return false;
  }
  if (name === 'minhas_curtidas_recebidas') return {
    premium: isPremium, total: hidden ? 0 : 1,
    pessoas: isPremium && !hidden ? [{ ...people[0], status: 'pendente' }] : []
  };
  if (name === 'ocultar_curtida_recebida') { hidden = true; return null; }
  throw new Error('RPC inesperada: ' + name);
};
const feedback = [];
const make = (tag, className, value) => { const el = new FakeNode(tag); el.className = className || ''; if (value !== undefined) el.textContent = String(value); return el; };
const find = (node, predicate) => {
  if (predicate(node)) return node;
  for (const child of node.children) { const result = find(child, predicate); if (result) return result; }
  return null;
};
const flush = () => new Promise(resolve => setTimeout(resolve, 10));
const create = (premium, getPreviewPlan = () => 'real') => initDiscoveries({
  api, rpc, make, safePhoto: value => typeof value === 'string' && value.startsWith('https://bzjwgvnyfunlwxfzbbbc.supabase.co/') ? value : null,
  friendly: (text, error, id) => feedback.push({ text, error, id }), premium, getPreviewPlan
});

const free = create(false);
await free.openDeck();
let surface = find(roots.get('deck-card-area'), node => node.className === 'deck-swipe-surface');
assert.ok(surface, 'Deck precisa mostrar perfil');
assert.ok(find(roots.get('deck-card-area'), node => node.className === 'deck-profile-panel'), 'Site precisa exibir informações ao lado do cartão');
assert.ok(find(roots.get('deck-card-area'), node => node.textContent === 'Gosto de conversar.'), 'Apresentação deve estar visível');
assert.equal(find(roots.get('deck-card-area'), node => node.textContent === 'Música'), null, 'Free não deve ganhar acesso a detalhes Premium');
assert.equal(find(roots.get('deck-card-area'), node => node.textContent === '🏢 Empresa:'), null, 'Free mantém os campos detalhados ocultos');
assert.equal(find(roots.get('deck-card-area'), node => node.textContent === 'Ver perfil'), null, 'Deck não mostra mais botão Ver perfil');
assert.ok(find(roots.get('deck-card-area'), node => node.textContent.includes('Imagem demonstrativa')), 'Imagem demo não pode ser apresentada como foto inexistente');
surface.fire('pointerdown', { button: 0, pointerId: 1, clientX: 10, clientY: 10 });
surface.fire('pointerup', { pointerId: 1, clientX: 110, clientY: 12 });
assert.equal(likes, 0, 'gesto direita não pode curtir');
surface.fire('pointerdown', { button: 0, pointerId: 1, clientX: 110, clientY: 10 });
surface.fire('pointerup', { pointerId: 1, clientX: 10, clientY: 12 });
await flush();
assert.deepEqual(passed.map(row => row.descartado_id), ['pessoa-a'], 'gesto esquerda deve passar no servidor');
surface = find(roots.get('deck-card-area'), node => node.className === 'deck-swipe-surface');
surface.fire('pointerdown', { button: 0, pointerId: 1, clientX: 10, clientY: 10 });
surface.fire('pointerup', { pointerId: 1, clientX: 110, clientY: 12 });
assert.equal(likes, 0, 'voltar ao perfil anterior não pode gerar curtida');
const like = find(roots.get('deck-card-area'), node => node.textContent === '👍 Curtir');
like.fire('click');
await flush();
assert.equal(likes, 1, 'só o joinha pode chamar a RPC de curtida');
const passButton = find(roots.get('deck-card-area'), node => node.textContent === '✕ Passar');
assert.ok(passButton, 'O site precisa ter um botão Passar explícito');
passButton.fire('click');
await flush();
assert.deepEqual(passed.map(row => row.descartado_id), ['pessoa-a', 'pessoa-b'], 'Passar pelo botão registra o descarte no servidor');
assert.equal(likes, 1, 'Passar pelo botão não deve enviar curtida');

await free.openConnections();
tabButtons[1].fire('click');
find(roots.get('connections-list'), node => node.textContent === 'Ver perfil').fire('click');
assert.ok(roots.get('discovery-dialog').open, 'O visualizador continua disponível em Conexões');
assert.ok(find(roots.get('discovery-details'), node => node.className === 'discovery-layout'), 'Visualizador de Conexões mantém foto e dados');
assert.equal(find(roots.get('discovery-details'), node => node.textContent === 'Empresa Beta'), null, 'Free não revela campos Premium em Conexões');
roots.get('discovery-dialog').close();
tabButtons[0].fire('click');
const countFree = find(roots.get('connections-list'), node => node.textContent.includes('1 pessoa(s)'));
assert.ok(countFree, 'Free vê quantidade de recebidas');
assert.equal(find(roots.get('connections-list'), node => node.textContent === 'Ana'), null, 'Free não vê identidade de recebidas');

isPremium = true;
passed = [];
sent = [{ destinatario_id: 'pessoa-a', status: 'pendente', created_at: new Date().toISOString() }];
const premium = create(true);
await premium.openConnections();
await premium.openDeck();
const premiumSide = find(roots.get('deck-card-area'), node => node.className === 'deck-profile-panel');
for (const field of ['Feminino', 'Amizades', '1,65 m', 'Olinda', 'Designer', 'Empresa Beta', 'Superior completo', 'Não', 'Socialmente', 'Católica', 'Leitura', 'Português', 'Inglês', 'Música teste — Artista teste']) {
  assert.ok(find(premiumSide, node => node.textContent === field), `Painel Premium mostra ${field}`);
}
const photoTwo = find(premiumSide, node => node.attributes['aria-label'] === 'Mostrar foto 2 de 2');
assert.ok(photoTwo, 'Premium mostra galeria no painel lateral');
photoTwo.fire('click');
assert.ok(find(roots.get('deck-card-area'), node => node.className === 'deck-cover').src.includes('bia2.jpg'), 'Clicar miniatura troca a foto grande');
assert.ok(find(roots.get('deck-card-area'), node => node.className === 'deck-cover-backdrop').src.includes('bia2.jpg'), 'O fundo acompanha a foto selecionada');
assert.equal(find(roots.get('deck-card-area'), node => node.textContent === 'Ver perfil'), null, 'Premium também não exibe Ver perfil no Deck');
tabButtons[1].fire('click');
find(roots.get('connections-list'), node => node.textContent === 'Ver perfil').fire('click');
assert.ok(find(roots.get('discovery-details'), node => node.textContent === 'Música'), 'Premium mantém informações no modal de Conexões');
for (const label of ['📍 Cidade natal:', '🏢 Empresa:', '👶 Filhos:', '🚬 Fumante:', '🍷 Bebida:']) {
  assert.ok(find(roots.get('discovery-details'), node => node.textContent === label), `Premium mostra ${label}`);
}
roots.get('discovery-dialog').close();
tabButtons[0].fire('click');
const dismiss = find(roots.get('connections-list'), node => node.textContent === '✕ Dispensar');
assert.ok(dismiss, 'Premium pode dispensar recebidas');
dismiss.fire('click');
await flush();
assert.equal(hidden, true, 'Dispensar chama RPC de ocultação');
assert.ok(feedback.some(item => item.text === 'Curtida retirada da sua lista.'), 'Retirada é confirmada');
passed = [];
sent = [];
hidden = false;
let previewMode = 'premium';
const previewFree = create(false, () => previewMode);
await previewFree.openDeck();
assert.equal(find(roots.get('deck-card-area'), node => node.textContent === '🏢 Empresa:'), null,
  'Prévia visual Premium não revela dados de uma conta efetivamente Free');
find(roots.get('deck-card-area'), node => node.textContent === '👍 Curtir').fire('click');
await flush();
assert.equal(likes, 1, 'Simulação nunca envia curtidas reais');
find(roots.get('deck-card-area'), node => node.textContent === '✕ Passar').fire('click');
await flush();
assert.deepEqual(passed, [], 'Simulação de passagem não grava descarte real');
await previewFree.openConnections();
assert.equal(find(roots.get('connections-list'), node => node.textContent === 'Ana'), null,
  'Recebidas continuam privadas na prévia Premium de conta Free');
previewMode = 'free';
previewFree.refreshPreview();
assert.ok(find(roots.get('connections-list'), node => node.textContent.includes('No plano Free')),
  'Trocar a prévia atualiza a apresentação das recebidas');
const galleryPremium = create(true, () => 'premium');
await galleryPremium.openDeck();
find(roots.get('deck-card-area'), node => node.textContent === '✕ Passar').fire('click');
const gallerySide = find(roots.get('deck-card-area'), node => node.className === 'deck-profile-panel');
assert.ok(find(gallerySide, node => node.textContent === 'Empresa Beta'), 'Detalhes do próximo perfil aparecem na coluna direita');
const secondPhoto = find(gallerySide, node => node.attributes['aria-label'] === 'Mostrar foto 2 de 2');
assert.ok(secondPhoto, 'Premium pode escolher as demais fotos sem abrir modal');
secondPhoto.fire('click');
const cover = find(roots.get('deck-card-area'), node => node.className === 'deck-cover');
assert.ok(cover.src.includes('bia2.jpg'), 'Miniatura altera a foto grande no Deck');

// Curtidas antigas reaparecem, mas nunca podem ser enviadas de novo.
passed = [];
sent = [
  { destinatario_id: 'pessoa-a', status: 'pendente', created_at: new Date(Date.now() - DECK_REFRESH_MS - 60_000).toISOString() },
  { destinatario_id: 'perfil-nao-publico', status: 'pendente', created_at: hoursAgo(48) }
];
const oldLikes = create(false);
await oldLikes.openDeck();
assert.ok(find(roots.get('deck-card-area'), node => node.textContent.startsWith('Bia, ')), 'Pessoas não vistas aparecem primeiro');
find(roots.get('deck-card-area'), node => node.textContent === '✕ Passar').fire('click');
await flush();
assert.ok(find(roots.get('deck-card-area'), node => node.textContent.startsWith('Ana, ')), 'Curtida antiga volta após 24 horas');
const alreadyLiked = find(roots.get('deck-card-area'), node => node.textContent === '✓ Interesse já enviado');
assert.ok(alreadyLiked?.disabled, 'Não pode curtir novamente um perfil já curtido');
const priorLikes = likes;
alreadyLiked.fire('click');
await flush();
assert.equal(likes, priorLikes, 'Mesmo que o clique seja disparado, não envia curtida duplicada');
await oldLikes.openConnections();
tabButtons[1].fire('click');
assert.ok(find(roots.get('connections-list'), node => node.textContent === 'Ana'), 'Curtida antiga continua em Enviadas');
assert.ok(find(roots.get('connections-list'), node => node.className === 'muted-note'), 'Curtida de perfil não público recebe aviso');
assert.equal(find(roots.get('connections-list'), node => node.textContent === 'Perfil indisponível'), null,
  'Perfil indisponível não recebe cartão interativo');
console.log('OK: renovação após 24h, curtidas preservadas, perfis indisponíveis ocultos, gestos, Premium e Free.');
