// PCCRAFT v2 — 3D engine: renderer, IBL, cameras, modes, animation clock
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ZONES, buildCabinet, createPartMesh, routeCables, loadOverrideModel } from './hardware.js';
import { rebuildRoom, ROOMS } from './room.js';

export { ROOMS };
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

let renderer, scene, camera, controls, canvas;
let builderG, roomG, cableG = null;
let partMeshes = {}, zones = {};
let cab = null; // {glassPivot, glassMat, shellMats}
const ctx = { rgbMats: [], roomMats: [], rotors: [], theme: { a: new THREE.Color('#00e5ff'), b: new THREE.Color('#ff2bd6'), rainbow: false }, mode: 'wave', REDUCED };
const bursts = [];
let exploded = false, glassOpen = false, flying = false;
let particleField = null;
let mode = 'builder';

export function hasZone(cat) { return !!ZONES[cat]; }

export async function init(canvasEl) {
  canvas = canvasEl;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  const mobile = Math.min(innerWidth, innerHeight) < 700;
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !mobile;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  scene = new THREE.Scene();
  // Image-based lighting — the core of the realism upgrade
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  camera = new THREE.PerspectiveCamera(42, 1, 0.1, 220);
  camera.position.set(14, 8, 16);
  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 2.2;
  controls.maxDistance = 34;
  controls.maxPolarAngle = 1.52;
  controls.target.set(0, 0.3, 0);

  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(6, 10, 7);
  key.castShadow = !mobile;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = key.shadow.camera.bottom = -9;
  key.shadow.camera.right = key.shadow.camera.top = 9;
  key.shadow.bias = -0.0004;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x88aaff, 0.7);
  rim.position.set(-7, 4, -7);
  scene.add(rim);

  builderG = new THREE.Group(); scene.add(builderG);
  roomG = new THREE.Group(); roomG.visible = false; scene.add(roomG);

  // studio pedestal + contact shadow
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.7, 0.3, 48), new THREE.MeshStandardMaterial({ color: 0x0a0c12, metalness: 0.4, roughness: 0.6 }));
  ped.position.y = -2.62; ped.receiveShadow = true; builderG.add(ped);
  const sc = document.createElement('canvas'); sc.width = sc.height = 256;
  const g2 = sc.getContext('2d');
  const gr = g2.createRadialGradient(128, 128, 12, 128, 128, 128);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g2.fillStyle = gr; g2.fillRect(0, 0, 256, 256);
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadowPlane.rotation.x = -Math.PI / 2; shadowPlane.position.y = -2.44; builderG.add(shadowPlane);

  cab = buildCabinet(builderG, ctx);
  for (const [cat, z] of Object.entries(ZONES)) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...z.size), new THREE.MeshBasicMaterial({ color: 0x22e58f, transparent: true, opacity: 0, depthWrite: false }));
    m.position.set(...z.pos); m.name = cat; builderG.add(m); zones[cat] = m;
  }

  if (!REDUCED) {
    const n = 140, pos = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) pos[i] = (Math.random() - 0.5) * 20;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    particleField = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x4477ff, size: 0.035, transparent: true, opacity: 0.4 }));
    scene.add(particleField);
  }

  canvas.addEventListener('dblclick', onDblClick);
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

function shadowify(g) { g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); }

// ---------- parts ----------
export function setPart(cat, part, build) {
  const old = partMeshes[cat];
  if (old) {
    ctx.rotors = ctx.rotors.filter(r => !old.userData.rotors.includes(r));
    ctx.rgbMats = ctx.rgbMats.filter(m => !old.userData.mats.includes(m));
    builderG.remove(old);
    delete partMeshes[cat];
  }
  if (part && ZONES[cat]) {
    const g = createPartMesh(cat, part, ctx);
    g.position.set(...ZONES[cat].pos);
    g.userData.base = g.position.clone();
    g.userData.cat = cat;
    shadowify(g);
    if (exploded) g.position.add(new THREE.Vector3(...ZONES[cat].dir));
    builderG.add(g);
    partMeshes[cat] = g;
    ctx.rotors.push(...g.userData.rotors);
    ctx.rgbMats.push(...g.userData.mats);
    loadOverrideModel(part, g, ctx).catch(() => {});
    if (window.gsap && !REDUCED) {
      const ty = g.position.y;
      g.position.y += 3;
      gsap.to(g.position, { y: ty, duration: 0.7, ease: 'back.out(1.3)' });
      gsap.fromTo(g.scale, { x: 0.5, y: 0.5, z: 0.5 }, { x: 1, y: 1, z: 1, duration: 0.5, ease: 'back.out(1.8)' });
    }
  }
  // regenerate routed cables whenever power topology changes
  if (['psu', 'gpu', 'motherboard', 'cpu', 'accessory', 'case'].includes(cat) && build) {
    if (cableG) { builderG.remove(cableG); cableG = null; }
    cableG = routeCables(build);
    if (cableG) { shadowify(cableG); builderG.add(cableG); }
  }
}

