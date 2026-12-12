let remoteWallpaper=null;
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { initWebApp } from './app.js';

class FakeNode {
  constructor(tag = 'div') {
    this.tag = tag; this.listeners = {}; this.children = []; this.dataset = {};
    this.attributes = {}; this.className = ''; this.style = {}; this.value = '';
    this.hidden = false; this.disabled = false; this.textContent = '';
    this.classList = { toggle: () => {}, add: () => {}, remove: () => {} };
  }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(key, value) { this.attributes[key] = value; }
  addEventListener(type, handler) { this.listeners[type] = handler; }
  fire(type, event = {}) { return this.listeners[type]?.({ preventDefault: () => {}, target: this, ...event }); }
  requestSubmit() { return this.fire('submit'); }
  showModal() { this.open = true; }
  close() { this.open = false; }
  focus() {}
  reset() {}
}

const roots = new Map();
const bodyClasses = new Set();
const bodyStyles = new Map();
const savedPrefs = new Map();
const panels = ['inicio', 'deck', 'conexoes', 'conversas', 'nacional', 'mundial', 'internacionais', 'comunidade', 'responde', 'salas', 'perfil', 'chat', 'cegas', 'direta'].map(panel => {
  const node = new FakeNode(); node.dataset.panel = panel; return node;
});
const nav = panels.map(panel => {
  const node = new FakeNode('button'); node.dataset.view = panel.dataset.panel; return node;
});
const filters = ['todas', 'cidade', 'assunto', 'minhas'].map(value => {
  const node = new FakeNode('button'); node.dataset.roomFilter = value; return node;
});
globalThis.document = {
  hidden: false,
  body: {
    classList: { toggle: (name, active) => active ? bodyClasses.add(name) : bodyClasses.delete(name) },
    style: { setProperty: (name, value) => bodyStyles.set(name, value), removeProperty: name => bodyStyles.delete(name) }
  },
  addEventListener() {},
  createElement: tag => new FakeNode(tag),
  createTextNode: text => { const el = new FakeNode('text'); el.textContent = text; return el; },
  getElementById: id => { if (!roots.has(id)) roots.set(id, new FakeNode()); return roots.get(id); },
  querySelectorAll: selector => selector === '[data-panel]' ? panels
    : selector === '.nav-item' || selector === '[data-view]' ? nav
    : selector === '[data-room-filter]' ? filters : []
};
let allowDelete = true;
const windowHandlers = new Map();
globalThis.window = { scrollTo() {}, alert() {}, confirm: () => allowDelete, addEventListener(type,fn) {windowHandlers.set(type,fn);}, removeEventListener(type,fn){if(windowHandlers.get(type)===fn)windowHandlers.delete(type);}, localStorage: {
  getItem: key => savedPrefs.get(key) ?? null,
  setItem: (key, value) => savedPrefs.set(key, value)
} };
const routeEntries=[];
globalThis.history = { replaceState(_s,_t,url){if(url?.startsWith('#')){location.hash=url;routeEntries[routeEntries.length?routeEntries.length-1:0]=url;}}, pushState(_s,_t,url){location.hash=url;routeEntries.push(url);} };
let reloads = 0;
globalThis.location = { hash: '', reload: () => { reloads++; } };
const brazilianCities = JSON.parse(await readFile(new URL('./cidades_brasil.json', import.meta.url), 'utf8'));
globalThis.fetch = async () => ({ ok: true, json: async () => brazilianCities });

