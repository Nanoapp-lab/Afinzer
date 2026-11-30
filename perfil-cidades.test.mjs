import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { configureCitySelectors, loadBrazilianCities } from './perfil-cidades.mjs';

class FakeNode {
  constructor() {
    this.value = '';
    this.textContent = '';
    this.disabled = false;
    this.hidden = false;
    this.readOnly = true;
    this.children = [];
    this.handlers = {};
  }
  append(child) { this.children.push(child); }
  replaceChildren(...children) { this.children = children; }
  addEventListener(name, handler) { this.handlers[name] = handler; }
  fire(name) { this.handlers[name]?.(); }
  focus() {}
}

const elements = new Map();
const byId = id => {
  if (!elements.has(id)) elements.set(id, new FakeNode());
  return elements.get(id);
};
globalThis.document = {
  getElementById: byId,
  createElement: () => new FakeNode()
};
const cities = JSON.parse(await readFile(new URL('./cidades_brasil.json', import.meta.url), 'utf8'));
let loadCount = 0;
globalThis.fetch = async () => {
  loadCount++;
  return { ok: true, json: async () => cities };
};

byId('profile-city').value = 'Campinas-SP';
assert.equal(await configureCitySelectors(), true, 'Lista brasileira deve carregar');
assert.equal((await loadBrazilianCities()).length, 27, 'Todas as 27 UFs são reconhecidas');
assert.equal(loadCount, 1, 'Lista compartilhada é carregada apenas uma vez');

const state = byId('city-current-state');
const search = byId('city-current-search');
const results = byId('city-current-results');
const city = byId('profile-city');
const hint = byId('city-current-hint');
assert.equal(state.children.length, 28, 'Estado exibe opção inicial e 27 UFs');
assert.equal(state.value, 'SP', 'UF salva no perfil é restaurada');
assert.equal(search.disabled, false, 'Busca é liberada quando existe UF');
assert.equal(results.hidden, false, 'Lista fica visível sem digitar nada');
assert.equal(results.children.length, 80, 'Mostra as primeiras cidades, mesmo sem busca');

search.value = 'aguas de sao pedro';
search.fire('input');
assert.ok(results.children.some(option => option.value === 'Águas de São Pedro'), 'Busca ignora acentos');
results.value = 'Águas de São Pedro';
results.fire('change');
assert.equal(city.value, 'Águas de São Pedro - SP', 'Cidade e UF selecionadas são salvas no formulário');

state.value = 'MG';
state.fire('change');
assert.equal(city.value, '', 'Mudar estado invalida a cidade anteriormente escolhida');
assert.equal(results.hidden, false, 'Novo estado exibe sua lista imediatamente');
assert.match(hint.textContent, /cidades|cidade/, 'Instrução acompanha a lista');
byId('city-current-clear').fire('click');
assert.equal(city.value, '', 'Limpar não mantém uma cidade antiga');
console.log('OK: 27 UFs, pesquisa sem acento, lista inicial e seleção válida no perfil.');