// ---------- view modes ----------
export function setGlassOpen(open) {
  glassOpen = open;
  const rot = open ? 1.45 : 0;
  if (window.gsap && !REDUCED) gsap.to(cab.glassPivot.rotation, { y: rot, duration: 0.9, ease: 'power3.inOut' });
  else cab.glassPivot.rotation.y = rot;
}

export function setXray(on) {
  cab.shellMats.forEach(m => { m.transparent = true; m.opacity = on ? 0.07 : 1; m.depthWrite = !on; m.needsUpdate = true; });
  cab.glassMat.opacity = on ? 0.03 : cab.glassBaseOpacity;
}

export function setExploded(on) {
  exploded = on;
  let i = 0;
  for (const [cat, g] of Object.entries(partMeshes)) {
    const b = g.userData.base, d = ZONES[cat].dir;
    const to = on ? { x: b.x + d[0], y: b.y + d[1], z: b.z + d[2] } : { x: b.x, y: b.y, z: b.z };
    if (window.gsap && !REDUCED) gsap.to(g.position, { ...to, duration: 0.9, delay: i * 0.05, ease: 'power3.inOut' });
    else g.position.set(to.x, to.y, to.z);
    i++;
  }
  if (cableG) cableG.visible = !on;
  if (!glassOpen) setGlassOpen(on ? true : false);
  glassOpen = on ? glassOpen : false;
}

const PRESETS = {
  threequarter: { pos: [6, 3, 7], tgt: [0, 0.3, 0] },
  front: { pos: [0.8, 0.5, 8.4], tgt: [0, 0.2, 0] },
  interior: { pos: [3.6, 1.0, 2.4], tgt: [-0.5, 0.5, -0.4] },
  gpu: { pos: [2.3, 0.3, 1.5], tgt: [-0.2, 0.05, -0.1] },
  top: { pos: [0.6, 8.4, 0.6], tgt: [0, 0, 0] },
  setup: { pos: [7, 4.5, 9], tgt: [0, 1.2, -1] }
};

function moveCam(pos, tgt, dur = 1) {
  if (window.gsap && !REDUCED) {
    gsap.to(camera.position, { x: pos[0], y: pos[1], z: pos[2], duration: dur, ease: 'power2.inOut' });
    gsap.to(controls.target, { x: tgt[0], y: tgt[1], z: tgt[2], duration: dur, ease: 'power2.inOut' });
  } else {
    camera.position.set(...pos);
    controls.target.set(...tgt);
  }
}

export function cameraPreset(name) { const p = PRESETS[name]; if (p) moveCam(p.pos, p.tgt, 1.1); }
export function cameraIntro() { moveCam(PRESETS.threequarter.pos, PRESETS.threequarter.tgt, REDUCED ? 0 : 1.8); }

export function setMode(m) {
  mode = m;
  builderG.visible = m === 'builder';
  roomG.visible = m === 'setup';
  cameraPreset(m === 'setup' ? 'setup' : 'threequarter');
}

export function focusPart(cat) {
  const z = ZONES[cat];
  if (!z) return;
  moveCam([z.pos[0] + 2.6, z.pos[1] + 0.8, z.pos[2] + 2.2], z.pos, 0.9);
}

function onDblClick(e) {
  const r = canvas.getBoundingClientRect();
  const p = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  const ray = new THREE.Raycaster();
  ray.setFromCamera(p, camera);
  const hits = ray.intersectObjects(Object.values(partMeshes), true);
  if (hits.length) {
    let o = hits[0].object;
    while (o && !o.userData.cat) o = o.parent;
    if (o) focusPart(o.userData.cat);
  }
}

// Real flythrough: Catmull-Rom camera path with a moving look-target through the interior
export function flythrough() {
  if (flying) return;
  const v = a => new THREE.Vector3(...a);
  const posCurve = new THREE.CatmullRomCurve3([v([6, 3, 7]), v([2.6, 1.2, 4.6]), v([1.7, 0.3, 1.4]), v([1.5, 1.2, -0.6]), v([-2.6, 2.2, -3.8]), v([-5.5, 3, 3]), v([6, 3, 7])], true, 'catmullrom', 0.4);
  const tgtCurve = new THREE.CatmullRomCurve3([v([0, 0.3, 0]), v([-0.3, 0.3, 0.5]), v([-0.4, 0.1, -0.2]), v([-0.5, 1.1, -0.75]), v([0, 0.5, 0]), v([0, 0.6, 0]), v([0, 0.3, 0])], true, 'catmullrom', 0.4);
  flying = true;
  controls.enabled = false;
  const st = { t: 0 };
  const apply = () => { camera.position.copy(posCurve.getPoint(st.t)); controls.target.copy(tgtCurve.getPoint(st.t)); };
  const done = () => { flying = false; controls.enabled = true; cameraPreset('threequarter'); };
  if (window.gsap && !REDUCED) gsap.to(st, { t: 1, duration: 10, ease: 'power1.inOut', onUpdate: apply, onComplete: done });
  else {
    const t0 = performance.now();
    const step = () => { st.t = Math.min(1, (performance.now() - t0) / 8000); apply(); st.t < 1 ? requestAnimationFrame(step) : done(); };
    step();
  }
}

