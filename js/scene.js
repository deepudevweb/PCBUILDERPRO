// PCCRAFT — Three.js builder + setup scenes
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

let renderer, scene, camera, controls, canvas;
let builder, setup;
let partMeshes = {};
let zones = {};
let rotors = [];
let rgbMats = [];
const setupMats = [];
let glassMat, glassMesh;
const shellMats = [];
let exploded = false;
let particleField = null;
const bursts = [];
const theme = { a: new THREE.Color('#00e5ff'), b: new THREE.Color('#ff2bd6'), rainbow: false };
let rgbMode = 'wave';
let buildRef = null;
const setupOpts = { room: 'cyberpunk', monitors: 1, strip: true };

const ZONES = {
  motherboard: { pos: [-0.72, 0.5, -0.2], size: [0.16, 2.7, 2.5], dir: [-2.6, 0.6, 0] },
  cpu: { pos: [-0.56, 1.1, -0.75], size: [0.22, 0.6, 0.6], dir: [-1.6, 1.8, 0] },
  cooler: { pos: [-0.28, 1.1, -0.75], size: [0.75, 0.95, 0.95], dir: [0.4, 2.6, 0] },
  ram: { pos: [-0.56, 1.1, 0.2], size: [0.4, 1.15, 0.6], dir: [-1.2, 2.0, 0.9] },
  gpu: { pos: [-0.15, 0.05, -0.1], size: [0.75, 0.55, 2.6], dir: [1.9, 0, 1.2] },
  storage: { pos: [-0.45, -0.7, 0.95], size: [0.25, 0.55, 0.9], dir: [-1.2, -0.5, 1.7] },
  psu: { pos: [0, -1.72, -1.0], size: [1.35, 0.8, 1.75], dir: [0, -1.7, -1.4] },
  fans: { pos: [0, 0.3, 2.0], size: [0.75, 3.2, 0.5], dir: [0, 0, 2.6] }
};

export const ROOMS = {
  streamer: { wall: 0x241a38, floor: 0x1a1424, accent: 0x9b5cff, label: 'Streamer' },
  esports: { wall: 0x230f13, floor: 0x140f12, accent: 0xff2d2d, label: 'Esports' },
  minimal: { wall: 0xd9d5cd, floor: 0xb59b78, accent: 0xffffff, label: 'Minimalist' },
  cyberpunk: { wall: 0x0a0f1e, floor: 0x0a0a12, accent: 0x00e5ff, label: 'Cyberpunk' },
  student: { wall: 0xf0e2c8, floor: 0xa07a52, accent: 0xff9933, label: 'Indian Student' }
};

const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, metalness: 0.55, roughness: 0.4, ...o });
function rgbMatL(list, intensity = 1.4) {
  const m = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, emissive: 0x00e5ff, emissiveIntensity: intensity, metalness: 0.2, roughness: 0.5 });
  list.push(m);
  return m;
}

export function hasZone(cat) { return !!ZONES[cat]; }

