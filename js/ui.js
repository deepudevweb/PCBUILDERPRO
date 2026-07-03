// PCCRAFT — catalog, inspector, analytics, overlays, tabs
import { state, CATS, CORE, SETUP_CATS, buildIds, applyIds, shareUrl, savedBuilds, saveBuild, deleteBuild, persistFavs, totalCost } from './store.js';
import * as E from './engines.js';
import * as S from './scene.js';

const $ = s => document.querySelector(s);
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fINR = n => '\u20b9' + Math.round(n).toLocaleString('en-IN');

const CATMETA = {
  cpu: ['CPU', 'The processor is the brain. Higher gaming score = more FPS; more cores = better multitasking.'],
  gpu: ['GPU', 'The graphics card decides your gaming performance more than any other part.'],
  motherboard: ['Board', 'Everything plugs into this. Its socket must match your CPU.'],
  ram: ['RAM', 'Short-term memory. 16GB is minimum, 32GB is the 2026 sweet spot.'],
  storage: ['Storage', 'Your games and files live here. NVMe = fast loading.'],
  psu: ['PSU', 'Powers everything. Never cheap out — buy ~30% more watts than you need.'],
  case: ['Case', 'The home for all parts. Check GPU length and cooler height fit.'],
  cooler: ['Cooler', 'Keeps the CPU cool so it can run at full speed.'],
  fans: ['Fans', 'Extra airflow lowers temperatures and noise.'],
  monitor: ['Monitor', 'Match resolution to your GPU: 1080p budget, 1440p mid, 4K high-end.'],
  keyboard: ['Keyboard', 'Your main input — mechanical feels best.'],
  mouse: ['Mouse', 'Lighter = faster flicks in shooters.'],
  headset: ['Headset', 'Positional audio wins gunfights.'],
  desk: ['Desk', 'The foundation of your setup.'],
  chair: ['Chair', 'Your back will thank you.'],
  accessory: ['Extras', 'RGB strips, pads, cables, webcams.']
};

const THEMES = {
  cyberpunk: ['#00e5ff', '#ff2bd6'],
  arctic: ['#eaf6ff', '#9fd8ff'],
  matte: ['#3a3f47', '#8b93a1'],
  beast: ['#ff0040', '#00e5ff', true],
  esred: ['#ff2d2d', '#ff7a00'],
  emerald: ['#00ff9d', '#00b36b'],
  india: ['#ff9933', '#138808'],
  gold: ['#ffd166', '#ff8c42']
};
const THEME_LABELS = { cyberpunk: 'Cyberpunk', arctic: 'Arctic White', matte: 'Matte Black Pro', beast: 'RGB Beast', esred: 'Esports Red', emerald: 'Emerald Green', india: 'India-inspired', gold: 'Creator Gold' };

function specLine(p) {
  switch (p.category) {
    case 'cpu': return `${p.socket} \u00b7 ${p.cores}C/${p.threads}T \u00b7 ${p.boost}GHz \u00b7 ${p.tdp}W${p.igpu ? ' \u00b7 iGPU' : ''}`;
    case 'gpu': return `${p.vram}GB \u00b7 ${p.length}mm \u00b7 ${p.tdp}W \u00b7 score ${p.perf.score}`;
    case 'motherboard': return `${p.socket} \u00b7 ${p.formFactor} \u00b7 ${p.ramType}-${p.maxRamSpeed} \u00b7 ${p.m2Slots}x M.2${p.wifi ? ' \u00b7 WiFi' : ''}`;
    case 'ram': return `${p.capacity}GB (${p.sticks} sticks) \u00b7 ${p.ramType}-${p.speed}`;
    case 'storage': return `${p.capacity >= 1000 ? (p.capacity / 1000) + 'TB' : p.capacity + 'GB'} \u00b7 ${p.type} \u00b7 ${p.read} MB/s`;
    case 'psu': return `${p.wattage}W \u00b7 80+ ${p.rating}${p.modular ? ' \u00b7 Modular' : ''}`;
    case 'case': return `${p.formFactors.join('/')} \u00b7 GPU \u2264${p.maxGpuLength}mm \u00b7 airflow ${p.airflow}/10`;
    case 'cooler': return p.type === 'air' ? `Air \u00b7 ${p.height}mm \u00b7 ${p.tdpRating}W rated` : `AIO ${p.radiator}mm \u00b7 ${p.tdpRating}W rated`;
    case 'fans': return `${p.pack}x ${p.size}mm \u00b7 ${p.desc}`;
    case 'monitor': return `${p.sizeIn}\u2033 \u00b7 ${p.res} \u00b7 ${p.refresh}Hz \u00b7 ${p.panel}`;
    default: return p.desc || '';
  }
}

