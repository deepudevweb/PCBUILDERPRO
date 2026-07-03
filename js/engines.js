// PCCRAFT — compatibility, power/thermal, performance, games, meta scores
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, Math.round(v)));
const CONN_LABEL = { none: 'no extra power', '8pin': '8-pin PCIe', dual8pin: 'dual 8-pin PCIe', '16pin': '16-pin (12V-2x6)' };

export function gpuN(g) { return g ? Math.min(100, Math.round(g.perf.score / 1.5)) : 0; }

export function checkCompatibility(b) {
  const r = [];
  const add = (status, label, msg) => r.push({ status, label, msg });
  const cpu = b.cpu, mb = b.motherboard, ram = b.ram, gpu = b.gpu, psu = b.psu, cool = b.cooler, cs = b.case, mon = b.monitor;
  if (cpu && mb) {
    if (cpu.socket === mb.socket) add('ok', 'CPU ↔ Board', 'Socket ' + cpu.socket + ' matches perfectly.');
    else add('fail', 'CPU ↔ Board', 'This CPU needs an ' + cpu.socket + ' board — this one is ' + mb.socket + '. It will not fit.');
  }
  if (ram && mb) {
    if (ram.ramType !== mb.ramType) add('fail', 'RAM ↔ Board', 'Board takes ' + mb.ramType + '; this kit is ' + ram.ramType + '.');
    else if (ram.speed > mb.maxRamSpeed) add('warn', 'RAM speed', 'Kit is rated ' + ram.speed + ' MT/s but the board tops out at ' + mb.maxRamSpeed + ' — it will run below its rated speed.');
    else add('ok', 'RAM ↔ Board', ram.ramType + '-' + ram.speed + ' runs at full rated speed.');
  }
  if (mb && cs) {
    if (cs.formFactors.includes(mb.formFactor)) add('ok', 'Board ↔ Case', mb.formFactor + ' board fits this case.');
    else add('fail', 'Board ↔ Case', 'Case supports ' + cs.formFactors.join('/') + ' — the board is ' + mb.formFactor + '.');
  }
  if (gpu && cs) {
    const d = cs.maxGpuLength - gpu.length;
    if (d >= 10) add('ok', 'GPU clearance', gpu.length + 'mm card, ' + cs.maxGpuLength + 'mm clearance — ' + d + 'mm to spare.');
    else if (d >= 0) add('warn', 'GPU clearance', 'Only ' + d + 'mm spare — it fits, but the power-cable bend will be tight.');
    else add('fail', 'GPU clearance', 'Card is ' + (-d) + 'mm too long for this case.');
  }
  if (cool && cs) {
    if (cool.type === 'air') {
      if (cool.height <= cs.maxCoolerHeight) add('ok', 'Cooler ↔ Case', cool.height + 'mm tower fits under the ' + cs.maxCoolerHeight + 'mm limit.');
      else add('fail', 'Cooler ↔ Case', 'Tower is ' + (cool.height - cs.maxCoolerHeight) + "mm too tall — the side panel won't close.");
    } else {
      if (cs.radiators.includes(cool.radiator)) add('ok', 'Radiator ↔ Case', cool.radiator + 'mm radiator is supported.');
      else add('fail', 'Radiator ↔ Case', 'Case has no ' + cool.radiator + 'mm radiator mount (supports ' + cs.radiators.join('/') + 'mm).');
    }
  }
  if (cool && cpu) {
    if (!cool.sockets.includes(cpu.socket)) add('fail', 'Cooler ↔ CPU', 'No ' + cpu.socket + ' mounting kit on this cooler.');
    else if (cool.tdpRating < cpu.tdp) add('warn', 'Cooling headroom', 'Cooler is rated ' + cool.tdpRating + 'W vs a ' + cpu.tdp + 'W CPU — expect throttling under sustained load.');
    else add('ok', 'Cooler ↔ CPU', 'Rated ' + cool.tdpRating + 'W — comfortable for this ' + cpu.tdp + 'W CPU.');
  }
  if (psu) {
    const p = powerReport(b);
    if (gpu && !psu.connectors.includes(gpu.psuConnector)) {
      add('fail', 'PSU connectors', 'The GPU needs a ' + (CONN_LABEL[gpu.psuConnector] || gpu.psuConnector) + " cable this PSU doesn't provide.");
    }
    if (psu.wattage >= p.recommended) add('ok', 'PSU wattage', psu.wattage + 'W covers the ~' + p.peak + 'W peak with 30%+ headroom.');
    else if (psu.wattage >= p.peak) add('warn', 'PSU wattage', psu.wattage + 'W covers the ' + p.peak + 'W peak, but headroom is thin — ' + p.recommended + 'W recommended.');
    else add('fail', 'PSU wattage', 'Peak draw of ~' + p.peak + 'W exceeds this ' + psu.wattage + 'W unit.');
  }
  if (mon && gpu) {
    const need = { '1080p': 35, '1440p': 60, '4K': 85 }[mon.res] || 35;
    if (gpuN(gpu) >= need) add('ok', 'Monitor ↔ GPU', 'GPU comfortably drives ' + mon.res + ' ' + mon.refresh + 'Hz.');
    else add('warn', 'Monitor ↔ GPU', 'GPU is light for ' + mon.res + ' — expect reduced settings or upscaling.');
  }
  return r;
}

