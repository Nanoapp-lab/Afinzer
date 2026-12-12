// Area interna do Afinzer. Somente a chave publica fica no navegador;
// autorizacao, plano e tempo de uso sao confirmados no servidor.
import { initDiscoveries } from './deck-conexoes.js';
import { initBlindConversations } from './conversa-cegas.js';
import { initDirectConversations } from './direct-conversations.mjs';
import { initChatEmojis } from './chat-emoji.mjs';
import { formatChatDateTime } from './chat-message-utils.mjs';
import { initCommunity } from './comunidade.mjs';
import { formatHeightCm, profilePhotos, todayInSaoPaulo } from './perfil-utils.mjs';
import { configureCitySelectors } from './perfil-cidades.mjs';
import { COUNTRIES, ROOM_LANGUAGES, internationalLocation, internationalRoom, countryRoomFilter } from './salas-internacionais.mjs';
import { roomCountdown } from './room-countdown.mjs';
import { initSpotify, getSpotifyTracks, renderSpotifyTrack } from './spotify-web.mjs';
import {initLocalMusic,getMusicTracks,renderMusicTrack} from './music-web.mjs';
const $ = id => document.getElementById(id);
const sections = new Set(['inicio', 'deck', 'conexoes', 'conversas', 'nacional', 'mundial', 'internacionais', 'comunidade', 'responde', 'salas', 'perfil', 'chat', 'cegas', 'direta']);
let api;
let userProfile = null;
let isPremium = false;
let planVerified = false;
let activeChat = null;
let chatPoll = null;
let chatHeartbeat = null;
let chatFetching = false;
let chatSending = false;
let leavingChat = Promise.resolve();
let currentView = 'inicio';
let discoveries = null;
let blindFeature = null;
let directFeature = null;
let communityFeature = null;
let previewPlan = 'real';
let testAllowed = false;
let originalPremium = false;
let switchingTestPlan = false;
let allRooms = [];
let roomFilter = 'todas';
const isRoomList = view => ['salas','internacionais'].includes(view);
const isPublicChat = room => ['Global','Mundial'].includes(room.id);
let roomSearch = '';
const ROOMS_PAGE_SIZE = 15;
let roomsPage = 1;
let roomsHasNext = false;
let roomsRequest = 0;
let roomSearchTimer = null;
let roomExpiryRefreshTimer = null;
let roomCountdownTicker = null;
let roomCountdownElements = [];
let lastExpiredRoomRefresh = 0;
let chatCountdownTicker = null;
let expiredChatClosing = false;
let lastChatOrigin = 'conversas';
let nameColors = new Map();
let lastNameColorSync = new Map();
let changingNameColor = false;
let textColors = new Map();
let lastTextColorSync = new Map();
let changingTextColor = false;
let colorPickerKind = 'name';

// Preferencias locais de escrita; cada mensagem publicada leva o estilo consigo.
const CHAT_FONT_FAMILIES = Object.freeze({
  padrao: "inherit",
  classica: "Georgia, \"Times New Roman\", serif",
  monoespaco: "\"Courier New\", Courier, monospace",
  arredondada: "\"Trebuchet MS\", Verdana, sans-serif",
  arial: "Arial, Helvetica, sans-serif",
  verdana: "Verdana, Geneva, sans-serif",
  tahoma: "Tahoma, Geneva, sans-serif",
  calibri: "Calibri, \"Carlito\", sans-serif",
  cambria: "Cambria, \"Liberation Serif\", serif",
  times: "\"Times New Roman\", Times, serif",
  palatino: "\"Palatino Linotype\", Palatino, \"Book Antiqua\", serif",
  garamond: "Garamond, \"EB Garamond\", serif",
  bookman: "\"Bookman Old Style\", Bookman, serif",
  century: "\"Century Gothic\", Futura, sans-serif",
  franklin: "\"Franklin Gothic Medium\", \"Arial Narrow\", sans-serif",
  arial_black: "\"Arial Black\", \"Arial Bold\", sans-serif",
  impact: "Impact, Haettenschweiler, \"Arial Narrow\", sans-serif",
  comic: "\"Comic Sans MS\", \"Comic Neue\", cursive",
  consolas: "Consolas, \"Lucida Console\", monospace",
  lucida_console: "\"Lucida Console\", Monaco, monospace",
  lucida_sans: "\"Lucida Sans Unicode\", \"Lucida Grande\", sans-serif",
  segoe: "\"Segoe UI\", system-ui, sans-serif",
  candara: "Candara, Optima, sans-serif",
  corbel: "Corbel, \"Segoe UI\", sans-serif",
  script: "inherit",
  script_bold: "inherit",
  caligrafia: "inherit",
  gotica: "inherit",
  gotica_bold: "inherit",
  elegante: "inherit",
  romantica: "inherit",
  bolinhas: "inherit",
  quadradinhos: "inherit",
  quadrada: "inherit",
  mini: "inherit",
  espacada: "inherit",
  sobrescrita: "inherit",
  estrelada: "inherit",
  invertida: "inherit",
  pacifico: "Pacifico, cursive",
  lobster: "Lobster, cursive",
  bangers: "Bangers, fantasy",
  creepster: "Creepster, fantasy",
  orbitron: "Orbitron, sans-serif",
  dancing: "Dancing Script, cursive"
});
const CHAT_FONT_SIZES = [12, 14, 16, 18, 20];
const CHAT_ART_FONTS = new Set(["script","script_bold","caligrafia","gotica","gotica_bold","elegante","romantica","bolinhas","quadradinhos","quadrada","mini","espacada","sobrescrita","estrelada","invertida","pacifico","lobster","bangers","creepster","orbitron","dancing","comic"]);
function displayChatText(value, font) {
  const bases={script:[119964,119990],script_bold:[120016,120042],caligrafia:[119860,119886],gotica:[120068,120094],gotica_bold:[120172,120198],elegante:[120120,120146],bolinhas:[9398,9424],quadradinhos:[127344,127344],quadrada:[127280,127280],espacada:[65313,65345]};
  const exceptions={script:{B:'ℬ',E:'ℰ',F:'ℱ',H:'ℋ',I:'ℐ',L:'ℒ',M:'ℳ',R:'ℛ',e:'ℯ',g:'ℊ',o:'ℴ'},caligrafia:{h:'ℎ'},gotica:{C:'ℭ',H:'ℌ',I:'ℑ',R:'ℜ',Z:'ℨ'},elegante:{C:'ℂ',H:'ℍ',N:'ℕ',P:'ℙ',Q:'ℚ',R:'ℝ',Z:'ℤ'}};
  if(font==='romantica') return '♡ '+displayChatText(value,'script')+' ♡';
  if(font==='estrelada') return '☆ '+value+' ☆';
  const alphabet='abcdefghijklmnopqrstuvwxyz';
  const mapped={mini:'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ',sobrescrita:'ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖqʳˢᵗᵘᵛʷˣʸᶻ',invertida:'ɐqɔpǝɟƃɥᴉɾʞlɯuodbɹsʇnʌʍxʎz'};
  const chars=Array.from(String(value)).map(c=>{
    const i=alphabet.indexOf(c.toLowerCase());
    if(i<0||c.length!==1)return c;
    if(mapped[font])return Array.from(mapped[font])[i]||c;
    if(!bases[font])return c;
    return exceptions[font]?.[c]||String.fromCodePoint(bases[font][c===c.toUpperCase()?0:1]+i);
  });
  return (font==='invertida'?chars.reverse():chars).join('');
}
function outgoingChatFormat(raw) {
  const f=normalizedChatFormat(raw);
  if(!planVerified||!isPremium){if(CHAT_ART_FONTS.has(f.fonte_chat))f.fonte_chat='padrao';f.tamanho_chat=14;}
  return f;
}
let simplifiedChat=false;
let lastRoomSend=0;
const CHAT_DEFAULT_FORMAT = Object.freeze({ fonte_chat: 'padrao', tamanho_chat: 14, negrito_chat: false, italico_chat: false, sublinhado_chat: false });
let chatMessageFormat = { ...CHAT_DEFAULT_FORMAT };
function normalizedChatFormat(raw) {
  return {
    fonte_chat: Object.hasOwn(CHAT_FONT_FAMILIES, raw?.fonte_chat) ? raw.fonte_chat : 'padrao',
    tamanho_chat: CHAT_FONT_SIZES.includes(Number(raw?.tamanho_chat)) ? Number(raw.tamanho_chat) : Number(raw?.tamanho_chat) === 22 ? 20 : 14,
    negrito_chat: raw?.negrito_chat === true,
    italico_chat: raw?.italico_chat === true,
    sublinhado_chat: raw?.sublinhado_chat === true
  };
}
function chatFormatKey() { return `afinzer-chat-format-v1:${api?.user?.id || ''}`; }
function previewChatFormat() {
  const preview = $('chat-style-preview');
  const draft = $('chat-input').value.trim();
  chatMessageFormat = outgoingChatFormat(chatMessageFormat);
  preview.textContent = 'Prévia: '+displayChatText(draft ? draft.slice(0,90)+(draft.length>90?'…':'') : 'sua mensagem aparecerá assim ✨',chatMessageFormat.fonte_chat);
  preview.style.textDecoration=chatMessageFormat.sublinhado_chat?'underline':'none';
  $('chat-input').style.textDecoration=preview.style.textDecoration;
  $('chat-underline').setAttribute('aria-pressed',String(chatMessageFormat.sublinhado_chat));
  preview.style.fontFamily = CHAT_FONT_FAMILIES[chatMessageFormat.fonte_chat];
  preview.style.fontSize = `${chatMessageFormat.tamanho_chat}px`;
  preview.style.fontWeight = chatMessageFormat.negrito_chat ? '800' : '400';
  preview.style.fontStyle = chatMessageFormat.italico_chat ? 'italic' : 'normal';
  $('chat-input').style.fontFamily = CHAT_FONT_FAMILIES[chatMessageFormat.fonte_chat];
  $('chat-input').style.fontSize = `${chatMessageFormat.tamanho_chat}px`;
  $('chat-input').style.fontWeight = chatMessageFormat.negrito_chat ? '800' : '400';
  $('chat-input').style.fontStyle = chatMessageFormat.italico_chat ? 'italic' : 'normal';
  $('chat-font').value = chatMessageFormat.fonte_chat;
  $('chat-font-size').value = String(chatMessageFormat.tamanho_chat);
  $('chat-bold').setAttribute('aria-pressed', String(chatMessageFormat.negrito_chat));
  $('chat-italic').setAttribute('aria-pressed', String(chatMessageFormat.italico_chat));
}
function changeChatFormat(change) {
  chatMessageFormat = outgoingChatFormat({ ...chatMessageFormat, ...change });
  try { window.localStorage?.setItem(chatFormatKey(), JSON.stringify(chatMessageFormat)); } catch { /* Navegador sem armazenamento. */ }
  previewChatFormat();
}
function initChatFormat() {
  try { chatMessageFormat = normalizedChatFormat(JSON.parse(window.localStorage?.getItem(chatFormatKey()) || 'null')); }
  catch { chatMessageFormat = { ...CHAT_DEFAULT_FORMAT }; }
  previewChatFormat();
  $('chat-underline').addEventListener('click',()=>changeChatFormat({sublinhado_chat:!chatMessageFormat.sublinhado_chat}));
  $('chat-simple').addEventListener('click',()=>{simplifiedChat=!simplifiedChat;$('chat-simple').setAttribute('aria-pressed',String(simplifiedChat));void loadMessages();});
  $('chat-font').addEventListener('change', event => changeChatFormat({ fonte_chat: event.target.value }));
  $('chat-font-size').addEventListener('change', event => changeChatFormat({ tamanho_chat: Number(event.target.value) }));
  $('chat-bold').addEventListener('click', () => changeChatFormat({ negrito_chat: !chatMessageFormat.negrito_chat }));
  $('chat-italic').addEventListener('click', () => changeChatFormat({ italico_chat: !chatMessageFormat.italico_chat }));
  $('chat-format-reset').addEventListener('click', () => changeChatFormat(CHAT_DEFAULT_FORMAT));
  $('chat-input').addEventListener('input', previewChatFormat);
}

