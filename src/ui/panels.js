// PCCRAFT v2 — topbar, catalog, inspector, build list, compat, mini analytics, 3D docks
import { state, actions, subscribe, CATS, CORE, SETUP_CATS, totalCost, REDUCED } from '../core/store.js';
import { fINR, specLine, dimsLine, storeLinks, findPairings } from '../data/catalog.js';
import { checkCompatibility, compatPct, pendingChecks } from '../engines/compat.js';
import { powerReport, perfScores, metaScores } from '../engines/perf.js';
import { toast } from './overlays.js';

const $ = s => document.querySelector(s);
let scene = null;

export const CATMETA = {
  cpu: ['CPU', 'The processor is the brain. Higher gaming score = more FPS; more cores = better multitasking.'],
  gpu: ['GPU', 'The graphics card decides gaming performance more than any other part.'],
  motherboard: ['Board', 'Everything plugs into this. Its socket must match your CPU.'],
  ram: ['RAM', 'Short-term memory. 16GB is minimum, 32GB is the 2026 sweet spot.'],
  storage: ['Storage', 'Games and files live here. NVMe = fast loading.'],
  psu: ['PSU', 'Powers everything. Buy ~30% more watts than you need.'],
  case: ['Case', 'The home for all parts. Check GPU length and cooler height.'],
  cooler: ['Cooler', 'Keeps the CPU cool so it can hold full speed.'],
  fans: ['Fans', 'Extra airflow lowers temperatures and noise.'],
  monitor: ['Monitor', '1080p budget, 1440p mid, 4K high-end — match it to your GPU.'],
  keyboard: ['Keyboard', 'Your main input — mechanical feels best.'],
  mouse: ['Mouse', 'Lighter = faster flicks in shooters.'],
  headset: ['Headset', 'Positional audio wins gunfights.'],
  desk: ['Desk', 'The foundation of your setup.'],
  chair: ['Chair', 'Your back will thank you.'],
  accessory: ['Extras', 'RGB strips, pads, sleeved cables, webcams.']
};

const THEMES = {
  cyberpunk: ['#00e5ff', '#ff2bd6'], arctic: ['#eaf6ff', '#9fd8ff'], matte: ['#3a3f47', '#8b93a1'],
  beast: ['#ff0040', '#00e5ff', true], esred: ['#ff2d2d', '#ff7a00'], emerald: ['#00ff9d', '#00b36b'],
  india: ['#ff9933', '#138808'], gold: ['#ffd166', '#ff8c42']
};
const THEME_LABELS = { cyberpunk: 'Cyberpunk', arctic: 'Arctic White', matte: 'Matte Black Pro', beast: 'RGB Beast', esred: 'Esports Red', emerald: 'Emerald Green', india: 'India-inspired', gold: 'Creator Gold' };

const disp = { cost: 0, watts: 0 };
function animNum(el, from, to, fmt) {
  if (REDUCED || !window.gsap) { el.textContent = fmt(to); return; }
  const o = { v: from };
  gsap.to(o, { v: to, duration: 0.6, ease: 'power2.out', onUpdate: () => { el.textContent = fmt(o.v); } });
}

const visibleCats = () => state.tab === 'setup' ? SETUP_CATS : CATS;

function renderChips() {
  const el = $('#chips');
  el.innerHTML = '';
  for (const c of visibleCats()) {
    const b = document.createElement('button');
    b.textContent = CATMETA[c][0];
    b.title = CATMETA[c][1];
    b.classList.toggle('on', state.category === c);
    b.dataset.cat = c;
    el.appendChild(b);
  }
}

function updateTip() {
  const tip = $('#beginnerTip');
  tip.classList.toggle('hidden', !state.beginner);
  tip.textContent = CATMETA[state.category][1];
}

function filteredParts() {
  const q = state.search.trim().toLowerCase();
  let list = q
    ? state.data.parts.filter(p => visibleCats().includes(p.category) && (p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q) || (p.tags || []).some(t => t.includes(q))))
    : state.data.parts.filter(p => p.category === state.category);
  list = list.filter(p => p.price <= state.maxPrice && (!state.rgbOnly || p.rgb));
  const perfOf = p => (p.perf && (p.perf.score ?? p.perf.gaming)) || 0;
  if (state.sort === 'priceAsc') list.sort((a, b) => a.price - b.price);
  else if (state.sort === 'priceDesc') list.sort((a, b) => b.price - a.price);
  else if (state.sort === 'perf') list.sort((a, b) => perfOf(b) - perfOf(a));
  else if (state.sort === 'value') list.sort((a, b) => b.valueScore - a.valueScore);
  else list.sort((a, b) => (state.favorites.has(b.id) - state.favorites.has(a.id)) || (b.popular - a.popular) || (a.price - b.price));
  return list;
}

