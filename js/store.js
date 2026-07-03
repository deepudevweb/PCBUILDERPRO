// PCCRAFT — state, persistence, share links
export const CATS = ['cpu','gpu','motherboard','ram','storage','psu','case','cooler','fans','monitor','keyboard','mouse','headset','desk','chair','accessory'];
export const CORE = ['cpu','motherboard','ram','gpu','storage','psu','case','cooler'];
export const SETUP_CATS = ['monitor','keyboard','mouse','headset','desk','chair','accessory'];

export const state = {
  data: { parts: [], games: [], presets: [], meta: {} },
  byId: new Map(),
  tab: 'builder',
  category: 'cpu',
  search: '', maxPrice: 250000, sort: 'rec',
  build: Object.fromEntries(CATS.map(c => [c, null])),
  selected: null,
  compare: [],
  favorites: new Set(),
  beginner: false,
  celebrated: false
};

export async function loadData() {
  const [p, g, pr] = await Promise.all([
    fetch('data/parts.json').then(r => r.json()),
    fetch('data/games.json').then(r => r.json()),
    fetch('data/presets.json').then(r => r.json())
  ]);
  state.data.meta = p.meta;
  state.data.parts = p.parts;
  state.data.games = g.games;
  state.data.presets = pr.presets;
  p.parts.forEach(x => state.byId.set(x.id, x));
  try { state.favorites = new Set(JSON.parse(localStorage.getItem('pccraft.favs') || '[]')); } catch (e) { /* noop */ }
  loadFromHash();
}

export function buildIds() {
  const o = {};
  for (const c of CATS) if (state.build[c]) o[c] = state.build[c].id;
  return o;
}

export function applyIds(ids) {
  for (const c of CATS) state.build[c] = ids && ids[c] ? (state.byId.get(ids[c]) || null) : null;
}

export function shareUrl(ids) {
  return location.origin + location.pathname + '#b=' + btoa(JSON.stringify(ids || buildIds()));
}

function loadFromHash() {
  const m = location.hash.match(/#b=(.+)/);
  if (m) { try { applyIds(JSON.parse(atob(m[1]))); } catch (e) { /* invalid share link */ } }
}

export function savedBuilds() {
  try { return JSON.parse(localStorage.getItem('pccraft.saved') || '[]'); } catch (e) { return []; }
}
export function saveBuild(name) {
  const list = savedBuilds();
  list.unshift({ name, date: new Date().toISOString().slice(0, 10), ids: buildIds() });
  localStorage.setItem('pccraft.saved', JSON.stringify(list.slice(0, 30)));
}
export function deleteBuild(i) {
  const list = savedBuilds();
  list.splice(i, 1);
  localStorage.setItem('pccraft.saved', JSON.stringify(list));
}
export function persistFavs() {
  localStorage.setItem('pccraft.favs', JSON.stringify([...state.favorites]));
}
export function totalCost() {
  return CATS.reduce((s, c) => s + (state.build[c] ? state.build[c].price : 0), 0);
}