function storeLinks(name) {
  const q = encodeURIComponent(name);
  return [
    ['Amazon.in', `https://www.amazon.in/s?k=${q}`],
    ['Flipkart', `https://www.flipkart.com/search?q=${q}`],
    ['MDComputers', `https://mdcomputers.in/index.php?route=product/search&search=${q}`],
    ['PrimeABGB', `https://www.primeabgb.com/?s=${q}&post_type=product`],
    ['Vedant', `https://www.vedantcomputers.com/index.php?route=product/search&search=${q}`]
  ];
}

let toastT;
export function toast(msg, bad = false) {
  const el = $('#toast');
  el.textContent = msg;
  el.style.borderColor = bad ? 'var(--bad)' : 'var(--a)';
  clearTimeout(toastT);
  if (window.gsap && !REDUCED) {
    gsap.killTweensOf(el);
    gsap.fromTo(el, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.3 });
    toastT = setTimeout(() => gsap.to(el, { opacity: 0, duration: 0.4 }), 2400);
  } else {
    el.style.opacity = 1;
    toastT = setTimeout(() => { el.style.opacity = 0; }, 2400);
  }
}

const disp = { cost: 0, watts: 0 };
function animNum(el, from, to, fmt) {
  if (REDUCED || !window.gsap) { el.textContent = fmt(to); return; }
  const o = { v: from };
  gsap.to(o, { v: to, duration: 0.6, ease: 'power2.out', onUpdate: () => { el.textContent = fmt(o.v); } });
}

// ---------- catalog ----------
function visibleCats() { return state.tab === 'setup' ? SETUP_CATS : CATS; }

function renderChips() {
  const el = $('#chips');
  el.innerHTML = '';
  for (const c of visibleCats()) {
    const b = document.createElement('button');
    b.textContent = CATMETA[c][0];
    b.title = CATMETA[c][1];
    b.classList.toggle('on', state.category === c);
    b.addEventListener('click', () => { state.category = c; renderChips(); renderCards(); updateTip(); });
    el.appendChild(b);
  }
}

function updateTip() {
  const tip = $('#beginnerTip');
  tip.classList.toggle('hidden', !state.beginner);
  tip.textContent = CATMETA[state.category][1];
}

function filteredParts() {
  let list = state.data.parts.filter(p => p.category === state.category);
  const q = state.search.trim().toLowerCase();
  if (q) list = state.data.parts.filter(p => visibleCats().includes(p.category) && (p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q) || (p.tags || []).some(t => t.includes(q))));
  list = list.filter(p => p.price <= state.maxPrice);
  if (state.sort === 'priceAsc') list.sort((a, b) => a.price - b.price);
  else if (state.sort === 'priceDesc') list.sort((a, b) => b.price - a.price);
  else if (state.sort === 'perf') list.sort((a, b) => ((b.perf && (b.perf.score || b.perf.gaming)) || 0) - ((a.perf && (a.perf.score || a.perf.gaming)) || 0));
  else list.sort((a, b) => (state.favorites.has(b.id) ? 1 : 0) - (state.favorites.has(a.id) ? 1 : 0) || a.price - b.price);
  return list;
}

