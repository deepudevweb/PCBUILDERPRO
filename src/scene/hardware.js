// PCCRAFT v2 — cabinet + high-detail procedural part factories + cable routing + glTF override hook
import * as THREE from 'three';

export const ZONES = {
  motherboard: { pos: [-0.72, 0.5, -0.2], size: [0.16, 2.7, 2.5], dir: [-2.6, 0.6, 0] },
  cpu: { pos: [-0.56, 1.1, -0.75], size: [0.22, 0.6, 0.6], dir: [-1.6, 1.8, 0] },
  cooler: { pos: [-0.28, 1.1, -0.75], size: [0.75, 0.95, 0.95], dir: [0.4, 2.6, 0] },
  ram: { pos: [-0.56, 1.1, 0.2], size: [0.4, 1.15, 0.6], dir: [-1.2, 2.0, 0.9] },
  gpu: { pos: [-0.15, 0.05, -0.1], size: [0.75, 0.55, 2.6], dir: [1.9, 0, 1.2] },
  storage: { pos: [-0.45, -0.7, 0.95], size: [0.25, 0.55, 0.9], dir: [-1.2, -0.5, 1.7] },
  psu: { pos: [0, -1.72, -1.0], size: [1.35, 0.8, 1.75], dir: [0, -1.7, -1.4] },
  fans: { pos: [0, 0.3, 2.0], size: [0.75, 3.2, 0.5], dir: [0, 0, 2.6] }
};

// ---------- material/geometry helpers ----------
export const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, metalness: 0.55, roughness: 0.4, ...o });
export const brushed = (color = 0x9aa2b2) => new THREE.MeshStandardMaterial({ color, metalness: 0.92, roughness: 0.32 });
export const shroudMat = (color = 0x141924) => new THREE.MeshPhysicalMaterial({ color, metalness: 0.35, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.25 });
export function rgbm(list, intensity = 1.4) {
  const m = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, emissive: 0x00e5ff, emissiveIntensity: intensity, metalness: 0.2, roughness: 0.5 });
  list.push(m);
  return m;
}
export function tube(points, r, mat, seg = 36) {
  const c = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  return new THREE.Mesh(new THREE.TubeGeometry(c, seg, r, 8, false), mat);
}
// instanced fin stack — detailed heatsinks at trivial cost
export function finStack({ count = 26, w = 0.6, t = 0.018, d = 0.7, gap = 0.03, axis = 'y', mat }) {
  const m = mat || brushed(0xb9c1cf);
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(w, t, d), m, count);
  const M4 = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const off = (i - (count - 1) / 2) * gap;
    M4.makeTranslation(axis === 'x' ? off : 0, axis === 'y' ? off : 0, axis === 'z' ? off : 0);
    inst.setMatrixAt(i, M4);
  }
  inst.instanceMatrix.needsUpdate = true;
  return inst;
}
// 9-blade pitched axial fan
export function makeFan(R, M, useRgb, r = 0.3) {
  const f = new THREE.Group();
  f.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.045, 12, 40), useRgb ? rgbm(M, 1.6) : std(0x14181f, { roughness: 0.5 })));
  const blades = new THREE.Group();
  const bg = new THREE.BoxGeometry(r * 0.92, r * 0.4, 0.014);
  const bm = std(0x39404f, { roughness: 0.55, metalness: 0.2 });
  for (let i = 0; i < 9; i++) {
    const b = new THREE.Mesh(bg, bm);
    const a = (i / 9) * Math.PI * 2;
    b.position.set(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, 0);
    b.rotation.z = a;
    b.rotation.y = 0.55; // blade pitch
    blades.add(b);
  }
  f.add(blades);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.3, r * 0.3, 0.05, 20), std(0x0c0f14, { metalness: 0.75, roughness: 0.3 }));
  hub.rotation.x = Math.PI / 2;
  f.add(hub);
  if (useRgb) { const halo = new THREE.Mesh(new THREE.TorusGeometry(r * 0.3, 0.016, 8, 26), rgbm(M, 1.8)); halo.position.z = 0.032; f.add(halo); }
  R.push({ obj: blades, speed: 7 + Math.random() * 4 });
  return f;
}