const NAME_COLORS = [
  { name: 'Ciano', hex: '#00D9FF' },
  { name: 'Roxo', hex: '#BA8EFF' },
  { name: 'Rosa', hex: '#FF80AB' },
  { name: 'Verde', hex: '#4DE0A0' },
  { name: 'Amarelo', hex: '#FFDC66' },
  { name: 'Laranja', hex: '#FFB142' },
  { name: 'Azul', hex: '#6495ED' },
  { name: 'Branco', hex: '#FFFFFF' },
  { name: 'Lavanda', hex: '#D8B4FE' },
  { name: 'Coral', hex: '#FF927B' },
  { name: 'Turquesa', hex: '#5CE1E6' },
  { name: 'Lima', hex: '#B7F071' },
  { name: 'Magenta', hex: '#FF66D8' },
  { name: 'Dourado', hex: '#F5CE6E' },
  { name: 'Azul-céu', hex: '#8EC5FF' },
  { name: 'Menta', hex: '#99F6CF' },
  { name: 'Pêssego', hex: '#FFC4A6' },
  { name: 'Lilás', hex: '#E1A9FF' },
  { name: 'Esmeralda', hex: '#72E9A8' },
  { name: 'Gelo', hex: '#D5FAFF' }
];
const WALLPAPER_PRESETS = [
  { id: 'default', name: 'Padrão', css: '' },
  { id: 'retro-grafite', name: 'Grafite clássico', css: 'linear-gradient(#24242d,#24242d)' },
  { id: 'retro-azul', name: 'Azul noturno', css: 'linear-gradient(#14263b,#14263b)' },
  { id: 'retro-verde', name: 'Verde clássico', css: 'linear-gradient(#142d28,#142d28)' },
  { id: 'aurora', name: 'Aurora', css: 'radial-gradient(circle at 12% 22%,#24534f 0%,transparent 50%),linear-gradient(125deg,#071723,#453060)' },
  { id: 'cosmos', name: 'Cosmos', css: 'radial-gradient(circle at 80% 10%,#70409b 0%,transparent 40%),linear-gradient(145deg,#110b29,#2f184f,#081928)' },
  { id: 'oceano', name: 'Oceano', css: 'radial-gradient(circle at 85% 18%,#1c6683 0%,transparent 45%),linear-gradient(145deg,#071a34,#0f3e54,#12132e)' },
  { id: 'vinho', name: 'Vinho', css: 'radial-gradient(circle at 20% 10%,#7b315b 0%,transparent 50%),linear-gradient(135deg,#210d27,#451a37)' },
  { id: 'floresta', name: 'Floresta', css: 'radial-gradient(circle at 95% 10%,#315c45 0%,transparent 45%),linear-gradient(135deg,#091e21,#1b3c2c)' },
  { id: 'crepusculo', name: 'Crepúsculo', css: 'linear-gradient(140deg,#211042 0%,#68395d 48%,#8e5339 100%)' }
];
const wallpaperKey = () => `afinzer-wallpaper-v1:${api?.user?.id}`;
let wallpaperMemory=null;
let wallpaperRevision=0;
let wallpaperSync=Promise.resolve();
function cacheWallpaper(choice){
 wallpaperMemory={key:wallpaperKey(),choice};
 try{window.localStorage.setItem(wallpaperKey(),JSON.stringify(choice));return true;}catch{return false;}
}
function readWallpaper() {
  if(wallpaperMemory?.key===wallpaperKey())return wallpaperMemory.choice;
  try {
    const raw = window.localStorage?.getItem(wallpaperKey());
    const stored = raw ? JSON.parse(raw) : null;
    if (stored?.type === 'preset' && WALLPAPER_PRESETS.some(item => item.id === stored.id)) return stored;
    if (stored?.type === 'photo' && typeof stored.data === 'string'
      && stored.data.length < 1700000 && /^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(stored.data)) return stored;
  } catch { /* O armazenamento pode estar desativado no navegador. */ }
  return { type: 'preset', id: 'default' };
}
function applyWallpaper() {
  const allowed = planVerified && isPremium;
  $('wallpaper-chat-open').hidden = !allowed;
  $('wallpaper-profile-open').hidden = !allowed;
  const choice = allowed ? readWallpaper() : { type: 'preset', id: 'default' };
  const css = choice.type === 'photo' ? `url("${choice.data}")`
    : WALLPAPER_PRESETS.find(item => item.id === choice.id)?.css || '';
  document.body.classList.toggle('premium-wallpaper-active', Boolean(css));
  if (css) document.body.style.setProperty('--afinzer-wallpaper', css);
  else document.body.style.removeProperty('--afinzer-wallpaper');
}
function renderWallpaperOptions() {
  const target = $('wallpaper-options');
  target.replaceChildren();
  const selected = readWallpaper();
  for (const preset of WALLPAPER_PRESETS) {
    const button = make('button', 'wallpaper-option');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(selected.type === 'preset' && selected.id === preset.id));
    const swatch = make('span', 'wallpaper-swatch');
    swatch.style.background = preset.css || 'linear-gradient(135deg,#251631,#100a19)';
    button.append(swatch, make('span', null, preset.name));
    button.addEventListener('click', () => saveWallpaper({ type: 'preset', id: preset.id }));
    target.append(button);
  }
}
function syncPreset(choice,revision){
 const key=wallpaperKey();
 wallpaperSync=wallpaperSync.catch(()=>{}).then(async()=>{
   if(key!==wallpaperKey()||!planVerified||!isPremium)return;
   try{
     const result=await rpc('afinzer_fundo_salvar',{p_fundo:choice.id});
     if(result!==choice.id)throw Error('Fundo não confirmado');
     if(key===wallpaperKey()&&revision===wallpaperRevision){cacheWallpaper({type:'preset',id:choice.id});$('wallpaper-feedback').textContent='Salvo na sua conta. Seu fundo volta automaticamente ao entrar.';}
   }catch{if(key===wallpaperKey()&&revision===wallpaperRevision)$('wallpaper-feedback').textContent='Fundo aplicado. Não foi possível sincronizar a conta agora; tentaremos na próxima entrada.';}
 });
 return wallpaperSync;
}
async function restoreAccountWallpaper(){
 if(!planVerified||!isPremium)return;
 const key=wallpaperKey(),revision=wallpaperRevision,local=readWallpaper();
 // Fotos pessoais permanecem somente no dispositivo, inclusive as já cadastradas.
 if(local.type==='photo')return;
 if(local.pending){await syncPreset(local,revision);return;}
 try{
  const remote=await rpc('afinzer_fundo_obter');
  if(key!==wallpaperKey()||revision!==wallpaperRevision||!planVerified||!isPremium)return;
  if(typeof remote==='string'&&WALLPAPER_PRESETS.some(item=>item.id===remote)){
    cacheWallpaper({type:'preset',id:remote});applyWallpaper();
  }else if(remote===null&&local.id!=='default'){
    const choice={type:'preset',id:local.id,pending:true};
    cacheWallpaper(choice);await syncPreset(choice,revision);
  }
 }catch{/* O fundo local continua disponível. */}
}
function saveWallpaper(choice) {
 if(!planVerified||!isPremium)return;
 const revision=++wallpaperRevision;
 const saved=cacheWallpaper(choice.type==='preset'?{...choice,pending:true}:choice);
 applyWallpaper();renderWallpaperOptions();
 if(choice.type==='photo'){
  $('wallpaper-feedback').textContent=saved?'Foto salva neste navegador. Será restaurada quando você entrar novamente.':'Foto aplicada, mas o navegador não permitiu salvá-la. Ela poderá desaparecer ao fechar a página.';
 }else{
  $('wallpaper-feedback').textContent='Salvando na sua conta…';
  void syncPreset(choice,revision);
 }
}
function openWallpaperPicker() {
  if (!planVerified || !isPremium) return;
  $('wallpaper-feedback').textContent = '';
  renderWallpaperOptions();
  $('wallpaper-dialog').showModal();
}
async function uploadWallpaper(event) {
  if (!planVerified || !isPremium) return;
  const input = event.target;
  const file = input.files?.[0];
  if (!file) return;
  input.value = '';
  if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024) {
    $('wallpaper-feedback').textContent = 'Use uma imagem JPG, PNG ou WebP de até 12 MB.';
    return;
  }
  $('wallpaper-feedback').textContent = 'Preparando sua foto…';
  const account=wallpaperKey(),revision=++wallpaperRevision;
  try {
    // data: is already allowed by the site's CSP; blob: is not needed.
    const source=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Leitura'));reader.readAsDataURL(file);});
    const data = await new Promise((resolve, reject) => {
      const photo = new Image();
      photo.onload = () => {
        try {
          if (!photo.naturalWidth || !photo.naturalHeight) throw new Error('Imagem vazia');
          const scale = Math.min(1, 1400 / photo.naturalWidth, 1000 / photo.naturalHeight);
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(photo.naturalWidth * scale));
          canvas.height = Math.max(1, Math.round(photo.naturalHeight * scale));
          canvas.getContext('2d').drawImage(photo, 0, 0, canvas.width, canvas.height);
          let encoded='';
          for(const quality of [.82,.68,.5,.32]){
            encoded=canvas.toDataURL('image/jpeg',quality);
            if(encoded.length<1100000&&encoded.startsWith('data:image/jpeg;base64,'))break;
          }
          if(encoded.length>=1100000||!encoded.startsWith('data:image/jpeg;base64,'))throw Error('Imagem muito grande');
          resolve(encoded);
        } catch (error) { reject(error); }
      };
      photo.onerror = () => reject(new Error('Imagem inválida'));
      photo.src = source;
    });
    if(account===wallpaperKey()&&revision===wallpaperRevision&&planVerified&&isPremium)saveWallpaper({ type: 'photo', data });
  } catch {
    if(account===wallpaperKey()&&revision===wallpaperRevision)$('wallpaper-feedback').textContent='Não foi possível abrir esta imagem. Confira se é um JPG, PNG ou WebP válido.';
  }
}
const validColor = value => typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value.toUpperCase() : null;
const visualPremium = () => isPremium;
const isSubjectRoom = room => !String(room.cidade || '').trim() && String(room.id || '').startsWith('public:assunto_');