function renderCards() {
  const el = $('#partList');
  el.innerHTML = '';
  const list = filteredParts();
  if (!list.length) { el.innerHTML = '<p class="muted" style="padding:8px">No parts match. Adjust search or price filter.</p>'; return; }
  for (const p of list) {
    const installed = state.build[p.category] && state.build[p.category].id === p.id;
    const card = document.createElement('div');
    card.className = 'card' + (state.selected && state.selected.id === p.id ? ' selected' : '');
    card.draggable = true;
    card.tabIndex = 0;
    card.innerHTML = `<h5></h5><div class="spec"></div>
      <div class="row"><span class="price">${fINR(p.price)}</span><span class="mrp">${fINR(p.mrp)}</span><span class="vol ${p.volatility}">${p.volatility}</span></div>
      <div class="btns"><button class="bAdd" title="Add to build">+</button><button class="bCmp" title="Add to compare">\u2696</button><button class="bFav" title="Favorite">${state.favorites.has(p.id) ? '\u2665' : '\u2661'}</button></div>`;
    const h5 = card.querySelector('h5');
    h5.textContent = p.name;
    if (p.rgb) { const b = document.createElement('span'); b.className = 'badge-rgb'; b.textContent = 'RGB'; h5.appendChild(b); }
    if (installed) { const b = document.createElement('span'); b.className = 'badge-installed'; b.textContent = 'IN BUILD'; h5.appendChild(b); }
    card.querySelector('.spec').textContent = specLine(p);
    card.addEventListener('click', () => selectPart(p));
    card.addEventListener('keydown', e => { if (e.key === 'Enter') { addPart(p); } });
    card.querySelector('.bAdd').addEventListener('click', e => { e.stopPropagation(); addPart(p); });
    card.querySelector('.bCmp').addEventListener('click', e => {
      e.stopPropagation();
      const i = state.compare.indexOf(p.id);
      if (i >= 0) { state.compare.splice(i, 1); toast('Removed from compare'); }
      else if (state.compare.length >= 4) toast('Compare holds up to 4 parts', true);
      else { state.compare.push(p.id); toast('Added to compare (' + state.compare.length + '/4)'); }
    });
    card.querySelector('.bFav').addEventListener('click', e => {
      e.stopPropagation();
      if (state.favorites.has(p.id)) state.favorites.delete(p.id); else state.favorites.add(p.id);
      persistFavs(); renderCards();
    });
    card.addEventListener('dragstart', e => {
      e.dataTransfer.setData('text/plain', p.id);
      if (state.tab === 'builder' && S.hasZone(p.category)) {
        S.highlight(p.category, true);
        const hint = $('#dropHint');
        hint.classList.remove('hidden', 'bad');
        hint.textContent = 'Drop on the glowing ' + CATMETA[p.category][0] + ' slot';
      }
    });
    card.addEventListener('dragend', () => { S.clearHighlights(); $('#dropHint').classList.add('hidden'); });
    el.appendChild(card);
  }
}

// ---------- inspector ----------
function selectPart(p) {
  state.selected = p;
  renderDetail();
  renderCards();
}

