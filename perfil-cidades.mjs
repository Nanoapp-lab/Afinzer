function normalize(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
}

function byId(id) { return document.getElementById(id); }

let citiesPromise;
export function loadBrazilianCities() {
  if (!citiesPromise) {
    citiesPromise = (async () => {
      const url = new URL('./cidades_brasil.json', import.meta.url);
      const response = await fetch(url, { cache: 'no-cache' });
      if (!response.ok) throw new Error('Lista de cidades indisponível');
      const json = await response.json();
      if (!Array.isArray(json.estados) || json.estados.length !== 27
        || json.estados.some(state => !state.sigla || !Array.isArray(state.cidades))) {
        throw new Error('Lista de cidades incompleta');
      }
      return json.estados;
    })().catch(error => {
      // Uma falha transitória não fica memorizada: outra visita pode tentar de novo.
      citiesPromise = null;
      throw error;
    });
  }
  return citiesPromise;
}

export async function configureCitySelectors(configs = [
    { field: 'profile-city', prefix: 'city-current' },
    { field: 'profile-origin', prefix: 'city-origin' }
  ]) {
  let states;
  try {
    states = await loadBrazilianCities();
  } catch {
    configs.forEach(({ field, prefix }) => {
      byId(field).readOnly = false;
      byId(`${prefix}-state`).disabled = true;
      byId(`${prefix}-search`).disabled = true;
      byId(`${prefix}-hint`).textContent = 'Não foi possível carregar as cidades. Recarregue a página para tentar de novo; por enquanto, digite manualmente.';
    });
    return false;
  }

  for (const { field, prefix } of configs) {
    const text = byId(field);
    const uf = byId(`${prefix}-state`);
    const search = byId(`${prefix}-search`);
    const results = byId(`${prefix}-results`);
    const hint = byId(`${prefix}-hint`);
    const clear = byId(`${prefix}-clear`);

    const currentlySavedUF = /\s*[-–/]\s*([A-Z]{2})$/.exec(text.value.trim())?.[1];
    uf.replaceChildren();
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'Selecione a UF';
    uf.append(placeholder);
    for (const state of states) {
      const item = document.createElement('option');
      item.value = state.sigla;
      item.textContent = `${state.nome} (${state.sigla})`;
      uf.append(item);
    }
    if (currentlySavedUF) uf.value = currentlySavedUF;
    search.disabled = !uf.value;

    const render = () => {
      results.replaceChildren();
      const query = normalize(search.value.trim());
      const state = states.find(item => item.sigla === uf.value);
      if (!state) {
        results.hidden = true;
        hint.textContent = 'Escolha primeiro o estado.';
        return;
      }
      const allMatched = state.cidades.filter(city => normalize(city).includes(query));
      const matched = allMatched.slice(0, 80);
      for (const city of matched) {
        const item = document.createElement('option');
        item.value = city;
        item.textContent = city;
        results.append(item);
      }
      results.hidden = matched.length === 0;
      hint.textContent = !matched.length ? 'Nenhuma cidade encontrada. Tente outra busca.'
        : allMatched.length > matched.length
          ? `Exibindo ${matched.length} de ${allMatched.length} cidades. Pesquise pelo nome para encontrar a sua.`
          : `${matched.length} cidade(s). Clique na sua cidade na lista.`;
    };

    uf.addEventListener('change', () => {
      search.disabled = !uf.value;
      search.value = '';
      results.hidden = true;
      // A state change is incomplete until a city is chosen. Do not submit an old city.
      text.value = '';
      render();
      if (uf.value) search.focus();
    });
    search.addEventListener('input', render);
    results.addEventListener('change', () => {
      if (!results.value || !uf.value) return;
      text.value = `${results.value} - ${uf.value}`;
      results.hidden = true;
      search.value = '';
      hint.textContent = `Cidade escolhida: ${text.value}`;
    });
    clear.addEventListener('click', () => {
      text.value = '';
      search.value = '';
      render();
    });
    render();
  }
  return true;
}