export function initScene(canvasEl) {
  canvas = canvasEl;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
  camera.position.set(6, 3, 7);
  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.maxDistance = 30;
  controls.target.set(0, 0.4, 0);
  scene.add(new THREE.AmbientLight(0xaabbff, 0.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(5, 8, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0x88aaff, 1.0); rim.position.set(-6, 4, -6); scene.add(rim);
  builder = new THREE.Group(); scene.add(builder);
  setup = new THREE.Group(); setup.visible = false; scene.add(setup);
  buildCase();
  buildZones();
  if (!REDUCED) buildParticles();
  resize();
  new ResizeObserver(resize).observe(canvas.parentElement);
  renderer.setAnimationLoop(tick);
}

function resize() {
  const el = canvas.parentElement;
  const w = el.clientWidth || 800, h = el.clientHeight || 600;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function buildCase() {
  const g = new THREE.Group(); builder.add(g);
  const frame = std(0x0d1018, { metalness: 0.7, roughness: 0.35 }); shellMats.push(frame);
  const steel = std(0x0e1119); shellMats.push(steel);
  const front = std(0x10141c, { metalness: 0.6, roughness: 0.5 }); shellMats.push(front);
  const mk = (w, h, d, x, y, z, mat) => { const m = box(w, h, d, mat); m.position.set(x, y, z); g.add(m); return m; };
  mk(2.1, 0.12, 4.6, 0, -2.2, 0, frame);
  mk(2.1, 0.12, 4.6, 0, 2.2, 0, frame);
  mk(2.1, 4.4, 0.12, 0, 0, -2.3, frame);
  mk(2.1, 4.4, 0.12, 0, 0, 2.3, front);
  mk(0.1, 4.4, 4.6, -1.05, 0, 0, steel);
  mk(1.9, 0.08, 4.3, 0, -1.3, 0, steel); // PSU shroud
  glassMat = new THREE.MeshPhysicalMaterial({ color: 0x9fd4ff, transparent: true, opacity: 0.16, metalness: 0, roughness: 0.05, side: THREE.DoubleSide });
  glassMesh = mk(0.04, 4.16, 4.36, 1.06, 0, 0, glassMat);
  const strip = box(0.06, 4.0, 0.08, rgbMatL(rgbMats, 1.6));
  strip.position.set(1.02, 0, 2.36); g.add(strip);
  for (const zz of [-1.6, 1.6]) for (const xx of [-0.8, 0.8]) {
    const f = box(0.3, 0.2, 0.4, steel); f.position.set(xx, -2.4, zz); g.add(f);
  }
}

function buildZones() {
  for (const [cat, z] of Object.entries(ZONES)) {
    const m = box(z.size[0], z.size[1], z.size[2], new THREE.MeshBasicMaterial({ color: 0x22e58f, transparent: true, opacity: 0, depthWrite: false }));
    m.position.set(z.pos[0], z.pos[1], z.pos[2]);
    m.name = cat;
    builder.add(m);
    zones[cat] = m;
  }
}

function buildParticles() {
  const n = 140, pos = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) pos[i] = (Math.random() - 0.5) * 18;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  particleField = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x4477ff, size: 0.035, transparent: true, opacity: 0.45 }));
  scene.add(particleField);
}

function makeFan(R, M, useRgb, r = 0.3) {
  const f = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.045, 10, 28), useRgb ? rgbMatL(M, 1.5) : std(0x1a1f2a));
  f.add(ring);
  const blades = new THREE.Group();
  const bm = std(0x2a3040, { roughness: 0.6 });
  for (let i = 0; i < 3; i++) { const b = box(r * 1.7, 0.09, 0.02, bm); b.rotation.z = i * (Math.PI * 2 / 3); blades.add(b); }
  f.add(blades);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 12), std(0x0d1018));
  hub.rotation.x = Math.PI / 2;
  f.add(hub);
  R.push({ obj: blades, speed: 6 + Math.random() * 3 });
  return f;
}