export function compatPct(results) {
  if (!results.length) return null;
  const v = results.reduce((s, x) => s + (x.status === 'ok' ? 1 : x.status === 'warn' ? 0.6 : 0), 0);
  return Math.round((v / results.length) * 100);
}

export function powerReport(b) {
  const cpuT = b.cpu ? b.cpu.tdp : 0;
  const gpuT = b.gpu ? b.gpu.tdp : 0;
  const other = 45 + (b.ram ? 12 : 0) + (b.storage ? 8 : 0) + (b.fans ? 12 : 0) + (b.cooler && b.cooler.type === 'aio' ? 15 : 5);
  const peak = Math.round(cpuT + gpuT + other + 40);
  const gaming = Math.round(cpuT * 0.65 + gpuT * 0.9 + other);
  const idle = Math.round(35 + (gpuT ? 15 : 5));
  const recommended = Math.ceil((peak * 1.3) / 50) * 50;
  const kwh = ((gaming * 4 + idle * 4) / 1000) * 30; // 4h gaming + 4h light use daily
  const monthlyCost = Math.round(kwh * 8); // ₹8 per unit
  let thermal = '—';
  if (b.case && b.cooler && b.cpu) {
    const score = (b.case.airflow || 6) + (b.cooler.tdpRating >= b.cpu.tdp * 1.4 ? 4 : b.cooler.tdpRating >= b.cpu.tdp ? 2 : 0) + (b.fans ? 1 : 0);
    thermal = score >= 11 ? 'Excellent' : score >= 8 ? 'Good' : score >= 6 ? 'Adequate' : 'Risky';
  }
  return { idle, gaming, peak, recommended, kwh: Math.round(kwh), monthlyCost, thermal };
}

export function perfScores(b) {
  const c = b.cpu, g = b.gpu;
  const cg = c ? c.perf.gaming : 0, cm = c ? c.perf.multi : 0, ca = c ? c.perf.ai : 0;
  const gn = gpuN(g), rawG = g ? g.perf.score : 0;
  const nv = g && g.brand === 'NVIDIA';
  const esports = clamp(0.5 * cg + 0.5 * Math.min(100, rawG / 1.2));
  const aaa = clamp(0.75 * gn + 0.25 * cg);
  const streaming = clamp(0.45 * gn + 0.45 * cm + (nv ? 10 : 2));
  const editing = clamp(0.4 * cm + 0.3 * gn + 0.15 * (b.storage ? (b.storage.gen === 5 ? 100 : 70) : 0) + 0.15 * (b.ram ? ((b.ram.capacity >= 32) ? 100 : 60) : 0));
  const blender = clamp(0.65 * gn + 0.35 * cm);
  const productivity = clamp(0.6 * cm + 0.2 * (b.ram ? ((b.ram.capacity >= 32) ? 100 : 60) : 0) + 0.2 * (b.storage ? 80 : 0));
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
    if (cg < gn - 22) bottleneck = 'CPU-bound: the ' + c.name + ' will hold back the ' + g.name + ' in high-FPS and open-world titles. A faster (X3D-class) CPU unlocks it.';
    else if (gn < cg - 25) bottleneck = 'GPU-bound: the ' + g.name + ' is the limiter — the CPU has plenty in reserve, so a GPU upgrade converts almost 1:1 into FPS.';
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
  return { futureproof, aesthetics, value };
}

export function upgradeSuggestions(b) {
  const s = [];
  if (!b.gpu && b.cpu && !b.cpu.igpu) s.push('No GPU selected and this CPU has no integrated graphics — the PC will not output video.');
  if (b.ram && b.ram.capacity < 32) s.push('16GB is entry-level in 2026 — a 32GB kit (~₹9.5k) is the single best quality-of-life upgrade.');
  if (b.storage && b.storage.capacity < 2000) s.push('Modern AAA games are 100GB+ — a 2TB drive avoids the uninstall shuffle.');
  if (b.gpu && b.monitor && b.monitor.res !== '1080p' && b.gpu.vram < 12) s.push('8GB VRAM is tight at ' + b.monitor.res + ' — a 16GB-class GPU avoids texture stutter.');
  if (b.psu && b.gpu) { const p = powerReport(b); if (b.psu.wattage < p.recommended) s.push('PSU headroom is thin — a ' + p.recommended + 'W unit protects against GPU power transients.'); }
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
