// PCCRAFT v2 — compatibility rule engine: blockers vs advisories + one-click fixes
import { findAlternatives } from '../data/catalog.js';
import { powerReport } from './perf.js';

const CONN = { none: 'no extra power', '8pin': '8-pin PCIe', dual8pin: 'dual 8-pin PCIe', '16pin': '16-pin (12V-2x6)' };
export const gpuN = g => g ? Math.min(100, Math.round(g.perf.score / 1.5)) : 0;

export function checkCompatibility(b) {
  const r = [];
  const add = (status, severity, label, msg, fixes) => r.push({ status, severity, label, msg, fixes: fixes || [] });
  const { cpu, motherboard: mb, ram, gpu, psu, cooler: cool, monitor: mon } = b;
  const cs = b.case;

  if (cpu && mb) {
    if (cpu.socket === mb.socket) add('ok', 'blocker', 'CPU \u2194 Board', 'Socket ' + cpu.socket + ' matches perfectly.');
    else add('fail', 'blocker', 'CPU \u2194 Board', 'This CPU needs ' + cpu.socket + ' — the board is ' + mb.socket + '. It physically will not fit.',
      findAlternatives('motherboard', x => x.socket === cpu.socket));
  }
  if (ram && mb) {
    if (ram.ramType !== mb.ramType) add('fail', 'blocker', 'RAM \u2194 Board', 'Board takes ' + mb.ramType + '; this kit is ' + ram.ramType + '.',
      findAlternatives('ram', x => x.ramType === mb.ramType));
    else if (ram.speed > mb.maxRamSpeed) add('warn', 'advisory', 'RAM speed', 'Kit is rated ' + ram.speed + ' MT/s but the board tops out at ' + mb.maxRamSpeed + ' — it will run below its rated speed. It still works.');
    else add('ok', 'blocker', 'RAM \u2194 Board', ram.ramType + '-' + ram.speed + ' runs at full rated speed.');
  }
  if (mb && cs) {
    if (cs.formFactors.includes(mb.formFactor)) add('ok', 'blocker', 'Board \u2194 Case', mb.formFactor + ' board fits this case.');
    else add('fail', 'blocker', 'Board \u2194 Case', 'Case supports ' + cs.formFactors.join('/') + ' — the board is ' + mb.formFactor + '.',
      findAlternatives('case', x => x.formFactors.includes(mb.formFactor) && (!gpu || x.maxGpuLength >= gpu.length)));
  }
  if (gpu && cs) {
    const d = cs.maxGpuLength - gpu.length;
    if (d >= 10) add('ok', 'blocker', 'GPU clearance', gpu.length + 'mm card, ' + cs.maxGpuLength + 'mm bay — ' + d + 'mm to spare.');
    else if (d >= 0) add('warn', 'advisory', 'GPU clearance', 'Only ' + d + 'mm spare — fits, but the power-cable bend will be tight.');
    else add('fail', 'blocker', 'GPU clearance', 'Card is ' + (-d) + 'mm too long for this case.',
      findAlternatives('case', x => x.maxGpuLength >= gpu.length && (!mb || x.formFactors.includes(mb.formFactor))));
  }
  if (cool && cs) {
    if (cool.type === 'air') {
      if (cool.height <= cs.maxCoolerHeight) add('ok', 'blocker', 'Cooler \u2194 Case', cool.height + 'mm tower fits under the ' + cs.maxCoolerHeight + 'mm limit.');
      else add('fail', 'blocker', 'Cooler \u2194 Case', 'Tower is ' + (cool.height - cs.maxCoolerHeight) + "mm too tall — the panel won't close.",
        findAlternatives('cooler', x => (x.type === 'air' ? x.height <= cs.maxCoolerHeight : cs.radiators.includes(x.radiator)) && (!cpu || (x.sockets.includes(cpu.socket) && x.tdpRating >= cpu.tdp))));
    } else if (cs.radiators.includes(cool.radiator)) add('ok', 'blocker', 'Radiator \u2194 Case', cool.radiator + 'mm radiator is supported.');
    else add('fail', 'blocker', 'Radiator \u2194 Case', 'No ' + cool.radiator + 'mm mount (case supports ' + cs.radiators.join('/') + 'mm).',
      findAlternatives('cooler', x => (x.type === 'aio' ? cs.radiators.includes(x.radiator) : x.height <= cs.maxCoolerHeight) && (!cpu || x.sockets.includes(cpu.socket))));
  }
  if (cool && cpu) {
    if (!cool.sockets.includes(cpu.socket)) add('fail', 'blocker', 'Cooler \u2194 CPU', 'No ' + cpu.socket + ' mounting kit on this cooler.',
      findAlternatives('cooler', x => x.sockets.includes(cpu.socket) && x.tdpRating >= cpu.tdp));
    else if (cool.tdpRating < cpu.tdp) add('warn', 'advisory', 'Cooling headroom', 'Cooler is rated ' + cool.tdpRating + 'W vs a ' + cpu.tdp + 'W CPU — expect throttling under sustained load.',
      findAlternatives('cooler', x => x.sockets.includes(cpu.socket) && x.tdpRating >= cpu.tdp * 1.2 && (!cs || (x.type === 'air' ? x.height <= cs.maxCoolerHeight : cs.radiators.includes(x.radiator)))));
    else add('ok', 'blocker', 'Cooler \u2194 CPU', 'Rated ' + cool.tdpRating + 'W — comfortable for this ' + cpu.tdp + 'W CPU.');
  }
  if (psu) {
    const p = powerReport(b);
    if (gpu && !psu.connectors.includes(gpu.psuConnector)) {
      add('fail', 'blocker', 'PSU connectors', 'GPU needs a ' + (CONN[gpu.psuConnector] || gpu.psuConnector) + " cable this PSU doesn't provide.",
        findAlternatives('psu', x => x.connectors.includes(gpu.psuConnector) && x.wattage >= p.recommended));
    }
    if (psu.wattage >= p.recommended) add('ok', 'blocker', 'PSU wattage', psu.wattage + 'W covers the ~' + p.peak + 'W peak with 30%+ headroom.');
    else if (psu.wattage >= p.peak) add('warn', 'advisory', 'PSU wattage', psu.wattage + 'W covers the ' + p.peak + 'W peak but headroom is thin — ' + p.recommended + 'W recommended for transients.',
      findAlternatives('psu', x => x.wattage >= p.recommended && (!gpu || x.connectors.includes(gpu.psuConnector))));
    else add('fail', 'blocker', 'PSU wattage', 'Peak draw ~' + p.peak + 'W exceeds this ' + psu.wattage + 'W unit.',
      findAlternatives('psu', x => x.wattage >= p.recommended && (!gpu || x.connectors.includes(gpu.psuConnector))));
  }
  if (b.storage && mb && b.storage.gen === 5 && !['mb-x870e', 'mb-b850tuf', 'mb-b860m'].includes(mb.id)) {
    add('warn', 'advisory', 'Gen5 storage', 'This board has no Gen5 M.2 slot — the drive works but runs at Gen4 speeds.');
  }
  if (gpu && cs && gpu.tdp >= 300 && cs.airflow <= 6) {
    add('warn', 'advisory', 'Airflow', 'A ' + gpu.tdp + 'W GPU in a ' + cs.airflow + '/10 airflow case will run hot and loud — consider a mesh-front case or extra fans.');
  }
  if (mon && gpu) {
    const need = { '1080p': 35, '1440p': 60, '4K': 85 }[mon.res] || 35;
    if (gpuN(gpu) >= need) add('ok', 'advisory', 'Monitor \u2194 GPU', 'GPU comfortably drives ' + mon.res + ' ' + mon.refresh + 'Hz.');
    else add('warn', 'advisory', 'Monitor \u2194 GPU', 'GPU is light for ' + mon.res + ' — expect reduced settings or upscaling.',
      findAlternatives('gpu', x => Math.min(100, x.perf.score / 1.5) >= need));
  }
  return r;
}

// Proactive guidance: what to add next to unlock checks
export function pendingChecks(b) {
  const out = [];
  if (!b.cpu && !b.motherboard) out.push('Add a CPU and motherboard to unlock the socket check.');
  else if (b.cpu && !b.motherboard) out.push('Add a motherboard — it must be ' + b.cpu.socket + ' for this CPU.');
  else if (!b.cpu && b.motherboard) out.push('Add a ' + b.motherboard.socket + ' CPU for this board.');
  if (b.gpu && !b.case) out.push('Add a case with \u2265' + b.gpu.length + 'mm GPU clearance.');
  if (b.cpu && !b.cooler) out.push('Add a cooler rated for \u2265' + b.cpu.tdp + 'W.');
  if ((b.cpu || b.gpu) && !b.psu) out.push('Add a PSU — the engine will verify wattage and cables.');
  if (b.gpu && !b.monitor) out.push('Pair a monitor to check resolution suitability.');
  return out.slice(0, 3);
}

export function compatPct(results) {
  if (!results.length) return null;
  const v = results.reduce((s, x) => s + (x.status === 'ok' ? 1 : x.status === 'warn' ? 0.6 : 0), 0);
  return Math.round((v / results.length) * 100);
}
