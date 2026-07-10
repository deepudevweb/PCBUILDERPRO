// PCCRAFT v2 — catalog loading, indexing, enrichment, presentation helpers
import { state } from '../core/store.js';

export const fINR = n => '\u20b9' + Math.round(n).toLocaleString('en-IN');

export async function loadCatalog() {
  const get = u => fetch(u).then(r => { if (!r.ok) throw new Error(u + ' \u2192 HTTP ' + r.status); return r.json(); });
  const [p, g, pr] = await Promise.all([get('data/parts.json'), get('data/games.json'), get('data/presets.json')]);
  state.data.meta = p.meta;
  state.data.parts = p.parts.map(enrich); 
  state.data.games = g.games;
  state.data.presets = pr.presets;
  state.byId = new Map(state.data.parts.map(x => [x.id, x]));
}



function enrich(p) {
  p.popular = (p.tags || []).some(t => ['value', 'india', 'esports', 'flagship', 'x3d'].includes(t));
  let ae = p.rgb ? 55 : 22;
  if (p.glass) ae += 20;
  if ((p.tags || []).includes('showcase')) ae += 20;
  if ((p.tags || []).includes('oled')) ae += 15;
  p.aesthetic = Math.min(100, ae);
  const perf = p.perf ? (p.perf.score ?? p.perf.gaming ?? 0) : (p.category === 'monitor' ? p.refresh / 3 : 40);
  p.valueScore = Math.min(100, Math.round(perf / (p.price / 10000 + 0.4) * 6));
  p.confidence = p.volatility === 'stable' ? 'High confidence' : p.volatility === 'rising' ? 'Prices trending up — buy sooner' : 'Prices dropping — waiting may pay';
  p.range = [Math.round(p.price * 0.97), p.mrp];
  return p;
}

export function specLine(p) {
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

export function dimsLine(p) {
  if (p.category === 'gpu') return p.length + ' mm long \u00b7 ' + (p.psuConnector === 'none' ? 'slot-powered' : p.psuConnector.replace('dual8pin', '2\u00d78-pin').replace('8pin', '8-pin').replace('16pin', '16-pin'));
  if (p.category === 'cooler' && p.type === 'air') return p.height + ' mm tall';
  if (p.category === 'cooler') return p.radiator + ' mm radiator';
  if (p.category === 'case') return 'Fits GPU \u2264' + p.maxGpuLength + ' mm \u00b7 cooler \u2264' + p.maxCoolerHeight + ' mm \u00b7 rads ' + p.radiators.join('/') + ' mm';
  if (p.category === 'monitor') return p.sizeIn + '\u2033 diagonal';
  return null;
}

export function storeLinks(name) {
  const q = encodeURIComponent(name);
  return [
    ['Amazon.in', `https://www.amazon.in/s?k=${q}`],
    ['Flipkart', `https://www.flipkart.com/search?q=${q}`],
    ['MDComputers', `https://mdcomputers.in/index.php?route=product/search&search=${q}`],
    ['PrimeABGB', `https://www.primeabgb.com/?s=${q}&post_type=product`],
    ['Vedant', `https://www.vedantcomputers.com/index.php?route=product/search&search=${q}`]
  ];
}

// Recommended pairings — rule-based, computed live from the catalog
export function findPairings(part) {
  const P = state.data.parts;
  const by = (c, f, s) => P.filter(x => x.category === c && f(x)).sort(s).slice(0, 3);
  switch (part.category) {
    case 'cpu': return by('motherboard', x => x.socket === part.socket, (a, b) => a.price - b.price);
    case 'motherboard': return by('cpu', x => x.socket === part.socket, (a, b) => b.perf.gaming - a.perf.gaming);
    case 'gpu': return by('psu', x => x.wattage >= part.recPsu && x.connectors.includes(part.psuConnector), (a, b) => a.price - b.price);
    case 'case': return by('cooler', x => (x.type === 'air' ? x.height <= part.maxCoolerHeight : part.radiators.includes(x.radiator)), (a, b) => b.tdpRating - a.tdpRating);
    case 'ram': return by('motherboard', x => x.ramType === part.ramType && x.maxRamSpeed >= part.speed, (a, b) => a.price - b.price);
    case 'monitor': {
      const need = { '1080p': 35, '1440p': 60, '4K': 85 }[part.res] || 35;
      return by('gpu', x => Math.min(100, x.perf.score / 1.5) >= need, (a, b) => a.price - b.price);
    }
    default: return [];
  }
}

export function findAlternatives(category, pred, sortFn) {
  return state.data.parts.filter(x => x.category === category && pred(x)).sort(sortFn || ((a, b) => a.price - b.price)).slice(0, 3);
}