function make(tag, className, value) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (value !== undefined) el.textContent = String(value);
  return el;
}
function friendly(message, error = false, id = 'app-feedback') {
  const target = $(id);
  if (!target) return;
  target.textContent = message;
  target.classList.toggle('error', error);
  target.hidden = !message;
}
async function rpc(name, args = {}) {
  return api.authenticated(`/rest/v1/rpc/${name}`, { method: 'POST', body: JSON.stringify(args) });
}
function safePhoto(value) {
  if (typeof value !== 'string') return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && parsed.hostname === 'bzjwgvnyfunlwxfzbbbc.supabase.co' ? parsed.href : null;
  } catch { return null; }
}
const OWN_PROFILE_COLUMNS = [
  'nome', 'data_nascimento', 'cidade_atual', 'cidade_natal', 'genero', 'buscando',
  'objetivo_conexao', 'altura', 'profissao', 'empresa', 'escolaridade', 'religiao',
  'filhos', 'fumante', 'bebida', 'hobbies', 'idiomas', 'mensagem_dia',
  'foto_url', 'fotos_perfil', 'cor_nome', 'instagram', 'musica_atual', 'artista_atual', 'ocultar_idade'
].join(',');
const OWN_PROFILE_FIELDS = [
  ['👤', 'Gênero', 'genero'], ['🎯', 'Buscando', 'buscando'],
  ['💟', 'Objetivo da conexão', 'objetivo_conexao'],
  ['📏', 'Altura', 'altura', value => formatHeightCm(value) ? `${formatHeightCm(value)} m` : ''],
  ['📍', 'Cidade natal', 'cidade_natal'], ['💼', 'Profissão', 'profissao'],
  ['🏢', 'Empresa', 'empresa'], ['🎓', 'Escolaridade', 'escolaridade'],
  ['👶', 'Filhos', 'filhos'], ['🚬', 'Fumante', 'fumante'],
  ['🍷', 'Bebida', 'bebida'], ['✨', 'Religião', 'religiao']
];
const FREE_PROFILE_FIELDS = new Set(['altura', 'religiao']);
function textValue(value) {
  return typeof value === 'string' ? value.trim() : value == null ? '' : String(value);
}
function ageFromBirthDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
  if (!match) return '';
  const [year, month, day] = match.slice(1).map(Number);
  const today = todayInSaoPaulo().split('-').map(Number);
  const age = today[0] - year - (today[1] < month || (today[1] === month && today[2] < day) ? 1 : 0);
  return age >= 18 && age <= 125 ? `${age} anos` : '';
}
function fillOwnTags(id, raw) {
  const target = $(id);
  const items = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(/[,;\n]/) : [];
  target.replaceChildren();
  const values = items.map(textValue).filter(Boolean);
  if (!values.length) {
    target.append(make('li', 'profile-empty', 'Ainda não informado.'));
    return;
  }
  values.forEach(value => target.append(make('li', null, value)));
}
function renderOwnProfile() {
  const profile = userProfile || {};
  $('profile-presentation').textContent = textValue(profile.mensagem_dia) || 'Você ainda não escreveu sua apresentação.';
  fillOwnTags('profile-hobbies', profile.hobbies);
  fillOwnTags('profile-languages', profile.idiomas);
  const photos = profilePhotos(profile);
  const gallery = $('profile-gallery');
  gallery.replaceChildren();
  photos.forEach((value, index) => {
    const card = make('figure', 'own-photo');
    const photo = safePhoto(value);
    if (photo) {
      const img = make('img');
      img.src = photo;
      img.alt = `Sua foto ${index + 1}${index === 0 ? ', principal' : ''}`;
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      card.append(img);
    } else {
      card.append(make('span', 'own-photo-placeholder', value ? 'Foto sem prévia disponível neste navegador' : 'Espaço para foto'));
    }
    card.append(make('figcaption', null, index === 0 ? '★ Principal' : `Foto ${index + 1}`));
    gallery.append(card);
  });
  const facts = $('profile-facts');
  facts.replaceChildren();
  const displayed = isPremium ? OWN_PROFILE_FIELDS : OWN_PROFILE_FIELDS.filter(([, , key]) => FREE_PROFILE_FIELDS.has(key));
  displayed.forEach(([icon, label, key, format]) => {
    const card = make('div', 'profile-app-field');
    card.append(make('span', 'profile-app-label', `${icon} ${label}:`));
    const formatted = format ? format(profile[key]) : textValue(profile[key]);
    card.append(make('span', formatted ? 'profile-app-value' : 'profile-app-value profile-empty', formatted || 'Não informado'));
    facts.append(card);
  });
  const registered = OWN_PROFILE_FIELDS.filter(([, , key]) => textValue(profile[key])).length;
  const photosCount = photos.filter(Boolean).length;
  $('profile-data-status').textContent = userProfile
    ? `${photosCount} de 6 fotos · ${isPremium ? `Premium: ${registered} de ${OWN_PROFILE_FIELDS.length} informações cadastradas exibidas conforme preenchimento.` : 'Free: apresentação, hobbies, idiomas, altura e religião. Os demais dados continuam guardados e podem ser editados.'}`
    : 'Você ainda não cadastrou suas informações. Use Editar perfil para começar.';
  $('profile-age').textContent = ageFromBirthDate(profile.data_nascimento);
}
const historyViews=new Set(['inicio','deck','conexoes','conversas','nacional','mundial','internacionais','comunidade','responde','salas','perfil']);
function restoreAppView(){
  const destination=location.hash.slice(1);
  showView(historyViews.has(destination)?destination:'deck',{historyMode:'none'});
}
function showView(view, {historyMode='auto'}={}) {
  if (!sections.has(view)) view = 'inicio';
  clearInterval(roomExpiryRefreshTimer);
  roomExpiryRefreshTimer = null;
  clearInterval(roomCountdownTicker);
  roomCountdownTicker = null;
  if (currentView === 'cegas' && view !== 'cegas') void blindFeature?.exit();
  if (currentView === 'direta' && view !== 'direta') directFeature?.close();
  if (activeChat && view !== 'chat') void leaveChat();
  if (isRoomList(view) && currentView !== view) {
    roomFilter = view === 'internacionais' ? 'internacional' : 'todas';
    roomSearch=''; roomsPage=1; allRooms=[]; $('rooms-search').value=''; $('rooms-country-filter').value='';
  }
  currentView = view;
  document.querySelectorAll('[data-panel]').forEach(node => {
    node.hidden = node.dataset.panel !== (view === 'internacionais' ? 'salas' : view);
  });
  document.querySelectorAll('.nav-item').forEach(node => {
    const origin = view === 'chat' ? activeChat?.origin : view === 'direta' ? directFeature?.origin() : view;
    const selected = node.dataset.view === (origin === 'internacionais' ? 'mundial' : origin);
    node.setAttribute('aria-pressed', String(Boolean(selected)));
  });
  if (isRoomList(view)) {
    const world = view === 'internacionais';
    $('rooms-title').textContent=world?'Salas internacionais':'Salas brasileiras';
    $('rooms-lead').textContent=world?'Escolha um país e encontre pessoas por cidade e idioma.':'Encontre pessoas por assunto ou cidade do Brasil.';
    $('rooms-back-world').hidden=!world;
    $('rooms-national-tabs').hidden=world;
    $('rooms-country-fields').hidden=!world;
    $('rooms-search').placeholder=world?'Buscar salas, cidades ou países…':'Buscar salas, assuntos ou cidades…';
    renderRooms();
    void loadRooms();
    roomExpiryRefreshTimer = setInterval(() => { if (!document.hidden) void loadRooms(); }, 60000);
    roomCountdownTicker = setInterval(updateRoomCountdowns, 1000);
  }
  if (view === 'mundial') void loadWorldPreview();
  if (view === 'deck') void discoveries?.openDeck();
  if (view === 'conexoes') void discoveries?.openConnections();
  if (view === 'conversas') void directFeature?.openInbox();
  if (view === 'comunidade') void communityFeature?.openCommunity();
  if (view === 'responde') void communityFeature?.openQuestions();
  if (view === 'cegas') void blindFeature?.enter();
  // Internal tabs get real history entries. Active conversations are not
  // restored from a URL: entering them still requires the existing access checks.
  if(historyMode!=='none' && view!=='chat'){
    const next='#'+view;
    if(historyMode==='replace'||!historyViews.has(view)) history.replaceState(null,'',next);
    else if(location.hash!==next) history.pushState(null,'',next);
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
}

async function loadProfile() {
  try {
    // A aba Perfil le apenas o registro do proprio usuario autenticado.
    // A liberacao de campos de outras pessoas continua regida pelo plano real.
    const rows = await api.authenticated(`/rest/v1/usuarios?select=${OWN_PROFILE_COLUMNS}&id=eq.${encodeURIComponent(api.user.id)}&limit=1`);
    userProfile = Array.isArray(rows) ? rows[0] : null;
    const name = userProfile?.nome?.trim() || api.user.email?.split('@')[0] || 'você';
    $('welcome-text').textContent = `Olá, ${name}! Escolha onde a conversa vai começar.`;
    $('profile-name').textContent = name;
    $('profile-city').textContent = userProfile?.cidade_atual?.trim() || 'Cidade ainda não informada';
    renderOwnProfile();
    const color = validColor(userProfile?.cor_nome);
    if (color) nameColors.set(api.user.id, color);
    const photo = safePhoto(userProfile?.foto_url);
    if (photo) {
      const image = make('img');
      image.src = photo;
      image.alt = '';
      image.referrerPolicy = 'no-referrer';
      $('profile-avatar').replaceChildren(image);
    } else {
      $('profile-avatar').replaceChildren(make('span', null, '♡'));
    }
  } catch {
    $('welcome-text').textContent = 'Sua conta está conectada. Vamos conversar?';
    $('profile-city').textContent = 'Não foi possível carregar seu perfil agora.';
    $('profile-data-status').textContent = 'Não foi possível carregar seus dados. Recarregue a página e tente novamente.';
  }
}
async function loadPlan() {
  try {
    const [effective, testState] = await Promise.all([rpc('meu_premium_ativo'), rpc('meu_plano_teste')]);
    isPremium = effective === true;
    testAllowed = testState?.autorizado === true;
    originalPremium = testState?.premium_real === true;
    previewPlan = testAllowed && ['free','premium'].includes(testState?.modo) ? testState.modo : 'real';
    $('preview-plan').value = previewPlan;
    planVerified = true;
  } catch {
    planVerified = false;
    testAllowed = false;
  }
  updatePlanPresentation();
  applyWallpaper();
  await restoreAccountWallpaper();
  renderOwnProfile();
}
function updatePlanPresentation() {
  const testing = testAllowed && previewPlan !== 'real';
  const realLabel = !planVerified ? 'Plano indisponível' : originalPremium ? '👑 Premium original' : '♡ Free original';
  $('real-plan-pill').textContent = realLabel;
  $('plan-pill').textContent = testing
    ? (isPremium ? '👑 Premium · TESTE' : '♡ Free · TESTE')
    : (!planVerified ? 'Plano indisponível' : (isPremium ? '👑 Premium' : '♡ Free'));
  $('test-plan-control').hidden = !testAllowed;
  $('profile-test-tools').hidden = !testAllowed;
  $('preview-plan-note').hidden = !testing;
  $('preview-plan-description').textContent = testing
    ? `Modo ${isPremium ? 'Premium' : 'Free'} de TESTE ativo. As permissões são aplicadas de verdade nesta conta, enquanto a assinatura original permanece ${realLabel}. Você pode alternar novamente ou restaurar o plano original.`
    : '';
  $('home-plan-info').textContent = isPremium
    ? `Premium: Chat Nacional BR, Mundial e salas ilimitados, salas por cidade e Conversa às Cegas liberadas.${testing ? ' TESTE ativo.' : ''}`
    : `Free: 30 minutos grátis diários compartilhados entre Chat Nacional BR, Mundial e salas por assunto. Salas por cidade e Conversa às Cegas bloqueadas.${testing ? ' TESTE ativo.' : ''}`;
  $('mundial-plan-note').textContent = isPremium ? '👑 Premium: Chat Mundial ilimitado.' : 'Free: 30 minutos diários compartilhados entre os dois chats públicos e salas por assunto.';
  $('nacional-plan-note').textContent = isPremium ? '👑 Premium: Chat Nacional BR ilimitado.' : 'Free: 30 minutos diários compartilhados entre os dois chats públicos e salas por assunto.';
  $('rooms-plan-note').textContent = isPremium
    ? `👑 Premium: Chat Nacional BR, Mundial e salas ilimitados, incluindo salas por cidade e internacionais.${testing ? ' Modo de teste.' : ''}`
    : `♡ Free: 30 min/dia compartilhados entre Nacional BR, Mundial e salas por assunto. Salas por cidade e internacionais são Premium.${testing ? ' Modo de teste.' : ''}`;
  $('rooms-create-note').textContent = !planVerified
    ? 'Não foi possível conferir sua assinatura. Recarregue para tentar criar uma sala.'
    : isPremium ? 'Seu plano Premium permite criar salas. As novas salas aparecem também no Android.'
      : 'Criar salas requer Premium. Altere para Premium no seletor de testes, se sua conta estiver autorizada.';
  const blindEnabled = planVerified && isPremium;
  $('conversas-blind').disabled = !blindEnabled;
  $('conversas-blind').title = blindEnabled ? 'Entrar na Conversa às Cegas' : 'Conversa às Cegas exige Premium.';
  $('rooms-create').disabled = !planVerified || !isPremium;
  $('rooms-create').title = isPremium ? 'Criar sala' : 'É necessário Premium para criar sala';
  if (isRoomList(currentView)) renderRooms();
  if(currentView==='mundial')void loadWorldPreview();
}

// Only authorized room records, never fabricated presence, messages or metrics.
let worldPreviewRequest=0;
async function loadWorldPreview(){
 const request=++worldPreviewRequest,status=$('world-rooms-status'),list=$('world-rooms-preview'),summary=$('world-country-summary');
 if(!status||!list||!summary)return;
 list.replaceChildren();summary.replaceChildren();summary.hidden=true;
 if(!planVerified||!isPremium){status.textContent='Salas internacionais são um recurso Premium. O Chat Mundial também está disponível no Free, conforme seu limite diário.';return;}
 status.textContent='Consultando salas disponíveis…';
 try{
   const params=new URLSearchParams({select:'id,nome,cidade,expira_em',id:'like.public:cidade_*',cidade:'like.INT:*',order:'created_at.desc',limit:'12'});
   const rows=await api.authenticated('/rest/v1/salas?'+params);
   if(request!==worldPreviewRequest||currentView!=='mundial'||!planVerified||!isPremium)return;
   if(!Array.isArray(rows))throw Error('Consulta inválida');
   const active=rows.filter(r=>internationalRoom(r)&&(!r.expira_em||Date.parse(r.expira_em)>Date.now()));
   const countries=new Map();
   for(const room of active){const loc=internationalRoom(room);countries.set(loc.code,loc);}
   if(countries.size){summary.append(make('span','world-country-label','Países nas salas recentes:'));for(const loc of countries.values())summary.append(make('span','world-country-chip',loc.flag+' '+loc.name));summary.hidden=false;}
   for(const room of active.slice(0,4)){
     const loc=internationalRoom(room),card=make('article','world-room-card');
     card.append(make('span','world-room-flag',loc.flag),make('h3',null,room.nome||'Sala sem nome'),make('p',null,loc.city+' · '+loc.language));
     const btn=make('button','outline-action','Ver salas');btn.type='button';btn.addEventListener('click',()=>showView('internacionais'));card.append(btn);list.append(card);
   }
   status.textContent=active.length?'Salas recentes disponíveis no momento da consulta.':'Nenhuma sala internacional ativa encontrada. Você pode criar uma sala.';
 }catch{if(request===worldPreviewRequest&&currentView==='mundial')status.textContent='Não foi possível consultar as salas agora. Abra a lista completa para tentar novamente.';}
}
function roomSymbol(room){
 const intl=internationalRoom(room);if(intl)return intl.flag;
 if(room.cidade?.trim())return '📍';
 const topic=normalizeSearch((room.nome||'')+' '+(room.assunto||''));
 return /musica|rock|playlist|cantor/.test(topic)?'🎵':/amizade|amigo/.test(topic)?'🤝':/namoro|relacionamento/.test(topic)?'💜':/game|jogo/.test(topic)?'🎮':/esporte|futebol/.test(topic)?'⚽':/filme|cinema|serie/.test(topic)?'🎬':/livro|leitura/.test(topic)?'📚':/viagem|turismo/.test(topic)?'✈️':/tecnologia|programacao/.test(topic)?'💻':/comida|culinaria/.test(topic)?'🍴':'💬';
}
function chatRoomOrigin(chat){return chat?.id==='Mundial'||chat?.origin==='mundial'||chat?.origin==='internacionais'?'internacionais':'salas';}
async function loadChatRoomSuggestions(chat){
 const list=$('chat-rooms-preview'),status=$('chat-rooms-preview-status');
 if(!chat||activeChat!==chat||!chat.ready)return;
 const world=chatRoomOrigin(chat)==='internacionais';
 $('chat-rooms-title').textContent=world?'Salas internacionais':'Salas brasileiras';
 list.replaceChildren();status.textContent='Consultando salas disponíveis…';
 try{
  const params=new URLSearchParams({select:'id,nome,assunto,cidade,expira_em',order:'created_at.desc',limit:'12',id:world?'like.public:cidade_*':'neq.Global',cidade:world?'like.INT:*':'not.like.INT:*'});
  const rows=await api.authenticated('/rest/v1/salas?'+params);
  if(activeChat!==chat||!chat.ready)return;
  if(!Array.isArray(rows))throw Error('Consulta inválida');
  const available=rows.filter(r=>typeof r.id==='string'&&r.id.startsWith('public:')&&r.id!==chat.id&&Boolean(internationalRoom(r))===world&&(!r.expira_em||Date.parse(r.expira_em)>Date.now())&&(planVerified&&(isPremium||isSubjectRoom(r)))).slice(0,4);
  const entries=[];
  for(const room of available){
    const btn=make('button','chat-room-tile');btn.type='button';
    const details=make('span','chat-room-tile-details');
    details.append(make('strong',null,room.nome||'Sala'),make('small',null,internationalRoom(room)?.name||room.cidade||room.assunto||'Conversa'));
    const label=roomCountLabel(room);details.append(label);entries.push({id:room.id,label});
    btn.append(make('span','room-topic-icon',roomSymbol(room)),details);
    btn.addEventListener('click',()=>{if(activeChat===chat&&chat.ready)void openChat({id:room.id,name:room.nome||'Sala',cidade:room.cidade||'',expira_em:room.expira_em,origin:chatRoomOrigin(chat)});});list.append(btn);
  }
  void updateRoomCounts(entries,()=>activeChat===chat&&chat.ready);
  chat.suggestionCounts=entries;
  status.textContent=available.length?'Salas disponíveis no momento da consulta.':'Nenhuma outra sala disponível para seu plano.';
 }catch{if(activeChat===chat)status.textContent='Não foi possível consultar as salas agora.';}
}
function roomCountLabel(room){
 const label=make('span','room-live-count','• Presença não confirmada');
 label.dataset.roomCount=room.id;
 return label;
}
async function updateRoomCounts(entries,stillCurrent){
 if(!entries.length)return;
 try{
  const data=await rpc('afinzer_contagem_salas',{p_ids:entries.map(e=>e.id)});
  if(!stillCurrent())return;
  for(const {id,label} of entries){
   const count=data?.[id];
   if(Number.isSafeInteger(count)&&count>=0){label.textContent='● '+count+(count===1?' pessoa na sala':' pessoas na sala');label.dataset.active=String(count>0);}
   else{label.textContent='• Presença não disponível';label.dataset.active='false';}
  }
 }catch{if(stillCurrent())for(const {label} of entries){label.textContent='• Presença não confirmada';label.dataset.active='false';}}
}
let roomCountEntries=[];
function appendRoom(room) {
  const card = make('article', 'room-card');
  const byCity = Boolean(room.cidade?.trim());
  const international = internationalRoom(room);
  const info = make('div', 'room-main');
  const symbol=roomSymbol(room);
  info.append(make('span', 'room-kind', international ? `${international.flag} ${international.name.toLocaleUpperCase('pt-BR')}` : byCity ? '📍 CIDADE' : `${symbol} ASSUNTO`));
  info.append(make('h2', null, room.nome || 'Sala sem nome'));
  if (international) info.append(make('p', 'room-subject', `${international.city} · ${international.language}`));
  else if (byCity) info.append(make('p', 'room-subject', room.cidade.trim()));
  else if (room.assunto && room.assunto !== room.nome) info.append(make('p', 'room-subject', room.assunto));
  if (room.expira_em) {
    const expires = new Date(room.expira_em);
    if (Number.isFinite(expires.getTime())) {
      const formatted = new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
      }).format(expires);
      info.append(make('p', 'room-expires', `⏳ Encerra em ${formatted} (Brasília)`));
      const timer = make('p', 'room-countdown');
      info.append(timer);
      roomCountdownElements.push({ element: timer, expiresAt: room.expira_em });
    }
  }
  const countLabel=roomCountLabel(room);info.append(countLabel);roomCountEntries.push({id:room.id,label:countLabel});
  card.append(make('span','room-topic-icon',symbol),info);
  const actions = make('div', 'room-actions');
  const subject = isSubjectRoom(room);
  const shownPremium = visualPremium();
  const canEnter = planVerified && (isPremium || subject);
  const label = shownPremium ? '👑 Ilimitado'
    : subject ? '♡ 30 min compartilhados' : '👑 Bloqueada no Free';
  actions.append(make('span', 'lock-label', label));
  if (canEnter) {
    const enter = make('button', 'primary-action', 'Entrar na sala');
    enter.type = 'button';
    enter.addEventListener('click', () => void openChat({
      id: String(room.id), name: String(room.nome || 'Sala'),
      cidade: String(room.cidade || ''), expira_em: room.expira_em, origin: currentView === 'internacionais' ? 'internacionais' : 'salas'
    }));
    actions.append(enter);
  } else {
    const button = make('button', 'outline-action', 'Acesso restrito');
    button.type = 'button';
    button.disabled = true;
    button.title = !planVerified ? 'Não foi possível verificar seu plano real.' : 'Esta sala exige Premium ativo.';
    actions.append(button);
  }
  if (room.criador_id === api.user.id) {
    const end = make('button', 'outline-action delete-action', '🗑 Encerrar minha sala');
    end.type = 'button';
    end.title = 'Remove a sala da lista de salas abertas. O histórico é preservado.';
    end.addEventListener('click', async () => {
      if (end.disabled || !window.confirm('Encerrar esta sala agora para todos? Ela desaparecerá das salas abertas e não poderá ser reaberta.')) return;
      end.disabled = true;
      try {
        const ended = await rpc('encerrar_minha_sala', { p_sala_id: room.id });
        if (ended !== true) throw new Error('Encerramento não confirmado');
        await loadRooms();
        friendly('Sua sala foi encerrada e saiu da lista de salas abertas.', false, 'rooms-feedback');
      } catch {
        friendly('Não foi possível encerrar esta sala. Verifique a conexão e tente novamente.', true, 'rooms-feedback');
        end.disabled = false;
      }
    });
    actions.append(end);
  }
  card.append(actions);
  $('rooms-list').append(card);
}
function updateRoomCountdowns() {
  let expired = false;
  for (const entry of roomCountdownElements) {
    const remaining = roomCountdown(entry.expiresAt);
    if (!remaining) continue;
    entry.element.textContent = remaining.seconds === 0
      ? '⏰ Prazo encerrado' : `⏳ Tempo restante: ${remaining.text}`;
    entry.element.classList.toggle('ending-soon', remaining.phase === 'warning' || remaining.phase === 'final');
    entry.element.classList.toggle('ending-now', remaining.phase === 'expired');
    if (remaining.phase === 'expired') expired = true;
  }
  if (expired && isRoomList(currentView) && Date.now() - lastExpiredRoomRefresh > 10000) {
    lastExpiredRoomRefresh = Date.now();
    void loadRooms();
  }
}
function normalizeSearch(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
}
function renderRooms() {
  const query = normalizeSearch(roomSearch);
  const rows = allRooms.filter(room => {
    const city = Boolean(room.cidade?.trim());
    const intl = internationalRoom(room);
    const country = $('rooms-country-filter').value;
    const matchesCategory = roomFilter === 'todas'
      || (roomFilter === 'cidade' && city && !intl)
      || (roomFilter === 'internacional' && intl && (!country || intl.code === country))
      || (roomFilter === 'assunto' && !city)
      || (roomFilter === 'minhas' && room.criador_id === api.user.id);
    const matchesText = !query || [room.nome, room.assunto, room.cidade]
      .some(value => normalizeSearch(value).includes(query));
    const active = !room.expira_em || new Date(room.expira_em).getTime() > Date.now();
    return active && (currentView === 'internacionais' ? Boolean(intl) : !intl) && matchesCategory && matchesText;
  });
  $('rooms-country-fields').hidden = roomFilter !== 'internacional';
  $('rooms-list').replaceChildren();
  roomCountdownElements = [];
  roomCountEntries=[];
  $('rooms-count').textContent = `${rows.length} sala(s) nesta página${roomsHasNext ? ' · há mais salas' : ''}`;
  $('rooms-page-status').textContent = `Página ${roomsPage}`;
  $('rooms-previous').disabled = roomsPage <= 1;
  $('rooms-next').disabled = !roomsHasNext;
  document.querySelectorAll('[data-room-filter]').forEach(button => {
    const active = button.dataset.roomFilter === roomFilter;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  if (!rows.length) {
    $('rooms-list').append(make('p', 'room-empty', roomsPage > 1
      ? 'Nenhuma sala nesta página. Volte para a anterior.'
      : 'Nenhuma sala encontrada. Experimente outro assunto ou cidade.'));
    return;
  }
  rows.forEach(appendRoom);
  const entries=roomCountEntries;
  void updateRoomCounts(entries,()=>isRoomList(currentView)&&roomCountEntries===entries);
  updateRoomCountdowns();
}
async function loadRooms(successMessage = '') {
  const thisRequest = ++roomsRequest;
  friendly('Carregando salas…', false, 'rooms-feedback');
  try {
    const params = new URLSearchParams({ select: 'id,nome,assunto,cidade,criador_id,duracao_horas,expira_em', order: 'created_at.desc', limit: String(ROOMS_PAGE_SIZE + 1), offset: String((roomsPage - 1) * ROOMS_PAGE_SIZE) });
    if (roomFilter === 'cidade') { params.set('id', 'like.public:cidade_*'); params.set('cidade','not.like.INT:*'); }
    if (roomFilter === 'internacional') { params.set('id', 'like.public:cidade_*'); params.set('cidade',countryRoomFilter($('rooms-country-filter').value)); }
    if (roomFilter === 'assunto') params.set('id', 'like.public:assunto_*');
    if (roomFilter === 'minhas') params.set('criador_id', `eq.${api.user.id}`);
    if (!params.has('id')) params.set('id','neq.Global');
    if (currentView !== 'internacionais') params.set('cidade','not.like.INT:*');
    const search = roomSearch.trim().replace(/[(),.%*]/g, ' ').trim().slice(0, 70);
    if (search) params.set('or', `(nome.ilike.*${search}*,assunto.ilike.*${search}*,cidade.ilike.*${search}*)`);
    const rows = await api.authenticated(`/rest/v1/salas?${params}`);
    if (!isRoomList(currentView) || thisRequest !== roomsRequest) return;
    if (!Array.isArray(rows)) throw new Error('Consulta de salas incompleta');
    roomsHasNext = rows.length > ROOMS_PAGE_SIZE;
    allRooms = rows.slice(0, ROOMS_PAGE_SIZE);
    friendly(successMessage, false, 'rooms-feedback');
    renderRooms();
  } catch {
    if (thisRequest !== roomsRequest) return;
    friendly(successMessage ? `${successMessage} Não foi possível atualizar a lista agora. Reabra Salas para conferir.` : 'Não foi possível carregar as salas. Tente novamente ao voltar para esta tela.', true, 'rooms-feedback');
  }
}
async function createRoom(event) {
  event.preventDefault();
  const feedback = $('create-room-feedback');
  if (!planVerified || !isPremium) {
    feedback.textContent = 'Criar salas exige o modo Premium ativo.';
    return;
  }
  const type = $('create-room-type').value;
  if ((currentView==='internacionais') !== (type==='internacional')) { feedback.textContent='Escolha uma sala compatível com esta área.'; return; }
  const name = $('create-room-name').value.trim();
  let detail = $('create-room-detail').value.trim();
  const serverType = type === 'internacional' ? 'cidade' : type;
  if (type === 'internacional') {
    try { detail = internationalLocation($('create-room-country').value, $('create-room-foreign-city').value, $('create-room-language').value); }
    catch (error) { feedback.textContent=error.message; return; }
  }
  const duration = Number($('create-room-duration').value);
  if (type === 'cidade' && !detail) {
    feedback.textContent = 'Escolha um estado (UF) e depois selecione a cidade na lista.';
    return;
  }
  if (!['assunto', 'cidade', 'internacional'].includes(type) || name.length < 3 || detail.length < 2 || ![2, 3, 6, 12, 24].includes(duration)) {
    feedback.textContent = 'Informe nome, assunto ou cidade e uma duração válida para a sala.';
    return;
  }
  const button = $('create-room-save');
  button.disabled = true;
  feedback.textContent = 'Criando sala…';
  try {
    await restriction();
    // A criação é autorizada e validada no servidor, incluindo o Premium de teste.
    // O servidor valida a duração escolhida e define criador, identificador e expiração.
    const result = await rpc('criar_sala_premium_com_duracao', {
      p_nome: name,
      p_tipo: serverType,
      p_cidade: serverType === 'cidade' ? detail : '',
      p_assunto: type === 'assunto' ? detail : '',
      p_duracao_horas: duration
    });
    if (!result || typeof result.id !== 'string' || !result.id.startsWith(`public:${serverType}_`)) {
      throw new Error('Gravação não confirmada');
    }
    $('create-room-dialog').close();
    $('create-room-form').reset();
    // A criação deve aparecer mesmo quando o filtro, busca ou página anterior não corresponde.
    clearTimeout(roomSearchTimer);
    roomFilter = currentView === 'internacionais' ? 'internacional' : 'todas';
    roomSearch = '';
    $('rooms-search').value = '';
    roomsPage = 1;
    allRooms = [result, ...allRooms.filter(room => room.id !== result.id)];
    renderRooms();
    await loadRooms(`Sala ${type === 'internacional' ? 'internacional' : type === 'cidade' ? 'por cidade' : 'por assunto'} criada com sucesso: ${name} · ${duration}h. Ela também aparecerá no aplicativo.`);
  } catch (error) {
    console.error('Falha ao criar sala:', error);
    feedback.textContent = /duplicate|unique/i.test(error?.message || '')
      ? 'Já existe uma sala com esses dados. Tente outro nome.'
      : /premium|plano|assinatura/i.test(error?.message || '')
        ? 'O servidor não confirmou o Premium desta conta. Confira o modo de teste e tente novamente.'
        : /restri|suspens|banimento|bloquead/i.test(error?.message || '')
          ? 'Sua conta está com uma restrição para criar salas.'
          : /sess[aã]o expirada|jwt|token/i.test(error?.message || '')
            ? 'Sua sessão expirou. Entre novamente e tente criar a sala.'
            : 'O servidor não confirmou a criação da sala. Tente novamente; se persistir, informe o erro ao suporte.';
  } finally {
    button.disabled = false;
  }
}

async function restriction() {
  const state = await rpc('moderacao_minha_restricao');
  if (state?.restrita) {
    const explanation = state.tipo === 'banimento' ? 'Sua conta está bloqueada.' : 'Sua conta está temporariamente suspensa.';
    throw new Error(explanation);
  }
}
function chatAccessText(state) {
  const modeLabel = testAllowed && previewPlan !== 'real' ? 'TESTE' : 'real';
  if (state?.premium === true) return `👑 Premium ${modeLabel} · ilimitado`;
  const seconds = Number(state?.segundos_restantes);
  return Number.isFinite(seconds)
    ? `♡ Free ${modeLabel} · ${Math.ceil(Math.max(0, seconds) / 60)} min compartilhados restantes hoje`
    : `♡ Free ${modeLabel} · 30 minutos compartilhados por dia`;
}
function roomTimeRpc(room) {
  return isPublicChat(room) ? 'tempo_chat_global'
    : isSubjectRoom(room) ? 'tempo_assunto_compartilhado' : 'tempo_sala_assunto';
}
function roomTimePayload(room, action) {
  return isPublicChat(room) ? { p_acao: action } : { p_sala_id: room.id, p_acao: action };
}
function setChatEnabled(enabled) {
  $('chat-input').disabled = !enabled;
  $('chat-send').disabled = !enabled || chatSending;
}
async function syncNameColors(ids, force = false) {
  const now = Date.now();
  const pending = [...new Set(ids)].filter(id => typeof id === 'string'
    && /^[a-zA-Z0-9-]{1,64}$/.test(id) && (force || now - (lastNameColorSync.get(id) || 0) > 30000));
  if (!pending.length) return;
  try {
    const profiles = await api.authenticated(`/rest/v1/perfis_app?select=id,cor_nome&id=in.(${pending.join(',')})`);
    if (!Array.isArray(profiles)) throw new Error('Cores indisponíveis');
    for (const person of profiles) {
      if (!pending.includes(person.id)) continue;
      const color = validColor(person.cor_nome);
      if (color) nameColors.set(person.id, color);
    }
    if (userProfile?.cor_nome) nameColors.set(api.user.id, validColor(userProfile.cor_nome));
    for (const id of pending) lastNameColorSync.set(id, now);
  } catch { /* A falta de uma cor não pode impedir a leitura das mensagens. */ }
}
async function syncTextColors(ids, force = false) {
  const now = Date.now();
  const pending = [...new Set(ids)].filter(id => typeof id === 'string'
    && /^[a-zA-Z0-9-]{1,64}$/.test(id) && (force || now - (lastTextColorSync.get(id) || 0) > 30000));
  if (!pending.length) return;
  try {
    const rows = await api.authenticated(`/rest/v1/cores_texto_chat?select=usuario_id,cor_texto&usuario_id=in.(${pending.join(',')})`);
    if (!Array.isArray(rows)) throw new Error('Cores indisponíveis');
    for (const id of pending) textColors.delete(id);
    for (const row of rows) {
      const color = NAME_COLORS.find(item => item.hex === validColor(row.cor_texto));
      if (color) textColors.set(row.usuario_id, color.hex);
    }
    for (const id of pending) lastTextColorSync.set(id, now);
  } catch { /* Mensagens continuam acessiveis se a personalizacao nao carregar. */ }
}
function renderNameColorOptions() {
  const target = $('name-color-options');
  target.replaceChildren();
  const selected = colorPickerKind === 'text' ? validColor(textColors.get(api.user.id) || '#FFFFFF') : validColor(userProfile?.cor_nome);
  $('name-color-demo').textContent = colorPickerKind === 'text' ? 'Sua mensagem ficará assim! 💬' : (userProfile?.nome?.trim() || 'Seu nome no Afinzer');
  $('name-color-demo').style.color = selected || '#f8e8ff';
  for (const color of NAME_COLORS) {
    const button = make('button', 'name-color-option');
    button.type = 'button';
    button.disabled = changingNameColor || changingTextColor;
    button.setAttribute('aria-pressed', String(selected === color.hex));
    const swatch = make('span', 'name-color-swatch');
    swatch.style.backgroundColor = color.hex;
    button.append(swatch, make('span', null, color.name));
    if (selected === color.hex) button.append(make('span', 'name-color-checked', '✓'));
    button.addEventListener('click', () => void (colorPickerKind === 'text' ? saveTextColor(color.hex) : saveNameColor(color.hex)));
    target.append(button);
  }
}
function openNameColorPicker(kind = 'name', feedbackId = 'chat-feedback') {
  if (!planVerified || !visualPremium()) {
    friendly('🎨 Escolher cores no chat é um recurso Premium.', false, feedbackId);
    return;
  }
  colorPickerKind = kind;
  $('name-color-title').textContent = kind === 'text' ? '🖌️ Escolha a cor do texto' : '🎨 Escolha a cor do nome';
  $('name-color-description').textContent = kind === 'text'
    ? 'Suas mensagens terão essa cor nos chats do site. O aplicativo continua funcionando normalmente.'
    : 'Sua cor de nome aparecerá no site e no aplicativo.';
  $('name-color-feedback').textContent = '';
  renderNameColorOptions();
  $('name-color-dialog').showModal();
}
async function saveTextColor(hex) {
  if (!planVerified || !isPremium || changingTextColor || !NAME_COLORS.some(color => color.hex === hex)) return;
  changingTextColor = true;
  renderNameColorOptions();
  $('name-color-feedback').textContent = 'Salvando sua cor de texto…';
  try {
    const rows = await api.authenticated('/rest/v1/cores_texto_chat?on_conflict=usuario_id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify({ usuario_id: api.user.id, cor_texto: hex })
    });
    if (!Array.isArray(rows) || !rows.some(row => row.usuario_id === api.user.id && validColor(row.cor_texto) === hex)) {
      throw new Error('Cor não confirmada');
    }
    textColors.set(api.user.id, hex);
    lastTextColorSync.set(api.user.id, Date.now());
    $('name-color-feedback').textContent = 'Cor salva! Suas mensagens aparecerão nessa cor no site.';
    if (activeChat?.ready) await loadMessages();
    await directFeature?.refresh();
  } catch {
    $('name-color-feedback').textContent = 'Não foi possível salvar a cor. Confirme seu Premium e tente novamente.';
  } finally {
    changingTextColor = false;
    renderNameColorOptions();
  }
}
async function saveNameColor(hex) {
  if (!planVerified || !NAME_COLORS.some(color => color.hex === hex) || changingNameColor) return;
  if (!isPremium) {
    return;
  }
  changingNameColor = true;
  renderNameColorOptions();
  $('name-color-feedback').textContent = 'Salvando sua cor…';
  try {
    const rows = await api.authenticated(`/rest/v1/usuarios?select=id,cor_nome&id=eq.${encodeURIComponent(api.user.id)}`, {
      method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ cor_nome: hex })
    });
    if (!Array.isArray(rows) || !rows.some(row => row.id === api.user.id && validColor(row.cor_nome) === hex)) {
      throw new Error('Cor não confirmada');
    }
    if (!userProfile) userProfile = {};
    userProfile.cor_nome = hex;
    nameColors.set(api.user.id, hex);
    $('name-color-feedback').textContent = 'Cor salva! Seu nome será exibido nessa cor no site e no aplicativo.';
    if (activeChat?.ready) await loadMessages();
  } catch {
    $('name-color-feedback').textContent = 'Não foi possível salvar a cor. Verifique seu plano e tente novamente.';
  } finally {
    changingNameColor = false;
    renderNameColorOptions();
  }
}
let selectedChatPerson=null;
function clearChatPerson(){
 selectedChatPerson=null;$('chat-person-preview').hidden=true;$('chat-person-content').replaceChildren();
}
function showChatPerson(person,context,chat){
 if(!context.stillAllowed())return;
 const target=$('chat-person-content'),id=person.id;target.replaceChildren();
 selectedChatPerson={id,chat,context};
 const photo=safePhoto(person.foto_url)|| (Array.isArray(person.fotos_perfil)?person.fotos_perfil.map(safePhoto).find(Boolean):null);
 const imageFrame=make('div','chat-person-photo');
 if(photo){const image=make('img');image.src=photo;image.alt='Foto de '+person.nome;image.referrerPolicy='no-referrer';imageFrame.append(image);}
 else imageFrame.append(make('span',null,'♡'));
 target.append(imageFrame,make('h3',null,person.nome||'Pessoa no Afinzer'));
 if(person.cidade_atual)target.append(make('p','chat-person-city',person.cidade_atual));
 if(Number.isInteger(person.idade_publica)&&person.idade_publica>=18)target.append(make('p','chat-person-city',person.idade_publica+' anos'));
 target.append(make('p','chat-person-status',context.status||'Na sala'));
 const music=make('div','chat-person-music');music.append(make('strong',null,'♫ Minha trilha sonora'));
 const track=make('div','chat-person-track');track.hidden=true;music.append(track,make('p','chat-person-empty','Nenhuma música compartilhada agora.'));target.append(music);selectedChatPerson.track=track;
 const button=make('button','primary-action','Mostrar perfil completo');button.type='button';button.addEventListener('click',()=>void openRoomParticipant(id,true));target.append(button);
 $('chat-person-preview').hidden=false;
 void refreshChatPersonMusic(id,chat,track);
}
async function refreshChatPersonMusic(id,chat,track){
 const [local,songs]=await Promise.all([getMusicTracks(api,[id]),getSpotifyTracks(api,[id])]);
 if(selectedChatPerson?.track!==track||activeChat!==chat||!selectedChatPerson.context.stillAllowed())return;
 if(local.has(id))renderMusicTrack(track,local.get(id));else renderSpotifyTrack(track,songs.get(id));
}
function resetRoomRoster(message = 'Conferindo presença…') {
  clearChatPerson();$('chat-rooms-preview').replaceChildren();$('chat-rooms-preview-status').textContent='';
  $('chat-roster-list').replaceChildren();
  $('chat-roster-count').textContent = '—';
  $('chat-roster-status').textContent = message;
}
let openingRoomProfile=false;
async function openRoomParticipant(id,full=false) {
  const chat=activeChat;
  if(!chat?.ready||!discoveries||!id||id===api.user.id||openingRoomProfile)return;
  openingRoomProfile=true;
  const verify=async()=>{
    if(activeChat!==chat||!chat.ready||blockedRoomAuthors.has(id))return null;
    const rows=await rpc('afinzer_presenca_sala',{p_sala_id:chat.id,p_visita:chat.presenceVisit,p_acao:'ping'});
    return activeChat===chat&&chat.ready&&Array.isArray(rows)?rows.find(p=>p.id===id)||null:null;
  };
  try {
    const person=await verify();
    if(!person){if(activeChat===chat)friendly('Este participante não está visível na sala agora. Pode estar off-line ou não ter mais conta disponível.',true,'chat-feedback');return;}
    await discoveries.openRoomProfile(id,{
      status:person.estado,
      preview:full?null:(profile,context)=>showChatPerson(profile,context,chat),
      stillAllowed:()=>activeChat===chat&&chat.ready&&!blockedRoomAuthors.has(id),
      verify,
      origin:chat.origin||'salas',
      feedback:(text)=>{if(activeChat===chat)friendly(text,true,'chat-feedback');}
    });
  }catch{if(activeChat===chat)friendly('Não foi possível conferir o perfil agora. Tente novamente.',true,'chat-feedback');}
  finally{openingRoomProfile=false;}
}
function roomPersonLink(id,label,cls) {
  const node=make('button',cls,label);
  node.type='button';
  node.classList.add('room-person-link');
  node.setAttribute('aria-label','Ver perfil de '+label);
  node.addEventListener('click',()=>void openRoomParticipant(id));
  return node;
}
function renderRoomRoster(rows, music = new Map(), localMusic = new Map()) {
  const nodes = [];
  for (const person of rows) {
    if (!person || typeof person.id !== 'string' || typeof person.nome !== 'string') continue;
    const status = ['Online', 'Ocupado', 'Ausente', 'Não perturbe'].includes(person.estado) ? person.estado : 'Online';
    const row = make('div', 'roster-person');
    row.setAttribute('role', 'listitem');
    const dot = make('span', 'roster-dot');
    dot.dataset.state = status;
    dot.setAttribute('aria-hidden', 'true');
    const info = make('div', 'roster-person-info');
    const name = person.id===api.user.id?make('strong','roster-name',person.nome+' (você)'):roomPersonLink(person.id,person.nome,'roster-name');
    const color = validColor(person.cor_nome);
    if (color) name.style.color = color;
    info.append(name, make('small', 'roster-person-status', status));
    const local=localMusic.get(person.id),song=music.get(person.id);
    if(local||song){const line=make('div','roster-music');if(local)renderMusicTrack(line,local,{compact:true});else renderSpotifyTrack(line,song,{compact:true});info.append(line);}
    row.append(dot, info);
    nodes.push(row);
  }
  if(selectedChatPerson){const picked=selectedChatPerson;const row=rows.find(person=>person.id===picked.id);if(!row||blockedRoomAuthors.has(picked.id)||!picked.context.stillAllowed())clearChatPerson();else if(localMusic.has(picked.id))renderMusicTrack(picked.track,localMusic.get(picked.id));else renderSpotifyTrack(picked.track,music.get(picked.id));}
  $('chat-roster-list').replaceChildren(...nodes);
  $('chat-roster-count').textContent = String(nodes.length);
  $('chat-roster-status').textContent = nodes.length ? 'Participantes visíveis · atualização a cada 15s' : 'Nenhum participante visível nesta sala.';
}
async function updateRoomRoster(chat) {
  if (!chat?.ready || activeChat !== chat || chat.presencePending || document.hidden) return;
  const request = rpc('afinzer_presenca_sala', { p_sala_id: chat.id, p_visita: chat.presenceVisit, p_acao: 'ping' });
  chat.presencePending = request;
  try {
    const rows = await request;
    if (activeChat !== chat || !chat.ready) return;
    if (!Array.isArray(rows)) throw new Error('Presença indisponível');
    const ids=rows.map(person=>person.id);const [music,localMusic]=await Promise.all([getSpotifyTracks(api,ids),getMusicTracks(api,ids)]);
    if(activeChat===chat && chat.ready){renderRoomRoster(rows,music,localMusic);if(chat.suggestionCounts)void updateRoomCounts(chat.suggestionCounts,()=>activeChat===chat&&chat.ready);}
  } catch {
    if (activeChat === chat) resetRoomRoster('Não foi possível atualizar a presença. Tentaremos novamente.');
  } finally {
    if (chat.presencePending === request) chat.presencePending = null;
  }
}
async function leaveRoomRoster(chat) {
  if (!chat?.presenceVisit) return;
  if (chat.presencePending) await chat.presencePending.catch(() => {});
  await rpc('afinzer_presenca_sala', { p_sala_id: chat.id, p_visita: chat.presenceVisit, p_acao: 'sair' }).catch(() => {});
}
async function openChat(room) {
  await leavingChat;
  if (activeChat) await leaveChat();
  if (room.expira_em && new Date(room.expira_em).getTime() <= Date.now()) {
    friendly('O prazo desta sala terminou. Escolha outra sala ativa.', true, 'rooms-feedback');
    if (isRoomList(currentView)) void loadRooms();
    return;
  }
  if (!planVerified || (!isPublicChat(room) && !isPremium && !isSubjectRoom(room))) {
    friendly(!planVerified ? 'Não foi possível conferir seu plano. Entre novamente.' : 'Esta sala é exclusiva para assinantes Premium.', true);
    return;
  }
  $('chat-title').textContent = room.name;
  $('chat-time').textContent = 'Conferindo acesso…';
  $('chat-room-countdown').hidden = true;
  $('chat-room-countdown').textContent = '';
  $('chat-expiration-warning').hidden = true;
  $('chat-expiration-warning').textContent = '';
  $('chat-back').textContent = '← Voltar';
  lastChatOrigin = room.origin || 'conversas';
  $('chat-messages').replaceChildren(make('p', 'chat-empty', 'Preparando sua conversa…'));
  $('chat-input').value = '';
  setChatEnabled(false);
  friendly('Verificando seu acesso à conversa…', false, 'chat-feedback');
  resetRoomRoster();
  activeChat = { ...room, ready: false, presenceVisit: crypto.randomUUID(), presencePending: null };
  const chat = activeChat;
  showView('chat');
  try {
    await restriction();
    const allowed = await rpc(roomTimeRpc(room), roomTimePayload(room, 'entrar'));
    if (activeChat !== chat) return;
    if (allowed?.permitido !== true) {
      friendly(allowed?.motivo === 'expired'
        ? '⏰ O prazo desta sala terminou. Volte às salas para escolher outra.'
        : isPublicChat(room) || isSubjectRoom(room)
        ? 'Seus 30 minutos compartilhados entre Nacional BR, Mundial e salas por assunto terminaram. Volte amanhã ou escolha Premium.'
        : 'Essa sala exige uma conta Premium ativa.', true, 'chat-feedback');
      await leaveChat();
      return;
    }
    chat.ready = true;
    void loadChatRoomSuggestions(chat);
    void updateRoomRoster(chat);
    $('chat-time').textContent = chatAccessText(allowed);
    friendly('', false, 'chat-feedback');
    setChatEnabled(true);
    if (room.expira_em) {
      updateChatRoomCountdown();
      chatCountdownTicker = setInterval(updateChatRoomCountdown, 1000);
    }
    await loadMessages();
    if (activeChat !== chat || !chat.ready) return;
    chatPoll = setInterval(() => { void loadMessages(); }, 6500);
    chatHeartbeat = setInterval(() => { void heartbeat(); }, 15000);
    $('chat-input').focus();
  } catch (err) {
    if (activeChat !== chat) return;
    friendly(err.message === 'Sua conta está bloqueada.' || err.message === 'Sua conta está temporariamente suspensa.'
      ? err.message
      : 'Não foi possível liberar a conversa. Confira sua conexão e tente novamente.', true, 'chat-feedback');
    await leaveChat();
  }
}