function brandTag(p) { return p.name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase().slice(0, 3); }

function renderCards() {
  const el = $('#partList');
  const list = filteredParts();
  if (!list.length) { el.innerHTML = '<p class="muted" style="padding:8px">No parts match — loosen the search or price filter.</p>'; return; }
  el.innerHTML = list.map(p => {
    const installed = state.build[p.category] && state.build[p.category].id === p.id;
    return `<div class="card${state.selected && state.selected.id === p.id ? ' selected' : ''}" data-id="${p.id}" draggable="true" tabindex="0">
      <div class="thumb" data-cat="${p.category}">${brandTag(p)}</div>
      <div>
        <h5>${esc(p.name)}${p.rgb ? '<span class="badge-rgb">RGB</span>' : ''}${installed ? '<span class="badge-installed">IN BUILD</span>' : ''}${p.popular && !installed ? '<span class="badge-hot">\ud83d\udd25</span>' : ''}</h5>
        <div class="spec">${esc(specLine(p))}</div>
        <div class="row"><span class="price">${fINR(p.price)}</span><span class="mrp">${fINR(p.mrp)}</span><span class="vol ${p.volatility}">${p.volatility}</span></div>
      </div>
      <div class="btns">
        <button data-act="add" title="Add to build (Enter)">+</button>
        <button data-act="cmp" title="Add to compare">\u2696</button>
        <button data-act="fav" title="Favorite">${state.favorites.has(p.id) ? '\u2665' : '\u2661'}</button>
      </div>
    </div>`;
  }).join('');
}

