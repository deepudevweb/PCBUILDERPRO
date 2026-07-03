// PCCRAFT v2 — overlays: benchmarks · compare · saved · wizard · assembly · share card · onboarding · toast
import { state, actions, subscribe, savedBuilds, saveBuild, deleteBuild, shareUrl, buildIds, totalCost, flag, CATS, CORE, REDUCED } from '../core/store.js';
import { fINR, specLine } from '../data/catalog.js';
import { checkCompatibility, compatPct } from '../engines/compat.js';
import { perfScores, powerReport, metaScores, noiseEstimate, healthChecklist, upgradeSuggestions, gamePreview, deskScore } from '../engines/perf.js';
import { MODES, generateBuild, budgetAlternatives } from '../engines/recommend.js';

const $ = s => document.querySelector(s);
const esc = s => { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; };
const LBL = { cpu: 'CPU', gpu: 'GPU', motherboard: 'Board', ram: 'RAM', storage: 'Storage', psu: 'PSU', case: 'Case', cooler: 'Cooler', fans: 'Fans', monitor: 'Monitor', keyboard: 'Keyboard', mouse: 'Mouse', headset: 'Headset', desk: 'Desk', chair: 'Chair', accessory: 'Extras' };
let scene = null;

// ---------------- toast ----------------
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

// ---------------- overlay router ----------------
function show(html) {
  $('#overlay').classList.remove('hidden');
  const inner = $('#overlayInner');
  inner.innerHTML = '<button class="ovl-close" data-close>\u2715 Close</button>' + html;
  if (window.gsap && !REDUCED) gsap.fromTo(inner, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: 'power2.out', clearProps: 'all' });
}
function hide() { $('#overlay').classList.add('hidden'); }