function renderDetail() {
  const p = state.selected;
  const el = $('#partDetail');
  if (!p) { el.innerHTML = '<p class="muted">Select any part to inspect specs, INR pricing and store links.</p>'; return; }
  const installed = state.build[p.category] && state.build[p.category].id === p.id;
  el.innerHTML = '';
  const h = document.createElement('h3'); h.textContent = p.name; el.appendChild(h);
  const rows = [['Category', CATMETA[p.category][0]], ['Brand', p.brand], ['Specs', specLine(p)], ['Price', fINR(p.price) + '  (MRP ' + fINR(p.mrp) + ')'], ['Price trend', p.volatility + ' \u00b7 updated ' + p.updated], ['Tags', (p.tags || []).join(', ') || '\u2014']];
  for (const [k, v] of rows) {
    const d = document.createElement('div'); d.className = 'kv';
    const s1 = document.createElement('span'); s1.textContent = k;
    const s2 = document.createElement('span'); s2.textContent = v; s2.style.textAlign = 'right';
    d.append(s1, s2); el.appendChild(d);
  }
  const links = document.createElement('div'); links.className = 'store-links';
  for (const [n, u] of storeLinks(p.name)) {
    const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; a.textContent = n; links.appendChild(a);
  }
  el.appendChild(links);
  const dis = document.createElement('p'); dis.className = 'disclaimer';
  dis.textContent = 'Prices are indicative local-market estimates — always verify on the store before buying.';
  el.appendChild(dis);
  const act = document.createElement('p'); act.style.marginTop = '10px';
  const btn = document.createElement('button');
  btn.textContent = installed ? 'Remove from build' : 'Add to build';
  btn.addEventListener('click', () => { installed ? removePart(p.category) : addPart(p); });
  act.appendChild(btn); el.appendChild(act);
}

function renderBuildList() {
  const el = $('#buildList');
  const rows = CATS.filter(c => state.build[c]);
  el.innerHTML = '<h4>Your build (' + rows.length + ' parts)</h4>';
  if (!rows.length) { el.innerHTML += '<p class="muted">Empty — drag parts into the 3D case or hit +.</p>'; return; }
  for (const c of rows) {
    const p = state.build[c];
    const d = document.createElement('div'); d.className = 'build-row';
    d.innerHTML = `<span class="cat">${CATMETA[c][0]}</span><span class="nm"></span><span class="pr">${fINR(p.price)}</span><button title="Remove">\u2715</button>`;
    d.querySelector('.nm').textContent = p.name;
    d.querySelector('button').addEventListener('click', () => removePart(c));
    el.appendChild(d);
  }
}

let prevFails = 0;
function renderCompat(comp) {
  const el = $('#compatPanel');
  el.innerHTML = '<h4>Compatibility</h4>';
  if (!comp.length) { el.innerHTML += '<p class="muted">Add two related parts to run checks.</p>'; return; }
  for (const c of comp) {
    const d = document.createElement('div'); d.className = 'compat-row ' + c.status;
    d.innerHTML = `<span class="dot"></span><span><b>${c.label}</b> \u2014 <span class="msg"></span></span>`;
    d.querySelector('.msg').textContent = c.msg;
    el.appendChild(d);
  }
  const fails = comp.filter(c => c.status === 'fail').length;
  if (fails > prevFails && window.gsap && !REDUCED) {
    gsap.fromTo(el, { x: 0 }, { x: -7, duration: 0.06, yoyo: true, repeat: 5, onComplete: () => gsap.set(el, { x: 0 }) });
  }
  prevFails = fails;
}

function renderAnalytics(perf, pw, cost) {
  const meta = E.metaScores(state.build, cost);
  const bar = (l, v) => `<div class="mini-metric"><span>${l}</span><div class="bar"><i style="width:${v}%"></i></div><b>${v}</b></div>`;
  $('#analyticsPanel').innerHTML = '<h4>Build analytics</h4>'
    + bar('Gaming', perf.overall) + bar('Esports', perf.esports) + bar('AAA', perf.aaa)
    + bar('Value', meta.value) + bar('Future-proof', meta.futureproof) + bar('Aesthetics', meta.aesthetics)
    + `<p class="muted" style="margin-top:8px">\u26a1 ${pw.gaming}W gaming load \u00b7 ~${fINR(pw.monthlyCost)}/month \u00b7 PSU rec: ${pw.recommended}W</p>`;
}

// ---------- build mutations ----------
function addPart(p) {
  state.build[p.category] = p;
  if (S.hasZone(p.category)) S.setPart(p.category, p);
  if (SETUP_CATS.includes(p.category)) S.updateSetup(state.build);
  updateAll();
  toast(p.name + ' installed');
}

function removePart(cat) {
  state.build[cat] = null;
  if (S.hasZone(cat)) S.setPart(cat, null);
  if (SETUP_CATS.includes(cat)) S.updateSetup(state.build);
  updateAll();
}

