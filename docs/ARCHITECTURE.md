# PCCRAFT v2 — Architecture

## Why buildless ES modules (and not Vite/React/TS)
This repo deploys **as-is** to GitLab Pages/Netlify with zero toolchain — no install, no bundle, no build failures. The code is the artifact: inspectable, diff-able, hot-editable. Three.js addons (RoomEnvironment IBL, PMREM, OrbitControls, GLTF/DRACO loaders) are consumed through an import-map, giving the same rendering capability an R3F stack would. Discipline that frameworks normally enforce is provided by a strict module contract below. TypeScript-style safety is approximated with narrow module APIs and a single event bus; migrating to Vite+TS later is mechanical (see ROADMAP).

## Module map
```
src/
  core/store.js      state · pub/sub bus · actions · persistence · share codec
  data/catalog.js    fetch + index + enrichment (value/aesthetic scores, pairings, confidence)
  engines/compat.js  rule engine → {status, severity, msg, fixes[]} + pending checks
  engines/perf.js    power · thermals · noise · perf scores · games FPS · health checklist
  engines/recommend.js  parametric build generator (budget × mode) + reasons
  scene/engine.js    renderer · IBL · shadows · cameras/presets/flythrough · RGB clock · loop
  scene/hardware.js  cabinet · drop zones · part factories · cable routing · glTF override hook
  scene/room.js      setup-designer environments (7 presets)
  ui/panels.js       topbar · catalog · inspector · build list · compat · mini analytics · 3D docks
  ui/overlays.js     benchmarks · compare · saved · wizard · assembly · share-card · onboarding · toasts
  main.js            boot · failsafes · error banner · store↔scene bridge · shortcuts
```

## Data flow (single direction)
```
user input → actions.* → state mutation → emit(event)
   ├→ ui/panels re-render (subscribed)
   ├→ ui/overlays re-render if open (subscribed)
   └→ main.js bridge → scene.setPart / scene.updateRoom
```
The scene never mutates state; UI never touches the scene directly except through the bridge and the dock handlers passed at init. Engines are pure functions of `build`.

## Failure containment
- `main.js` wraps catalog fetch and the dynamic `import('./scene/engine.js')` separately: data failure → actionable banner; 3D failure → banner + fully functional planning UI (catalog, compat, analytics, wizard, save/share all engine-independent).
- Intro overlay removal has an unconditional timeout.
- GSAP is progressive enhancement only — every state change has a non-animated code path.

## Rendering quality strategy
ACESFilmic tonemapping · sRGB output · PMREM(RoomEnvironment) as `scene.environment` so metals/glass pick up believable reflections · one shadow-casting key light (2048 PCFSoft) + rim · canvas-texture contact shadow · physical `transmission` glass on the side panel · pixel-ratio capped at 2, auto-degrades on high-DPI mobile. Fin stacks use `InstancedMesh` so detailed coolers/radiators stay cheap.