const uid = 'usuario-teste';
let color = '#FF80AB';
let textColor = '#FFFFFF';
let premiumActive = true;
let liveOther=false;
let originalPremium = true;
let testMode = 'real';
let testAuthorized = true;
const planSwitches = [];
const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
const inFourteenMinutes = new Date(Date.now() + 14 * 60 * 1000).toISOString();
const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
const rooms = [
  { id: 'public:assunto_1', nome: 'Leitura', assunto: 'Livros', cidade: '', criador_id: uid, expira_em: inFourteenMinutes, duracao_horas: 24 },
  { id: 'public:cidade_1', nome: 'Pessoal de Campinas', assunto: 'Cidade', cidade: 'Campinas - SP', criador_id: 'outro', expira_em: tomorrow, duracao_horas: 24 },
  { id: 'public:assunto_antiga', nome: 'Sala antiga', assunto: 'Arquivada', cidade: '', criador_id: 'outro', expira_em: yesterday, duracao_horas: 2 }
];
const writes = [];
const sentMessages = [];
const directSent = [];
const deletedMessages = [];
const directMessages = [{ id: 'm-1', remetente_id: 'beatriz-teste', conteudo: 'Olá!', created_at: new Date().toISOString() }];
const timeActions = [];
const publicTimeActions = [];
let blindPublished = null;
let blindChatSent = '';
const blindMessages = [{ id: 'blind-1', minha: true, texto: 'Boa noite!' }];
const api = {
  user: { id: uid, email: 'teste@example.com' },
  authenticated: async (path, opts = {}) => {
    if (path.includes('/usuarios?select=nome')) return [{
      nome: 'Pessoa Teste', data_nascimento: '1980-12-25', cidade_atual: 'Santos - SP',
      cidade_natal: 'Campinas - SP', cor_nome: color, altura: 175,
      genero: 'Feminino', buscando: 'Amizades', profissao: 'Professora', empresa: 'Escola Central',
      filhos: 'Não', fumante: 'Não', bebida: 'Socialmente', religiao: 'Católica',
      instagram: '@pessoateste', musica_atual: 'Música para teste', artista_atual: 'Artista Teste',
      mensagem_dia: 'Gosto de conversar e descobrir histórias.',
      hobbies: ['Música', 'Fotografia'], idiomas: ['Português', 'Inglês'],
      fotos_perfil: ['https://bzjwgvnyfunlwxfzbbbc.supabase.co/storage/v1/object/public/fotos/teste.jpg', null, null, null, null, null]
    }];
    if (path.includes('/rpc/afinzer_fundo_obter')) return remoteWallpaper;
    if (path.includes('/rpc/afinzer_fundo_salvar')) {if(!premiumActive)throw Error('Premium necessário');remoteWallpaper=JSON.parse(opts.body).p_fundo;return remoteWallpaper;}
    if(path.includes('/rpc/afinzer_contagem_salas'))return Object.fromEntries(JSON.parse(opts.body).p_ids.map(id=>[id,1]));
    if (path.includes('/rpc/meu_premium_ativo')) return premiumActive;
    if (path.includes('/rpc/meu_plano_teste')) return {
      autorizado: testAuthorized, modo: testMode, premium_real: originalPremium,
      premium_efetivo: premiumActive
    };
    if (path.includes('/rpc/definir_plano_teste')) {
      if (!testAuthorized) throw new Error('Não autorizado');
      testMode = JSON.parse(opts.body).p_modo;
      planSwitches.push(testMode);
      premiumActive = testMode === 'real' ? originalPremium : testMode === 'premium';
      return { autorizado: true, modo: testMode, premium_real: originalPremium, premium_efetivo: premiumActive };
    }
    if (path.includes('/rpc/minha_caixa_entrada')) return { premium: premiumActive, total_nao_lidas: 1,
      conversas: [{ id: 'beatriz-teste', nome: 'Beatriz Almeida', ultima_mensagem: 'Olá!', nao_lidas: 1 }] };
    if (path.includes('/rpc/minhas_mensagens_diretas')) {
      if (!premiumActive) throw new Error('Exige Premium');
      return [...directMessages];
    }
    if (path.includes('/rpc/enviar_mensagem_direta')) {
      if (!premiumActive) throw new Error('Exige Premium');
      const payload = JSON.parse(opts.body);
      directSent.push(payload);
      const message = { id: `m-${directMessages.length + 1}`, remetente_id: uid, conteudo: payload.p_conteudo, created_at: new Date().toISOString() };
      directMessages.push(message);
      return message.id;
    }
    if (path.includes('/rpc/apagar_minha_mensagem_direta')) {
      const id = JSON.parse(opts.body).p_mensagem_id;
      const message = directMessages.find(value => value.id === id && value.remetente_id === uid);
      if (!message) return false;
      directMessages.splice(directMessages.indexOf(message), 1);
      deletedMessages.push(['direct', id]); return true;
    }
    if (path.includes('/rpc/encerrar_minha_sala')) {
      const id = JSON.parse(opts.body).p_sala_id;
      const room = rooms.find(value => value.id === id && value.criador_id === uid);
      if (!room) return false;
      room.expira_em = new Date(Date.now() - 1000).toISOString();
      deletedMessages.push(['room', id]); return true;
    }
    if (path.includes('/rpc/cegas_deck_status')) return { situacao: 'novo' };
    if (path.includes('/rpc/cegas_deck_publicar')) { blindPublished = JSON.parse(opts.body).p_respostas; return { situacao: 'publicado' }; }
    if (path.includes('/rpc/cegas_deck_proximo')) return { situacao: 'perfil', perfil_id: 'outra-pessoa', respostas: [
      { pergunta: 'Uma conversa?', resposta: 'Sobre livros' },
      { pergunta: 'Um lugar?', resposta: 'Na praia' },
      { pergunta: 'Uma música?', resposta: 'Clássica' }
    ] };
    if (path.includes('/rpc/cegas_deck_convidar')) return { situacao: 'conectado', conversa_id: 'conversa-teste' };
    if (path.includes('/rpc/cegas_estado')) return { ativa: true, revelado: false, eu_solicitei: false, respostas_parceiro: ['Ler', 'Praia', 'Música'] };
    if (path.includes('/rpc/cegas_listar_mensagens')) return [...blindMessages];
    if (path.includes('/rpc/cegas_apagar_minha_mensagem')) {
      const id = JSON.parse(opts.body).p_mensagem;
      const message = blindMessages.find(value => value.id === id && value.minha);
      if (!message) return false;
      blindMessages.splice(blindMessages.indexOf(message), 1);
      deletedMessages.push(['blind', id]); return true;
    }
    if (path.includes('/rpc/cegas_enviar')) { blindChatSent = JSON.parse(opts.body).p_conteudo; return true; }
    if (path.includes('/rpc/afinzer_denunciar_mensagem')) {
      const args = JSON.parse(opts.body);
      assert.deepEqual(args, { p_mensagem_id: 'mensagem-outro', p_motivo: 'Palavrão / ofensa', p_detalhes: '' });
      return { enviada: true, duplicada: false };
    }
    if (path.includes('/rpc/afinzer_presenca_sala')) {
      const args = JSON.parse(opts.body);
      assert.equal(typeof args.p_visita, 'string');
      assert.ok(['ping','sair'].includes(args.p_acao));
      return args.p_acao === 'sair' ? [] : [{ id: uid, nome: 'Pessoa Teste', cor_nome: '#FF80AB', estado: 'Online' }, ...(liveOther?[{id:'outra-pessoa',nome:'Outro',estado:'Online'}]:[])];
    }
    if (path.includes('/rpc/tempo_chat_global')) { publicTimeActions.push(JSON.parse(opts.body)); return {permitido:true,premium:premiumActive,segundos_restantes:premiumActive?86400:1800}; }
    if (path.includes('/rpc/tempo_assunto_compartilhado')) {
      timeActions.push(JSON.parse(opts.body));
      return { permitido: true, premium: false, segundos_restantes: 1800 };
    }
    if (path.includes('/mensagens?') && opts.method === 'DELETE') {
      const id = path.match(/id=eq\.([^&]+)/)?.[1];
      if (id !== 'mensagem-exemplo') return [];
      deletedMessages.push(['room-message', id]); return [{ id }];
    }
    if (path.includes('/mensagens?select=')) return deletedMessages.some(value => value[0] === 'room-message') ? [] : [{
      id: 'mensagem-exemplo', id_remetente: uid, nome_remetente: 'Pessoa Teste',
      conteudo: 'Mensagem de exemplo no chat', created_at: new Date(2026, 10, 25, 23, 7).toISOString()
    }, { id: 'mensagem-outro', id_remetente: 'outra-pessoa', nome_remetente: 'Outro', conteudo: 'Mensagem de outra pessoa', created_at: new Date(2026, 10, 25, 23, 6).toISOString() }];
    if (path === '/rest/v1/mensagens' && opts.method === 'POST') {
      sentMessages.push(JSON.parse(opts.body));
      return [];
    }
  if (path.includes('/salas?')) {
    const params = new URLSearchParams(path.split('?')[1]);
    const category = params.get('id');
    const myId = params.get('criador_id')?.replace(/^eq\./, '');
    const search = params.get('or')?.match(/nome\.ilike\.\*([^*]+)\*/)?.[1]?.toLocaleLowerCase('pt-BR');
    return rooms.filter(room => (!room.expira_em || new Date(room.expira_em).getTime() > Date.now())
      && (!category || (category === 'neq.Global' ? room.id !== 'Global' : room.id.startsWith(category.includes('assunto') ? 'public:assunto_' : 'public:cidade_')))
      && (params.get('cidade') !== 'not.like.INT:*' || !room.cidade.startsWith('INT:'))
      && (!myId || room.criador_id === myId)
      && (!search || [room.nome, room.assunto, room.cidade].some(value => value.toLocaleLowerCase('pt-BR').includes(search))))
      .slice(Number(params.get('offset') || 0), Number(params.get('offset') || 0) + Number(params.get('limit') || 100));
  }
    if (path.includes('/rpc/criar_sala_premium_com_duracao')) {
      if (!premiumActive) throw new Error('Premium obrigatório');
      const params = JSON.parse(opts.body);
      const row = {
        id: `public:${params.p_tipo}_${crypto.randomUUID()}`,
        nome: params.p_nome,
        assunto: params.p_tipo === 'cidade' ? 'Cidade' : params.p_assunto,
        cidade: params.p_tipo === 'cidade' ? params.p_cidade : '',
        criador_id: uid,
        duracao_horas: params.p_duracao_horas,
        expira_em: new Date(Date.now() + params.p_duracao_horas * 60 * 60 * 1000).toISOString()
      };
      rooms.push(row); writes.push({ ...row, params }); return row;
    }
    if (path.includes('/usuarios?select=id,cor_nome') && opts.method === 'PATCH') {
      color = JSON.parse(opts.body).cor_nome;
      writes.push({ cor_nome: color });
      return [{ id: uid, cor_nome: color }];
    }
    if (path.startsWith('/rest/v1/cores_texto_chat?')) {
      if (opts.method === 'POST') {
        if (!premiumActive) throw new Error('Premium obrigatório');
        textColor = JSON.parse(opts.body).cor_texto;
        return [{ usuario_id: uid, cor_texto: textColor }];
      }
      return [{ usuario_id: uid, cor_texto: textColor }, { usuario_id: 'beatriz-teste', cor_texto: '#00D9FF' }];
    }
    if (path.includes('/rpc/moderacao_minha_restricao')) return { restrita: false };
    if (path.includes('/perfis_app?')&&path.includes('id=eq.outra-pessoa')) return [{id:'outra-pessoa',nome:'Outro',mensagem_dia:'Olá'}];
    if (path.includes('/perfis_app?')) return [{ id: 'beatriz-teste', nome: 'Beatriz Almeida', cidade_atual: 'São Paulo - SP', idade_publica: 34,
      mensagem_dia: 'Gosto de conversar sobre ciência.', cor_nome: color, hobbies: ['Ciência'] }];
    return [];
  }
};
const $ = id => document.getElementById(id);
const find = (node, predicate) => {
  if (predicate(node)) return node;
  for (const child of node.children) { const result = find(child, predicate); if (result) return result; }
  return null;
};
const flush = () => new Promise(resolve => setTimeout(resolve, 10));

