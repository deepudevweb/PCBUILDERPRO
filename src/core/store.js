// PCCRAFT v2 — central state, event bus, actions, persistence
export const CATS = ['cpu','gpu','motherboard','ram','storage','psu','case','cooler','fans','monitor','keyboard','mouse','headset','desk','chair','accessory'];
export const CORE = ['cpu','motherboard','ram','gpu','storage','psu','case','cooler'];
export const SETUP_CATS = ['monitor','keyboard','mouse','headset','desk','chair','accessory'];
export const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

export const state = {
  data: { parts: [], games: [], presets: [], meta: {} },
  byId: new Map(),
  tab: 'builder', category: 'cpu',
  search: '', maxPrice: 250000, sort: 'rec', rgbOnly: false,
  build: Object.fromEntries(CATS.map(c => [c, null])),
  selected: null, compare: [], favorites: new Set(),
  beginner: false, celebrated: false, sceneReady: false,
  room: 'cyberpunk', monitors: 1, strip: true, pcSpot: 'desk'
};

const subs = new Set();
export function subscribe(fn) { subs.add(fn); return () => subs.delete(fn); }
export function emit(evt, detail) {
  for (const fn of subs) { try { fn(evt, detail); } catch (e) { console.error('[pccraft] subscriber failed on', evt, e); } }
}

export const actions = {
  addPart(p) { if (!p) return; state.build[p.category] = p; emit('part', { cat: p.category, part: p }); emit('build'); },
  removePart(cat) { if (!state.build[cat]) return; state.build[cat] = null; emit('part', { cat, part: null }); emit('build'); },
  clearBuild() { for (const c of CATS) if (state.build[c]) { state.build[c] = null; emit('part', { cat: c, part: null }); } emit('build'); },
  applyBuildIds(ids) {
    for (const c of CATS) {
      const p = ids && ids[c] ? (state.byId.get(ids[c]) || null) : null;
      state.build[c] = p; emit('part', { cat: c, part: p });
    }
    emit('build');
  },
  select(p) { state.selected = p; emit('select'); },
  setTab(t) { state.tab = t; emit('tab'); },
  setCategory(c) { state.category = c; emit('filter'); },
  setSearch(q) { state.search = q; emit('filter'); },
  setMaxPrice(v) { state.maxPrice = v; emit('filter'); },
  setSort(s) { state.sort = s; emit('filter'); },
  setRgbOnly(v) { state.rgbOnly = v; emit('filter'); },
  toggleFavorite(id) { state.favorites.has(id) ? state.favorites.delete(id) : state.favorites.add(id); persistFavs(); emit('filter'); },
  toggleCompare(id) {
    const i = state.compare.indexOf(id);
    if (i >= 0) state.compare.splice(i, 1);
    else if (state.compare.length < 4) state.compare.push(id);
    else return false;
    emit('compare'); return true;
  },
  setRoomOpts(o) { Object.assign(state, o); emit('room'); },
  setBeginner(b) { state.beginner = b; emit('ui'); }
};

export function totalCost() { return CATS.reduce((s, c) => s + (state.build[c] ? state.build[c].price : 0), 0); }
export function buildIds() { const o = {}; for (const c of CATS) if (state.build[c]) o[c] = state.build[c].id; return o; }
export function shareUrl(ids) { return location.origin + location.pathname + '#b=' + btoa(JSON.stringify(ids || buildIds())); }
export function readHashBuild() {
  const m = location.hash.match(/#b=([A-Za-z0-9+/=]+)/);
  if (!m) return null;
  try { return JSON.parse(atob(m[1])); } catch (e) { return null; }
}

export function savedBuilds() { try { return JSON.parse(localStorage.getItem('pccraft.saved') || '[]'); } catch (e) { return []; } }
export function saveBuild(name) {
  const l = savedBuilds();
  l.unshift({ name, date: new Date().toISOString().slice(0, 10), ids: buildIds() });
  localStorage.setItem('pccraft.saved', JSON.stringify(l.slice(0, 40)));
}
export function deleteBuild(i) { const l = savedBuilds(); l.splice(i, 1); localStorage.setItem('pccraft.saved', JSON.stringify(l)); }
export function persistFavs() { localStorage.setItem('pccraft.favs', JSON.stringify([...state.favorites])); }
export function loadFavs() { try { state.favorites = new Set(JSON.parse(localStorage.getItem('pccraft.favs') || '[]')); } catch (e) { /* noop */ } }
export function flag(k, v) { if (v === undefined) return localStorage.getItem('pccraft.' + k); localStorage.setItem('pccraft.' + k, v); }
