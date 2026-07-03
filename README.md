# PCCRAFT v2 — India's Ultimate 3D PC Builder

A production-quality, **fully static** 3D PC configurator and desk-setup studio. Physically-based rendering with image-based lighting, a real compatibility rule engine with one-click fixes, power/thermal/noise estimation, game FPS previews, a parametric Smart Build generator, guided wizard, share cards, and an India-focused indicative pricing catalog. Open-source/no-cost stack only.

## Run
```bash
npx serve .          # or: python3 -m http.server 8080
```
Open the printed URL. (JSON loads via fetch — must be HTTP, not file://.)

## Deploy
Push to the default branch — `.gitlab-ci.yml` publishes to **GitLab Pages** automatically. Any static host works.

## Structure
```
index.html · css/style.css
src/core     store (state · pub/sub · actions · persistence)
src/data     catalog loader + enrichment
src/engines  compatibility · power/perf/games · recommendation generator
src/scene    renderer/IBL · procedural hardware + cables · setup rooms
src/ui       panels · overlays (benchmarks/compare/saved/wizard/assembly/share/onboarding)
data/        parts · games · curated presets (indicative INR pricing)
docs/        ARCHITECTURE · AUDIT-AND-QA · ASSETS-PIPELINE · ROADMAP
```

## Controls
Wheel = zoom · drag = orbit · right-drag = pan · double-click part = focus · keys **1-5** tabs, **g** glass, **x** x-ray, **e** explode, **f** flythrough.

## Updating prices
Edit `data/parts.json` (`price`, `mrp`, `volatility`, `updated`). Prices are indicative; the UI links to Amazon.in / Flipkart / MDComputers / PrimeABGB / Vedant for verification.

## Docs
Start with `docs/ARCHITECTURE.md` (why this stack), `docs/AUDIT-AND-QA.md` (what was broken in v1 and how it was fixed + QA checklist), `docs/ASSETS-PIPELINE.md` (glTF/Draco/Blender upgrade path), `docs/ROADMAP.md`.