// ---------------- benchmarks ----------------
function renderBenchmarks() {
  const b = state.build;
  const cost = totalCost();
  if (!b.cpu && !b.gpu) {
    return `<h2>Build Analytics</h2><div class="empty-cta" style="max-width:520px">No numbers without parts — that would be lying to you.<br><br>Add a CPU or GPU in the Builder, or generate one now:<br><button data-wiz>\ud83e\udded Open the Wizard</button></div>`;
  }
  const perf = perfScores(b), pw = powerReport(b), meta = metaScores(b, cost);
  const comp = checkCompatibility(b), pct = compatPct(comp);
  const games = gamePreview(b, state.data.games);
  const ups = upgradeSuggestions(b);
  const noise = noiseEstimate(b);
  const checks = healthChecklist(b);
  const sc = (l, v) => `<div class="score-card"><label>${l}</label><b>${v}</b><div class="bar"><i style="width:${Math.min(100, v)}%"></i></div></div>`;
  let h = '<h2>Build Analytics</h2><div class="score-grid">';
  h += `<div class="score-card"><label>Total build cost</label><b>${fINR(cost)}</b><div class="muted">indicative \u00b7 ${state.data.meta.lastUpdated}</div></div>`;
  h += `<div class="score-card"><label>Compatibility</label><b>${pct == null ? '\u2014' : pct + '%'}</b><div class="bar"><i style="width:${pct || 0}%"></i></div></div>`;
  h += sc('Gaming', perf.overall) + sc('Esports', perf.esports) + sc('AAA', perf.aaa) + sc('Streaming', perf.streaming) + sc('Video editing', perf.editing) + sc('Blender / render', perf.blender) + sc('Productivity', perf.productivity) + sc('AI workloads', perf.ai) + sc('Future-proof', meta.futureproof) + sc('Aesthetics', meta.aesthetics) + sc('Value', meta.value);
  if (meta.cableScore != null) h += sc('Cable cleanliness', meta.cableScore);
  h += sc('Desk aesthetics', deskScore(b, state));
  h += '</div>';
  h += `<h4>Power · thermals · acoustics</h4><div class="score-grid">
    <div class="score-card"><label>Idle / Gaming / Peak</label><b>${pw.idle} / ${pw.gaming} / ${pw.peak}W</b><div class="muted">Recommended PSU: ${pw.recommended}W</div></div>
    <div class="score-card"><label>Monthly energy</label><b>${fINR(pw.monthlyCost)}</b><div class="muted">~${pw.kwh} kWh @ \u20b98/unit, 8h/day</div></div>
    <div class="score-card"><label>Thermal confidence</label><b>${pw.thermal}</b><div class="muted">${pw.airflowNote || 'case airflow + cooler headroom'}</div></div>
    ${noise ? `<div class="score-card"><label>Noise estimate</label><b>~${noise.db} dB</b><div class="muted">${noise.label}</div></div>` : ''}</div>`;
  h += `<h4>Cost distribution</h4><div class="heat-row">${CORE.filter(c => b[c]).map(c => { const pctc = Math.round(b[c].price / cost * 100); const cls = pctc > 45 ? 'hi' : pctc > 25 ? 'mid' : 'lo'; return `<span class="heat ${cls}">${LBL[c]} ${pctc}%</span>`; }).join('')}</div>`;
  h += `<h4>Resolution capability</h4><p class="muted">1080p: <b>${perf.resCap['1080p']}</b> \u00b7 1440p: <b>${perf.resCap['1440p']}</b> \u00b7 4K: <b>${perf.resCap['4K']}</b></p>`;
  if (perf.bottleneck) h += `<h4>Bottleneck</h4><p class="muted">${esc(perf.bottleneck)}</p>`;
  h += `<h4>Build health checklist</h4><ul class="check-list">${checks.map(c => `<li><b style="color:${c.ok ? 'var(--ok)' : 'var(--warn)'}">${c.ok ? '\u2713' : '\u25cb'}</b>${c.label}</li>`).join('')}</ul>`;
  if (ups.length) h += `<h4>Upgrade suggestions</h4><ul class="note-list">${ups.map(u => '<li>' + esc(u) + '</li>').join('')}</ul>`;
  if (games) {
    h += `<h4>Game performance preview \u00b7 ${b.monitor ? b.monitor.res : '1080p'}</h4><table class="game-table"><tr><th>Game</th><th>Est. FPS</th><th>Settings</th><th>Verdict</th></tr>`;
    h += games.map(g => `<tr><td>${esc(g.name)}${g.estimated ? ' <span class="muted">(est.)</span>' : ''}</td><td><b>${g.lo}\u2013${g.hi}</b>${g.note ? '<div class="muted">' + g.note + '</div>' : ''}</td><td>${g.settings}</td><td><span class="tag ${g.cls}">${g.label}</span></td></tr>`).join('');
    h += '</table><p class="disclaimer">Model-based estimates — real results vary with drivers, settings and game updates.</p>';
  } else h += '<p class="muted">Add a CPU and GPU to unlock game FPS predictions.</p>';
  h += '<p style="margin-top:18px"><button data-assembly>\ud83d\udd27 Assembly guide for this build</button></p>';
  return h;
}

