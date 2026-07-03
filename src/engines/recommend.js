// PCCRAFT v2 — parametric build generator: budget × mode → compatible build + reasons
import { state } from '../core/store.js';
import { powerReport, gpuN } from './perf.js';

export const MODES = {
  gaming: { label: 'Best Gaming Value', em: '\ud83c\udfae', gpuShare: 0.42, w: { g: 1, m: 0.25, ae: 0.05, q: 0, fp: 0.2 } },
  esports: { label: 'Esports FPS Machine', em: '\u26a1', gpuShare: 0.30, res: '1080p', w: { g: 1.2, m: 0.15, ae: 0.05, q: 0, fp: 0.1 } },
  creator: { label: 'Creator Studio', em: '\ud83c\udfac', gpuShare: 0.30, ram64: true, w: { g: 0.4, m: 1.2, ae: 0.05, q: 0.1, fp: 0.3 } },
  rgb: { label: 'RGB Showcase', em: '\ud83c\udf08', gpuShare: 0.35, w: { g: 0.7, m: 0.2, ae: 1, q: 0, fp: 0.1 } },
  quiet: { label: 'Low-Noise Build', em: '\ud83e\udd2b', gpuShare: 0.35, w: { g: 0.7, m: 0.3, ae: 0, q: 1, fp: 0.2 } },
  compact: { label: 'Compact ITX', em: '\ud83d\udce6', gpuShare: 0.35, itx: true, w: { g: 0.8, m: 0.3, ae: 0.1, q: 0.3, fp: 0.2 } },
  student: { label: 'Student + Gaming', em: '\ud83c\udf93', gpuShare: 0.38, w: { g: 0.9, m: 0.4, ae: 0, q: 0.2, fp: 0.3 } },
  futureproof: { label: 'Future-Proof', em: '\ud83d\ude80', gpuShare: 0.40, w: { g: 0.8, m: 0.5, ae: 0.1, q: 0.1, fp: 1 } }
};

const pool = c => state.data.parts.filter(p => p.category === c);
const under = (l, amt) => l.filter(p => p.price <= amt);
const pickMax = (l, f) => l.reduce((a, b) => (!a || f(b) > f(a) ? b : a), null);

