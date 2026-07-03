// PCCRAFT v2 — power · thermals · noise · performance · games · health
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, Math.round(v)));
export const gpuN = g => g ? Math.min(100, Math.round(g.perf.score / 1.5)) : 0;

export function powerReport(b) {
  const cpuT = b.cpu ? b.cpu.tdp : 0, gpuT = b.gpu ? b.gpu.tdp : 0;
  const other = 45 + (b.ram ? 12 : 0) + (b.storage ? 8 : 0) + (b.fans ? 12 : 0) + (b.cooler && b.cooler.type === 'aio' ? 15 : 5);
  const peak = Math.round(cpuT + gpuT + other + 40);
  const gaming = Math.round(cpuT * 0.65 + gpuT * 0.9 + other);
  const idle = Math.round(35 + (gpuT ? 15 : 5));
  const recommended = Math.ceil((peak * 1.3) / 50) * 50;
  const kwh = ((gaming * 4 + idle * 4) / 1000) * 30;
  const monthlyCost = Math.round(kwh * 8);
  let thermal = '\u2014', airflowNote = null;
  if (b.case && b.cooler && b.cpu) {
    const score = (b.case.airflow || 6) + (b.cooler.tdpRating >= b.cpu.tdp * 1.4 ? 4 : b.cooler.tdpRating >= b.cpu.tdp ? 2 : 0) + (b.fans ? 1 : 0);
    thermal = score >= 11 ? 'Excellent' : score >= 8 ? 'Good' : score >= 6 ? 'Adequate' : 'Risky';
    if (b.gpu && b.gpu.tdp > 300 && b.case.airflow < 8) airflowNote = 'High-wattage GPU + restricted airflow: add intake fans.';
  }
  return { idle, gaming, peak, recommended, kwh: Math.round(kwh), monthlyCost, thermal, airflowNote };
}

export function noiseEstimate(b) {
  if (!b.cpu && !b.gpu) return null;
  let db = 24;
  if (b.cooler) db += b.cooler.type === 'aio' ? 4 : (b.cooler.height <= 60 ? 11 : 5);
  if (b.cpu && b.cooler && b.cooler.tdpRating < b.cpu.tdp * 1.2) db += 5;
  if (b.gpu) db += b.gpu.tdp / 60;
  if (b.case) db -= (b.case.airflow - 6);
  if (b.fans) db -= 1;
  db = Math.round(db);
  const label = db < 30 ? 'Near-silent' : db < 36 ? 'Quiet' : db < 42 ? 'Audible' : 'Loud under load';
  return { db, label };
}

export function perfScores(b) {
  const c = b.cpu, g = b.gpu;
  const cg = c ? c.perf.gaming : 0, cm = c ? c.perf.multi : 0, ca = c ? c.perf.ai : 0;
  const gn = gpuN(g), rawG = g ? g.perf.score : 0;
  const nv = g && g.brand === 'NVIDIA';
  const esports = clamp(0.5 * cg + 0.5 * Math.min(100, rawG / 1.2));
  const aaa = clamp(0.75 * gn + 0.25 * cg);
  const streaming = clamp(0.45 * gn + 0.45 * cm + (nv ? 10 : 2));
  const editing = clamp(0.4 * cm + 0.3 * gn + 0.15 * (b.storage ? (b.storage.gen === 5 ? 100 : 70) : 0) + 0.15 * (b.ram ? (b.ram.capacity >= 32 ? 100 : 60) : 0));
  const blender = clamp(0.65 * gn + 0.35 * cm);
  const productivity = clamp(0.6 * cm + 0.2 * (b.ram ? (b.ram.capacity >= 32 ? 100 : 60) : 0) + 0.2 * (b.storage ? 80 : 0));
  const vram = g ? g.vram : 0;
  const ai = clamp(0.5 * (g ? Math.min(100, g.perf.ai) : 0) + 0.3 * (vram >= 24 ? 100 : vram >= 16 ? 85 : vram >= 12 ? 70 : vram >= 8 ? 50 : 25) + 0.2 * ca);
  const overall = clamp((esports + aaa) / 2);
  const resCap = {
    '1080p': gn >= 30 ? 'Great' : gn >= 18 ? 'OK' : 'Weak',
    '1440p': gn >= 55 ? 'Great' : gn >= 40 ? 'OK' : 'Weak',
    '4K': gn >= 80 ? 'Great' : gn >= 62 ? 'OK' : 'Weak'
  };
  let bottleneck = null;
  if (c && g) {
    if (cg < gn - 22) bottleneck = 'CPU-bound: the ' + c.name + ' holds back the ' + g.name + ' in high-FPS and open-world titles. An X3D-class CPU unlocks it.';
    else if (gn < cg - 25) bottleneck = 'GPU-bound: the ' + g.name + ' is the limiter — a GPU upgrade converts almost 1:1 into FPS.';
  }
  return { esports, aaa, streaming, editing, blender, productivity, ai, overall, resCap, bottleneck };
}