// ---------------- compare ----------------
function renderCompare() {
  const parts = state.compare.map(id => state.byId.get(id)).filter(Boolean);
  const saved = savedBuilds();
  let h = '<h2>Compare</h2>';
  if (!parts.length) h += '<p class="muted">Add parts with the \u2696 button on any card (up to 4).</p>';
  else {
    const td = f => parts.map(p => '<td>' + f(p) + '</td>').join('');
    h += '<table class="compare-table"><tr><th>Part</th>' + parts.map(p => `<th>${esc(p.name)}<div style="margin-top:6px"><button class="mini" data-uncmp="${p.id}">remove</button></div></th>`).join('') + '</tr>'
      + '<tr><th>Category</th>' + td(p => LBL[p.category]) + '</tr>'
      + '<tr><th>Price</th>' + td(p => fINR(p.price) + ' <span class="muted">(MRP ' + fINR(p.mrp) + ')</span>') + '</tr>'
      + '<tr><th>Specs</th>' + td(p => esc(specLine(p))) + '</tr>'
      + '<tr><th>Value score</th>' + td(p => p.valueScore + '/100') + '</tr>'
      + '<tr><th>RGB</th>' + td(p => p.rgb ? 'Yes' : 'No') + '</tr></table>';
  }
  if (saved.length >= 2) {
    const opts = i => saved.map((s, j) => `<option value="${j}" ${j === i ? 'selected' : ''}>${esc(s.name)} (${s.date})</option>`).join('');
    h += `<h4>Compare saved builds</h4><p><select id="cmpA">${opts(0)}</select> vs <select id="cmpB">${opts(1)}</select> <button data-cmp-builds>Compare</button></p><div id="cmpBuildsOut"></div>`;
  } else if (saved.length === 1) h += '<h4>Compare saved builds</h4><p class="muted">Save a second build to unlock side-by-side build comparison with score deltas.</p>';
  return h;
}

function compareBuilds(a, b) {
  const load = ids => { const o = {}; for (const c of CATS) o[c] = ids[c] ? state.byId.get(ids[c]) || null : null; return o; };
  const A = load(a.ids), B = load(b.ids);
  const cost = x => CATS.reduce((s, c) => s + (x[c] ? x[c].price : 0), 0);
  const pa = perfScores(A), pb = perfScores(B);
  const rows = CORE.map(c => `<tr><th>${LBL[c]}</th><td>${A[c] ? esc(A[c].name) : '\u2014'}</td><td>${B[c] ? esc(B[c].name) : '\u2014'}</td></tr>`).join('');
  const delta = (x, y, inv) => { const d = y - x; if (!d) return '<span class="muted">=</span>'; const good = inv ? d < 0 : d > 0; return `<span class="${good ? 'delta-up' : 'delta-dn'}">${d > 0 ? '+' : ''}${Math.round(d)}</span>`; };
  $('#cmpBuildsOut').innerHTML = `<table class="compare-table" style="margin-top:12px"><tr><th></th><th>${esc(a.name)}</th><th>${esc(b.name)} <span class="muted">(\u0394 vs left)</span></th></tr>${rows}
    <tr><th>Total</th><td>${fINR(cost(A))}</td><td>${fINR(cost(B))} ${delta(cost(A), cost(B), true)}</td></tr>
    <tr><th>Gaming</th><td>${pa.overall}</td><td>${pb.overall} ${delta(pa.overall, pb.overall)}</td></tr>
    <tr><th>Creator</th><td>${pa.editing}</td><td>${pb.editing} ${delta(pa.editing, pb.editing)}</td></tr>
    <tr><th>AI</th><td>${pa.ai}</td><td>${pb.ai} ${delta(pa.ai, pb.ai)}</td></tr></table>`;
}

// ---------------- saved ----------------
function renderSaved() {
  const list = savedBuilds();
  if (!list.length) return '<h2>Saved builds</h2><div class="empty-cta" style="max-width:480px">Nothing saved yet. Build something great, then hit \ud83d\udcbe in the top bar — builds live in your browser and travel via share links.</div>';
  return '<h2>Saved builds</h2>' + list.map((s, i) => {
    const cost = Object.values(s.ids).reduce((t, id) => t + ((state.byId.get(id) || {}).price || 0), 0);
    return `<div class="saved-item"><div><b>${esc(s.name)}</b><div class="muted">${s.date} \u00b7 ${Object.keys(s.ids).length} parts \u00b7 ${fINR(cost)}</div></div>
      <div><button data-load="${i}">Load</button> <button data-shr="${i}">Share</button> <button data-del="${i}" class="ghost">Delete</button></div></div>`;
  }).join('');
}