// ---------- cabinet ----------
export function buildCabinet(parent, ctx) {
  const g = new THREE.Group();
  parent.add(g);
  const frame = std(0x0d1018, { metalness: 0.7, roughness: 0.35 });
  const steel = std(0x0e1119, { metalness: 0.65, roughness: 0.4 });
  const shellMats = [frame, steel];
  const mk = (w, h, d, x, y, z, mat) => { const m = box(w, h, d, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  mk(2.1, 0.12, 4.6, 0, -2.2, 0, frame);           // bottom
  mk(2.1, 0.12, 4.6, 0, 2.2, 0, frame);            // top
  mk(2.1, 4.4, 0.12, 0, 0, -2.3, frame);           // back
  mk(0.1, 4.4, 4.6, -1.05, 0, 0, steel);           // motherboard-side wall
  mk(1.9, 0.08, 4.3, 0, -1.3, 0, steel);           // PSU shroud
  // mesh front: slat stack (real ventilation look)
  const slats = finStack({ count: 30, w: 1.9, t: 0.05, d: 0.06, gap: 0.14, axis: 'y', mat: std(0x11151d, { metalness: 0.6, roughness: 0.5 }) });
  slats.position.set(0, 0, 2.3);
  g.add(slats);
  const fTrim = mk(2.1, 4.4, 0.05, 0, 0, 2.34, std(0x0a0d13, { metalness: 0.5, roughness: 0.55, transparent: true, opacity: 0.35 }));
  shellMats.push(fTrim.material);
  // front I/O detail
  const io = box(0.5, 0.06, 0.06, std(0x1c2230)); io.position.set(0.5, 2.14, 2.34); g.add(io);
  // hinged tempered glass (physical transmission)
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xbfe3ff, transmission: 0.9, thickness: 0.06, ior: 1.5, roughness: 0.05, metalness: 0, transparent: true, opacity: 1 });
  const glassBaseOpacity = 1;
  const glassPivot = new THREE.Group();
  glassPivot.position.set(1.06, 0, 2.18);
  const glass = box(0.035, 4.14, 4.3, glassMat);
  glass.position.set(0, 0, -2.15);
  glassPivot.add(glass);
  g.add(glassPivot);
  // vertical front RGB accent
  const strip = box(0.05, 4.0, 0.07, rgbm(ctx.rgbMats, 1.7));
  strip.position.set(1.02, 0, 2.37);
  g.add(strip);
  // feet
  for (const zz of [-1.6, 1.6]) for (const xx of [-0.8, 0.8]) {
    const f = box(0.3, 0.22, 0.4, steel);
    f.position.set(xx, -2.41, zz);
    g.add(f);
  }
  // cable grommets on the tray wall
  for (const [gy, gz] of [[0.9, 1.1], [-0.4, 1.1], [1.6, -1.6]]) {
    const gr = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 8, 20), std(0x05070a, { roughness: 0.8 }));
    gr.rotation.y = Math.PI / 2;
    gr.position.set(-0.99, gy, gz);
    g.add(gr);
  }
  return { group: g, glassPivot, glassMat, glassBaseOpacity, shellMats };
}

