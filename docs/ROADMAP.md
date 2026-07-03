# Roadmap

## Near term
- Populate `data/models/*.glb` via the pipeline in ASSETS-PIPELINE.md (GPU, case, cooler first — biggest realism ROI).
- Nightly GitLab CI job scraping indicative prices into `data/parts.json` (schema stable; only `price`, `updated`, `volatility` mutate).
- Persist RGB theme/room prefs; per-build thumbnails in Saved (reuse `engine.screenshot()`).

## Mid term
- Migrate to Vite + TypeScript: modules already map 1:1; add `tsconfig`, rename `.js`→`.ts`, type the store events and part schemas (zod), CI builds to `public/`.
- Multi-storage / multi-fan arrays (store slots become arrays; zones already support instancing).
- WebGPU renderer flag once three.js WebGPURenderer stabilizes; SSR reflections on the glass.
- Cloud save + auth: `store.js` persistence functions are the single seam — point them at any REST/Supabase backend.
- Affiliate links: `catalog.storeLinks()` is the single outbound URL factory — append tags there.

## Long term
- In-browser assembly tutorial with step-locked camera + part ghosting (assembly overlay already defines the step graph).
- Community build gallery from share-codes; OG-image service reusing the share-card renderer.
- Local LLM (WebLLM) assistant answering “why is this incompatible?” grounded in the compat engine output.