function createPartMesh(cat, part) {
  const g = new THREE.Group();
  const R = [], M = [];
  switch (cat) {
    case 'motherboard': {
      g.add(box(0.08, 2.6, 2.4, std(0x121826)));
      const chip = box(0.06, 0.35, 0.35, std(0x1e2636)); chip.position.set(0.06, -0.8, 0.8); g.add(chip);
      const vrm = box(0.12, 0.3, 1.4, std(0x252c3c)); vrm.position.set(0.06, 1.15, -0.3); g.add(vrm);
      if (part.rgb) { const s = box(0.05, 0.5, 0.06, rgbMatL(M, 1.4)); s.position.set(0.06, -1.0, -1.0); g.add(s); }
      break;
    }
    case 'cpu': {
      g.add(box(0.1, 0.5, 0.5, std(0xd9dee8, { metalness: 0.9, roughness: 0.2 })));
      break;
    }
    case 'cooler': {
      if (part.type === 'air') {
        const h = Math.max(0.45, Math.min(1.1, part.height / 150));
        const tower = box(0.6, 0.85, 0.7, std(0x9aa2b2, { metalness: 0.8, roughness: 0.3 }));
        tower.scale.y = h; g.add(tower);
        if (part.height > 100) { const fan = makeFan(R, M, part.rgb, 0.28); fan.rotation.y = Math.PI / 2; fan.position.x = 0.38; g.add(fan); }
      } else {
        const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 24), std(0x11151f));
        pump.rotation.z = Math.PI / 2; g.add(pump);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 10, 24), part.rgb ? rgbMatL(M, 1.6) : std(0x1a1f2a));
        ring.rotation.y = Math.PI / 2; ring.position.x = 0.09; g.add(ring);
        const len = (part.radiator / 360) * 2.6 + 0.4;
        const rad = box(0.5, 0.22, len, std(0x151a24)); rad.position.set(0.1, 0.85, 0.4); g.add(rad);
        const nf = Math.max(1, Math.round(part.radiator / 120));
        for (let i = 0; i < nf; i++) {
          const fan = makeFan(R, M, part.rgb, 0.24);
          fan.rotation.x = -Math.PI / 2;
          fan.position.set(0.1, 0.99, 0.4 + (i - (nf - 1) / 2) * 0.55);
          g.add(fan);
        }
      }
      break;
    }
    case 'ram': {
      const n = Math.min(4, part.sticks || 2);
      for (let i = 0; i < n; i++) {
        const s = box(0.35, 1.05, 0.07, std(0x1a2030)); s.position.z = i * 0.16; g.add(s);
        if (part.rgb) { const t = box(0.35, 0.09, 0.07, rgbMatL(M, 1.5)); t.position.set(0, 0.57, i * 0.16); g.add(t); }
      }
      break;
    }
    case 'gpu': {
      const len = 1.2 + part.length / 220;
      const body = box(0.45, 0.35, len, std(0x141924, { metalness: 0.7, roughness: 0.35 })); g.add(body);
      const plate = box(0.05, 0.32, len * 0.96, std(0x2a3040, { metalness: 0.85, roughness: 0.3 })); plate.position.x = -0.25; g.add(plate);
      const nf = part.length > 300 ? 3 : 2;
      for (let i = 0; i < nf; i++) {
        const fan = makeFan(R, M, part.rgb, 0.16);
        fan.rotation.y = Math.PI / 2;
        fan.position.set(0.24, 0, (i - (nf - 1) / 2) * (len / nf) * 0.8);
        g.add(fan);
      }
      if (part.rgb) { const s = box(0.06, 0.06, len * 0.8, rgbMatL(M, 1.5)); s.position.set(0.2, 0.19, 0); g.add(s); }
      break;
    }
    case 'storage': {
      g.add(box(0.12, 0.35, 0.7, std(0x1a212e)));
      break;
    }
    case 'psu': {
      g.add(box(1.25, 0.65, 1.6, std(0x0c0f14, { metalness: 0.6, roughness: 0.45 })));
      const grill = box(1.0, 0.05, 1.3, std(0x1c222e)); grill.position.y = 0.35; g.add(grill);
      break;
    }
    case 'fans': {
      const n = Math.min(3, part.pack || 3);
      for (let i = 0; i < n; i++) {
        const fan = makeFan(R, M, part.rgb, 0.32);
        fan.position.set(0, (i - (n - 1) / 2) * 0.95, 0);
        g.add(fan);
      }
      break;
    }
    default: {
      g.add(box(0.4, 0.4, 0.4, part.rgb ? rgbMatL(M, 1.2) : std(0x1a212e)));
    }
  }
  g.userData.rotors = R;
  g.userData.mats = M;
  return g;
}

export function setPart(cat, part) {
  const old = partMeshes[cat];
  if (old) {
    rotors = rotors.filter(r => !old.userData.rotors.includes(r));
    rgbMats = rgbMats.filter(m => !old.userData.mats.includes(m));
    builder.remove(old);
    delete partMeshes[cat];
  }
  if (!part || !ZONES[cat]) return;
  const g = createPartMesh(cat, part);
  const zp = ZONES[cat].pos;
  g.position.set(zp[0], zp[1], zp[2]);
  g.userData.base = g.position.clone();
  g.userData.cat = cat;
  if (exploded) { const d = ZONES[cat].dir; g.position.add(new THREE.Vector3(d[0], d[1], d[2])); }
  builder.add(g);
  partMeshes[cat] = g;
  rotors.push(...g.userData.rotors);
  rgbMats.push(...g.userData.mats);
  if (window.gsap && !REDUCED) {
    const ty = g.position.y;
    g.position.y += 3;
    gsap.to(g.position, { y: ty, duration: 0.7, ease: 'back.out(1.3)' });
    gsap.fromTo(g.scale, { x: 0.5, y: 0.5, z: 0.5 }, { x: 1, y: 1, z: 1, duration: 0.5, ease: 'back.out(1.8)' });
  }
}