// ---------------- wizard ----------------
const wiz = { step: 1, budget: 85000, mode: 'gaming' };
export function showWizard() {
  wiz.step = 1;
  renderWizard();
}
function renderWizard() {
  const steps = `<div class="wiz-steps">${[1, 2, 3].map(i => `<span class="${i <= wiz.step ? 'on' : ''}"></span>`).join('')}</div>`;
  if (wiz.step === 1) {
    show(`<h2>Guided Build · Budget</h2>${steps}
      <p class="muted">Everything included except the monitor — we recommend one separately.</p>
      <div class="wiz-budget" id="wizBudgetVal">${fINR(wiz.budget)}</div>
      <input type="range" class="big" id="wizBudget" min="30000" max="400000" step="5000" value="${wiz.budget}"/>
      <div class="heat-row" style="margin-top:14px">${[35000, 55000, 85000, 120000, 180000, 250000].map(v => `<button class="mini" data-wbud="${v}">${fINR(v)}</button>`).join('')}</div>
      <p style="margin-top:22px"><button data-wnext>Next \u2192 What's it for?</button></p>`);
    $('#wizBudget').addEventListener('input', e => { wiz.budget = +e.target.value; $('#wizBudgetVal').textContent = fINR(wiz.budget); });
  } else if (wiz.step === 2) {
    show(`<h2>Guided Build · Use case</h2>${steps}<div class="wiz-cards">${Object.entries(MODES).map(([k, m]) => `<button class="wiz-card" data-wmode="${k}"><span class="em">${m.em}</span><b>${m.label}</b><span class="muted" style="font-size:11px">Optimized part weighting for this goal</span></button>`).join('')}</div>`);
  } else {
    const r = generateBuild(wiz.budget, wiz.mode);
    const alts = budgetAlternatives(wiz.budget, wiz.mode);
    const rows = Object.entries(r.parts).filter(([, p]) => p).map(([c, p]) => `<div class="build-row"><span class="cat">${LBL[c]}</span><span class="nm">${esc(p.name)}</span><span class="pr">${fINR(p.price)}</span></div>`).join('');
    show(`<h2>${MODES[wiz.mode].em} ${r.mode} · ${fINR(r.total)}</h2>${steps}
      ${rows}
      <h4>Why these parts</h4><ul class="note-list">${r.reasons.map(x => '<li>' + esc(x) + '</li>').join('')}</ul>
      ${r.monitor ? `<h4>Recommended monitor</h4><p class="muted">${esc(r.monitor.name)} · ${fINR(r.monitor.price)} — the ${r.res} sweet spot for this GPU.</p>` : ''}
      ${alts.upgrade ? `<h4>If budget stretches (+30%)</h4><p class="muted">Biggest jump: <b>${esc(alts.upgrade.name)}</b> (${LBL[alts.upgrade.cat]}) — total ~${fINR(alts.upgrade.total)}.</p>` : ''}
      ${alts.downgrade ? `<h4>If you need it cheaper (\u221225%)</h4><p class="muted">Swap to <b>${esc(alts.downgrade.name)}</b> (${LBL[alts.downgrade.cat]}) — total ~${fINR(alts.downgrade.total)}.</p>` : ''}
      <p style="margin-top:18px"><button data-wapply>\u2713 Apply to 3D Builder</button> <button class="ghost" data-wback>\u2190 Change use case</button></p>`);
    wiz.result = r;
  }
}