function updateChatRoomCountdown() {
  const chat = activeChat;
  const target = $('chat-room-countdown');
  const warning = $('chat-expiration-warning');
  const remaining = roomCountdown(chat?.expira_em);
  if (!remaining) {
    target.hidden = true;
    warning.hidden = true;
    return;
  }
  target.hidden = false;
  target.textContent = `⏳ Sala encerra em ${remaining.text}`;
  target.classList.toggle('ending-soon', remaining.phase === 'warning' || remaining.phase === 'final');
  target.classList.toggle('ending-now', remaining.phase === 'expired');
  warning.hidden = remaining.phase === 'normal';
  warning.textContent = remaining.phase === 'expired'
    ? '⏰ O tempo da sala terminou. A conversa foi encerrada.'
    : remaining.phase === 'final'
      ? '🚨 Falta menos de 1 minuto! Conclua sua mensagem antes que a sala encerre.'
      : remaining.phase === 'warning'
        ? '⚠️ Atenção: faltam 15 minutos ou menos para o encerramento da sala.' : '';
  if (remaining.phase === 'expired' && chat?.ready) void endExpiredChat();
}
async function endExpiredChat() {
  const chat = activeChat;
  if (!chat?.ready || expiredChatClosing) return;
  expiredChatClosing = true;
  try {
    await leaveChat();
    if (currentView !== 'chat') return;
    $('chat-time').textContent = '⏰ Sala encerrada';
    $('chat-room-countdown').textContent = '⏳ Sala encerrou: 00:00:00';
    $('chat-expiration-warning').hidden = false;
    $('chat-expiration-warning').textContent = '⏰ O tempo da sala terminou. Você pode voltar e escolher outra sala.';
    $('chat-back').textContent = '← Voltar às salas';
    friendly('Esta sala foi encerrada no horário previsto. O envio de mensagens foi desativado.', true, 'chat-feedback');
  } finally {
    expiredChatClosing = false;
  }
}
async function heartbeat() {
  const chat = activeChat;
  if (!chat?.ready || document.hidden) return;
  if (chat.expira_em && new Date(chat.expira_em).getTime() <= Date.now()) {
    await endExpiredChat();
    return;
  }
  try {
    await restriction();
    const state = await rpc(roomTimeRpc(chat), roomTimePayload(chat, 'ping'));
    if (activeChat !== chat) return;
    if (state?.permitido !== true) {
      if (state?.motivo === 'expired') {
        await endExpiredChat();
        return;
      }
      friendly('Seu tempo de hoje terminou. A conversa foi pausada.', true, 'chat-feedback');
      await leaveChat();
      return;
    }
    $('chat-time').textContent = chatAccessText(state);
    void updateRoomRoster(chat);
  } catch (err) {
    if (activeChat !== chat) return;
    friendly(err.message === 'Sua conta está bloqueada.' || err.message === 'Sua conta está temporariamente suspensa.'
      ? err.message
      : 'Não foi possível confirmar sua sessão. Entre novamente na sala.', true, 'chat-feedback');
    await leaveChat();
  }
}

