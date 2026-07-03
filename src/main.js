// PCCRAFT v2 — boot with hard failsafes; nothing here may leave the app unusable
import { state, actions, subscribe, readHashBuild, loadFavs, flag, SETUP_CATS, REDUCED } from './core/store.js';
import { loadCatalog } from './data/catalog.js';
import * as panels from './ui/panels.js';
import * as overlays from './ui/overlays.js';

const $ = s => document.querySelector(s);

function banner(msg) { const b = $('#errBanner'); b.textContent = msg; b.classList.remove('hidden'); }
window.addEventListener('error', e => { if (e.message) banner('\u26a0 ' + e.message + ' — the planner keeps working; some 3D features may be degraded.'); });
window.addEventListener('unhandledrejection', () => banner('\u26a0 A background task failed — the planner keeps working.'));

const removeIntro = () => { const i = $('#intro'); if (i) i.remove(); };
setTimeout(removeIntro, 4000); // unconditional: the intro can NEVER block the app (v1 bug)

async function boot() {
  try {
    await loadCatalog();
  } catch (err) {
    removeIntro();
    banner('Data failed to load (' + err.message + '). Serve over HTTP: npx serve .');
    return;
  }
  loadFavs();

  // 3D engine is isolated: if WebGL or the CDN fails, planning UI still works fully.
  let scene = null;
  try {
    scene = await import('./scene/engine.js');
    await scene.init($('#scene'));
    state.sceneReady = true;
  } catch (err) {
    console.error('[pccraft] 3D unavailable:', err);
    scene = null;
    banner('3D engine could not start (WebGL/CDN). Catalog, compatibility, analytics, wizard, save & share all still work.');
    document.querySelectorAll('#viewControls button, #viewControls select, #rgbDock select')
      .forEach(b => { b.disabled = true; b.title = '3D unavailable in this browser session'; });
  }

  panels.init(scene);
  overlays.init(scene);

  // store ↔ scene bridge (one-directional)
  subscribe((evt, d) => {
    if (!scene || !state.sceneReady) return;
    if (evt === 'part') {
      scene.setPart(d.cat, d.part, state.build);
      if (SETUP_CATS.includes(d.cat)) scene.updateRoom(state.build, state);
    } else if (evt === 'room') {
      scene.updateRoom(state.build, state);
    } else if (evt === 'tab' && (state.tab === 'builder' || state.tab === 'setup')) {
      scene.setMode(state.tab);
    }
  });

  const ids = readHashBuild();
  if (ids) { actions.applyBuildIds(ids); overlays.toast('Shared build loaded — welcome!'); }
  else if (!flag('onboarded')) overlays.showOnboarding();

  if (scene && state.sceneReady) {
    scene.updateRoom(state.build, state);
    scene.cameraIntro();
  }

  removeIntro();

  // keyboard shortcuts
  window.addEventListener('keydown', e => {
    if (e.target.matches('input,select,textarea') || e.metaKey || e.ctrlKey) return;
    const map = { 1: 'builder', 2: 'setup', 3: 'benchmarks', 4: 'compare', 5: 'saved' };
    if (map[e.key]) actions.setTab(map[e.key]);
    else if (scene && state.sceneReady) {
      if (e.key === 'g') $('#vGlass').click();
      else if (e.key === 'x') $('#vXray').click();
      else if (e.key === 'e') $('#vExplode').click();
      else if (e.key === 'f') $('#vFly').click();
    }
  });

  if (window.gsap && !REDUCED) {
    gsap.fromTo('#topbar', { y: -20, opacity: 0.4 }, { y: 0, opacity: 1, duration: 0.5, ease: 'power3.out', clearProps: 'all' });
    gsap.fromTo('#tabs', { y: 20, opacity: 0.4 }, { y: 0, opacity: 1, duration: 0.5, ease: 'power3.out', clearProps: 'all' });
  }
}

boot();