export function updateAll() {
  const b = state.build, cost = totalCost();
  animNum($('#statCost'), disp.cost, cost, v => fINR(v)); disp.cost = cost;
  const pw = E.powerReport(b);
  animNum($('#statWatts'), disp.watts, pw.gaming, v => Math.round(v) + 'W'); disp.watts = pw.gaming;
  const comp = E.checkCompatibility(b);
  const pct = E.compatPct(comp);
  const ce = $('#statCompat');
  ce.textContent = pct == null ? '\u2014' : pct + '%';
  ce.style.color = pct == null ? '' : pct === 100 ? 'var(--ok)' : pct >= 70 ? 'var(--warn)' : 'var(--bad)';
  const perf = E.perfScores(b);
  $('#statPerf').textContent = perf.overall > 0 ? perf.overall + '/100' : '\u2014';
  renderBuildList();
  renderCompat(comp);
  renderAnalytics(perf, pw, cost);
  renderDetail();
  renderCards();
  const done = CORE.every(c => b[c]);
  const fails = comp.filter(c => c.status === 'fail').length;
  if (done && !fails && !state.celebrated) { state.celebrated = true; S.celebrate(); toast('\ud83c\udf89 Build complete — fully compatible!'); }
  if (!done || fails) state.celebrated = false;
}

// ---------- overlays ----------
function renderBenchmarks() {
  const b = state.build;
  const perf = E.perfScores(b), pw = E.powerReport(b), cost = totalCost(), meta = E.metaScores(b, cost);
  const comp = E.checkCompatibility(b), pct = E.compatPct(comp);
  const games = E.gamePreview(b, state.data.games);
  const ups = E.upgradeSuggestions(b);
  const sc = (l, v) => `<div class="score-card"><label>${l}</label><b>${v}</b><div class="bar"><i style="width:${Math.min(100, v)}%"></i></div></div>`;
  let h = '<h2>Build Analytics</h2><div class="score-grid">';
  h += `<div class="score-card"><label>Total build cost</label><b>${fINR(cost)}</b><div class="muted">indicative \u00b7 ${state.data.meta.lastUpdated}</div></div>`;
  h += `<div class="score-card"><label>Compatibility</label><b>${pct == null ? '\u2014' : pct + '%'}</b><div class="bar"><i style="width:${pct || 0}%"></i></div></div>`;
  h += sc('Gaming', perf.overall) + sc('Esports', perf.esports) + sc('AAA', perf.aaa) + sc('Streaming', perf.streaming) + sc('Video editing', perf.editing) + sc('Blender / render', perf.blender) + sc('Productivity', perf.productivity) + sc('AI workloads', perf.ai) + sc('Future-proof', meta.futureproof) + sc('Aesthetics', meta.aesthetics) + sc('Value', meta.value);
  h += '</div>';
  h += `<h4>Power &amp; thermals</h4><div class="score-grid">
    <div class="score-card"><label>Idle / Gaming / Peak</label><b>${pw.idle} / ${pw.gaming} / ${pw.peak}W</b><div class="muted">Recommended PSU: ${pw.recommended}W</div></div>
    <div class="score-card"><label>Monthly energy</label><b>${fINR(pw.monthlyCost)}</b><div class="muted">~${pw.kwh} kWh @ \u20b98/unit, 8h/day</div></div>
    <div class="score-card"><label>Thermal confidence</label><b>${pw.thermal}</b><div class="muted">case airflow + cooler headroom</div></div></div>`;
  h += `<h4>Resolution capability</h4><p class="muted">1080p: <b>${perf.resCap['1080p']}</b> \u00b7 1440p: <b>${perf.resCap['1440p']}</b> \u00b7 4K: <b>${perf.resCap['4K']}</b></p>`;
  if (perf.bottleneck) h += `<h4>Bottleneck</h4><p class="muted">${perf.bottleneck}</p>`;
  if (ups.length) h += `<h4>Upgrade suggestions</h4><ul class="note-list">${ups.map(u => '<li>' + u + '</li>').join('')}</ul>`;
  if (games) {
    h += `<h4>Game performance preview \u00b7 ${b.monitor ? b.monitor.res : '1080p'}</h4><table class="game-table"><tr><th>Game</th><th>Est. FPS</th><th>Settings</th><th>Verdict</th></tr>`;
    h += games.map(g => `<tr><td>${g.name}${g.estimated ? ' <span class="muted">(est.)</span>' : ''}</td><td><b>${g.lo}\u2013${g.hi}</b>${g.note ? '<div class="muted">' + g.note + '</div>' : ''}</td><td>${g.settings}</td><td><span class="tag ${g.cls}">${g.label}</span></td></tr>`).join('');
    h += '</table><p class="disclaimer">FPS figures are model-based estimates for typical settings — real results vary by drivers, settings and game updates.</p>';
  } else h += '<p class="muted">Add a CPU and GPU to unlock game FPS predictions.</p>';
  return h;
}