export function setExploded(on) {
  exploded = on;
  for (const [cat, g] of Object.entries(partMeshes)) {
    const b = g.userData.base, d = ZONES[cat].dir;
    const to = on ? { x: b.x + d[0], y: b.y + d[1], z: b.z + d[2] } : { x: b.x, y: b.y, z: b.z };
    if (window.gsap && !REDUCED) gsap.to(g.position, { ...to, duration: 0.9, ease: 'power3.inOut' });
    else g.position.set(to.x, to.y, to.z);
  }
  if (glassMesh) {
    const gx = on ? 2.6 : 1.06;
    if (window.gsap && !REDUCED) gsap.to(glassMesh.position, { x: gx, duration: 0.9, ease: 'power3.inOut' });
    else glassMesh.position.x = gx;
  }
}

export function setXray(on) {
  shellMats.forEach(m => { m.transparent = true; m.opacity = on ? 0.08 : 1; m.depthWrite = !on; m.needsUpdate = true; });
  if (glassMat) glassMat.opacity = on ? 0.04 : 0.16;
}

export function setGlass(on) { if (glassMesh) glassMesh.visible = on; }

export function flythrough() {
  if (!window.gsap || REDUCED) return;
  const tl = gsap.timeline();
  tl.to(camera.position, { x: 0.5, y: 0.8, z: 5.5, duration: 1.4, ease: 'power2.inOut' })
    .to(camera.position, { x: 3.5, y: 1.6, z: 1.5, duration: 1.6, ease: 'power2.inOut' })
    .to(camera.position, { x: -4.5, y: 2.5, z: -4, duration: 1.8, ease: 'power2.inOut' })
    .to(camera.position, { x: 6, y: 3, z: 7, duration: 1.6, ease: 'power2.inOut' });
}

export function setMode(m) {
  builder.visible = m === 'builder';
  setup.visible = m === 'setup';
  const pos = m === 'setup' ? { x: 7, y: 4.5, z: 9 } : { x: 6, y: 3, z: 7 };
  const tgt = m === 'setup' ? { x: 0, y: 1.2, z: -1 } : { x: 0, y: 0.4, z: 0 };
  if (window.gsap && !REDUCED) {
    gsap.to(camera.position, { ...pos, duration: 1, ease: 'power2.inOut' });
    gsap.to(controls.target, { ...tgt, duration: 1, ease: 'power2.inOut' });
  } else {
    camera.position.set(pos.x, pos.y, pos.z);
    controls.target.set(tgt.x, tgt.y, tgt.z);
  }
}

export function setRgbTheme(a, b, rainbow) {
  theme.a.set(a); theme.b.set(b || a); theme.rainbow = !!rainbow;
}
export function setRgbMode(m) { rgbMode = m; }

// ---------- drag & drop ----------
const ray = new THREE.Raycaster();
const ptr = new THREE.Vector2();

export function highlight(cat, on) {
  const z = zones[cat];
  if (!z) return false;
  z.material.opacity = on ? 0.28 : 0;
  return true;
}
export function clearHighlights() { Object.values(zones).forEach(z => { z.material.opacity = 0; }); }

export function dropAt(clientX, clientY, cat) {
  const r = canvas.getBoundingClientRect();
  ptr.x = ((clientX - r.left) / r.width) * 2 - 1;
  ptr.y = -((clientY - r.top) / r.height) * 2 + 1;
  ray.setFromCamera(ptr, camera);
  const hits = ray.intersectObjects(Object.values(zones), false);
  if (!hits.length) return 'miss';
  return hits[0].object.name === cat ? 'ok' : 'wrong';
}

export function invalidShake() {
  if (!window.gsap || REDUCED) return;
  gsap.fromTo(builder.rotation, { z: 0 }, { z: 0.02, duration: 0.06, yoyo: true, repeat: 5, onComplete: () => { builder.rotation.z = 0; } });
}