async function leaveChat() {
  const chat = activeChat;
  if (!chat) return leavingChat;
  activeChat = null;
  if (selectedRoomMessage?.chat === chat) { $('chat-message-actions').close(); selectedRoomMessage = null; }
  resetRoomRoster('Conversa encerrada.');
  clearInterval(chatPoll);
  clearInterval(chatHeartbeat);
  clearInterval(chatCountdownTicker);
  chatPoll = null;
  chatHeartbeat = null;
  chatCountdownTicker = null;
  setChatEnabled(false);
  if (chat.ready) {
    leavingChat = Promise.all([rpc(roomTimeRpc(chat), roomTimePayload(chat, 'sair')).catch(() => {}), leaveRoomRoster(chat)]);
    await leavingChat;
  }
}

let selectedRoomMessage = null;
const hiddenRoomMessages = new Set();
const blockedRoomAuthors = new Set();
function openMessageActions(message, chat) {
  if (activeChat !== chat || message.id_remetente === api.user.id || !message.id) return;
  selectedRoomMessage = { message, chat };
  $('chat-safety-author').textContent = message.nome_remetente || 'Pessoa no Afinzer';
  $('chat-safety-text').textContent = message.conteudo || '';
  $('chat-report-form').hidden = true;
  $('chat-report-reason').value = '';
  $('chat-report-details').value = '';
  $('chat-safety-feedback').textContent = '';
  $('chat-report-submit').disabled = false;
  $('chat-block-author').disabled = false;
  $('chat-message-actions').showModal();
}
async function submitMessageReport(event) {
  event.preventDefault();
  const selected = selectedRoomMessage;
  if (!selected || activeChat !== selected.chat || $('chat-report-submit').disabled) return;
  const reason = $('chat-report-reason').value;
  const details = $('chat-report-details').value.trim();
  if (!reason || (reason === 'Outro motivo' && details.length < 3)) {
    $('chat-safety-feedback').textContent = 'Escolha o motivo e descreva o ocorrido quando necessário.';
    return;
  }
  $('chat-report-submit').disabled = true;
  try {
    const result = await rpc('afinzer_denunciar_mensagem', { p_mensagem_id: selected.message.id, p_motivo: reason, p_detalhes: details });
    if (result?.enviada !== true) throw new Error('Denúncia não confirmada');
    if (selectedRoomMessage !== selected) return;
    $('chat-report-form').hidden = true;
    $('chat-safety-feedback').textContent = result.duplicada ? 'Esta mensagem já foi denunciada por você.' : 'Denúncia enviada para análise da moderação.';
  } catch {
    if (selectedRoomMessage === selected) $('chat-safety-feedback').textContent = 'Não foi possível confirmar a denúncia. A mensagem pode ter sido removida ou sua sessão encerrada.';
  } finally {
    if (selectedRoomMessage === selected) $('chat-report-submit').disabled = false;
  }
}
async function blockRoomAuthor() {
  const selected = selectedRoomMessage;
  if (!selected || activeChat !== selected.chat || $('chat-block-author').disabled) return;
  const id = selected.message.id_remetente;
  if (!window.confirm('Bloquear esta pessoa? As mensagens dela deixarão de aparecer para você.')) return;
  $('chat-block-author').disabled = true;
  try {
    await api.authenticated('/rest/v1/bloqueios_usuario?on_conflict=bloqueador_id,bloqueado_id', {
      method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify({ bloqueador_id: api.user.id, bloqueado_id: id })
    });
    const rows = await api.authenticated(`/rest/v1/bloqueios_usuario?select=bloqueado_id&bloqueador_id=eq.${encodeURIComponent(api.user.id)}&bloqueado_id=eq.${encodeURIComponent(id)}`);
    if (!Array.isArray(rows) || !rows.some(row => row.bloqueado_id === id)) throw new Error('Bloqueio não confirmado');
    blockedRoomAuthors.add(id);
    if(selectedChatPerson?.id===id)clearChatPerson();
    if (selectedRoomMessage === selected) {
      $('chat-message-actions').close();
      selectedRoomMessage = null;
      friendly('Usuário bloqueado.', false, 'chat-feedback');
    }
    if (activeChat === selected.chat) {
      await loadMessages();
      void updateRoomRoster(selected.chat);
    }
  } catch {
    if (selectedRoomMessage === selected) $('chat-safety-feedback').textContent = 'Não foi possível confirmar o bloqueio. Tente novamente.';
  } finally {
    if (selectedRoomMessage === selected) $('chat-block-author').disabled = false;
  }
}
async function loadMessages() {
  const chat = activeChat;
  if (!chat?.ready || chatFetching) return;
  chatFetching = true;
  try {
    const id = encodeURIComponent(chat.id);
    const records = await api.authenticated(`/rest/v1/mensagens?select=id,created_at,conteudo,id_remetente,nome_remetente,fonte_chat,tamanho_chat,negrito_chat,italico_chat,sublinhado_chat&sala_id=eq.${id}&order=created_at.desc&limit=60`);
    const authorIds = (Array.isArray(records) ? records : []).map(message => message.id_remetente);
    await Promise.all([syncNameColors(authorIds), syncTextColors(authorIds)]);
    if (activeChat !== chat) return;
    const target = $('chat-messages');
    const previousTop=target.scrollTop||0;
    const wasNearBottom = !chat.messagesLoaded || target.scrollHeight - target.scrollTop - target.clientHeight < 32;
    const elements = [];
    for (const message of (Array.isArray(records) ? records.slice().reverse() : [])) {
      if (hiddenRoomMessages.has(message.id) || blockedRoomAuthors.has(message.id_remetente)) continue;
      const mine = message.id_remetente === api.user.id;
      const bubble = make('article', mine ? 'chat-bubble mine' : 'chat-bubble');
      const author = mine||!message.id_remetente?make('div','message-meta',mine?'Você':(message.nome_remetente||'Pessoa no Afinzer')):roomPersonLink(message.id_remetente,message.nome_remetente||'Pessoa no Afinzer','message-meta');
      const authorColor = nameColors.get(message.id_remetente);
      if (authorColor) author.style.color = authorColor;
      const heading = make('div', 'message-heading');
      const when = formatChatDateTime(message.created_at);
      if (when) {
        const stamp = make('time', 'message-time', when);
        stamp.dateTime = message.created_at;
        heading.append(stamp);
      }
      heading.append(author);
      if (mine) {
        const remove = make('button', 'message-delete delete-action', '🗑 Apagar');
        remove.type = 'button';
        remove.setAttribute('aria-label', 'Apagar minha mensagem para todos');
        remove.addEventListener('click', async () => {
          if (remove.disabled || !window.confirm('Apagar esta mensagem definitivamente para todos os participantes da sala?')) return;
          remove.disabled = true;
          try {
            const deleted = await api.authenticated(`/rest/v1/mensagens?id=eq.${encodeURIComponent(message.id)}&id_remetente=eq.${encodeURIComponent(api.user.id)}&select=id`, {
              method: 'DELETE', headers: { Prefer: 'return=representation' }
            });
            if (!Array.isArray(deleted) || deleted.length !== 1 || deleted[0].id !== message.id) throw new Error('Exclusão não confirmada');
            if (activeChat === chat) await loadMessages();
          } catch {
            if (activeChat === chat) friendly('Não foi possível apagar esta mensagem.', true, 'chat-feedback');
            remove.disabled = false;
          }
        });
        heading.append(remove);
      } else if (message.id && message.id_remetente) {
        const actions = make('button', 'chat-message-actions-button', '⋯');
        actions.type = 'button';
        actions.setAttribute('aria-label', 'Opções da mensagem: denunciar, bloquear ou ocultar');
        actions.addEventListener('click', () => openMessageActions(message, chat));
        heading.append(actions);
      }
      bubble.append(heading);
      const content = make('p', 'message-text', message.conteudo || '');
      const bodyColor = textColors.get(message.id_remetente);
      if (bodyColor && !simplifiedChat) content.style.color = bodyColor;
      const format = simplifiedChat ? CHAT_DEFAULT_FORMAT : normalizedChatFormat(message);
      content.textContent=displayChatText(message.conteudo||'',format.fonte_chat);
      content.style.textDecoration=format.sublinhado_chat?'underline':'none';
      content.style.overflowWrap='anywhere';
      content.style.fontFamily = CHAT_FONT_FAMILIES[format.fonte_chat];
      content.style.fontSize = `${format.tamanho_chat}px`;
      content.style.fontWeight = format.negrito_chat ? '800' : '400';
      content.style.fontStyle = format.italico_chat ? 'italic' : 'normal';
      bubble.append(content);
      elements.push(bubble);
    }
    if (!elements.length) elements.push(make('p', 'chat-empty', 'Ainda não há mensagens nesta conversa. Que tal dar o primeiro oi?'));
    target.replaceChildren(...elements);
    if (wasNearBottom) target.scrollTop = target.scrollHeight;
    else target.scrollTop=previousTop;
    chat.messagesLoaded=true;
  } catch {
    if (activeChat === chat) friendly('As mensagens não puderam ser atualizadas. Vamos tentar novamente.', true, 'chat-feedback');
  } finally {
    chatFetching = false;
  }
}

