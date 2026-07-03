# PCCRAFT — India's Ultimate 3D PC Builder

A production-ready, **fully static** web app to design a complete PC — and your whole desk setup — in interactive 3D. India-focused INR pricing, a real compatibility engine, power/thermal estimates, game FPS previews, and budget intelligence. Built only with open-source, no-charge libraries.

## Stack
- **Three.js** (CDN, ES modules) — 3D cabinet + room setup scenes
- **GSAP** (CDN) — premium motion: intro, snap animations, counters, flythroughs
- **Vanilla ES modules + modular CSS** — no build step, no backend
- **Local JSON datasets** — parts, games, curated budget presets

## Run locally
JSON is loaded with `fetch`, so serve over HTTP (any static server):

```bash
# option 1
npx serve .
# option 2
python3 -m http.server 8080
```
Open http://localhost:8080

## Deploy
Any static host works: **GitLab Pages**, Netlify, Vercel, Cloudflare Pages.
For GitLab Pages, add a `.gitlab-ci.yml` with a `pages` job that publishes the repo root to `public/`.

## Project structure
```
index.html          app shell (topbar / catalog / 3D stage / inspector / tabs)
css/style.css       dark futuristic UI, focus states, reduced-motion, mobile fallback
js/main.js          boot, intro animation, wiring
js/store.js         state, localStorage saves, URL share encoding
js/engines.js       compatibility · power/thermal · performance · games · budget
js/scene.js         Three.js builder + setup scenes, drag-drop zones, RGB, explode/x-ray
js/ui.js            catalog, inspector, analytics, overlays (benchmarks/compare/saved)
data/parts.json     ~70 parts with INR prices (indicative, 2026), specs, compat tags
data/games.json     18 games with FPS model parameters
data/presets.json   curated budget builds with reasons + upgrade/downgrade paths
```

## Updating prices
Edit `data/parts.json`. Each part has `price`, `mrp`, `volatility` (`stable|rising|falling`) and `updated` (ISO date). Prices are **indicative** — the UI links out to Amazon.in, Flipkart, MDComputers, PrimeABGB and Vedant search pages so users verify before buying.

## Keyboard & accessibility
- All controls are reachable by keyboard with visible focus rings
- Parts can be added via the **Add** button (drag-drop is optional, not required)
- Beginner mode adds plain-language explanations
- `prefers-reduced-motion` disables intro, particles and decorative animation

## Future upgrade notes
- **Live pricing**: replace `data/parts.json` with a scheduled scraper (e.g. GitLab CI job writing JSON artifacts). Keep the same schema.
- **Auth + cloud save**: builds serialize to a small JSON (see Export). Point save/load at any REST endpoint; `store.js` isolates persistence.
- **Affiliate links**: `ui.js → storeLinks()` centralizes outbound URLs — append affiliate tags there.
- **More models**: `scene.js` uses procedural geometry; swap in glTF part models per `part.id` without touching engines.
- **Multi-storage / multi-GPU**: build slots are single-select today; extend `store.state.build` to arrays.