export function metaScores(b, cost) {
  let fp = 15;
  if (b.motherboard && ['AM5', 'LGA1851'].includes(b.motherboard.socket)) fp += 20;
  if (b.ram && b.ram.ramType === 'DDR5') fp += 10;
  const v = b.gpu ? b.gpu.vram : 0;
  fp += v >= 16 ? 15 : v >= 12 ? 10 : v >= 8 ? 5 : 0;
  if (b.psu) { const p = powerReport(b); if (b.psu.wattage >= p.recommended) fp += 15; }
  if (b.storage && b.storage.gen === 5) fp += 10;
  if (b.ram && b.ram.capacity >= 32) fp += 10;
  const futureproof = clamp(fp);
  let ae = 10;
  if (b.case && b.case.glass) ae += 20;
  if (b.case && b.case.rgb) ae += 10;
  for (const c of ['ram', 'cooler', 'fans', 'gpu', 'motherboard', 'keyboard', 'mouse', 'desk', 'accessory']) if (b[c] && b[c].rgb) ae += 8;
  const aesthetics = clamp(ae);
  const p = perfScores(b);
  const perfAvg = (p.esports + p.aaa + p.editing) / 3;
  const value = cost > 0 ? clamp((perfAvg / (cost / 100000)) * 1.15) : 0;
  // cable cleanliness: modular PSU + sleeved extensions + showcase case
  let cable = 35;
  if (b.psu && b.psu.modular) cable += 30;
  if (b.accessory && b.accessory.id === 'ac-cable') cable += 25;
  if (b.case && (b.case.tags || []).includes('showcase')) cable += 10;
  const cableScore = b.psu ? clamp(cable) : null;
  return { futureproof, aesthetics, value, cableScore };
}

export function deskScore(b, opts) {
  let s = 10;
  if (b.desk) s += 25;
  if (b.chair) s += 20;
  if (b.monitor) s += 15 + (opts && opts.monitors > 1 ? 10 : 0);
  if (opts && opts.strip) s += 10;
  if (b.accessory) s += 10;
  if (b.keyboard && b.mouse) s += 10;
  return clamp(s);
}

export function healthChecklist(b) {
  const p = b.psu ? powerReport(b) : null;
  return [
    { ok: !!b.cpu, label: 'CPU selected' },
    { ok: !!b.gpu || !!(b.cpu && b.cpu.igpu), label: 'Video output (GPU or iGPU)' },
    { ok: !!(b.ram && b.ram.capacity >= 32), label: '32GB+ RAM (2026 baseline)' },
    { ok: !!(b.storage && b.storage.capacity >= 1000), label: '1TB+ fast storage' },
    { ok: !!(b.psu && p && b.psu.wattage >= p.recommended), label: 'PSU with 30% headroom' },
    { ok: !!(b.cooler && b.cpu && b.cooler.tdpRating >= b.cpu.tdp * 1.2), label: 'Cooling headroom' },
    { ok: !!(b.case && b.case.airflow >= 7), label: 'Good case airflow' },
    { ok: !!b.monitor, label: 'Monitor paired to the build' }
  ];
}

export function upgradeSuggestions(b) {
  const s = [];
  if (!b.gpu && b.cpu && !b.cpu.igpu) s.push('No GPU and this CPU has no integrated graphics — the PC will not output video.');
  if (b.ram && b.ram.capacity < 32) s.push('16GB is entry-level in 2026 — a 32GB kit (~\u20b99.5k) is the single best quality-of-life upgrade.');
  if (b.storage && b.storage.capacity < 2000) s.push('Modern AAA games are 100GB+ — a 2TB drive avoids the uninstall shuffle.');
  if (b.gpu && b.monitor && b.monitor.res !== '1080p' && b.gpu.vram < 12) s.push('8GB VRAM is tight at ' + b.monitor.res + ' — a 16GB-class GPU avoids texture stutter.');
  if (b.psu && b.gpu) { const p = powerReport(b); if (b.psu.wattage < p.recommended) s.push('PSU headroom is thin — a ' + p.recommended + 'W unit protects against GPU transients.'); }
  if (b.cooler && b.cpu && b.cooler.tdpRating < b.cpu.tdp * 1.2) s.push('Cooling is near its limit — a bigger tower or 240mm AIO buys silence and sustained boost clocks.');
  if (!b.monitor && b.gpu && gpuN(b.gpu) >= 55) s.push('This GPU deserves at least a 1440p monitor — pair one in the Setup tab.');
  return s;
}

export function gamePreview(b, games) {
  const g = b.gpu, c = b.cpu;
  if (!g || !c) return null;
  const res = b.monitor ? b.monitor.res : '1080p';
  const scale = { '1080p': 1, '1440p': 0.68, '4K': 0.4 }[res];
  return games.map(game => {
    const gpuF = g.perf.score / 100, cpuF = c.perf.gaming / 100;
    let fps = game.base * scale * gpuF * ((1 - game.cpuWeight) + game.cpuWeight * cpuF);
    let note = '';
    if (g.vram < game.minVram) { fps *= 0.65; note = 'VRAM below recommended — lower textures.'; }
    const settings = fps >= 100 ? 'Ultra' : fps >= 70 ? 'High' : fps >= 45 ? 'Medium' : 'Low / upscaled';
    if (game.cap) fps = Math.min(fps, game.cap);
    fps = Math.round(fps);
    const lo = Math.round(fps * 0.85), hi = Math.round(fps * 1.1);
    const label = fps >= 120 ? 'Buttery smooth' : fps >= 90 ? 'Highly playable' : fps >= 60 ? 'Playable' : fps >= 30 ? 'Compromise needed' : 'Not recommended';
    const cls = fps >= 120 ? 'ok' : fps >= 60 ? 'good' : fps >= 30 ? 'play' : 'bad';
    return { name: game.name, res, fps, lo, hi, label, cls, settings, note, estimated: !!game.estimated };
  });
}