// ---------- part factories ----------
export function createPartMesh(cat, part, ctx) {
  const g = new THREE.Group();
  const R = [], M = [];
  switch (cat) {
    case 'motherboard': {
      g.add(box(0.08, 2.6, 2.4, std(0x10161f, { roughness: 0.6 })));                       // PCB
      const io = box(0.16, 0.55, 0.8, shroudMat(0x1a212e)); io.position.set(0.06, 1.0, -0.75); g.add(io); // I/O shroud
      if (part.rgb) { const s = box(0.03, 0.4, 0.5, rgbm(M, 1.4)); s.position.set(0.15, 1.0, -0.75); g.add(s); }
      const vrmT = finStack({ count: 10, w: 0.14, t: 0.02, d: 1.1, gap: 0.032, axis: 'x' }); vrmT.rotation.z = Math.PI / 2; vrmT.position.set(0.1, 1.62, -0.3); g.add(vrmT); // VRM heatsink
      const chip = box(0.07, 0.4, 0.4, brushed(0x2a3140)); chip.position.set(0.07, -0.85, 0.65); g.add(chip); // chipset
      const m2 = box(0.05, 0.16, 0.9, brushed(0x39404f)); m2.position.set(0.07, -0.15, 0.15); g.add(m2);      // M.2 shield
      for (let i = 0; i < 2; i++) { const pcie = box(0.06, 0.09, 1.35, std(0x232a38)); pcie.position.set(0.06, -0.35 - i * 0.35, -0.35); g.add(pcie); }
      for (let i = 0; i < 4; i++) { const dimm = box(0.06, 1.1, 0.05, std(0x232a38)); dimm.position.set(0.06, 0.6, 0.35 + i * 0.12); g.add(dimm); }
      const atx = box(0.09, 0.5, 0.12, std(0x1a202c)); atx.position.set(0.06, 0.5, 1.05); g.add(atx); // 24-pin
      break;
    }
    case 'cpu': {
      const ihs = box(0.07, 0.46, 0.46, brushed(0xd9dee8)); g.add(ihs);
      const cap = box(0.025, 0.34, 0.34, brushed(0xcfd6e2)); cap.position.x = 0.045; g.add(cap);
      const sub = box(0.02, 0.5, 0.5, std(0x1c3a24, { roughness: 0.7 })); sub.position.x = -0.045; g.add(sub);
      break;
    }
    case 'cooler': {
      if (part.type === 'air') {
        const h = Math.max(0.5, Math.min(1.15, part.height / 150));
        const fins = finStack({ count: 30, w: 0.55, t: 0.016, d: 0.66, gap: 0.03 * h });
        fins.position.x = 0.1; g.add(fins);
        const top = box(0.6, 0.05, 0.7, shroudMat(0x1a212e)); top.position.set(0.1, 0.48 * h + 0.03, 0); g.add(top);
        const hp = brushed(0xb78d5a);
        for (const zo of [-0.18, 0.18]) g.add(tube([[-0.2, -0.35, zo], [-0.32, -0.1, zo], [-0.28, 0.3, zo], [0.1, 0.46 * h, zo]], 0.032, hp));
        if (part.height > 100) { const fan = makeFan(R, M, part.rgb, 0.3); fan.rotation.y = Math.PI / 2; fan.position.x = 0.46; g.add(fan); }
      } else {
        const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.16, 28), shroudMat(0x11151f));
        pump.rotation.z = Math.PI / 2; g.add(pump);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 10, 28), part.rgb ? rgbm(M, 1.7) : std(0x1a1f2a));
        ring.rotation.y = Math.PI / 2; ring.position.x = 0.1; g.add(ring);
        const len = (part.radiator / 360) * 2.6 + 0.4;
        const radBody = box(0.5, 0.2, len, std(0x11151d, { roughness: 0.75 })); radBody.position.set(0.1, 0.85, 0.4); g.add(radBody);
        const radFins = finStack({ count: Math.round(len * 22), w: 0.44, t: 0.14, d: 0.012, gap: len / Math.round(len * 22), axis: 'z' });
        radFins.position.set(0.1, 0.85, 0.4); g.add(radFins);
        const hose = std(0x0a0c10, { roughness: 0.85 });
        for (const off of [-0.07, 0.07]) g.add(tube([[0.1 + off, 0.05, 0.08], [0.35, 0.3, 0.6], [0.28, 0.76, 1.0 + off]], 0.045, hose));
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
        const pcb = box(0.3, 1.02, 0.03, std(0x101820, { roughness: 0.6 })); pcb.position.z = i * 0.14; g.add(pcb);
        const hs = box(0.34, 0.9, 0.06, brushed(part.rgb ? 0x30364a : 0x565e70)); hs.position.set(0, -0.04, i * 0.14); g.add(hs);
        if (part.rgb) { const bar = box(0.3, 0.1, 0.06, rgbm(M, 1.6)); bar.position.set(0, 0.55, i * 0.14); g.add(bar); }
      }
      break;
    }
    case 'gpu': {
      const len = 1.2 + part.length / 220;
      const body = box(0.42, 0.34, len, shroudMat(0x141924)); g.add(body);
      const trim1 = box(0.44, 0.06, len * 0.98, shroudMat(0x0d1118)); trim1.position.y = 0.16; g.add(trim1);
      const fins = finStack({ count: Math.round(len * 16), w: 0.36, t: 0.24, d: 0.012, gap: len / Math.round(len * 16), axis: 'z' });
      fins.position.x = 0.02; g.add(fins);
      const plate = box(0.045, 0.32, len * 0.96, brushed(0x2a3140)); plate.position.x = -0.24; g.add(plate);
      const bracket = box(0.03, 0.42, 0.14, brushed(0xb9c1cf)); bracket.position.set(0.1, -0.02, -len / 2 - 0.06); g.add(bracket);
      const nf = part.length > 300 ? 3 : 2;
      for (let i = 0; i < nf; i++) {
        const fan = makeFan(R, M, part.rgb, 0.155);
        fan.rotation.y = Math.PI / 2;
        fan.position.set(0.23, 0, (i - (nf - 1) / 2) * (len / nf) * 0.82);
        g.add(fan);
      }
      if (part.psuConnector !== 'none') { const con = box(0.1, 0.09, part.psuConnector === 'dual8pin' ? 0.3 : 0.18, std(0x05070a)); con.position.set(0, 0.21, len * 0.18); g.add(con); }
      if (part.rgb) { const s = box(0.05, 0.05, len * 0.7, rgbm(M, 1.6)); s.position.set(0.2, 0.185, 0); g.add(s); }
      break;
    }
    case 'storage': {
      const body = box(0.1, 0.32, 0.68, std(0x161d29, { roughness: 0.5 })); g.add(body);
      const label = box(0.015, 0.24, 0.5, std(0x222a3a, { roughness: 0.4, metalness: 0.7 })); label.position.x = 0.055; g.add(label);
      break;
    }
    case 'psu': {
      g.add(box(1.25, 0.65, 1.6, std(0x0c0f14, { metalness: 0.6, roughness: 0.45 })));
      const grill = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.02, 6, 28), std(0x1c222e)); grill.rotation.x = Math.PI / 2; grill.position.set(0, 0.34, 0.2); g.add(grill);
      const fan = makeFan(R, M, false, 0.22); fan.rotation.x = -Math.PI / 2; fan.position.set(0, 0.34, 0.2); g.add(fan);
      const sock = box(0.06, 0.3, 0.9, std(0x05070a)); sock.position.set(0.63, 0.05, -0.1); g.add(sock); // modular panel
      const badge = box(0.015, 0.2, 0.45, std(0x2a3140, { metalness: 0.8, roughness: 0.3 })); badge.position.set(-0.63, 0, 0); g.add(badge);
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
    default: g.add(box(0.4, 0.4, 0.4, part.rgb ? rgbm(M, 1.2) : std(0x1a212e)));
  }
  g.userData.rotors = R;
  g.userData.mats = M;
  return g;
}