async function sendMessage(event) {
  event.preventDefault();
  const chat = activeChat;
  const input = $('chat-input');
  const draft = input.value.trim();
  if (chat?.expira_em && roomCountdown(chat.expira_em)?.seconds === 0) {
    await endExpiredChat();
    return;
  }
  if (!chat?.ready || !draft || chatSending) return;
  if(Array.from(draft).length>500||(draft.match(/\n/g)||[]).length>3){friendly('Até 500 caracteres e 3 quebras de linha por mensagem.',true,'chat-feedback');return;}
  if(Date.now()-lastRoomSend<1000){friendly('Aguarde um instante antes de enviar outra mensagem.',true,'chat-feedback');return;}
  chatSending = true;
  $('chat-send').disabled = true;
  try {
    const body = {
      conteudo: draft,
      id_remetente: api.user.id,
      nome_remetente: userProfile?.nome?.trim() || 'Pessoa no Afinzer',
      sala_id: chat.id,
      ...outgoingChatFormat(chatMessageFormat)
    };
    await api.authenticated('/rest/v1/mensagens', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(body)
    });
    lastRoomSend=Date.now();
    // Se o usuario comecou a proxima mensagem, o novo texto permanece intacto.
    if (input.value.trim() === draft) input.value = '';
    previewChatFormat();
    friendly('', false, 'chat-feedback');
    await loadMessages();
  } catch {
    if (activeChat === chat) friendly('Não foi possível enviar. Seu texto foi preservado para tentar novamente.', true, 'chat-feedback');
  } finally {
    chatSending = false;
    $('chat-send').disabled = !activeChat?.ready;
  }
}