export function generateBuild(budget, modeKey) {
  const M = MODES[modeKey] || MODES.gaming;
  const reasons = [];
  const alloc = { cpu: 0.18, motherboard: 0.10, ram: 0.08, storage: 0.07, psu: 0.06, case: 0.08, cooler: 0.05 };
  const b = {};

  b.cpu = pickMax(under(pool('cpu'), budget * alloc.cpu * 1.3),
    p => (M.w.m > 0.8 ? p.perf.multi : p.perf.gaming) + (M.w.fp > 0.8 && p.socket === 'AM5' ? 8 : 0) + (M.w.q > 0.8 ? -p.tdp / 15 : 0));

  let boards = pool('motherboard').filter(p => b.cpu && p.socket === b.cpu.socket);
  if (M.itx && boards.some(p => p.formFactor === 'ITX')) boards = boards.filter(p => p.formFactor === 'ITX');
  b.motherboard = pickMax(under(boards, budget * alloc.motherboard * 1.5), p => p.maxRamSpeed / 100 + (p.wifi ? 5 : 0) + p.m2Slots);

  const rams = pool('ram').filter(p => !b.motherboard || p.ramType === b.motherboard.ramType);
  b.ram = pickMax(under(rams, budget * alloc.ram * (M.ram64 ? 2 : 1.3)), p => p.capacity + (M.w.ae > 0.5 && p.rgb ? 8 : 0));

  b.gpu = pickMax(under(pool('gpu'), budget * M.gpuShare * 1.15),
    p => p.perf.score * M.w.g + (M.w.q > 0.8 ? -p.tdp / 8 : 0) + (M.w.fp > 0.8 && p.vram >= 16 ? 12 : 0) + (M.w.ae > 0.8 && p.rgb ? 10 : 0));
  if (!b.gpu && b.cpu && !b.cpu.igpu) {
    const ig = pickMax(under(pool('cpu').filter(p => p.igpu), budget * alloc.cpu * 1.4), p => p.perf.gaming);
    if (ig) { b.cpu = ig; reasons.push('Budget is GPU-tight — picked an iGPU-capable CPU so the PC still outputs video; add a graphics card later.'); }
  }

  let cases = pool('case').filter(p => (!b.gpu || p.maxGpuLength >= b.gpu.length) && (!b.motherboard || p.formFactors.includes(b.motherboard.formFactor)));
  b.case = pickMax(under(cases, budget * alloc.case * 1.6),
    p => p.airflow * (M.w.q > 0.8 ? 2 : 1) + (M.w.ae > 0.8 ? p.aesthetic / 8 : 0) + (M.itx && p.formFactors.length === 1 ? 10 : 0));

  const cools = pool('cooler').filter(p => b.cpu && p.sockets.includes(b.cpu.socket) && p.tdpRating >= b.cpu.tdp * 1.05 &&
    (!b.case || (p.type === 'air' ? p.height <= b.case.maxCoolerHeight : b.case.radiators.includes(p.radiator))));
  b.cooler = pickMax(under(cools, budget * alloc.cooler * 2.2),
    p => p.tdpRating * (M.w.q > 0.8 ? 1.6 : 1) + (M.w.ae > 0.8 && p.rgb ? 60 : 0));

  b.storage = pickMax(under(pool('storage'), budget * alloc.storage * 1.5), p => p.capacity + (M.w.fp > 0.8 && p.gen === 5 ? 900 : 0));

  const pw = powerReport(b);
  const okPsu = pool('psu').filter(p => p.wattage >= pw.recommended && (!b.gpu || p.connectors.includes(b.gpu.psuConnector)));
  b.psu = pickMax(okPsu, p => -p.price) || pickMax(pool('psu').filter(p => !b.gpu || p.connectors.includes(b.gpu.psuConnector)), p => p.wattage);

  const res = M.res || (gpuN(b.gpu) >= 80 ? '4K' : gpuN(b.gpu) >= 55 ? '1440p' : '1080p');
  const monitor = pickMax(pool('monitor').filter(p => p.res === res), p => -p.price);

  const total = Object.values(b).reduce((s, p) => s + (p ? p.price : 0), 0);

  if (b.gpu) reasons.push('GPU first: ' + b.gpu.name + ' is the strongest ' + M.label.toLowerCase() + ' pick inside its ' + Math.round(M.gpuShare * 100) + '% budget share.');
  if (b.cpu) reasons.push(b.cpu.name + ' — ' + (M.w.m > 0.8 ? 'multi-core throughput for creator workloads' : 'top gaming score per rupee at this tier') + '.');
  if (b.cooler) reasons.push(b.cooler.name + ' — rated ' + b.cooler.tdpRating + 'W vs the CPU\u2019s ' + (b.cpu ? b.cpu.tdp : '?') + 'W' + (M.w.q > 0.8 ? ', chosen for acoustic headroom' : '') + '.');
  if (b.psu) reasons.push(b.psu.name + ' — covers the estimated ' + pw.peak + 'W peak with 30% headroom and the right GPU cable.');
  if (b.case) reasons.push(b.case.name + ' — fits every part with clearance' + (M.w.ae > 0.8 ? ' and maximizes the glass showcase' : '') + '.');

  return { parts: b, monitor, total, reasons, mode: M.label, res };
}

// upgrade / downgrade narratives by re-running the generator at ±budget
export function budgetAlternatives(budget, modeKey) {
  const base = generateBuild(budget, modeKey);
  const up = generateBuild(budget * 1.3, modeKey);
  const down = generateBuild(budget * 0.75, modeKey);
  const diff = (a, c) => {
    for (const k of ['gpu', 'cpu', 'ram', 'storage']) {
      const an = a.parts[k] && a.parts[k].name, cn = c.parts[k] && c.parts[k].name;
      if (an !== cn && cn) return { cat: k, name: cn, total: c.total };
    }
    return null;
  };
  return { upgrade: diff(base, up), downgrade: diff(base, down) };
}