// ---------------- assembly guide ----------------
function renderAssembly() {
  const b = state.build;
  const steps = [];
  const add = (t, d) => steps.push([t, d]);
  if (b.case) add('Prep the case', 'Remove both panels of the ' + b.case.name + '. Lay it flat. Bag the screws by type.');
  if (b.psu) add('Mount the PSU', 'Fan facing down into the ' + (b.case ? 'shroud vent' : 'chamber') + '. Route the 24-pin and EPS cables behind the tray before it gets cramped.');
  if (b.cpu && b.motherboard) add('CPU into board (outside the case)', 'Lift the ' + b.motherboard.socket + ' retention arm, match the golden triangle, zero force. ' + (state.beginner ? 'If it needs force, it is wrong — stop and re-align.' : ''));
  if (b.ram && b.motherboard) add('Seat the RAM', 'Slots 2 & 4 for dual-channel. Push until both clips snap.' + (b.ram.speed >= 6000 ? ' Enable EXPO/XMP in BIOS later or it will run slow.' : ''));
  if (b.storage) add('Install the M.2 SSD', '30\u00b0 angle into the top slot, screw down, replace the heatsink shield.');
  if (b.cooler) add(b.cooler.type === 'air' ? 'Mount the air cooler' : 'Mount the AIO', b.cooler.type === 'air' ? 'Pea-sized thermal paste, even cross-pattern pressure on the screws.' : 'Radiator ' + b.cooler.radiator + 'mm at the top, tubes toward the rear. Pump block on with paste.');
  if (b.motherboard) add('Board into case', 'Onto the standoffs, I/O shield aligned, 8\u20139 screws — snug, not crushed.');
  if (b.gpu) add('Slot the GPU', 'Top PCIe slot until it clicks. Support bracket if included — it is a ' + b.gpu.length + 'mm card.');
  if (b.psu) add('Cable everything', '24-pin \u2192 board, EPS \u2192 top-left, ' + (b.gpu && b.gpu.psuConnector !== 'none' ? 'PCIe/16-pin \u2192 GPU (no daisy-chaining on high-wattage cards), ' : '') + 'front-panel pins last.');
  add('First boot', 'One RAM stick check if no POST. Enter BIOS: enable EXPO/XMP, check CPU temps idle < 45\u00b0C.');
  if (!steps.length) return '<h2>Assembly guide</h2><p class="muted">Add parts first — the guide writes itself from your build.</p>';
  return '<h2>\ud83d\udd27 Assembly guide · your exact build</h2><ul class="note-list">' + steps.map(([t, d], i) => `<li><b>${i + 1}. ${t}</b><br><span class="muted">${esc(d)}</span></li>`).join('') + '</ul><p class="disclaimer">General guidance — always follow each manufacturer\u2019s manual.</p>';
}

// ---------------- share card ----------------
function showShareCard() {
  const b = state.build;
  const cost = totalCost();
  if (!cost) { toast('Add parts before exporting a card', true); return; }
  show('<h2>\ud83d\uddbc Share card</h2><div class="share-wrap"><canvas id="shareCanvas" width="1200" height="630"></canvas><p><button data-dlcard>\u2b07 Download PNG</button> <button data-copylink class="ghost">\ud83d\udd17 Copy build link</button></p></div>');
  const cv = $('#shareCanvas'), g = cv.getContext('2d');
  const draw = shot => {
    g.fillStyle = '#0b0d16'; g.fillRect(0, 0, 1200, 630);
    const grd = g.createLinearGradient(0, 0, 1200, 0);
    grd.addColorStop(0, '#00e5ff'); grd.addColorStop(1, '#ff2bd6');
    g.fillStyle = grd; g.fillRect(0, 0, 1200, 8);
    if (shot) { g.save(); g.beginPath(); g.roundRect(620, 60, 530, 510, 18); g.clip(); const ar = shot.width / shot.height; const w = Math.max(530, 510 * ar); g.drawImage(shot, 620 - (w - 530) / 2, 60, w, 510); g.restore(); }
    g.fillStyle = '#fff'; g.font = '900 44px Orbitron, sans-serif'; g.fillText('PCCRAFT', 50, 90);
    g.fillStyle = '#8b93ad'; g.font = '600 16px Inter, sans-serif'; g.fillText('INDIA \u00b7 3D PC BUILDER \u00b7 ' + new Date().toISOString().slice(0, 10), 52, 118);
    g.fillStyle = '#22e58f'; g.font = '800 52px Inter, sans-serif'; g.fillText(fINR(cost), 50, 190);
    const perf = perfScores(b), meta = metaScores(b, cost);
    const bars = [['Gaming', perf.overall], ['Creator', perf.editing], ['Value', meta.value], ['Future-proof', meta.futureproof]];
    bars.forEach(([l, v], i) => {
      const y = 230 + i * 44;
      g.fillStyle = '#8b93ad'; g.font = '600 14px Inter, sans-serif'; g.fillText(l, 50, y);
      g.fillStyle = '#1a2036'; g.fillRect(160, y - 12, 300, 12);
      g.fillStyle = grd; g.fillRect(160, y - 12, v * 3, 12);
      g.fillStyle = '#e8ecf8'; g.fillText(v, 472, y);
    });
    g.fillStyle = '#e8ecf8'; g.font = '600 15px Inter, sans-serif';
    CORE.filter(c => b[c]).slice(0, 6).forEach((c, i) => g.fillText('\u2022 ' + b[c].name.slice(0, 42), 50, 435 + i * 26));
    g.fillStyle = '#8b93ad'; g.font = '500 12px Inter, sans-serif'; g.fillText('Indicative INR pricing — verify before buying', 50, 606);
  };
  if (scene && state.sceneReady) {
    const img = new Image();
    img.onload = () => draw(img);
    img.onerror = () => draw(null);
    img.src = scene.screenshot();
  } else draw(null);
}

