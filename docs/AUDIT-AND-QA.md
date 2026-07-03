# PCCRAFT v2 — Prototype Audit & QA Notes

## Root-cause audit of v1 issues

| Reported issue | Root cause | v2 fix |
|---|---|---|
| Zoom / rotate / add-to-build all dead at once | The `#intro` overlay (fixed, z-index 100) was removed **only** inside a GSAP timeline. Any CDN hiccup (importmap module, GSAP) or module error left it covering the app, silently blocking every pointer/wheel event | Intro is removed by a **hard 4s failsafe timeout** independent of any animation; a global `error` handler surfaces problems in a visible banner; the 3D engine loads via dynamic `import()` inside try/catch so a WebGL/CDN failure degrades gracefully while all planning UI keeps working |
| Build stuck at “0 parts” | No state→UI contract; panels re-rendered only when specific code paths happened to call `updateAll()` | Central pub/sub store (`src/core/store.js`). Every mutation goes through `actions.*` → `emit()` → all subscribed panels re-render. Desync is impossible by construction |
| Compatibility stayed “add two related parts…” | Purely reactive + the blocked-input bug above | Engine is **proactive**: shows pending checks (“Add a CPU + board to unlock the socket check”), separates hard blockers from advisories, and offers one-click compatible alternatives |
| Analytics looked placeholder | Zeros rendered for empty builds | Empty states now show ‘—’ plus a call-to-action; scores only render when at least CPU or GPU exists |
| Glass/X-Ray/Explode/Flythrough felt cosmetic | They did mutate the scene, but the symbolic geometry made changes unreadable | Glass is now a **hinged panel that swings open**; X-ray fades the chassis shell with depth-write off; Explode separates parts along per-part vectors with stagger; Flythrough follows a Catmull-Rom camera path through the interior with a moving look-target |
| 3D looked like boxes | Flat lambert-ish shading, no IBL, no shadows | ACES tonemapping, `RoomEnvironment` PMREM image-based lighting, PCF soft shadows, contact shadow, physical transmission glass, brushed metals, instanced fin stacks, 9-blade pitched fans, heatpipes, routed cable tubes, per-part emissive RGB zones |
| Fragile listeners | Per-card listeners rebuilt each render | Event delegation on stable containers |
| GSAP `.from()` stranding panels invisible | Interrupted tweens keep `from` state | Structural elements never animate `.from()`; all tweens are `fromTo` + `clearProps` and functionality never depends on GSAP |

## Manual QA checklist (run locally: `npx serve .`)

1. Load with network throttled — app must be interactive ≤4s even if GSAP/Three CDN is slow (banner appears if 3D fails; catalog still works).
2. Add CPU via **+** → topbar cost animates, build list = 1 part, analytics show CPU-only scores.
3. Drag GPU onto glowing zone → snap animation; drop on wrong zone → shake + red hint.
4. Add mismatched CPU/board (e.g. Ryzen + LGA1700) → red blocker with “Fix” alternatives; click an alternative → it installs and check turns green.
5. Wheel-zoom, drag-rotate, right-drag pan; double-click a part → camera focuses it.
6. Toggle Glass (panel swings), X-Ray, Explode, run Flythrough (controls lock, then restore).
7. Complete all 8 core slots compatibly → celebration burst + toast.
8. Setup tab → room presets change walls/floor/accent light; 1/2/3 monitors; PC on-desk/under-desk.
9. Benchmarks tab → power, noise, checklist, game table populate; empty build shows guidance.
10. Wizard → pick budget + mode → generated build with reasons → Apply.
11. Save, reload page, Saved tab → Load restores parts into 3D. Share link round-trips via URL hash.
12. Share Card → PNG downloads containing a live 3D screenshot.
13. Keyboard: 1-5 switch tabs, g/x/e/f drive the 3D toggles; Tab reaches all controls with visible focus.
14. `prefers-reduced-motion` → no intro, no particles, no tweens; everything still functions.

Runtime verification was performed by code-path review; this checklist is the required smoke test before deploying to Pages.