function renderCompare() {
  const parts = state.compare.map(id => state.byId.get(id)).filter(Boolean);
  if (!parts.length) return '<h2>Compare</h2><p class="muted">Add parts with the \u2696 button on any card (up to 4).</p>';
  const td = f => parts.map(p => '<td>' + f(p) + '</td>').join('');
  return '<h2>Compare</h2><table class="compare-table">'
    + '<tr><th>Part</th>' + parts.map(p => `<th>${p.name}<div style="margin-top:6px"><button class="mini bRemCmp" data-id="${p.id}">remove</button></div></th>`).join('') + '</tr>'
    + '<tr><th>Category</th>' + td(p => CATMETA[p.category][0]) + '</tr>'
    + '<tr><th>Price</th>' + td(p => fINR(p.price) + ' <span class="muted">(MRP ' + fINR(p.mrp) + ')</span>') + '</tr>'
    + '<tr><th>Specs</th>' + td(p => specLine(p)) + '</tr>'
    + '<tr><th>RGB</th>' + td(p => p.rgb ? 'Yes' : 'No') + '</tr>'
    + '<tr><th>Tags</th>' + td(p => (p.tags || []).join(', ')) + '</tr></table>';
}

function renderSaved() {
  const list = savedBuilds();
  if (!list.length) return '<h2>Saved builds</h2><p class="muted">Nothing saved yet — hit \ud83d\udcbe Save in the top bar.</p>';
  return '<h2>Saved builds</h2>' + list.map((s, i) => {
    const cost = Object.values(s.ids).reduce((t, id) => t + ((state.byId.get(id) || {}).price || 0), 0);
    return `<div class="saved-item"><div><b>${s.name}</b><div class="muted">${s.date} \u00b7 ${Object.keys(s.ids).length} parts \u00b7 ${fINR(cost)}</div></div>
      <div><button class="bLoad" data-i="${i}">Load</button> <button class="bShareS" data-i="${i}">Share</button> <button class="bDel ghost" data-i="${i}">Delete</button></div></div>`;
  }).join('');
}

function showTab(t) {
  state.tab = t;
  document.querySelectorAll('#tabs button').forEach(b => {
    const on = b.dataset.tab === t;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on);
  });
  const overlay = $('#overlay');
  if (t === 'builder' || t === 'setup') {
    overlay.classList.add('hidden');
    S.setMode(t);
    $('#setupControls').classList.toggle('hidden', t !== 'setup');
    if (t === 'setup' && !SETUP_CATS.includes(state.category)) state.category = 'monitor';
    renderChips(); renderCards(); updateTip();
  } else {
    overlay.classList.remove('hidden');
    const inner = $('#overlayInner');
    inner.innerHTML = t === 'benchmarks' ? renderBenchmarks() : t === 'compare' ? renderCompare() : renderSaved();
    if (window.gsap && !REDUCED) gsap.fromTo(inner, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: 'power2.out' });
  }
}