// ---------------- presets / smart build ----------------
function applyPreset(p) {
  const ids = { ...p.parts };
  if (p.monitor) ids.monitor = p.monitor;
  actions.applyBuildIds(ids);
  show(`<h2>${esc(p.name)}</h2><p class="muted">${p.budget} \u00b7 ${p.mode}</p>
    <h4>Why these parts</h4><ul class="note-list">${p.why.map(w => '<li>' + esc(w) + '</li>').join('')}</ul>
    <h4>Next best upgrade</h4><p class="muted">${esc(p.upgrade)}</p>
    <h4>Money-saving downgrade</h4><p class="muted">${esc(p.downgrade)}</p>
    <p style="margin-top:18px"><button data-close>Open in 3D Builder \u2192</button></p>`);
  toast('Smart build applied — ' + p.name);
}

// ---------------- onboarding ----------------
export function showOnboarding() {
  const ob = $('#onboard');
  ob.classList.remove('hidden');
  ob.innerHTML = `<div class="ob-inner">
    <h1>PC<span>CRAFT</span></h1>
    <p class="muted">Design a real PC in 3D — live compatibility, thermals, FPS previews, Indian pricing.</p>
    <div class="ob-cards">
      <button class="ob-card" data-ob="smart"><span class="em">\u26a1</span><b>Instant Smart Build</b><p>Start from a proven \u20b985k all-rounder and customize from there.</p></button>
      <button class="ob-card" data-ob="wizard"><span class="em">\ud83e\udded</span><b>Guided Wizard</b><p>Tell us your budget and use case — we assemble and explain a build.</p></button>
      <button class="ob-card" data-ob="explore"><span class="em">\ud83d\udd0d</span><b>Explore Freely</b><p>Empty case, full catalog. Drag parts into the glowing 3D slots.</p></button>
    </div></div>`;
  ob.addEventListener('click', e => {
    const c = e.target.closest('[data-ob]');
    if (!c) return;
    flag('onboarded', '1');
    ob.classList.add('hidden');
    if (c.dataset.ob === 'smart') { const p = state.data.presets.find(x => x.id === 'aaa-85k') || state.data.presets[0]; if (p) applyPreset(p); }
    else if (c.dataset.ob === 'wizard') showWizard();
  }, { once: false });
}