// ---------- routed power cables (channels + grommets are on the tray wall) ----------
export function routeCables(build) {
  if (!build || !build.psu || !build.motherboard) return null;
  const g = new THREE.Group();
  const sleeved = build.accessory && build.accessory.id === 'ac-cable';
  const mat = std(sleeved ? 0xdfe4ee : 0x0b0d12, { roughness: 0.85, metalness: 0.05 });
  // 24-pin ATX: PSU → behind tray → grommet → board edge
  g.add(tube([[0.55, -1.55, -0.9], [-0.9, -1.3, 0.6], [-0.95, 0.6, 1.15], [-0.66, 0.98, 0.85]], 0.05, mat));
  // EPS CPU: PSU → top rear grommet → board top
  g.add(tube([[0.35, -1.5, -1.3], [-0.95, -0.6, -1.7], [-0.95, 1.7, -1.6], [-0.62, 1.75, -1.05]], 0.038, mat));
  // GPU power
  if (build.gpu && build.gpu.psuConnector !== 'none') {
    g.add(tube([[0.45, -1.5, -0.6], [-0.9, -0.9, 1.1], [-0.5, 0.35, 0.6], [-0.15, 0.27, 0.25]], 0.045, mat));
  }
  return g;
}

// ---------- glTF override hook (see docs/ASSETS-PIPELINE.md) ----------
let loaders = null;
export async function loadOverrideModel(part, group, ctx) {
  if (!part.model) return;
  if (!loaders) {
    const [{ GLTFLoader }, { DRACOLoader }] = await Promise.all([
      import('three/addons/loaders/GLTFLoader.js'),
      import('three/addons/loaders/DRACOLoader.js')
    ]);
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
    const gltf = new GLTFLoader();
    gltf.setDRACOLoader(draco);
    loaders = gltf;
  }
  const asset = await loaders.loadAsync(part.model);
  group.clear();
  group.add(asset.scene);
  asset.scene.traverse(o => {
    if (o.isMesh) {
      o.castShadow = o.receiveShadow = true;
      if (o.material && o.material.name && o.material.name.startsWith('RGB_')) {
        o.material.emissiveIntensity = 1.5;
        group.userData.mats.push(o.material);
        ctx.rgbMats.push(o.material);
      }
    }
  });
}