// ---------- smart builds ----------
function applyPreset(p) {
  for (const c of CATS) { state.build[c] = null; if (S.hasZone(c)) S.setPart(c, null); }
  Object.entries(p.parts).forEach(([c, id]) => {
    const part = state.byId.get(id);
    if (part) { state.build[c] = part; if (S.hasZone(c)) S.setPart(c, part); }
  });
  if (p.monitor) { const m = state.byId.get(p.monitor); if (m) state.build.monitor = m; }
  S.updateSetup(state.build);
  updateAll();
  $('#overlay').classList.remove('hidden');
  $('#overlayInner').innerHTML = `<h2>${p.name}</h2><p class="muted">${p.budget} \u00b7 ${p.mode}</p>
    <h4>Why these parts</h4><ul class="note-list">${p.why.map(w => '<li>' + w + '</li>').join('')}</ul>
    <h4>Next best upgrade</h4><p class="muted">${p.upgrade}</p>
    <h4>Money-saving downgrade</h4><p class="muted">${p.downgrade}</p>
    <p style="margin-top:18px"><button id="closePreset">Open in 3D Builder \u2192</button></p>`;
  $('#closePreset').addEventListener('click', () => showTab('builder'));
  toast('Smart build applied — ' + p.name);
}

// ---------- init ----------
export function initUI() {
  // restore shared/linked build into 3D
  for (const c of CATS) if (state.build[c] && S.hasZone(c)) S.setPart(c, state.build[c]);
  S.updateSetup(state.build);

  // search / filters
  $('#search').addEventListener('input', e => { state.search = e.target.value; renderCards(); });
  $('#priceRange').addEventListener('input', e => {
    state.maxPrice = +e.target.value;
    $('#priceRangeVal').textContent = state.maxPrice >= 250000 ? 'Any' : fINR(state.maxPrice);
    renderCards();
  });
  $('#sortBy').addEventListener('change', e => { state.sort = e.target.value; renderCards(); });

  // tabs
  document.querySelectorAll('#tabs button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));

  // overlay delegation
  $('#overlayInner').addEventListener('click', e => {
    const t = e.target;
    if (t.classList.contains('bRemCmp')) { state.compare = state.compare.filter(id => id !== t.dataset.id); showTab('compare'); }
    else if (t.classList.contains('bLoad')) { const s = savedBuilds()[+t.dataset.i]; if (s) { applyIds(s.ids); for (const c of CATS) if (S.hasZone(c)) S.setPart(c, state.build[c]); S.updateSetup(state.build); updateAll(); showTab('builder'); toast('Loaded — ' + s.name); } }
    else if (t.classList.contains('bShareS')) { const s = savedBuilds()[+t.dataset.i]; if (s) navigator.clipboard.writeText(shareUrl(s.ids)).then(() => toast('Share link copied')).catch(() => toast('Copy failed', true)); }
    else if (t.classList.contains('bDel')) { deleteBuild(+t.dataset.i); showTab('saved'); toast('Deleted'); }
  });

  // top actions
  $('#btnSave').addEventListener('click', () => {
    if (!Object.keys(buildIds()).length) { toast('Nothing to save yet', true); return; }
    const name = prompt('Name this build', 'My PCCRAFT Build');
    if (name) { saveBuild(name); toast('Saved — ' + name); }
  });
  $('#btnShare').addEventListener('click', () => {
    navigator.clipboard.writeText(shareUrl()).then(() => toast('Share link copied to clipboard')).catch(() => toast('Copy failed — use Export instead', true));
  });
  $('#btnExport').addEventListener('click', () => {
    const data = { app: 'PCCRAFT', exported: new Date().toISOString(), totalINR: totalCost(), parts: buildIds() };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = 'pccraft-build.json';
    a.click();
    URL.revokeObjectURL(a.href);
    toast('Build exported as JSON');
  });
  $('#btnBeginner').addEventListener('click', e => {
    state.beginner = !state.beginner;
    document.body.classList.toggle('beginner', state.beginner);
    e.currentTarget.classList.toggle('on', state.beginner);
    updateTip();
    toast(state.beginner ? 'Beginner mode ON — simple explanations everywhere' : 'Beginner mode off');
  });

  // smart builds
  const sb = $('#smartBuild');
  for (const p of state.data.presets) {
    const o = document.createElement('option');
    o.value = p.id;
    o.textContent = p.name + ' · ' + p.budget;
    sb.appendChild(o);
  }
  sb.addEventListener('change', e => {
    const p = state.data.presets.find(x => x.id === e.target.value);
    e.target.value = '';
    if (p) applyPreset(p);
  });

  // view controls
  const tgl = (id, fn) => { const b = $(id); b.addEventListener('click', () => fn(b.classList.toggle('on'))); };
  tgl('#vGlass', on => S.setGlass(on));
  tgl('#vXray', on => S.setXray(on));
  tgl('#vExplode', on => S.setExploded(on));
  $('#vFly').addEventListener('click', () => S.flythrough());

  // RGB dock
  const sw = $('#rgbThemes');
  Object.entries(THEMES).forEach(([k, [a, b, rainbow]], i) => {
    const btn = document.createElement('button');
    btn.className = 'swatch' + (i === 0 ? ' on' : '');
    btn.title = THEME_LABELS[k];
    btn.style.background = rainbow ? 'conic-gradient(red,yellow,lime,cyan,blue,magenta,red)' : `linear-gradient(135deg, ${a}, ${b})`;
    btn.addEventListener('click', () => {
      sw.querySelectorAll('.swatch').forEach(x => x.classList.remove('on'));
      btn.classList.add('on');
      S.setRgbTheme(a, b, rainbow);
      toast('RGB theme: ' + THEME_LABELS[k]);
    });
    sw.appendChild(btn);
  });
  $('#rgbMode').addEventListener('change', e => S.setRgbMode(e.target.value));

  // setup controls
  const rp = $('#roomPresets');
  Object.entries(S.ROOMS).forEach(([k, r], i) => {
    const b = document.createElement('button');
    b.className = 'mini' + (k === 'cyberpunk' ? ' on' : '');
    b.textContent = r.label;
    b.addEventListener('click', () => {
      rp.querySelectorAll('button').forEach(x => x.classList.remove('on'));
      b.classList.add('on');
      S.updateSetup(state.build, { room: k });
    });
    rp.appendChild(b);
  });
  document.querySelectorAll('#monRow button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('#monRow button').forEach(x => x.classList.remove('on'));
    b.classList.add('on');
    S.updateSetup(state.build, { monitors: +b.dataset.mon });
  }));
  $('#stripToggle').addEventListener('click', e => {
    const on = e.currentTarget.classList.toggle('on');
    e.currentTarget.textContent = on ? 'Wall strip ON' : 'Wall strip OFF';
    S.updateSetup(state.build, { strip: on });
  });

  // canvas drag & drop
  const cv = $('#scene');
  cv.addEventListener('dragover', e => e.preventDefault());
  cv.addEventListener('drop', e => {
    e.preventDefault();
    const p = state.byId.get(e.dataTransfer.getData('text/plain'));
    S.clearHighlights();
    $('#dropHint').classList.add('hidden');
    if (!p) return;
    if (state.tab === 'setup' || SETUP_CATS.includes(p.category) || !S.hasZone(p.category)) { addPart(p); return; }
    const res = S.dropAt(e.clientX, e.clientY, p.category);
    if (res === 'ok') addPart(p);
    else {
      S.invalidShake();
      toast(res === 'wrong' ? 'Wrong slot — drop the ' + CATMETA[p.category][0] + ' on its glowing zone' : 'Missed — aim for the highlighted zone', true);
    }
  });

  renderChips();
  renderCards();
  updateTip();
  updateAll();
}
