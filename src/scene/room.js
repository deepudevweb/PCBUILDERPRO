// PCCRAFT v2 — setup-designer environments
import * as THREE from 'three';
import { box, std, brushed, rgbm, shroudMat } from './hardware.js';

export const ROOMS = {
  streamer: { wall: 0x241a38, floor: 0x1a1424, accent: 0x9b5cff, label: 'Streamer', neon: true },
  esports: { wall: 0x230f13, floor: 0x140f12, accent: 0xff2d2d, label: 'Esports', poster: true },
  minimal: { wall: 0xd9d5cd, floor: 0xb59b78, accent: 0xffffff, label: 'Minimalist', plant: true, bright: true },
  cyberpunk: { wall: 0x0a0f1e, floor: 0x0a0a12, accent: 0x00e5ff, label: 'Cyberpunk', neon: true },
  student: { wall: 0xf0e2c8, floor: 0xa07a52, accent: 0xff9933, label: 'Indian Student', shelf: true, bright: true },
  executive: { wall: 0x2a2d33, floor: 0x3d3226, accent: 0xd8c9a8, label: 'Executive Clean', plant: true },
  dorm: { wall: 0x394452, floor: 0x4a4038, accent: 0x22e58f, label: 'Compact Dorm', shelf: true }
};

function screenTexture(accent) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 144;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 256, 144);
  const col = '#' + new THREE.Color(accent).getHexString();
  gr.addColorStop(0, '#05070c'); gr.addColorStop(0.55, '#0b1120'); gr.addColorStop(1, col);
  g.fillStyle = gr; g.fillRect(0, 0, 256, 144);
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.font = 'bold 22px sans-serif';
  g.fillText('PCCRAFT', 16, 40);
  g.fillStyle = 'rgba(255,255,255,0.25)';
  for (let i = 0; i < 5; i++) g.fillRect(16, 60 + i * 14, 90 + Math.random() * 100, 6);
  g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, 132, 256, 12);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function rebuildRoom(root, build, opts, ctx) {
  if (!root) return;
  root.clear();
  ctx.roomMats.length = 0;
  const room = ROOMS[opts.room] || ROOMS.cyberpunk;
  const b = build || {};

  const floor = box(16, 0.1, 12, std(room.floor, { roughness: 0.85, metalness: 0.05 })); floor.position.y = -0.05; root.add(floor);
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.02, 32), std(room.bright ? 0x8a8378 : 0x14181f, { roughness: 0.95 })); rug.position.set(0, 0.02, -0.6); root.add(rug);
  const back = box(16, 7, 0.15, std(room.wall, { roughness: 0.92 })); back.position.set(0, 3.5, -4); root.add(back);
  const side = box(0.15, 7, 12, std(room.wall, { roughness: 0.92 })); side.position.set(-8, 3.5, 0); root.add(side);

  if (opts.strip) { const s = box(9, 0.07, 0.07, rgbm(ctx.roomMats, 1.9)); s.position.set(0, 4.6, -3.9); root.add(s); }
  if (room.neon) {
    const n1 = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 10, 40), rgbm(ctx.roomMats, 2.1)); n1.position.set(-4.2, 3.4, -3.85); root.add(n1);
    const n2 = box(1.6, 0.06, 0.06, rgbm(ctx.roomMats, 2.1)); n2.rotation.z = -0.35; n2.position.set(-4.2, 2.5, -3.85); root.add(n2);
  }
  if (room.poster) for (const px of [-4.6, 4.6]) { const p = box(1.3, 1.9, 0.04, std(0x191218, { roughness: 0.8 })); p.position.set(px, 3.2, -3.9); root.add(p); }
  if (room.shelf) {
    const sh = box(2.4, 0.08, 0.5, std(0x6b5236, { roughness: 0.7 })); sh.position.set(-4.5, 3.0, -3.7); root.add(sh);
    for (let i = 0; i < 6; i++) { const bk = box(0.12, 0.5, 0.34, std([0xa04030, 0x3d6a8a, 0x8a7a30, 0x5a3d7a][i % 4], { roughness: 0.8 })); bk.position.set(-5.4 + i * 0.2, 3.34, -3.7); bk.rotation.z = (Math.random() - 0.5) * 0.1; root.add(bk); }
  }
  if (room.plant) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.5, 16), std(0x7a4a2a, { roughness: 0.8 })); pot.position.set(4.9, 0.25, -3.2); root.add(pot);
    for (let i = 0; i < 7; i++) { const leaf = box(0.08, 1.0 + Math.random() * 0.5, 0.02, std(0x2a6a3a, { roughness: 0.7 })); leaf.position.set(4.9 + (Math.random() - 0.5) * 0.3, 1.0, -3.2 + (Math.random() - 0.5) * 0.3); leaf.rotation.z = (Math.random() - 0.5) * 0.7; root.add(leaf); }
  }

  // desk
  const warm = room.bright;
  const deskCol = b.desk && b.desk.rgb ? 0x14161c : warm ? 0x8a6a48 : 0x1c1f28;
  const top = box(5, 0.14, 2, std(deskCol, { roughness: 0.55 })); top.position.set(0, 1.5, -2.4); root.add(top);
  for (const xx of [-2.2, 2.2]) { const leg = box(0.12, 1.5, 1.6, std(0x22262f)); leg.position.set(xx, 0.75, -2.4); root.add(leg); }
  if (b.desk && b.desk.rgb) { const e = box(5, 0.05, 0.05, rgbm(ctx.roomMats, 1.6)); e.position.set(0, 1.44, -1.42); root.add(e); }
  // cable tray under desk when sleeved kit owned — ties into cable cleanliness score
  if (b.accessory && b.accessory.id === 'ac-cable') { const tray = box(2.6, 0.08, 0.3, std(0x14181f)); tray.position.set(0, 1.28, -2.9); root.add(tray); }

  // monitors with lit screens
  const n = opts.monitors || 1;
  const tex = screenTexture(room.accent);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Group();
    m.add(box(1.7, 1.0, 0.06, shroudMat(0x0a0c12)));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.58, 0.88), new THREE.MeshBasicMaterial({ map: tex }));
    scr.position.z = 0.036; m.add(scr);
    const st = box(0.1, 0.5, 0.1, std(0x14161c)); st.position.set(0, -0.72, 0); m.add(st);
    const bs = box(0.5, 0.05, 0.3, std(0x14161c)); bs.position.set(0, -0.95, 0); m.add(bs);
    const off = i - (n - 1) / 2;
    m.position.set(off * 1.85, 2.6, -2.9);
    m.rotation.y = -off * 0.35;
    root.add(m);
  }

  // the PC — placement follows the user's choice
  const cabG = new THREE.Group();
  cabG.add(box(1.0, 2.1, 2.2, std(0x0d1018, { metalness: 0.7, roughness: 0.35 })));
  const gl = box(0.03, 1.9, 2.0, new THREE.MeshPhysicalMaterial({ color: 0x9fd4ff, transparent: true, opacity: 0.22, roughness: 0.06, metalness: 0 }));
  gl.position.x = 0.52; cabG.add(gl);
  const gbar = box(0.05, 1.8, 0.08, rgbm(ctx.roomMats, 1.6)); gbar.position.set(0.5, 0, 1.05); cabG.add(gbar);
  if (opts.pcSpot === 'under') cabG.position.set(1.6, 1.06, -2.5);
  else { cabG.scale.setScalar(0.72); cabG.position.set(1.95, 2.33, -2.75); }
  root.add(cabG);

  // peripherals
  if (b.keyboard) {
    const kb = box(1.1, 0.05, 0.35, std(0x11141c)); kb.position.set(-0.2, 1.6, -1.95); root.add(kb);
    if (b.keyboard.rgb) { const kl = box(1.05, 0.02, 0.05, rgbm(ctx.roomMats, 1.4)); kl.position.set(-0.2, 1.63, -1.77); root.add(kl); }
  }
  if (b.mouse) {
    const ms = box(0.18, 0.08, 0.3, std(0x171b25)); ms.position.set(0.75, 1.62, -1.95); root.add(ms);
    if (b.mouse.rgb) { const ml = box(0.05, 0.03, 0.1, rgbm(ctx.roomMats, 1.4)); ml.position.set(0.75, 1.68, -1.85); root.add(ml); }
  }
  if (b.headset) {
    const hs = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 10, 26), std(0x171b25)); hs.position.set(-1.7, 1.95, -2.2); hs.rotation.y = 0.5; root.add(hs);
    const stand = box(0.06, 0.45, 0.06, std(0x22262f)); stand.position.set(-1.7, 1.72, -2.2); root.add(stand);
  }
  if (b.accessory && b.accessory.id === 'ac-pad') { const pad = box(1.9, 0.015, 0.85, std(0x0d1016, { roughness: 0.95 })); pad.position.set(0.1, 1.58, -1.95); root.add(pad); }

  // chair
  const chairCol = b.chair && b.chair.id === 'ch-titan' ? 0x2a2036 : warm ? 0x555a63 : 0x232733;
  const seat = box(1.1, 0.15, 1.0, std(chairCol, { roughness: 0.7 })); seat.position.set(0, 1.05, -0.6); root.add(seat);
  const backr = box(1.1, 1.4, 0.15, std(chairCol, { roughness: 0.7 })); backr.position.set(0, 1.8, -0.1); root.add(backr);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.6), std(0x14161c)); pole.position.set(0, 0.7, -0.6); root.add(pole);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06), std(0x14161c)); base.position.set(0, 0.38, -0.6); root.add(base);

  // room lighting sync — accent light follows the room theme
  const pl = new THREE.PointLight(room.accent, room.bright ? 14 : 32, 15);
  pl.position.set(0, 4, -2);
  root.add(pl);
  if (room.bright) { const day = new THREE.PointLight(0xfff2dd, 26, 20); day.position.set(4, 5, 3); root.add(day); }
}