async function changeTestPlan(mode) {
  if (!testAllowed || !planVerified || switchingTestPlan || !['real','free','premium'].includes(mode)) return;
  if (mode === previewPlan) return;
  switchingTestPlan = true;
  $('preview-plan').disabled = true;
  if (['chat','cegas'].includes(currentView)) showView(activeChat?.origin || 'conversas');
  await leavingChat;
  friendly(`Aplicando ${mode === 'real' ? 'o plano original' : `o modo ${mode === 'free' ? 'Free' : 'Premium'} de teste`}…`, false);
  try {
    const result = await rpc('definir_plano_teste', { p_modo: mode });
    const expectedPremium = mode === 'real' ? originalPremium : mode === 'premium';
    if (result?.autorizado !== true || result?.modo !== mode || result?.premium_efetivo !== expectedPremium) {
      throw new Error('Estado não confirmado');
    }
    location.reload();
  } catch {
    friendly('Não foi possível confirmar a troca de plano de teste. Tente novamente.', true);
    $('preview-plan').value = previewPlan;
  } finally {
    switchingTestPlan = false;
    $('preview-plan').disabled = false;
  }
}

export async function initWebApp(context) {
  api = context;
  initSpotify(api);
  initLocalMusic(api);
  for (const country of COUNTRIES) {
    const label = `${country.flag} ${country.name}`;
    for (const id of ['rooms-country-filter','create-room-country']) { const option=make('option',null,label); option.value=country.code; $(id).append(option); }
  }
  for (const language of ROOM_LANGUAGES) { const option=make('option',null,language); option.value=language; $('create-room-language').append(option); }
  $('create-room-language').value='Qualquer idioma';
  $('rooms-country-filter').addEventListener('change',()=>{roomsPage=1; void loadRooms();});
  let roomCityPickerPromise;
  function ensureRoomCityPicker() {
    if (!roomCityPickerPromise) {
      roomCityPickerPromise = configureCitySelectors([
        { field: 'create-room-detail', prefix: 'create-room-city' }
      ]).then(ready => {
        if (!ready) roomCityPickerPromise = null;
        return ready;
      });
    }
    return roomCityPickerPromise;
  }
  function configureRoomType() {
    const byCity = $('create-room-type').value === 'cidade';
    const intl = $('create-room-type').value === 'internacional';
    $('create-room-international-fields').hidden = !intl;
    $('create-room-country').required = intl;
    $('create-room-detail').required = !intl;
    $('create-room-detail').hidden = intl;
    $('create-room-detail-label').hidden = intl;
    const detail = $('create-room-detail');
    $('create-room-city-state').value = '';
    $('create-room-city-search').value = '';
    $('create-room-city-search').disabled = true;
    $('create-room-city-results').replaceChildren();
    $('create-room-city-results').hidden = true;
    $('create-room-city-hint').textContent = 'Escolha primeiro o estado.';
    $('create-room-title').textContent = intl ? '＋ Criar sala internacional' : byCity ? '＋ Criar sala por cidade' : '＋ Criar sala por assunto';
    $('create-room-detail-label').textContent = byCity ? 'Cidade escolhida' : 'Assunto da sala';
    $('create-room-city-fields').hidden = !byCity;
    detail.value = '';
    detail.readOnly = byCity;
    detail.placeholder = byCity ? 'Selecione o estado e a cidade na lista abaixo' : 'Ex.: Música, viagens, filmes…';
    if (byCity) void ensureRoomCityPicker();
  }
  function resetRoomDialog() {
    $('create-room-form').reset();
    const world=currentView==='internacionais';
    $('room-type-international').hidden=!world; $('room-type-international').disabled=!world;
    $('room-type-city').hidden=world; $('room-type-city').disabled=world;
    $('room-type-subject').hidden=world; $('room-type-subject').disabled=world;
    $('create-room-type').value = world ? 'internacional' : roomFilter === 'cidade' ? 'cidade' : 'assunto';
    $('create-room-country').value=roomFilter==='internacional'?$('rooms-country-filter').value:'';
    $('create-room-language').value='Qualquer idioma';
    configureRoomType();
  }
  $('app-home').addEventListener('click', () => showView('inicio'));
  $('soundtrack-settings-open').addEventListener('click',()=> $('afinzer-music-settings').scrollIntoView({block:'start',behavior:'auto'}));
  $('preview-plan').addEventListener('change', event => void changeTestPlan(event.target.value));
  $('preview-return-real').addEventListener('click', () => void changeTestPlan('real'));
  document.querySelectorAll('[data-view]').forEach(button => {
    button.addEventListener('click', () => {
      if (button.dataset.roomEntry === 'internacional') {
        roomFilter='internacional'; roomsPage=1; roomSearch=''; $('rooms-search').value=''; $('rooms-country-filter').value='';
      }
      showView(button.dataset.view);
    });
  });
  $('open-national').addEventListener('click', () => void openChat({ id: 'Global', name: 'Chat Nacional BR', origin: 'nacional' }));
  $('open-global').addEventListener('click', () => void openChat({ id: 'Mundial', name: 'Chat Mundial', origin: 'mundial' }));
  const openBlind = () => {
    if (!planVerified || !isPremium) {
      friendly('🎭 Conversa às Cegas é exclusiva do Premium.', true);
      if (isRoomList(currentView)) friendly('🎭 Conversa às Cegas exige Premium.', true, 'rooms-feedback');
      return;
    }
    showView('cegas');
  };
  $('conversas-blind').addEventListener('click', openBlind);
  $('rooms-search').addEventListener('input', event => {
    roomSearch = event.target.value;
    roomsPage = 1;
    renderRooms();
    clearTimeout(roomSearchTimer);
    roomSearchTimer = setTimeout(() => { if (isRoomList(currentView)) void loadRooms(); }, 350);
  });
  document.querySelectorAll('[data-room-filter]').forEach(button => {
    button.addEventListener('click', () => {
      roomFilter = button.dataset.roomFilter;
      roomsPage = 1;
      renderRooms();
      void loadRooms();
    });
  });
  $('rooms-previous').addEventListener('click', () => { if (roomsPage > 1) { roomsPage--; void loadRooms(); } });
  $('rooms-next').addEventListener('click', () => { if (roomsHasNext) { roomsPage++; void loadRooms(); } });
  $('rooms-create').addEventListener('click', () => {
    if (!planVerified || !isPremium) {
      friendly('Criar salas exige uma conta Premium ativa.', false, 'rooms-feedback');
      return;
    }
    $('create-room-feedback').textContent = '';
    resetRoomDialog();
    $('create-room-dialog').showModal();
  });
  $('rooms-rules').addEventListener('click', () => window.alert(
    'Salas Vivas do Afinzer\n\nFree: 30 minutos diários compartilhados entre Chat Nacional BR, Mundial e salas por assunto.\n\nPremium: Chat Nacional BR, Mundial e salas ilimitados. Salas por cidade e criação de salas são Premium.\n\nNovas salas duram 2, 3, 6, 12 ou 24 horas, conforme a duração escolhida. Após o vencimento, desaparecem automaticamente da lista.\n\nEscolha a cor do seu nome no chat; alterar a cor é um recurso Premium.'
  ));
  $('create-room-close').addEventListener('click', () => $('create-room-dialog').close());
  $('create-room-type').addEventListener('change', configureRoomType);
  $('create-room-form').addEventListener('submit', createRoom);
  $('chat-safety-close').addEventListener('click', () => { $('chat-message-actions').close(); selectedRoomMessage = null; });
  $('chat-report-open').addEventListener('click', () => { $('chat-report-form').hidden = false; });
  $('chat-report-form').addEventListener('submit', submitMessageReport);
  $('chat-block-author').addEventListener('click', blockRoomAuthor);
  $('chat-hide-message').addEventListener('click', () => {
    const selected = selectedRoomMessage;
    if (!selected || activeChat !== selected.chat) return;
    hiddenRoomMessages.add(selected.message.id);
    $('chat-message-actions').close();
    selectedRoomMessage = null;
    friendly('Mensagem ocultada só para você nesta sessão.', false, 'chat-feedback');
    void loadMessages();
  });
  $('chat-back').addEventListener('click', () => showView(activeChat?.origin || lastChatOrigin));
  $('chat-person-clear').addEventListener('click',clearChatPerson);
  $('chat-rooms-all').addEventListener('click',()=>showView(chatRoomOrigin(activeChat)));
  $('chat-name-color').addEventListener('click', () => openNameColorPicker('name'));
  $('chat-text-color').addEventListener('click', () => openNameColorPicker('text'));
  $('direct-name-color').addEventListener('click', () => openNameColorPicker('name', 'direct-feedback'));
  $('direct-text-color').addEventListener('click', () => openNameColorPicker('text', 'direct-feedback'));
  $('name-color-close').addEventListener('click', () => $('name-color-dialog').close());
  $('wallpaper-chat-open').addEventListener('click', openWallpaperPicker);
  $('wallpaper-profile-open').addEventListener('click', openWallpaperPicker);
  $('wallpaper-close').addEventListener('click', () => $('wallpaper-dialog').close());
  $('wallpaper-file').addEventListener('change', event => void uploadWallpaper(event));
  $('chat-form').addEventListener('submit', sendMessage);
  initChatFormat();
  $('chat-input').addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.repeat || event.keyCode === 229) return;
    event.preventDefault();
    if (!$('chat-input').disabled && !chatSending && $('chat-input').value.trim()) $('chat-form').requestSubmit();
  });
  initChatEmojis($, make);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && activeChat) showView(activeChat.origin);
  });
  window.addEventListener('pagehide', () => { if (activeChat) void leaveChat(); });
  await Promise.all([loadProfile(), loadPlan()]);
  await syncTextColors([api.user.id]);
  directFeature = initDirectConversations({ $, api, rpc, make, getAccess: () => planVerified && isPremium,
    restriction, showView, getColors: async ids => {
      await Promise.all([syncNameColors(ids), syncTextColors(ids)]);
      return { nameColors, textColors };
    } });
  communityFeature = initCommunity({ $, api, make, safePhoto, restriction,
    premium: () => planVerified && isPremium, showView });
  discoveries = initDiscoveries({ api, rpc, make, safePhoto, friendly, premium: planVerified && isPremium,
    onDirectChat: person => directFeature.open(person),
    onPersonShown: (person, target) => communityFeature.renderMural(person, target) });
  blindFeature = initBlindConversations({ $, rpc, api,
    getAccess: () => planVerified && isPremium,
    restriction, leaveView: () => showView('conversas') });
  friendly('');
  const start = location.hash.slice(1);
  window.removeEventListener?.('popstate',restoreAppView);
  window.addEventListener('popstate',restoreAppView);
  showView(start !== 'chat' && sections.has(start) ? start : 'deck',{historyMode:'replace'});
}