await initWebApp(api);
await flush();
const premiumTalk = find($('deck-card-area'), node => node.tag === 'button' && node.textContent === '💬 Conversar');
assert.ok(premiumTalk, 'Premium mostra botão para conversar com Beatriz no Deck');
premiumTalk.fire('click');
await flush();
assert.equal(panels.find(panel => panel.dataset.panel === 'direta').hidden, false, 'Botão abre conversa privada no site');
assert.match($('direct-title').textContent, /Beatriz Almeida/, 'Destino é a pessoa selecionada no Deck');
assert.ok(find($('direct-messages'), node => node.textContent === 'Olá!'), 'Conversa carrega histórico do Supabase');
assert.equal(find($('direct-messages'), node => node.textContent === 'Olá!').style.color, '#00D9FF', 'Chat privado aplica a cor da mensagem da outra pessoa');
assert.equal(find($('direct-messages'), node => node.textContent === 'Beatriz Almeida').style.color, '#FF80AB', 'Chat privado aplica a cor do nome da outra pessoa');
const directHeader = find($('direct-messages'), node => node.className === 'message-heading');
assert.ok(directHeader?.children.some(node => node.tag === 'time' && /\d{2}\/\d{2}\/\d{4} · \d{2}:\d{2}/.test(node.textContent)), 'Conversa privada exibe nome e data/hora na mesma linha');
assert.equal(directSent.length, 0, 'Abrir conversa não envia nenhuma mensagem automaticamente');
assert.ok($('direct-emoji-picker').children.length >= 30, 'Chat privado oferece emojis acessíveis');
$('direct-emoji').fire('click');
assert.equal($('direct-emoji-picker').hidden, false, 'Clique abre painel de emojis');
find($('direct-emoji-picker'), node => node.textContent === '😊').fire('click');
assert.equal($('direct-input').value, '😊', 'Emoji entra no campo sem enviar sozinho');
$('direct-input').value = '';
$('direct-input').value = 'Oi Beatriz!';
$('direct-input').fire('keydown', { key: 'Enter' });
await flush();
assert.equal(directSent.at(-1)?.p_destinatario_id, 'beatriz-teste', 'Mensagem vai para o ID correto da pessoa');
assert.equal(directSent.at(-1)?.p_conteudo, 'Oi Beatriz!', 'Enter envia conversa privada usando RPC do Android');
assert.equal($('direct-input').value, '', 'Campo é limpo depois do envio confirmado');
$('direct-text-color').fire('click');
assert.match($('name-color-title').textContent, /cor do texto/, 'Cor do texto também pode ser escolhida no chat privado');
const pinkText = find($('name-color-options'), node => node.className === 'name-color-option'
  && node.children.some(child => child.textContent === 'Rosa'));
