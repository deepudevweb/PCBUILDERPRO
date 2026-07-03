// PCCRAFT — boot + intro
import { loadData } from './store.js';
import { initScene } from './scene.js';
import { initUI } from './ui.js';

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

async function boot() {
  const intro = document.getElementById('intro');
  try {
    await loadData();
  } catch (e) {
    intro.innerHTML = '<p style="color:#ff4d5e;font-family:monospace;padding:24px;text-align:center">Failed to load data files.<br>Serve the app over HTTP — e.g. <b>npx serve</b> or <b>python3 -m http.server</b>.</p>';
    return;
  }
  initScene(document.getElementById('scene'));
  initUI();
  if (REDUCED || !window.gsap) { intro.remove(); return; }
  const tl = gsap.timeline();
  tl.to('.intro-bar i', { width: '100%', duration: 1.1, ease: 'power2.inOut' })
    .fromTo('.intro-logo', { scale: 0.94 }, { scale: 1.04, duration: 1.1, ease: 'power1.inOut' }, '<')
    .to('#intro', { opacity: 0, duration: 0.5, onComplete: () => intro.remove() })
    .from('#topbar', { y: -60, opacity: 0, duration: 0.5, ease: 'power3.out' })
    .from('#catalog', { x: -40, opacity: 0, duration: 0.5, ease: 'power3.out', clearProps: 'all' }, '-=.3')
    .from('#inspector', { x: 40, opacity: 0, duration: 0.5, ease: 'power3.out', clearProps: 'all' }, '-=.4')
    .from('#tabs', { y: 40, opacity: 0, duration: 0.4, ease: 'power3.out' }, '-=.3');
}

boot();