// ---------------- init ----------------
export function init(sceneRef) {
  scene = sceneRef;

  // overlay delegation
  $('#overlayInner').addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.hasAttribute('data-close')) { hide(); if (state.tab !== 'builder' && state.tab !== 'setup') actions.setTab('builder'); return; }
    if (t.hasAttribute('data-wiz')) { showWizard(); return; }
    if (t.hasAttribute('data-assembly')) { show(renderAssembly()); return; }
    if (t.hasAttribute('data-uncmp')) { actions.toggleCompare(t.dataset.uncmp); return; }
    if (t.hasAttribute('data-cmp-builds')) { const s = savedBuilds(); compareBuilds(s[+$('#cmpA').value], s[+$('#cmpB').value]); return; }
    if (t.hasAttribute('data-load')) { const s = savedBuilds()[+t.dataset.load]; if (s) { actions.applyBuildIds(s.ids); hide(); actions.setTab('builder'); toast('Loaded — ' + s.name); } return; }
    if (t.hasAttribute('data-shr')) { const s = savedBuilds()[+t.dataset.shr]; if (s) navigator.clipboard.writeText(shareUrl(s.ids)).then(() => toast('Share link copied')).catch(() => toast('Copy failed', true)); return; }
    if (t.hasAttribute('data-del')) { deleteBuild(+t.dataset.del); show(renderSaved()); toast('Deleted'); return; }
    if (t.hasAttribute('data-wbud')) { wiz.budget = +t.dataset.wbud; renderWizard(); return; }
    if (t.hasAttribute('data-wnext')) { wiz.step = 2; renderWizard(); return; }
    if (t.hasAttribute('data-wback')) { wiz.step = 2; renderWizard(); return; }
    if (t.hasAttribute('data-wmode')) { wiz.mode = t.dataset.wmode; wiz.step = 3; renderWizard(); return; }
    if (t.hasAttribute('data-wapply')) {
      const r = wiz.result;
      const ids = {};
      for (const [c, p] of Object.entries(r.parts)) if (p) ids[c] = p.id;
      if (r.monitor) ids.monitor = r.monitor.id;
      actions.applyBuildIds(ids);
      hide(); actions.setTab('builder');
      toast('Wizard build applied — ' + r.mode);
      return;
    }
    if (t.hasAttribute('data-dlcard')) {
      const a = document.createElement('a');
      a.href = $('#shareCanvas').toDataURL('image/png');
      a.download = 'pccraft-build-card.png';
      a.click();
      toast('Share card downloaded');
      return;
    }
    if (t.hasAttribute('data-copylink')) { navigator.clipboard.writeText(shareUrl()).then(() => toast('Build link copied')).catch(() => toast('Copy failed', true)); }
  });

  // tab-driven overlays
  subscribe(evt => {
    if (evt === 'tab') {
      if (state.tab === 'benchmarks') show(renderBenchmarks());
      else if (state.tab === 'compare') show(renderCompare());
      else if (state.tab === 'saved') show(renderSaved());
      else hide();
    } else if ((evt === 'compare') && state.tab === 'compare') show(renderCompare());
    else if (evt === 'build' && state.tab === 'benchmarks') show(renderBenchmarks());
  });

  // top actions
  $('#btnWizard').addEventListener('click', showWizard);
  $('#btnSave').addEventListener('click', () => {
    if (!Object.keys(buildIds()).length) { toast('Nothing to save yet', true); return; }
    const name = prompt('Name this build', 'My PCCRAFT Build');
    if (name) { saveBuild(name); toast('Saved — ' + name); }
  });
  $('#btnShare').addEventListener('click', () => {
    if (!Object.keys(buildIds()).length) { toast('Add parts first — the link encodes your build', true); return; }
    navigator.clipboard.writeText(shareUrl()).then(() => toast('Share link copied')).catch(() => toast('Copy failed — use Export', true));
  });
  $('#btnCard').addEventListener('click', showShareCard);
  $('#btnExport').addEventListener('click', () => {
    const data = { app: 'PCCRAFT v2', exported: new Date().toISOString(), totalINR: totalCost(), parts: buildIds() };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = 'pccraft-build.json';
    a.click();
    URL.revokeObjectURL(a.href);
    toast('Build exported as JSON');
  });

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
}