pinkText.fire('click');
await flush();
assert.equal(textColor, '#FF80AB', 'Cor do texto persiste no mesmo Supabase');
assert.equal($('name-color-demo').style.color, '#FF80AB', 'Prévia mostra a cor escolhida');
assert.equal(find($('direct-messages'), node => node.textContent === 'Oi Beatriz!').style.color, '#FF80AB', 'Mensagem enviada é exibida na cor escolhida');
const ownPrivateDelete = find($('direct-messages'), node => node.tag === 'button' && /Apagar/.test(node.textContent));
assert.ok(ownPrivateDelete, 'Chat privado mostra botão de apagar somente na mensagem enviada');
allowDelete = false;
await ownPrivateDelete.fire('click'); await flush();
assert.equal(deletedMessages.length, 0, 'Cancelamento preserva mensagem privada');
allowDelete = true;
await ownPrivateDelete.fire('click'); await flush();
assert.deepEqual(deletedMessages.at(-1), ['direct', 'm-2'], 'RPC exclui apenas mensagem privada do remetente');
assert.equal(find($('direct-messages'), node => node.textContent === 'Oi Beatriz!'), null, 'Mensagem privada apagada some do histórico');
$('direct-back').fire('click');
assert.equal(panels.find(panel => panel.dataset.panel === 'deck').hidden, false, 'Voltar retorna ao Deck');
nav.find(node => node.dataset.view === 'comunidade').fire('click');
await flush();
assert.equal(panels.find(panel => panel.dataset.panel === 'comunidade').hidden, false, 'Comunidade é acessível pela navegação principal');
assert.equal($('community-posts-panel').hidden, false, 'Feed de publicações é a tela inicial da Comunidade');
nav.find(node => node.dataset.view === 'responde').fire('click');
await flush();
assert.equal(panels.find(panel => panel.dataset.panel === 'responde').hidden, false, 'Afinzer Responde tem sua própria área de perguntas');
assert.equal(panels.find(panel => panel.dataset.panel === 'comunidade').hidden, true, 'Publicações ficam separadas das perguntas');
nav.find(node => node.dataset.view === 'conversas').fire('click');
await flush();
assert.ok(find($('direct-inbox-list'), node => node.textContent === 'Beatriz Almeida'), 'Caixa de entrada exibe contatos privados');
nav.find(node => node.dataset.view === 'mundial').fire('click');
assert.equal(panels.find(panel => panel.dataset.panel === 'mundial').hidden, false, 'Chat Mundial possui área independente');
assert.equal(panels.find(panel => panel.dataset.panel === 'conversas').hidden, true, 'Privadas ficam separadas');
nav.find(node => node.dataset.view === 'deck').fire('click');
assert.equal($('plan-pill').textContent, '👑 Premium', 'A assinatura real é apresentada inicialmente');
assert.equal($('real-plan-pill').textContent, '👑 Premium original', 'A assinatura original é preservada');
assert.equal($('test-plan-control').hidden, false, 'Somente uma conta autorizada pode alternar planos de teste');
assert.match($('profile-music').textContent, /preparação/, 'Spotify ainda desativado');
assert.ok(find($('profile-facts'), node => node.textContent === '🏢 Empresa:'), 'Premium mostra todos os dados, incluindo empresa');
assert.ok(find($('profile-facts'), node => node.textContent === '🚬 Fumante:'), 'Premium mostra tabagismo');

nav.find(node => node.dataset.view === 'salas').fire('click');
await flush();
assert.equal($('rooms-count').textContent, '2 sala(s) nesta página');
assert.ok(find($('rooms-list'), node => node.className === 'room-expires' && /Encerra em/.test(node.textContent)), 'Exibe o prazo de encerramento na lista');
assert.ok(find($('rooms-list'), node => node.className === 'room-countdown' && /Tempo restante: 00:1[0-4]:/.test(node.textContent)), 'Lista mostra cronômetro em tempo real');
assert.equal(Boolean(find($('rooms-list'), node => node.textContent === 'Sala antiga')), false, 'Salas vencidas não aparecem na lista');
assert.equal($('rooms-create').disabled, false, 'Premium tem permissão real para criar sala');
assert.equal($('conversas-blind').disabled, false, 'Premium pode entrar na conversa às cegas');
for (const card of $('rooms-list').children) {
  assert.ok(find(card, child => child.textContent === '👑 Ilimitado'), 'Todas as salas exibem regra Premium real');
  assert.ok(find(card, child => child.tag === 'button' && child.textContent === 'Entrar na sala'), 'Premium entra nas salas');
}
const ownerRoom = $('rooms-list').children.find(node => find(node, child => child.textContent === 'Leitura'));
const otherRoom = $('rooms-list').children.find(node => find(node, child => child.textContent === 'Pessoal de Campinas'));
assert.ok(find(ownerRoom, node => node.tag === 'button' && /Encerrar minha sala/.test(node.textContent)), 'Proprietário pode encerrar a própria sala');
assert.equal(find(otherRoom, node => node.tag === 'button' && /Encerrar minha sala/.test(node.textContent)), null, 'Não aparece encerrar em sala de outro usuário');
filters.find(node => node.dataset.roomFilter === 'cidade').fire('click');
await flush();
assert.equal($('rooms-count').textContent, '1 sala(s) nesta página', 'Filtro Cidade reduz a lista');
filters.find(node => node.dataset.roomFilter === 'todas').fire('click');
$('rooms-search').fire('input', { target: { value: 'campinas' } });
assert.equal($('rooms-count').textContent, '1 sala(s) nesta página', 'Busca por cidade funciona');
$('rooms-search').fire('input', { target: { value: '' } });

assert.equal($('rooms-create').disabled, false, 'Premium real pode criar salas');
$('rooms-create').fire('click');
assert.equal($('create-room-dialog').open, true, 'Conta Premium pode abrir formulário de criação');
$('create-room-type').value = 'assunto';
$('create-room-name').value = 'Conversa legal';
$('create-room-detail').value = 'Cinema';
$('create-room-duration').value = '168';
$('create-room-form').fire('submit');
assert.match($('create-room-feedback').textContent, /duração válida/, 'Sete dias não é mais uma duração permitida');
assert.equal(writes.length, 0, 'Duração rejeitada não gera sala no banco');
$('create-room-duration').value = '3';
$('create-room-form').fire('submit');
await flush();
assert.equal(writes[0].nome, 'Conversa legal', 'Nova sala grava no mesmo banco');
assert.equal(writes[0].duracao_horas, 3, 'Servidor respeita a duração selecionada');
assert.deepEqual(writes[0].params, {
  p_nome: 'Conversa legal', p_tipo: 'assunto', p_cidade: '', p_assunto: 'Cinema', p_duracao_horas: 3
}, 'Criação usa somente os cinco parâmetros permitidos pela RPC segura');
assert.ok(new Date(writes[0].expira_em).getTime() > Date.now(), 'Servidor registra data futura para encerrar a sala');
assert.match(writes[0].id, /^public:assunto_[0-9a-f-]{36}$/, 'ID de sala segue o padrão Android');