export function celebrate() {
  if (REDUCED) return;
  const n = 160, pos = new Float32Array(n * 3), vel = [];
  for (let i = 0; i < n; i++) {
    pos[i * 3] = 0; pos[i * 3 + 1] = 0.5; pos[i * 3 + 2] = 0;
    const a = Math.random() * Math.PI * 2, e = Math.random() * Math.PI, s = 2 + Math.random() * 4;
    vel.push(new THREE.Vector3(Math.sin(e) * Math.cos(a), Math.cos(e) * 0.9 + 0.6, Math.sin(e) * Math.sin(a)).multiplyScalar(s));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ size: 0.09, transparent: true, opacity: 1, color: 0x00e5ff });
  const pts = new THREE.Points(geo, mat);
  scene.add(pts);
  bursts.push({ pts, vel, life: 1.6, max: 1.6 });
}

// ---------- setup scene ----------
export function updateSetup(build, opts = {}) {
  buildRef = build;
  Object.assign(setupOpts, opts);
  rebuildSetup();
}

function rebuildSetup() {
  if (!setup) return;
  setup.clear();
  setupMats.length = 0;
  const room = ROOMS[setupOpts.room] || ROOMS.cyberpunk;
  const b = buildRef || {};
  const floor = box(16, 0.1, 12, std(room.floor, { roughness: 0.85, metalness: 0.05 })); floor.position.y = -0.05; setup.add(floor);
  const back = box(16, 7, 0.15, std(room.wall, { roughness: 0.9, metalness: 0 })); back.position.set(0, 3.5, -4); setup.add(back);
  const side = box(0.15, 7, 12, std(room.wall, { roughness: 0.9, metalness: 0 })); side.position.set(-8, 3.5, 0); setup.add(side);
  if (setupOpts.strip) { const s = box(9, 0.07, 0.07, rgbMatL(setupMats, 1.8)); s.position.set(0, 4.6, -3.9); setup.add(s); }
  const warmRoom = setupOpts.room === 'minimal' || setupOpts.room === 'student';
  const deskCol = b.desk && b.desk.rgb ? 0x14161c : (warmRoom ? 0x8a6a48 : 0x1c1f28);
  const top = box(5, 0.14, 2, std(deskCol, { roughness: 0.55 })); top.position.set(0, 1.5, -2.4); setup.add(top);
  for (const xx of [-2.2, 2.2]) { const leg = box(0.12, 1.5, 1.6, std(0x22262f)); leg.position.set(xx, 0.75, -2.4); setup.add(leg); }
  if (b.desk && b.desk.rgb) { const e = box(5, 0.05, 0.05, rgbMatL(setupMats, 1.6)); e.position.set(0, 1.44, -1.42); setup.add(e); }
  const n = setupOpts.monitors;
  for (let i = 0; i < n; i++) {
    const m = new THREE.Group();
    m.add(box(1.7, 1.0, 0.06, std(0x0a0c12)));
    const scr = box(1.58, 0.88, 0.02, new THREE.MeshStandardMaterial({ color: 0x000000, emissive: room.accent, emissiveIntensity: 0.9 }));
    scr.position.z = 0.035; m.add(scr);
    const st = box(0.1, 0.5, 0.1, std(0x14161c)); st.position.set(0, -0.72, 0); m.add(st);
    const bs = box(0.5, 0.05, 0.3, std(0x14161c)); bs.position.set(0, -0.95, 0); m.add(bs);
    const off = i - (n - 1) / 2;
    m.position.set(off * 1.85, 2.6, -2.9);
    m.rotation.y = -off * 0.35;
    setup.add(m);
  }
  const cab = new THREE.Group();
  cab.add(box(1.0, 2.1, 2.2, std(0x0d1018, { metalness: 0.7, roughness: 0.35 })));
  const gl = box(0.03, 1.9, 2.0, new THREE.MeshPhysicalMaterial({ color: 0x9fd4ff, transparent: true, opacity: 0.2 }));
  gl.position.x = 0.52; cab.add(gl);
  const gbar = box(0.05, 1.8, 0.08, rgbMatL(setupMats, 1.5)); gbar.position.set(0.5, 0, 1.05); cab.add(gbar);
  cab.position.set(3.4, 1.05, -2.4); setup.add(cab);
  if (b.keyboard) {
    const kb = box(1.1, 0.05, 0.35, std(0x11141c)); kb.position.set(-0.2, 1.6, -1.95); setup.add(kb);
    if (b.keyboard.rgb) { const kl = box(1.05, 0.02, 0.05, rgbMatL(setupMats, 1.4)); kl.position.set(-0.2, 1.63, -1.77); setup.add(kl); }
  }
  if (b.mouse) {
    const ms = box(0.18, 0.08, 0.3, std(0x171b25)); ms.position.set(0.75, 1.62, -1.95); setup.add(ms);
    if (b.mouse.rgb) { const ml = box(0.05, 0.03, 0.1, rgbMatL(setupMats, 1.4)); ml.position.set(0.75, 1.68, -1.85); setup.add(ml); }
  }
  if (b.headset) {
    const hs = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 10, 24), std(0x171b25));
    hs.position.set(-1.7, 1.95, -2.2); hs.rotation.y = 0.5; setup.add(hs);
    const stand = box(0.06, 0.45, 0.06, std(0x22262f)); stand.position.set(-1.7, 1.72, -2.2); setup.add(stand);
  }
  const chairCol = b.chair && b.chair.id === 'ch-titan' ? 0x2a2036 : 0x232733;
  const seat = box(1.1, 0.15, 1.0, std(chairCol)); seat.position.set(0, 1.05, -0.6); setup.add(seat);
  const backr = box(1.1, 1.4, 0.15, std(chairCol)); backr.position.set(0, 1.8, -0.1); setup.add(backr);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.6), std(0x14161c)); pole.position.set(0, 0.7, -0.6); setup.add(pole);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06), std(0x14161c)); base.position.set(0, 0.38, -0.6); setup.add(base);
  const pl = new THREE.PointLight(room.accent, 30, 14); pl.position.set(0, 4, -2); setup.add(pl);
}

