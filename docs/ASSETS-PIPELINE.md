# Asset Pipeline

## Current approach: high-detail procedural + PBR + IBL
All hardware is generated in `src/scene/hardware.js` from parametric factories (fin stacks, pitched fan blades, heatpipes, PCB layers, routed cable splines). Combined with image-based lighting and ACES tonemapping this reads as intentional product design, ships 0 bytes of binary assets, and keeps every part reactive (RGB zones, spin, explode vectors) because geometry is authored in code with known pivots.

## Upgrading any part to a scanned/authored model (already wired)
Each catalog part supports an optional `model` field:
```json
{ "id": "gpu-rtx5090", "model": "data/models/gpu-rtx5090.glb" }
```
`hardware.js` builds the procedural mesh instantly, then asynchronously loads the GLB (GLTFLoader + DRACOLoader, decoder from Google CDN) and swaps it in-place — same pivot, same zone. No engine changes needed.

## Blender preparation checklist (per model)
1. Import source (CC0 preferred: Poly Haven, ambientCG-textured models; CC-BY allowed with attribution in `docs/CREDITS.md`).
2. Apply transforms; origin at the mounting face used by its zone (GPU: bracket end; cooler: cold-plate; PSU: base).
3. Real-world scale in meters, then match app scale (case interior ≈ 2.1×4.4×4.6 units ≈ 1 unit : 10 cm).
4. Merge by distance, limited dissolve, decimate to ≤ 30k tris for large parts, ≤ 10k for small.
5. Single PBR material set where possible; bake AO into baseColor for cheap depth.
6. Name emissive RGB zones with prefix `RGB_` — the loader auto-registers matching materials with the RGB clock.
7. Export glTF Separate → `gltf-transform optimize in.gltf out.glb --compress draco --texture-compress webp` (open-source CLI).
8. Target ≤ 1.5 MB per part GLB.

Why no binary models are committed today: license provenance must be verified per file, and the repo stays instantly cloneable. The hook makes dropping them in a data-only change.