filters.find(node => node.dataset.roomFilter === 'cidade').fire('click');
await flush();
$('rooms-create').fire('click');
await flush();
assert.equal($('create-room-type').value, 'cidade', 'Criar na aba Cidade já seleciona sala por cidade');
assert.equal($('create-room-city-fields').hidden, false, 'Campo UF/cidade aparece ao escolher sala por cidade');
assert.equal($('create-room-detail').readOnly, true, 'Cidade não aceita texto livre enquanto a lista está disponível');
assert.equal($('create-room-city-state').children.length, 28, 'Lista contém todas as 27 UFs');
$('create-room-city-state').value = 'SP';
$('create-room-city-state').fire('change');
$('create-room-city-search').value = 'soroca';
$('create-room-city-search').fire('input');
assert.ok($('create-room-city-results').children.some(option => option.value === 'Sorocaba'), 'Busca filtra cidades do estado');
$('create-room-city-results').value = 'Sorocaba';
$('create-room-city-results').fire('change');
$('create-room-name').value = 'Amizades em Sorocaba';
assert.equal($('create-room-detail').value, 'Sorocaba - SP', 'Cidade escolhida preenche campo enviado ao servidor');
$('create-room-duration').value = '24';
$('create-room-form').fire('submit');
await flush();
assert.deepEqual(writes[1].params, {
  p_nome: 'Amizades em Sorocaba', p_tipo: 'cidade', p_cidade: 'Sorocaba - SP', p_assunto: '', p_duracao_horas: 24
}, 'Criação de sala por cidade chama a mesma RPC com a cidade correta');
assert.match(writes[1].id, /^public:cidade_[0-9a-f-]{36}$/, 'Servidor cria identificador válido de sala por cidade');
assert.ok(find($('rooms-list'), node => node.textContent === 'Amizades em Sorocaba'), 'Sala recém-criada aparece na lista');
assert.ok(find($('rooms-list'), node => node.textContent === 'Conversa legal'), 'Após criação, volta para Todas e mantém outros tipos visíveis');
assert.match($('rooms-feedback').textContent, /Sala por cidade criada com sucesso/, 'Confirmação permanece após recarregar lista');

$('conversas-blind').fire('click');
await flush();
assert.equal(panels.find(panel => panel.dataset.panel === 'cegas').hidden, false, 'Premium abre Conversa às Cegas');
for (let i = 0; i < 3; i++) {
  $('blind-answer').value = `Minha resposta número ${i + 1}`;
  await $('blind-continue').fire('click');
  await flush();
}
assert.equal(blindPublished?.length, 3, 'Publica as três respostas nas mesmas RPCs do app Android');
assert.equal($('blind-deck').hidden, false, 'Abre o deck anônimo após publicar');
await $('blind-invite').fire('click');
await flush();
assert.equal($('blind-chat').hidden, false, 'Convite aceito abre chat anônimo');
$('blind-chat-input').value = 'Boa noite!';
await $('blind-chat-form').fire('submit');
await flush();
assert.equal(blindChatSent, 'Boa noite!', 'Chat anônimo envia por cegas_enviar');
const ownBlindDelete = find($('blind-messages'), node => node.tag === 'button' && /Apagar minha mensagem/.test(node.textContent));
assert.ok(ownBlindDelete, 'Conversa às Cegas permite apagar uma mensagem própria');
await ownBlindDelete.fire('click'); await flush();
assert.deepEqual(deletedMessages.at(-1), ['blind', 'blind-1']);
assert.equal(find($('blind-messages'), node => node.textContent === 'Boa noite!'), null, 'Mensagem anônima apagada desaparece para os dois');
assert.ok($('blind-emoji-picker').children.length >= 30, 'Conversa às Cegas também tem paleta de emojis');
$('blind-emoji').fire('click');
find($('blind-emoji-picker'), node => node.textContent === '🤝').fire('click');
assert.equal($('blind-chat-input').value, '🤝', 'Emoji é inserido na conversa anônima');
nav.find(node => node.dataset.view === 'salas').fire('click');

$('chat-name-color').fire('click');
assert.equal($('name-color-dialog').open, true, 'Premium abre seletor de cores');
assert.ok($('name-color-options').children.length >= 18, 'Premium oferece paleta ampliada de cores');
const cyan = find($('name-color-options'), node => node.className === 'name-color-option'
  && node.children.some(child => child.textContent === 'Ciano'));
assert.ok(cyan, 'Deve existir a mesma paleta de cores do Android');
cyan.fire('click');
await flush();
assert.equal(color, '#00D9FF', 'Cor escolhida atualiza usuarios.cor_nome');
assert.equal($('name-color-feedback').textContent.startsWith('Cor salva!'), true);
assert.equal($('wallpaper-profile-open').hidden, false, 'Premium pode personalizar o fundo do site pelo próprio perfil');
$('wallpaper-profile-open').fire('click');
assert.equal($('wallpaper-dialog').open, true, 'Premium abre seletor de fundo');
const aurora = find($('wallpaper-options'), node => node.className === 'wallpaper-option'
  && node.children.some(child => child.textContent === 'Aurora'));
assert.ok(aurora, 'Há fundos de tela predefinidos para Premium');
aurora.fire('click');
assert.equal(bodyClasses.has('premium-wallpaper-active'), true, 'Fundo premium aparece no site');
assert.equal(JSON.parse(savedPrefs.get(`afinzer-wallpaper-v1:${uid}`)).id, 'aurora', 'Fundo persiste por conta no navegador');
await flush();
assert.equal(remoteWallpaper,'aurora','Tema sincronizado na conta');