// ---------- animation loop ----------
function applyRgb(m, t, i) {
  const c = m.emissive;
  let inten = 1.3;
  const rainbow = theme.rainbow || rgbMode === 'rainbow';
  if (rainbow) c.setHSL(((t * 0.08) + i * 0.09) % 1, 1, 0.55);
  else if (rgbMode === 'wave') c.copy(theme.a).lerp(theme.b, (Math.sin(t * 1.6 + i * 0.9) + 1) / 2);
  else if (rgbMode === 'pulse') { c.copy(Math.sin(t * 3 + i) > 0 ? theme.a : theme.b); inten = 0.4 + Math.abs(Math.sin(t * 3 + i)) * 1.4; }
  else if (rgbMode === 'breathing') { c.copy(theme.a); inten = 0.3 + ((Math.sin(t * 1.2) + 1) / 2) * 1.4; }
  else c.copy(theme.a);
  m.emissiveIntensity = inten;
}

let lastT = 0;
function tick(tms) {
  const t = tms / 1000;
  const dt = Math.min(0.05, t - lastT || 0.016);
  lastT = t;
  controls.update();
  if (!REDUCED) for (const r of rotors) r.obj.rotation.z += r.speed * dt;
  let i = 0;
  for (const m of rgbMats) applyRgb(m, t, i++);
  for (const m of setupMats) applyRgb(m, t, i++);
  if (particleField) particleField.rotation.y += 0.02 * dt;
  for (let k = bursts.length - 1; k >= 0; k--) {
    const b = bursts[k];
    b.life -= dt;
    const posAttr = b.pts.geometry.attributes.position;
    for (let j = 0; j < b.vel.length; j++) {
      posAttr.array[j * 3] += b.vel[j].x * dt;
      posAttr.array[j * 3 + 1] += b.vel[j].y * dt;
      posAttr.array[j * 3 + 2] += b.vel[j].z * dt;
      b.vel[j].y -= 4 * dt;
    }
    posAttr.needsUpdate = true;
    b.pts.material.opacity = Math.max(0, b.life / b.max);
    if (b.life <= 0) { scene.remove(b.pts); b.pts.geometry.dispose(); b.pts.material.dispose(); bursts.splice(k, 1); }
  }
  renderer.render(scene, camera);
}