function esc(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

export function addPart(p) { actions.addPart(p); toast(p.name + ' installed'); }

function renderDetail() {
  const p = state.selected;
  const el = $('#partDetail');
  if (!p) {
    el.innerHTML = '<div class="empty-cta">\ud83d\udc48 Click any part to inspect specs, dimensions, INR pricing, recommended pairings and store links.<br>Drag parts onto the glowing 3D slots, or press <b>+</b>.</div>';
    return;
  }
  const installed = state.build[p.category] && state.build[p.category].id === p.id;
  const dims = dimsLine(p);
  const pairs = findPairings(p);
  const rows = [
    ['Category', CATMETA[p.category][0]], ['Brand', p.brand], ['Specs', specLine(p)],
    dims ? ['Dimensions', dims] : null,
    ['Street price', fINR(p.price)], ['Market range', fINR(p.range[0]) + ' \u2013 ' + fINR(p.range[1])],
    ['Trend', p.volatility + ' \u00b7 ' + p.confidence], ['Updated', p.updated],
    ['Value score', p.valueScore + '/100'], ['Tags', (p.tags || []).join(', ') || '\u2014']
  ].filter(Boolean);
  el.innerHTML = `<h3>${esc(p.name)}</h3>`
    + rows.map(([k, v]) => `<div class="kv"><span>${k}</span><span>${esc(String(v))}</span></div>`).join('')
    + (state.beginner ? `<p class="beginner-tip" style="margin-top:10px">${CATMETA[p.category][1]}</p>` : '')
    + (pairs.length ? `<h4 style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--muted);margin:12px 0 4px">Pairs well with</h4><div class="pair-chips">${pairs.map(x => `<button data-pair="${x.id}" title="${esc(x.name)} · ${fINR(x.price)}">${esc(x.name.split(' ').slice(0, 3).join(' '))}</button>`).join('')}</div>` : '')
    + `<div class="store-links">${storeLinks(p.name).map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a>`).join('')}</div>`
    + '<p class="disclaimer">Prices are indicative Indian-market estimates — verify on the store before buying.</p>'
    + `<p style="margin-top:10px"><button data-detail-act="${installed ? 'remove' : 'add'}">${installed ? 'Remove from build' : '+ Add to build'}</button>`
    + (scene && state.sceneReady && installed ? ' <button data-detail-act="focus" class="ghost">\ud83c\udfa5 Focus in 3D</button>' : '') + '</p>';
}

function renderBuildList() {
  const el = $('#buildList');
  const rows = CATS.filter(c => state.build[c]);
  el.innerHTML = `<h4>Your build · ${rows.length} part${rows.length === 1 ? '' : 's'}</h4>`;
  if (!rows.length) {
    el.innerHTML += '<div class="empty-cta">Empty case, endless potential. Try <b>\u26a1 Smart Build</b>, the <b>\ud83e\udded Wizard</b>, or add a CPU to begin.</div>';
    return;
  }
  el.innerHTML += rows.map(c => {
    const p = state.build[c];
    return `<div class="build-row"><span class="cat">${CATMETA[c][0]}</span><span class="nm">${esc(p.name)}</span><span class="pr">${fINR(p.price)}</span><button data-rm="${c}" title="Remove">\u2715</button></div>`;
  }).join('');
}

let prevFails = 0;
function renderCompat(comp) {
  const el = $('#compatPanel');
  const pend = pendingChecks(state.build);
  el.innerHTML = '<h4>Compatibility</h4>'
    + pend.map(t => `<div class="pending">\u23f3 ${t}</div>`).join('')
    + comp.map(c => `<div class="compat-row ${c.status}">
        <div class="head"><span class="dot"></span><span><b>${c.label}</b> <span class="sev">${c.severity}</span><br>${esc(c.msg)}</span></div>
        ${c.fixes && c.fixes.length ? `<div class="fix-chips">${c.fixes.map(f => `<button data-fix="${f.id}" title="Install ${esc(f.name)} · ${fINR(f.price)}">\u2192 ${esc(f.name.split(' ').slice(0, 3).join(' '))} · ${fINR(f.price)}</button>`).join('')}</div>` : ''}
      </div>`).join('');
  if (!pend.length && !comp.length) el.innerHTML += '<div class="pending">Add parts to start live checks.</div>';
  const fails = comp.filter(c => c.status === 'fail').length;
  if (fails > prevFails && window.gsap && !REDUCED) {
    gsap.fromTo(el, { x: 0 }, { x: -7, duration: 0.06, yoyo: true, repeat: 5, onComplete: () => gsap.set(el, { x: 0 }) });
  }
  prevFails = fails;
}

function renderAnalytics(perf, pw, cost) {
  const el = $('#analyticsPanel');
  if (!state.build.cpu && !state.build.gpu) {
    el.innerHTML = '<h4>Build analytics</h4><div class="empty-cta">Scores appear once a CPU or GPU is in the build — no fake numbers here.</div>';
    return;
  }
  const meta = metaScores(state.build, cost);
  const bar = (l, v) => `<div class="mini-metric"><span>${l}</span><div class="bar"><i style="width:${v}%"></i></div><b>${v}</b></div>`;
  el.innerHTML = '<h4>Build analytics</h4>'
    + bar('Gaming', perf.overall) + bar('Esports', perf.esports) + bar('AAA', perf.aaa)
    + bar('Value', meta.value) + bar('Future-proof', meta.futureproof) + bar('Aesthetics', meta.aesthetics)
    + (meta.cableScore != null ? bar('Cable clean', meta.cableScore) : '')
    + `<p class="muted" style="margin-top:8px">\u26a1 ${pw.gaming}W gaming \u00b7 ~${fINR(pw.monthlyCost)}/mo \u00b7 PSU rec ${pw.recommended}W</p>`;
}

export function updateAll() {
  const cost = totalCost();
  const hasParts = cost > 0;
  animNum($('#statCost'), disp.cost, cost, v => hasParts ? fINR(v) : '\u2014'); disp.cost = cost;
  const pw = powerReport(state.build);
  animNum($('#statWatts'), disp.watts, pw.gaming, v => (state.build.cpu || state.build.gpu) ? Math.round(v) + 'W' : '\u2014'); disp.watts = pw.gaming;
  const comp = checkCompatibility(state.build);
  const pct = compatPct(comp);
  const ce = $('#statCompat');
  ce.textContent = pct == null ? '\u2014' : pct + '%';
  ce.style.color = pct == null ? '' : pct === 100 ? 'var(--ok)' : pct >= 70 ? 'var(--warn)' : 'var(--bad)';
  const perf = perfScores(state.build);
  $('#statPerf').textContent = perf.overall > 0 ? perf.overall + '/100' : '\u2014';
  renderBuildList();
  renderCompat(comp);
  renderAnalytics(perf, pw, cost);
  renderDetail();
  renderCards();
  const done = CORE.every(c => state.build[c]);
  const fails = comp.filter(c => c.status === 'fail').length;
  if (done && !fails && !state.celebrated) {
    state.celebrated = true;
    if (scene && state.sceneReady) scene.celebrate();
    toast('\ud83c\udf89 Build complete — fully compatible!');
  }
  if (!done || fails) state.celebrated = false;
}

export function init(sceneRef) {
  scene = sceneRef;

  // ------ delegated events (survive every re-render) ------
  $('#chips').addEventListener('click', e => {
    const b = e.target.closest('button[data-cat]');
    if (b) { actions.setCategory(b.dataset.cat); updateTip(); }
  });
  $('#partList').addEventListener('click', e => {
    const card = e.target.closest('.card');
    if (!card) return;
    const p = state.byId.get(card.dataset.id);
    if (!p) return;
    const act = e.target.closest('button[data-act]');
    if (!act) { actions.select(p); return; }
    if (act.dataset.act === 'add') addPart(p);
    else if (act.dataset.act === 'cmp') { actions.toggleCompare(p.id) ? toast('Compare: ' + state.compare.length + '/4') : toast('Compare holds up to 4 parts', true); }
    else if (act.dataset.act === 'fav') actions.toggleFavorite(p.id);
  });
  $('#partList').addEventListener('keydown', e => {
    const card = e.target.closest('.card');
    if (card && e.key === 'Enter') { const p = state.byId.get(card.dataset.id); if (p) addPart(p); }
  });
  $('#partList').addEventListener('dragstart', e => {
    const card = e.target.closest('.card');
    if (!card) return;
    const p = state.byId.get(card.dataset.id);
    e.dataTransfer.setData('text/plain', p.id);
    if (scene && state.sceneReady && state.tab === 'builder' && scene.hasZone(p.category)) {
      scene.highlight(p.category, true);
      const hint = $('#dropHint');
      hint.classList.remove('hidden', 'bad');
      hint.textContent = 'Drop on the glowing ' + CATMETA[p.category][0] + ' slot';
    }
  });
  $('#partList').addEventListener('dragend', () => { if (scene && state.sceneReady) scene.clearHighlights(); $('#dropHint').classList.add('hidden'); });

  $('#inspector').addEventListener('click', e => {
    const rm = e.target.closest('button[data-rm]');
    if (rm) { actions.removePart(rm.dataset.rm); return; }
    const fix = e.target.closest('button[data-fix]');
    if (fix) { const p = state.byId.get(fix.dataset.fix); if (p) { addPart(p); toast('Fixed — ' + p.name + ' installed'); } return; }
    const pair = e.target.closest('button[data-pair]');
    if (pair) { const p = state.byId.get(pair.dataset.pair); if (p) actions.select(p); return; }
    const da = e.target.closest('button[data-detail-act]');
    if (da && state.selected) {
      if (da.dataset.detailAct === 'add') addPart(state.selected);
      else if (da.dataset.detailAct === 'remove') actions.removePart(state.selected.category);
      else if (da.dataset.detailAct === 'focus' && scene) scene.focusPart(state.selected.category);
    }
  });

  // ------ filters ------
  $('#search').addEventListener('input', e => actions.setSearch(e.target.value));
  $('#priceRange').addEventListener('input', e => {
    actions.setMaxPrice(+e.target.value);
    $('#priceRangeVal').textContent = state.maxPrice >= 250000 ? 'Any' : fINR(state.maxPrice);
  });
  $('#sortBy').addEventListener('change', e => actions.setSort(e.target.value));
  $('#rgbOnly').addEventListener('change', e => actions.setRgbOnly(e.target.checked));
  $('#btnBeginner').addEventListener('click', e => {
    actions.setBeginner(!state.beginner);
    document.body.classList.toggle('beginner', state.beginner);
    e.currentTarget.classList.toggle('on', state.beginner);
    updateTip();
    toast(state.beginner ? 'Beginner mode ON — plain-language help everywhere' : 'Beginner mode off');
  });

  // ------ tabs chrome ------
  document.querySelectorAll('#tabs button').forEach(b => b.addEventListener('click', () => actions.setTab(b.dataset.tab)));

  // ------ 3D docks ------
  if (scene) {
    $('#camPreset').addEventListener('change', e => scene.cameraPreset(e.target.value));
    const tgl = (id, fn) => { const b = $(id); b.addEventListener('click', () => fn(b.classList.toggle('on'))); };
    tgl('#vGlass', on => { scene.setGlassOpen(on); $('#vGlass').textContent = on ? 'Close Panel' : 'Open Panel'; });
    tgl('#vXray', on => scene.setXray(on));
    tgl('#vExplode', on => scene.setExploded(on));
    $('#vFly').addEventListener('click', () => scene.flythrough());
    const sw = $('#rgbThemes');
    Object.entries(THEMES).forEach(([k, [a, b, rainbow]], i) => {
      const btn = document.createElement('button');
      btn.className = 'swatch' + (i === 0 ? ' on' : '');
      btn.title = THEME_LABELS[k];
      btn.style.background = rainbow ? 'conic-gradient(red,yellow,lime,cyan,blue,magenta,red)' : `linear-gradient(135deg, ${a}, ${b})`;
      btn.addEventListener('click', () => {
        sw.querySelectorAll('.swatch').forEach(x => x.classList.remove('on'));
        btn.classList.add('on');
        scene.setRgbTheme(a, b, rainbow);
        toast('RGB: ' + THEME_LABELS[k]);
      });
      sw.appendChild(btn);
    });
    $('#rgbMode').addEventListener('change', e => scene.setRgbMode(e.target.value));

    // room controls
    const rp = $('#roomPresets');
    Object.entries(scene.ROOMS).forEach(([k, r]) => {
      const b = document.createElement('button');
      b.className = 'mini' + (k === state.room ? ' on' : '');
      b.textContent = r.label;
      b.addEventListener('click', () => {
        rp.querySelectorAll('button').forEach(x => x.classList.remove('on'));
        b.classList.add('on');
        actions.setRoomOpts({ room: k });
      });
      rp.appendChild(b);
    });
    document.querySelectorAll('#monRow button').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#monRow button').forEach(x => x.classList.remove('on'));
      b.classList.add('on');
      actions.setRoomOpts({ monitors: +b.dataset.mon });
    }));
    document.querySelectorAll('#pcSpotRow button').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#pcSpotRow button').forEach(x => x.classList.remove('on'));
      b.classList.add('on');
      actions.setRoomOpts({ pcSpot: b.dataset.spot });
    }));
    $('#stripToggle').addEventListener('click', e => {
      const on = e.currentTarget.classList.toggle('on');
      e.currentTarget.textContent = on ? 'Wall strip ON' : 'Wall strip OFF';
      actions.setRoomOpts({ strip: on });
    });

    // canvas drag & drop
    const cv = $('#scene');
    cv.addEventListener('dragover', e => e.preventDefault());
    cv.addEventListener('drop', e => {
      e.preventDefault();
      const p = state.byId.get(e.dataTransfer.getData('text/plain'));
      scene.clearHighlights();
      $('#dropHint').classList.add('hidden');
      if (!p) return;
      if (state.tab === 'setup' || SETUP_CATS.includes(p.category) || !scene.hasZone(p.category)) { addPart(p); return; }
      const res = scene.dropAt(e.clientX, e.clientY, p.category);
      if (res === 'ok') addPart(p);
      else {
        scene.invalidShake();
        toast(res === 'wrong' ? 'Wrong slot — the ' + CATMETA[p.category][0] + ' goes in its glowing zone' : 'Missed — aim for the highlighted zone', true);
      }
    });
  }

  // ------ store subscription: the single source of UI truth ------
  subscribe(evt => {
    if (evt === 'build' || evt === 'select' || evt === 'compare' || evt === 'ui') updateAll();
    else if (evt === 'filter') { renderChips(); renderCards(); }
    else if (evt === 'tab') {
      document.querySelectorAll('#tabs button').forEach(b => {
        const on = b.dataset.tab === state.tab;
        b.classList.toggle('on', on);
        b.setAttribute('aria-selected', on);
      });
      const in3d = state.tab === 'builder' || state.tab === 'setup';
      $('#setupControls').classList.toggle('hidden', state.tab !== 'setup');
      if (state.tab === 'setup' && !SETUP_CATS.includes(state.category)) state.category = 'monitor';
      if (in3d) { renderChips(); renderCards(); updateTip(); }
    }
  });

  renderChips();
  renderCards();
  updateTip();
  updateAll();
}