assert.equal($('preview-plan-note').hidden, true, 'Plano original não exibe aviso de teste');
$('preview-plan').fire('change', { target: { value: 'free' } });
await flush();
assert.equal(planSwitches.at(-1), 'free', 'Selecionar Free chama RPC de troca efetiva');
assert.equal(reloads, 1, 'Após trocar o plano, a área interna recarrega para aplicar permissões');
await initWebApp(api);
// Reload preserves the current hash. Explicitly open Deck before checking its Free controls.
nav.find(node=>node.dataset.view==='deck').fire('click');
await flush();
assert.equal(find($('deck-card-area'), node => node.tag === 'button' && node.textContent === '💬 Conversar'), null, 'Free não exibe chamada direta Premium');
nav.find(node => node.dataset.view === 'conversas').fire('click');
await flush();
assert.equal($('direct-inbox-list').children.length, 0, 'Caixa privada não expõe conversas para Free');
assert.match($('direct-inbox-feedback').textContent, /exclusivas do Premium/, 'Free recebe explicação correta');
assert.equal($('plan-pill').textContent, '♡ Free · TESTE', 'O modo Free é aplicado realmente');
assert.equal($('real-plan-pill').textContent, '👑 Premium original', 'Premium original não é apagado');
assert.equal($('preview-plan-note').hidden, false, 'Mostra aviso de teste ativo');
assert.match($('home-plan-info').textContent, /30 minutos grátis/, 'Free mostra saldo de 30 minutos');
assert.match($('profile-music').textContent, /preparação/, 'Free tem a mesma disponibilidade de Spotify');
assert.equal($('rooms-create').disabled, true, 'Modo Free bloqueia criação de salas');
assert.equal($('conversas-blind').disabled, true, 'Modo Free bloqueia Conversa às Cegas');
$('chat-text-color').fire('click');
assert.match($('chat-feedback').textContent, /recurso Premium/, 'Free não altera a cor de texto Premium');
assert.equal($('wallpaper-profile-open').hidden, true, 'Modo Free não oferece personalização Premium');
assert.equal(bodyClasses.has('premium-wallpaper-active'), false, 'Modo Free não aplica fundo Premium já salvo');
nav.find(node => node.dataset.view === 'perfil').fire('click');
assert.equal(panels.find(panel => panel.dataset.panel === 'perfil').hidden, false, 'A aba Perfil abre para Free');
assert.equal($('profile-gallery').children.length, 6, 'Galeria do próprio usuário mantém os seis espaços, mesmo Free');
assert.equal($('profile-gallery').children[0].children[0].tag, 'img', 'Foto do proprietário é exibida');
assert.ok(find($('profile-hobbies'), node => node.textContent === 'Música'), 'Hobbies do dono aparecem em Free');
assert.ok(find($('profile-languages'), node => node.textContent === 'Inglês'), 'Idiomas do dono aparecem em Free');
assert.ok(find($('profile-facts'), node => node.textContent === '1,75 m'), 'Altura em metros com vírgula');
assert.equal($('profile-presentation').textContent, 'Gosto de conversar e descobrir histórias.');
assert.equal(find($('profile-facts'), node => node.textContent === '💼 Profissão:'), null, 'Free usa o resumo de dados do aplicativo');
assert.ok(find($('profile-facts'), node => node.textContent === '✨ Religião:'), 'Free mostra religião no resumo');
assert.equal(find($('profile-facts'), node => node.textContent === '@pessoateste'), null, 'Instagram não é exibido na apresentação');
nav.find(node => node.dataset.view === 'salas').fire('click');
await flush();
const subjectRoom = $('rooms-list').children.find(node => find(node, child => child.textContent === 'Leitura'));
const cityRoom = $('rooms-list').children.find(node => find(node, child => child.textContent === 'Pessoal de Campinas'));
assert.ok(find(subjectRoom, node => node.tag === 'button' && node.textContent === 'Entrar na sala'), 'Free teste entra em sala por assunto com saldo compartilhado');
assert.equal(Boolean(find(cityRoom, node => node.tag === 'button' && node.textContent === 'Entrar na sala')), false, 'Free teste bloqueia sala por cidade');
assert.match($('rooms-plan-note').textContent, /compartilhados/, 'Free teste explica saldo compartilhado');
find(subjectRoom, node => node.tag === 'button' && node.textContent === 'Entrar na sala').fire('click');
await flush();
assert.equal($('chat-input').disabled, false, 'O campo de texto está liberado após entrar na sala');
const globalHeader = find($('chat-messages'), node => node.className === 'message-heading');
assert.ok(globalHeader?.children.some(node => node.tag === 'time' && node.textContent.includes('25/11/2026')), 'Chat Global e salas exibem data completa de cada mensagem');
const otherName=find($('chat-messages'),node=>node.tag==='button'&&node.textContent==='Outro');
assert.ok(otherName,'Nome clicável');
otherName.fire('click'); await flush();
assert.match($('chat-feedback').textContent,/não está visível/);
liveOther=true;
otherName.fire('click'); await flush();
assert.equal($('chat-person-preview').hidden,false);
assert.ok(find($('chat-person-content'),node=>node.textContent==='Outro'));
const fullProfile=find($('chat-person-content'),node=>node.textContent==='Mostrar perfil completo');
assert.ok(fullProfile);fullProfile.fire('click');await flush();
assert.equal($('discovery-dialog').open,true);
const privateAction=find($('discovery-details'),node=>node.textContent==='💬 Chamar para conversa privada');
assert.ok(privateAction?.disabled,'Free não pode iniciar conversa privada');
$('discovery-close').fire('click');
liveOther=false;
$('chat-person-clear').fire('click');assert.equal($('chat-person-preview').hidden,true);
assert.ok($('chat-rooms-preview').children.every(n=>n.className==='chat-room-tile'));
const otherActions = find($('chat-messages'), node => node.className === 'chat-message-actions-button');
assert.ok(otherActions, 'Mensagem alheia oferece opções de segurança');
otherActions.fire('click');
assert.equal($('chat-message-actions').open, true);
$('chat-report-open').fire('click');
$('chat-report-reason').value = 'Palavrão / ofensa';
await $('chat-report-form').fire('submit'); await flush();
assert.match($('chat-safety-feedback').textContent, /Denúncia enviada/);
$('chat-hide-message').fire('click'); await flush();
assert.equal(find($('chat-messages'), node => node.textContent === 'Mensagem de outra pessoa'), null, 'Ocultar afeta somente visualização local');
const ownChatDelete = find($('chat-messages'), node => node.tag === 'button' && /Apagar/.test(node.textContent));
assert.ok(ownChatDelete, 'Mensagem própria em sala tem opção de exclusão');
await ownChatDelete.fire('click'); await flush();
assert.deepEqual(deletedMessages.at(-1), ['room-message', 'mensagem-exemplo']);
assert.equal(find($('chat-messages'), node => node.textContent === 'Mensagem de exemplo no chat'), null, 'Mensagem pública excluída desaparece');
assert.equal($('chat-room-countdown').hidden, false, 'Temporizador aparece durante a conversa');
assert.match($('chat-room-countdown').textContent, /Sala encerra em 00:1[0-4]:/, 'Contagem mostra horas, minutos e segundos');
assert.match($('chat-expiration-warning').textContent, /15 minutos/, 'Aviso aparece nos últimos quinze minutos');
const beforeSend = sentMessages.length;
$('chat-font').fire('change', { target: { value: 'classica' } });
$('chat-font-size').fire('change', { target: { value: '20' } });
$('chat-bold').fire('click');
$('chat-italic').fire('click');
assert.match($('chat-style-preview').style.fontFamily, /Georgia/, 'Prévia usa fonte escolhida');
assert.equal($('chat-style-preview').style.fontSize, '14px', 'Free mantém tamanho padrão mesmo ao tentar 20px');
$('chat-font').fire('change', { target: { value: 'script' } });
assert.equal($('chat-font').value, 'padrao', 'Free não usa fonte artística');
$('chat-font').fire('change', { target: { value: 'classica' } });
$('chat-input').value = 'Primeira linha\nSegunda linha';
$('chat-input').fire('keydown', { key: 'Enter', shiftKey: true });
assert.equal(sentMessages.length, beforeSend, 'Shift+Enter não envia mensagem');
$('chat-input').fire('keydown', { key: 'Enter', isComposing: true });
assert.equal(sentMessages.length, beforeSend, 'Enter durante composição do teclado não envia');
$('chat-input').fire('keydown', { key: 'Enter' });
await flush();
assert.equal(sentMessages.length, beforeSend + 1, 'Enter envia mensagem sem clicar no botão');
assert.equal(sentMessages.at(-1).conteudo, 'Primeira linha\nSegunda linha', 'Mensagem com múltiplas linhas é preservada');
assert.deepEqual({ fonte_chat: sentMessages.at(-1).fonte_chat, tamanho_chat: sentMessages.at(-1).tamanho_chat,
  negrito_chat: sentMessages.at(-1).negrito_chat, italico_chat: sentMessages.at(-1).italico_chat },
{ fonte_chat: 'classica', tamanho_chat: 14, negrito_chat: true, italico_chat: true },
'A fonte e o estilo são enviados junto da mensagem para todos verem');
$('chat-format-reset').fire('click');
assert.equal($('chat-font').value, 'padrao', 'É possível restaurar a fonte padrão');
assert.equal($('chat-input').value, '', 'Campo é limpo após confirmação de envio');
$('chat-emoji').fire('click');
find($('chat-emoji-picker'), node => node.textContent === '❤️').fire('click');
assert.equal($('chat-input').value, '❤️', 'Emoji funciona em sala Free sem enviar automaticamente');
$('chat-input').value = '';
assert.equal(timeActions[0]?.p_acao, 'entrar', 'A entrada Free chama RPC de tempo compartilhado');
assert.equal(timeActions[0]?.p_sala_id, 'public:assunto_1');
assert.match($('chat-time').textContent, /Free TESTE/, 'Chat usa permissão Free efetiva do teste');
assert.equal($('chat-roster-count').textContent, '1');
const rosterName = find($('chat-roster-list'), node => node.className === 'roster-name');
assert.equal(rosterName.textContent, 'Pessoa Teste (você)');
assert.equal(rosterName.style.color, '#FF80AB');