// ---------- RGB ----------
export function setRgbTheme(a, b, rainbow) { ctx.theme.a.set(a); ctx.theme.b.set(b || a); ctx.theme.rainbow = !!rainbow; }
export function setRgbMode(m) { ctx.mode = m; }

// ---------- drag/drop ----------
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
export function highlight(cat, on) { const z = zones[cat]; if (!z) return false; z.material.opacity = on ? 0.28 : 0; return true; }
export function clearHighlights() { Object.values(zones).forEach(z => { z.material.opacity = 0; }); }
export function dropAt(cx, cy, cat) {
  const r = canvas.getBoundingClientRect();
  ptr.x = ((cx - r.left) / r.width) * 2 - 1;
  ptr.y = -((cy - r.top) / r.height) * 2 + 1;
  ray.setFromCamera(ptr, camera);
  const hits = ray.intersectObjects(Object.values(zones), false);
  if (!hits.length) return 'miss';
  return hits[0].object.name === cat ? 'ok' : 'wrong';
}
export function invalidShake() {
  if (!window.gsap || REDUCED) return;
  gsap.fromTo(builderG.rotation, { z: 0 }, { z: 0.02, duration: 0.06, yoyo: true, repeat: 5, onComplete: () => { builderG.rotation.z = 0; } });
}

export function celebrate() {
  if (REDUCED) return;
  for (const col of [0x00e5ff, 0xff2bd6]) {
    const n = 110, pos = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) {
      pos[i * 3] = 0; pos[i * 3 + 1] = 0.5; pos[i * 3 + 2] = 0;
      const a = Math.random() * Math.PI * 2, e = Math.random() * Math.PI, s = 2 + Math.random() * 4.5;
      vel.push(new THREE.Vector3(Math.sin(e) * Math.cos(a), Math.cos(e) * 0.9 + 0.7, Math.sin(e) * Math.sin(a)).multiplyScalar(s));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.09, transparent: true, opacity: 1, color: col }));
    scene.add(pts);
    bursts.push({ pts, vel, life: 1.7, max: 1.7 });
  }
}

export function screenshot() {
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL('image/png');
}

// ---------- setup room ----------
export function updateRoom(build, opts) {
  rebuildRoom(roomG, build, { room: opts.room, monitors: opts.monitors, strip: opts.strip, pcSpot: opts.pcSpot }, ctx);
  roomG.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
}

// ---------- loop ----------
function applyRgb(m, t, i) {
  const c = m.emissive;
  let inten = 1.3;
  const rainbow = ctx.theme.rainbow || ctx.mode === 'rainbow';
  if (rainbow) c.setHSL(((t * 0.08) + i * 0.09) % 1, 1, 0.55);
  else if (ctx.mode === 'wave') c.copy(ctx.theme.a).lerp(ctx.theme.b, (Math.sin(t * 1.6 + i * 0.9) + 1) / 2);
  else if (ctx.mode === 'pulse') { c.copy(Math.sin(t * 3 + i) > 0 ? ctx.theme.a : ctx.theme.b); inten = 0.4 + Math.abs(Math.sin(t * 3 + i)) * 1.4; }
  else if (ctx.mode === 'breathing') { c.copy(ctx.theme.a); inten = 0.3 + ((Math.sin(t * 1.2) + 1) / 2) * 1.4; }
  else c.copy(ctx.theme.a);
  m.emissiveIntensity = inten;
}

let lastT = 0;
function tick(tms) {
  const t = tms / 1000;
  const dt = Math.min(0.05, t - lastT || 0.016);
  lastT = t;
  controls.update();
  if (!REDUCED) for (const r of ctx.rotors) r.obj.rotation.z += r.speed * dt;
  let i = 0;
  for (const m of ctx.rgbMats) applyRgb(m, t, i++);
  for (const m of ctx.roomMats) applyRgb(m, t, i++);
  if (particleField) particleField.rotation.y += 0.02 * dt;
  for (let k = bursts.length - 1; k >= 0; k--) {
    const b = bursts[k];
    b.life -= dt;
    const pa = b.pts.geometry.attributes.position;
    for (let j = 0; j < b.vel.length; j++) {
      pa.array[j * 3] += b.vel[j].x * dt;
      pa.array[j * 3 + 1] += b.vel[j].y * dt;
      pa.array[j * 3 + 2] += b.vel[j].z * dt;
      b.vel[j].y -= 4 * dt;
    }
    pa.needsUpdate = true;
    b.pts.material.opacity = Math.max(0, b.life / b.max);
    if (b.life <= 0) { scene.remove(b.pts); b.pts.geometry.dispose(); b.pts.material.dispose(); bursts.splice(k, 1); }
  }
  renderer.render(scene, camera);
}