const realNow = Date.now;
Date.now = () => new Date(inFourteenMinutes).getTime() + 1000;
const messagesBeforeExpiry = sentMessages.length;
$('chat-input').value = 'Mensagem após vencimento';
await $('chat-form').fire('submit');
await flush();
assert.equal(sentMessages.length, messagesBeforeExpiry, 'Não permite enviar mensagem depois da validade da sala');
assert.equal($('chat-input').disabled, true, 'Sala encerrada desativa envio');
assert.match($('chat-feedback').textContent, /encerrada no horário previsto/, 'Pessoa recebe explicação quando sala termina');
assert.match($('chat-back').textContent, /Voltar às salas/, 'Navegação permanece disponível após vencimento');
Date.now = realNow;
nav.find(node => node.dataset.view === 'perfil').fire('click');
await flush();
assert.equal(timeActions.at(-1)?.p_acao, 'sair', 'Sair da sala encerra o uso compartilhado');
$('preview-plan').fire('change', { target: { value: 'premium' } });
await flush();
assert.equal(planSwitches.at(-1), 'premium', 'Selecionar Premium também chama troca efetiva');
assert.equal(reloads, 2);
await initWebApp(api);
assert.equal($('plan-pill').textContent, '👑 Premium · TESTE');
assert.equal($('rooms-create').disabled, false, 'Premium teste libera criação');
$('chat-font').fire('change', { target: { value: 'script' } });
$('chat-font-size').fire('change', { target: { value: '20' } });
$('chat-input').value = 'Cafe';
$('chat-input').fire('input');
assert.match($('chat-style-preview').textContent, /𝒞𝒶𝒻ℯ/, 'Premium usa cursiva artística');
assert.equal($('chat-style-preview').style.fontSize, '20px', 'Premium pode usar 20px');
$('chat-font-size').fire('change', { target: { value: '22' } });
assert.equal($('chat-style-preview').style.fontSize, '20px', 'Tamanho antigo de 22px é limitado a 20px');
$('chat-format-reset').fire('click');
$('chat-input').value = '';
assert.equal($('wallpaper-profile-open').hidden, false, 'Premium teste libera fundo personalizado');
assert.equal(bodyClasses.has('premium-wallpaper-active'), true, 'Fundo salvo retorna ao alternar para Premium');
assert.equal($('conversas-blind').disabled, false, 'Premium teste libera Conversa às Cegas');
assert.match($('profile-music').textContent, /preparação/, 'Plano teste não ativa Spotify');
nav.find(node => node.dataset.view === 'salas').fire('click');
await flush();
for (const card of $('rooms-list').children) {
  assert.ok(find(card, child => child.textContent === '👑 Ilimitado'), 'Premium teste libera todas as salas');
}
$('preview-return-real').fire('click');
await flush();
assert.equal(planSwitches.at(-1), 'real', 'Botão restaura plano original pela RPC');
assert.equal(reloads, 3);
await initWebApp(api);
assert.equal($('preview-plan').value, 'real', 'Modo original selecionado');
assert.equal($('rooms-create').disabled, false, 'Premium original continua intacto');
for (let i = 0; i < 19; i++) rooms.push({ id: `public:assunto_extra${i}`, nome: `Grupo ${i}`, assunto: 'Testes', cidade: '', criador_id: uid });
nav.find(node => node.dataset.view === 'salas').fire('click');
await flush();
assert.equal($('rooms-list').children.length, 15, 'Lista carregada em lotes de quinze');
assert.equal($('rooms-next').disabled, false, 'Há botão para próxima página');
$('rooms-next').fire('click');
await flush();
assert.equal($('rooms-page-status').textContent, 'Página 2');
assert.equal($('rooms-previous').disabled, false, 'É possível voltar de página');
const lastOwnedRoom = $('rooms-list').children.find(node => find(node, child => child.textContent === 'Grupo 15'));
assert.ok(lastOwnedRoom, 'Sala própria existe na última página para validar encerramento');
const endRoom = find(lastOwnedRoom, node => node.tag === 'button' && /Encerrar minha sala/.test(node.textContent));
allowDelete = false;
await endRoom.fire('click'); await flush();
assert.equal(deletedMessages.some(value => value[0] === 'room'), false, 'Cancelamento não encerra uma sala');
allowDelete = true;
await endRoom.fire('click'); await flush();
assert.deepEqual(deletedMessages.at(-1), ['room', 'public:assunto_extra15']);
assert.equal(rooms.find(room => room.id === 'public:assunto_extra15').expira_em < new Date().toISOString(), true, 'Encerramento expira a sala sem apagar o histórico');
testAuthorized = false;
await initWebApp(api);
assert.equal($('test-plan-control').hidden, true, 'Outras contas não veem o seletor de teste');
const switchCount = planSwitches.length;
$('preview-plan').fire('change', { target: { value: 'premium' } });
await flush();
assert.equal(planSwitches.length, switchCount, 'Conta não autorizada não pode solicitar mudança de plano');
rooms.unshift({id:'public:cidade_internacional',nome:'Amizades Lisboa',assunto:'Cidade',cidade:'INT:PT | Portugal | Lisboa | Português',criador_id:uid,expira_em:tomorrow,duracao_horas:24});
nav.find(node=>node.dataset.view==='internacionais').fire('click'); await flush();
assert.equal($('rooms-title').textContent,'Salas internacionais');
assert.ok(find($('rooms-list'),node=>node.textContent==='Amizades Lisboa'));
assert.equal(find($('rooms-list'),node=>node.textContent==='Leitura'),null);
$('rooms-create').fire('click');
assert.equal($('create-room-type').value,'internacional');
$('create-room-dialog').close();
nav.find(node=>node.dataset.view==='salas').fire('click'); await flush();
assert.equal($('rooms-title').textContent,'Salas brasileiras');
assert.equal(find($('rooms-list'),node=>node.textContent==='Amizades Lisboa'),null);
nav.find(node=>node.dataset.view==='nacional').fire('click'); $('open-national').fire('click'); await flush();
assert.equal($('chat-title').textContent,'Chat Nacional BR');
// Advance the clock rather than bypassing the anti-flood restriction.
const floodClock=Date.now;
let floodTime=floodClock()+1100;
Date.now=()=>floodTime;
$('chat-input').value='Teste nacional'; await $('chat-form').fire('submit'); await flush();
assert.equal(sentMessages.at(-1).sala_id,'Global');
nav.find(node=>node.dataset.view==='mundial').fire('click'); await flush(); $('open-global').fire('click'); await flush();
assert.equal($('chat-title').textContent,'Chat Mundial');
floodTime+=1100;
$('chat-input').value='Teste mundial'; await $('chat-form').fire('submit'); await flush();
assert.equal(sentMessages.at(-1).sala_id,'Mundial');
const beforeFlood=sentMessages.length;
$('chat-input').value='Envio rápido demais'; await $('chat-form').fire('submit'); await flush();
assert.equal(sentMessages.length,beforeFlood,'Proteção contra flood impede envio imediato');
assert.match($('chat-feedback').textContent,/Aguarde um instante/);
$('chat-input').value='';
Date.now=floodClock;
assert.ok(publicTimeActions.filter(x=>x.p_acao==='entrar').length>=2);
nav.find(node=>node.dataset.view==='perfil').fire('click'); await flush();
nav.find(node=>node.dataset.view==='deck').fire('click'); await flush();
nav.find(node=>node.dataset.view==='perfil').fire('click'); await flush();
assert.deepEqual(routeEntries.slice(-2),['#deck','#perfil']);
const routeCount=routeEntries.length;
location.hash='#deck';windowHandlers.get('popstate')();await flush();
assert.equal(panels.find(node=>node.dataset.panel==='deck').hidden,false);
assert.equal(panels.find(node=>node.dataset.panel==='perfil').hidden,true);
assert.equal(routeEntries.length,routeCount,'Retorno do navegador não cria nova entrada');
location.hash='#perfil';windowHandlers.get('popstate')();await flush();
assert.equal(panels.find(node=>node.dataset.panel==='perfil').hidden,false);
console.log('OK: histórico interno Deck ↔ Perfil sem redirecionamento público.');
console.log('OK: alternância real Free/Premium/original, recursos por plano, salas paginadas, criação, cor do nome e Conversa às Cegas com RPCs.');
