# StratRealm — Dominions-Style 3D Battlefield Plan (Future-Proof Architecture)

This document scopes migrating StratRealm's battlefield renderer from flat 2D Canvas to a **Dominions 5/6-style 3D heightmap terrain with crisp 2D pixel-art billboard sprites**, while preserving zero-build GitHub Pages deployment, all 103+ unit sprites (and future realms), and the pure 2D battle simulation engine.

**Recommended Branch Workflow:** Build Phases 0–8 on a feature branch (e.g. `dominions-3d`) with `BattleRenderer3D` enabled by default so you don't need query flags on every reload, while `main` / live GitHub Pages stays stable until Phase 8 passes full verification and merges.

---

## 1. Hosting Compatibility & Modern Three.js Stack (r188+)

### Hosting Modes
| Hosting Mode | Works with 3D? | Notes |
|---|---|---|
| **GitHub Pages (HTTPS)** | **Yes** | Same-origin HTTPS serves ES modules, HTML, JS, and PNGs with zero CORS taint on WebGL texture uploads. GitHub Pages automatically serves vendored JS with gzip/brotli compression. |
| **Local server (`play.bat` → `http://localhost:8080`)** | **Yes** | `py -m http.server 8080` serves ES modules and PNGs identically to GitHub Pages. |
| **Direct `file://` open on `index.html`** | **No (browser restriction)** | Browsers block both ES module imports and WebGL texture uploads over `file://`. **Mitigation:** keep `play.bat` for local play and auto-fallback to existing 2D `BattleRenderer` whenever `location.protocol === 'file:'`, WebGL2 fails, or `?renderer=2d` is set. |

### Zero-Build Modern Three.js Setup (No Obsolete Builds)
* **Pinned Release:** Vendor **`three@0.188.0`** (or latest `r188+`) directly from `node_modules/three/build/` (or official GitHub release) into `js/vendor/three/`:
  * `js/vendor/three/three.module.js`
  * `js/vendor/three/three.core.js` *(required sibling imported by `three.module.js`)*
* **Why NOT `three.min.js` or `three.module.min.js`:** UMD builds (`three.min.js`) were removed in r161, and pre-minified builds were removed in r186. Using standard ESM `three.module.js` + `three.core.js` with a native `<script type="importmap">` is the official zero-build standard.
* **Why `WebGLRenderer` (WebGL 2) for v1:** Synchronous startup with StratRealm's fixed-timestep loop, rock-solid custom GLSL `ShaderMaterial` support (for anti-shimmer pixel-art billboards and slope cliff shading), minimal vendor footprint (2 files), and 99%+ desktop/mobile coverage. Because all 3D code is encapsulated inside `js/render/renderer3d.js`, migrating to `WebGPURenderer` + TSL in the future will not touch gameplay, data, or UI modules.
* **Import Map Wiring (`index.html`):**
  ```html
  <script type="importmap">
    {
      "imports": {
        "three": "./js/vendor/three/three.module.js"
      }
    }
  </script>
  ```
  Load `js/render/renderer3d.js` as `<script type="module" src="js/render/renderer3d.js?v=..."></script>` and register `window.StratRealm.BattleRenderer3D = BattleRenderer3D` (guarded so `file://` skips module boot cleanly and falls back to 2D).

### Current & Future Asset Snapshot
* **Current roster:** 18 realms, 103 units + 2 Vampire alt forms (`301 PNGs`, `1.14 MB` on disk across 100 manifest units, with 5 procedural fallback units: `xen_stalker`, `xen_ravager`, `xen_matriarch`, `xen_queen`, `tmp_superman`).
* **Future scalability:** Atlas generation is **per-battle** (not a single global all-roster sheet), so adding 20–50+ realms, new Unique champions, or 4+ animation frames per unit never overflows VRAM or GPU texture limits.
* **Simulation untouched:** `js/engine/simulation.js` remains pure 2D `(x, y)` + `elevationGrid` + `airZ`, keeping headless Node tests (`verify_terrain.mjs`), AI, combat math, Gauntlet, Duel Arena, and saved armies 100% intact.

---

## 2. Target Architecture

### Two-Canvas Layered Stack
```text
+-------------------------------------------------------------------+
| DOM HUD / Menus / Unit Inspector / Cards (existing html/css/ui.js)|
+-------------------------------------------------------------------+
| <canvas id="battle-hud-canvas"> (2D overlay, pointer-events:none) |
|   HP bars, crowns, vet stars, squad banners, floating callouts,   |
|   setup deployment bounds, screen-space weather, minimap          |
+-------------------------------------------------------------------+
| <canvas id="battle-canvas"> (WebGL 2 via Three.js r188 ESM)       |
|   Heightmap terrain mesh + slope cliff strata + half-res decals   |
|   Recessed water/lava/plasma/ice plane + 3D bridges & barricades  |
|   Data-driven low-poly 3D props + baked/one-shot prop shadows     |
|   Unlit anti-shimmer pixel-art unit billboards + contact shadows  |
|   3D projectile arcs, beams, meteors, particles, pooled spell FX  |
+-------------------------------------------------------------------+
```

### Coordinate Mapping & Camera
* Simulation space stays unchanged: `x ∈ [0, 2400]`, `y ∈ [0, 1400]` (`M.const.WORLD_W`, `M.const.WORLD_H`).
* Three.js world space:
  * `threeX = simX`
  * `threeY = getSmoothElevationAt(simX, simY)` (baseline `0`, plateau summits `+110..+145`, recessed river/oasis beds `-26..-38`)
  * `threeZ = simY`
* Flying units / `airZ`: `threeY = Math.max(terrainY, waterY) + flyHeight + bob`.
* **Fixed Tactical Camera:** `PerspectiveCamera` with `FOV ~34–38°` and fixed pitch `~46°` above horizontal looking north (`-Z`). No orbit/tilt controls — ensures pixel-art billboards always read crisply while hills, cliff walls, riverbanks, bridges, and barricades pop in 3D.

### Future-Proof Design Pillars (For Expanding Realms, Biomes & Mechanics)
1. **Per-Battle Dynamic Sprite Atlas (`buildBattleAtlas(unitIds)`):**
   * At battle setup/launch (and dynamically if a mid-battle summon or Gauntlet wave introduces a new unit ID), collect only the unique `unitId`s + any linked `transform`/`altForm` IDs needed for that match.
   * Pack into a compact `1024×1024` canvas atlas (auto-growing to `2048×2048` only if a massive multi-realm battle exceeds `1024×1024`) with **2 px extruded edge padding** per tile.
   * Index UVs by `(unitId, poseIndex)` (not hardcoded `0|1|2`) so future units with 4+ poses work automatically.
   * Mirror horizontally via negative U span (`u0 ↔ u1`) when `u.facing < 0` — halves atlas footprint.
   * Support async PNG finish callbacks by patching only the dirty atlas tile and flagging re-upload cleanly.
2. **Unlit Anti-Shimmer Pixel-Art Billboards:**
   * Custom `THREE.ShaderMaterial` with `toneMapped: false` so Three.js PBR lighting and ACES tone mapping never wash out or muddy handcrafted 16-bit faction palettes.
   * Use `THREE.LinearFilter` (`generateMipmaps = false`) combined with an **`fwidth()` anti-aliased pixel-art texel sampler** in the fragment shader: preserves razor-sharp blocky pixels up close while eliminating 1 px outline shimmer/cracking during perspective zoom and movement.
   * Hard `alphaTest: 0.5` cutoff (zero transparency-sorting glitches across 1,000+ units).
   * Compensate vertical perspective foreshortening (`1 / sin(pitch)` or camera-aligned billboard orientation) so sprites retain true 1:1 proportions, plus a subtle **view-space Z bias** toward the camera in the vertex shader so feet/weapons never clip into hillsides behind them.
   * Multiply sprite color by a subtle biome ambient tint (`~15–20%`) + manual distance-falloff glow from 4–6 pooled spell-light uniforms (`uSpellLights[6]`) so fireballs and meteors visibly light up nearby units without breaking pixel-art shading.
3. **Data-Driven Biome & Prop Descriptors (Zero `if (biomeId === ...)` Sprawl):**
   * Define 3D visual metadata directly on biome definitions (`js/data/biomes.js` + `js/render/terrain.js`):
     * `theme3d`: `{ cliffColor, cliffAccent, waterType, waterColor, waterEmissive, sunColor, sunIntensity, hemiSky, hemiGround, ambientTint, rimColor, dioramaEdgeColor }`
     * Semantic prop archetypes (`tree_broadleaf`, `tree_pine`, `tree_cherry`, `tree_dead`, `pillar`, `obelisk`, `torii`, `pylon`, `ruin_arch`, `crypt`, `crystal_spire`, `barricade_wood`, `barricade_stone`, `barricade_ice`, `barricade_steel`, etc.) paired with biome color palettes.
   * Adding future realms and biomes (Orks, Cyberpunk, Atlanteans, Djinn, Psionic Aliens, etc.) requires **zero changes to `renderer3d.js`** — just declare the biome's `theme3d` and prop archetypes in data.
4. **Hooks for Future `NEXT_STEPS.md` Features:**
   * **Encounter Lighting Modifiers:** `renderer3d.setLightingOverride(preset)` supporting `night`, `blood_moon`, `eclipse`, `sandstorm` by shifting sun/hemi/ambient uniforms.
   * **Destructible Bridges & Structures:** Keep each bridge and barricade mesh keyed by its terrain descriptor ID so future collapse/crack states can swap or hide a single mesh without rebuilding the terrain.
   * **Magic Sites / Objectives:** Expose a generic `addGroundMarker(id, x, y, radius, style)` terrain-conformed ring helper for future shrines, capture zones, and commander-ability reticles.

---

## 3. Files to Add / Modify

| File | Action | Purpose |
|---|---|---|
| `js/vendor/three/three.module.js` | **Add** | Vendored Three.js `r188` ESM build (pin exact version in `js/vendor/three/VERSION.txt`). |
| `js/vendor/three/three.core.js` | **Add** | Vendored Three.js `r188` core ESM chunk required by `three.module.js`. |
| `js/render/renderer3d.js` | **Add (ES Module)** | `BattleRenderer3D` matching the `BattleRenderer` public API (`resize`, `clearDecals`, `flushDecals`, `render`, `getMinimapRect`, `viewW`, `viewH`, `dispose`, `screenToWorld(sx, sy, sim)`, `pickUnitAt(sx, sy, sim)`). |
| `js/render/terrain.js` | **Modify** | Export `props`, `riverPts`, `oasis`, `patches`, `bridges` (with exact bank endpoint heights), `fords`, `barricades`, and bilinear `getSmoothElevationAt(wx, wy)` with smoothed ~30–40 px riverbanks. Separate base ground albedo from flat 2D hill-ring overlays. |
| `js/data/biomes.js` | **Modify** | Add compact `theme3d` lighting/cliff/water palettes and semantic prop/barricade archetype IDs per biome (with safe defaults for any future biome). |
| `js/render/sprites.js` | **Modify** | Add `buildBattleAtlas(unitIds)` packing active match units + alt forms + procedural fallbacks (including `applyPose2Fx` padded frames) with 2 px extruded padding, UV lookup `{ u0, v0, u1, v1, w, h, anchorY }`, and incremental async tile patching. |
| `js/render/renderer.js` | **Keep (Safe Fallback)** | Retained for `file://`, WebGL failure, and `?renderer=2d`. Best-effort only — never constrains 3D visuals or simulation features. |
| `js/engine/director.js` | **Modify** | Extend `Camera` with fixed pitch, FOV, perspective trapezoid world clamping, and `screenToWorld` delegation to 3D raycast when active. |
| `js/core/constants.js` | **Modify** | Add `RENDER_3D` config (`ELEV_SCALE`, `WATER_Y`, `DEFAULT_PITCH_DEG`, `FOV`, `MESH_SEG_X`, `MESH_SEG_Y`, `DECAL_W`, `DECAL_H`, `DECAL_UPLOAD_HZ`, `MAX_SPELL_LIGHTS`). |
| `js/main.js` | **Modify** | Select `BattleRenderer3D` (default on `http:`/`https:`) vs `BattleRenderer` (auto-fallback on `file:`, WebGL2 error, or `?renderer=2d`), pass `#battle-hud-canvas`, route pointer picking/dragging through `pickUnitAt` / `screenToWorld`, and trigger `buildBattleAtlas` on battle init/wave change. |
| `index.html` | **Modify** | Add `<script type="importmap">`, `<canvas id="battle-hud-canvas">`, `<script type="module" src="js/render/renderer3d.js">`, and bump `?v=` cache-bust tags. |
| `css/style.css` | **Modify** | Stack `#battle-hud-canvas` over `#battle-canvas` (`position: fixed; inset: 0; pointer-events: none; z-index: 1;`). |
| `js/ui/ui.js` | **Minor / Optional** | Optional `3D / 2D Safe Mode` toggle and subtle notice if WebGL fell back to 2D. |

---

## 4. Exact Task Checklist

### Phase 0 — Modern Three.js r188 Groundwork & Safety Net
- [ ] Download `three@0.188.0` `build/three.module.js` and `build/three.core.js` into `js/vendor/three/` and record the exact version in `js/vendor/three/VERSION.txt` (verify zero CDN calls via `play.bat`).
- [ ] Add `<script type="importmap">`, `<canvas id="battle-hud-canvas">`, and `<script type="module" src="js/render/renderer3d.js">` in `index.html`; position `#battle-hud-canvas` cleanly in `css/style.css`.
- [ ] Add `M.const.RENDER_3D` constants in `js/core/constants.js`.
- [ ] Wire renderer selection + fallback in `js/main.js`:
  * Use `BattleRenderer3D` when `location.protocol !== 'file:'`, `?renderer=2d` is absent, and WebGL 2 context succeeds.
  * Catch initialization errors and `webglcontextlost` gracefully and degrade cleanly to 2D `BattleRenderer`.
- [ ] **Done when:** App boots on `http://localhost:8080`, clears to a verified Three.js r188 scene, falls back cleanly with `?renderer=2d`, and logs zero console errors or deprecation warnings.

### Phase 1 — Export Rich, Smooth Terrain Descriptors (`terrain.js` & `biomes.js`)
- [ ] Add `theme3d` color/water/lighting defaults and biome overrides in `js/data/biomes.js`.
- [ ] Export `props`, `riverPts`, `oasis`, `patches`, `barricades`, `fords`, and `bridges` (including exact bank-to-bank `{ x, y, halfW, halfH, startY, endY, deckY }`) from `M.terrain.buildTerrain(biomeId, seed)`.
- [ ] Add bilinear `getSmoothElevationAt(wx, wy)` sampling `elevationGrid`, with smooth **30–40 world-unit riverbank slopes** carving cleanly below `WATER_Y` so the `120×70` heightmap avoids sawtoothed banks.
- [ ] Separate **base ground albedo** painting (grass/sand/snow/road/mud/rubble/oasis banks) from **flat 2D hill-ring overlays** so 3D geometry and slope shading convey elevation natively.
- [ ] **Done when:** All 18 biomes return complete geometry descriptors, `verify_terrain.mjs` passes with zero regressions, and any hypothetical 19th biome using only defaults builds cleanly.

### Phase 2 — 3D Heightmap Terrain, Water, Bridges, Barricades & Diorama Slab
- [ ] Build displaced terrain `PlaneGeometry(WORLD_W, WORLD_H, 120, 70)` (`~16,800` triangles) rotated onto XZ and displaced along Y via `getSmoothElevationAt`, computing vertex normals cleanly.
- [ ] Apply a composite ground material/shader blending:
  * Baked biome ground albedo texture (`SRGBColorSpace`).
  * **Slope-based cliff/strata shading** in the fragment shader so steep inclines show biome cliff stone/earth/ice/basalt instead of stretched grass.
  * **Half-res persistent decal texture** (`1200×700` RGBA `CanvasTexture`, throttled to `~10 Hz` upload only when `sim.decalQueue.length > 0`) draping blood, corpses, craters, scorch, frost, and arrows smoothly across hillsides.
- [ ] Add recessed animated **water / lava / plasma** plane at `y = WATER_Y` with shoreline foam/edge darkening; keep frozen rivers (`TERRAIN.ICE`) solid and specular.
- [ ] Build keyed extruded **3D bridges** (anchored to bank endpoint heights with side parapets), stepping-stone **shallow fords**, and **3D biome-themed barricades** with soft terrain-conforming emerald cover strips.
- [ ] Add directional top-left sunlight + cool hemisphere fill + biome `ambientTint` + clean dark **diorama skirt/slab** around `[0..2400, 0..1400]`.
- [ ] **Done when:** All 18 biomes render unmistakable 3D hills, cliffs, roads, rivers, bridges, fords, barricades, and tabletop edges at 60+ fps.

### Phase 3 — 3D Tactical Camera & Exact Picking / Raycasting
- [ ] Update `Camera` in `js/engine/director.js` to drive `THREE.PerspectiveCamera` with fixed `~46°` pitch, smooth pan/zoom/cinematic follow/screen shake, and perspective-trapezoid edge clamping.
- [ ] Implement `renderer.screenToWorld(sx, sy)` (fast terrain-height raycast) for setup squad dragging, ground panning, and cursor/pinch-anchored zoom.
- [ ] Implement **screen-space-first `pickUnitAt(sx, sy, sim)`** comparing pointer `(sx, sy)` against each living unit's projected 2D sprite box (resolving overlaps by closest camera depth) so clicking units on steep ridges never misses.
- [ ] Verify `cam.fitWorld(viewW, viewH)` on both desktop (`1280×720+`) and mobile portrait (`390×844`), plus minimap click-to-pan.
- [ ] **Done when:** Selecting elevated units, dragging setup squads, zooming into corners, and mobile pinch-zoom hit exact world coordinates with zero drift.

### Phase 4 — Per-Battle Pixel-Art Atlas & Unlit Anti-Shimmer Billboards
- [ ] Implement `buildBattleAtlas(unitIds)` in `js/render/sprites.js`:
  * Pack active match units + linked `altForms` + procedural fallback units (including `applyPose2Fx` padded attack frames) into a power-of-two atlas (`1024×1024`, expanding to `2048×2048` only if needed) with **2 px extruded edge padding**.
  * Index UVs dynamically by `(unitId, poseIndex)` and support mid-battle atlas expansion (summons/Gauntlet waves) and async PNG tile patching.
- [ ] Render all living units in a **single batched `THREE.InstancedMesh`** (sized up to `M.const.MAX_UNITS`) with a custom unlit `THREE.ShaderMaterial` (`toneMapped: false`):
  * Bottom-anchored billboard quads pinned to `(u.x, groundY + flyY + bob, u.y)` with foreshortening compensation and a small view-space Z push to stop hillside clipping.
  * Negative-U horizontal flip for `u.facing < 0`.
  * `THREE.LinearFilter` (`generateMipmaps = false`) + **`fwidth()` texel-snapped AA** + `alphaTest: 0.5`.
  * Per-instance attributes for hit-flash, transform-flash, `u.bloodLevel`/`u.stainColor` flecks, subtle biome ambient tint, and manual distance-falloff lighting from the pooled spell-light uniform array.
- [ ] Render terrain-slope-aligned elliptical **contact shadows** via a second `InstancedMesh` slightly offset above ground.
- [ ] Render terrain-conforming **legendary/unique crest rings**, **selected unit halo**, **casting rune circles**, and **status markers**.
- [ ] **Milestone Checkpoint:** Run a live battle featuring both PNG units and procedural fallbacks (**Xenomorphs + Superman vs. Hoplites/Dragons**) to tune `ELEV_SCALE`, camera pitch, billboard proportions, and outline crispness before building props/spells.

### Phase 5 — Data-Driven 3D Props & Zero-Cost Static Shadows
- [ ] Build a reusable low-poly 3D mesh factory keyed by semantic prop archetype (`tree_broadleaf`, `tree_pine`, `tree_cherry`, `pillar`, `obelisk`, `torii`, `pylon`, `ruin_arch`, `crypt`, `crystal_spire`, etc.) and batched via `InstancedMesh` per geometry type so prop draw calls stay under `~4–6` per biome.
- [ ] Ground every prop at `getSmoothElevationAt(p.x, p.y)` and keep props strictly outside army spawn bands (preserving commit `bd39d26`).
- [ ] Add **zero-per-frame-cost static shadows** for props and barricades: either bake soft directional shadow footprints directly onto the terrain albedo canvas once at battle build time, or render a single one-shot `PCFShadowMap` pass (`renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true` on terrain rebuild).
- [ ] Add gentle canopy fade/transparency if a selected or hovered unit sits directly behind a tall tree.
- [ ] **Done when:** Units cleanly walk behind hills, barricades, pillars, and trees with crisp static shadows at 0 ms/frame shadow overhead.

### Phase 6 — 3D Projectiles, Beams, Meteors & Pooled Spell Lighting
- [ ] Render **projectiles** in 3D `(x, terrainY + arcHeight, y)` oriented along velocity vectors with ribbon/sprite trails.
- [ ] Render **meteors** descending diagonally with growing terrain-hugging impact shadows.
- [ ] Render **beams & lightning chains** as additive 3D ribbons/tubes between caster and target chest heights.
- [ ] Render **shockwaves, zones & light pools** as terrain-conformed meshes sampling `getSmoothElevationAt` at ring vertices so AoE visuals hug hills cleanly.
- [ ] Render **particles** (blood, dust, smoke, embers, bone chips, sparks) via batched `InstancedMesh` / `THREE.Points` bouncing off `getSmoothElevationAt`.
- [ ] Maintain a **6-slot spell-light pool** feeding both Three.js terrain/prop `PointLight`s and the billboard shader's `uSpellLights[6]` uniform array so spells illuminate hillsides and nearby sprites together.
- [ ] **Done when:** All 31 active spells and projectile families match simulation timings and visually illuminate 3D terrain without blowing out readability.

### Phase 7 — Crisp 2D Overlay HUD Canvas (`#battle-hud-canvas`)
- [ ] Project 3D unit/squad anchors (`vec.project(camera)`) to 2D canvas coordinates and render with existing crisp pixel styling:
  * Squad banners anchored to live `sq.bearerId` (preserving commit `5d68928`).
  * Legendary/Unique/Hero/Selected mini HP bars, golden crowns, Unique crests, and `★` / `★★` veteran badges.
  * Floating combat callouts (`CHARGE!`, `COVER!`, `HIGH!`, `BLOCK!`, crits).
  * Pre-battle deployment zone boundaries and draggable squad labels projected across terrain elevation.
  * Screen-space ambient weather (`snow`, `sand`, `embers`, `petals`, `blood_mist`, `neon_rain`, `void_motes`, `chronal_sparks`, etc.) — zero cloud shadows.
  * Minimap (reusing existing `_drawMinimap` layout and click-to-pan bounds).
- [ ] **Done when:** Every label, badge, crown, banner, and deployment line aligns accurately at all zoom levels and DPRs with zero blurry WebGL text.

### Phase 8 — Memory Hygiene, Verification & Merge to `main`
- [ ] Cap `renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2))`.
- [ ] Implement full GPU resource disposal (`clearBattleScene()` disposing old terrain geometry, dynamic textures, per-battle atlas, and prop instanced meshes) so long Gauntlet runs never leak VRAM.
- [ ] Verify `webglcontextlost` / `webglcontextrestored` recovery (rebuild atlas/terrain or cleanly degrade to 2D fallback).
- [ ] Visually audit **all 18 biomes** plus **Duel Arena**, **Gauntlet Run** (multi-wave atlas rebuilds), and **Custom Battle** on desktop (`1280×1040`) and mobile portrait (`390×844`).
- [ ] Run `verify_terrain.mjs` + `node --check` across all modified/added JS files.
- [ ] Merge branch to `main`, push to GitHub Pages (`https://gflorez97.github.io/StratRealm/`), verify `?v=` cache busts and `?renderer=2d` fallback, and update `README.md`.

---

## 5. Modern Three.js (r188) Coding Guardrails

Any developer or AI coding agent working on `renderer3d.js` must follow these rules so zero obsolete Three.js patterns enter the codebase:

* **ESM + Import Map only:** Import from `'three'` via `<script type="importmap">` backed by vendored `three.module.js` + `three.core.js`. Never reference removed `three.min.js` or `three.module.min.js`.
* **No `THREE.Clock` (deprecated r183):** Drive animations using the `dt` passed from `main.js` (or `THREE.Timer` for purely visual shader elapsed time).
* **No `THREE.PCFSoftShadowMap` (removed r186):** If shadow maps are used at all (e.g. one-shot static prop bake), use `THREE.PCFShadowMap`.
* **Color Space API:** Always use `texture.colorSpace = THREE.SRGBColorSpace` and `renderer.outputColorSpace = THREE.SRGBColorSpace` (never removed `sRGBEncoding` / `outputEncoding`).
* **Unlit Sprite Isolation:** Set `toneMapped: false` on the pixel-art unit billboard `ShaderMaterial` so scene tone mapping never dulls faction colors.
* **Strict Disposal:** Every battle/biome transition must call `.dispose()` on replaced `BufferGeometry`, `Material`, and `Texture` instances.

---

## 6. Risks & Mitigations

| Risk | Severity | Mitigation |
|---|---|---|
| **Pixel-art shimmer or edge bleeding under perspective** | High | `THREE.LinearFilter` + `fwidth()` texel-snapped AA shader, `generateMipmaps = false`, 2 px extruded atlas tile padding, `alphaTest: 0.5`. |
| **Sprites looking squashed or clipping into hills** | Medium | Compensate vertical foreshortening for the `~46°` pitch, apply a small view-space Z bias toward the camera in the vertex shader, and fade tall tree canopies over selected/hovered units. |
| **VRAM bloat as roster grows to 30+ realms** | Medium | Per-battle dynamic atlas (`1024×1024` typical) packing only active match units + alt forms, with clean `.dispose()` between battles. |
| **Decal upload stutter in Mythic battles / mobile** | Medium | Half-res `1200×700` decal `CanvasTexture` (~3.3 MB vs 13.4 MB), throttled to `~10 Hz` only when `decalQueue` is non-empty (upgradeable to dirty-rect `texSubImage2D` if needed). |
| **`file://` blocked by browser ESM & WebGL CORS** | Medium | Keep `play.bat` as local launcher and auto-fallback cleanly to 2D `BattleRenderer` when `location.protocol === 'file:'`. |
| **Click-picking misses units on slopes** | Medium | Screen-space 2D bounding-box picking first (`pickUnitAt`), falling back to terrain raycast only for ground dragging/zooming. |
| **Sawtoothed riverbanks or floating bridges** | Low | Smooth `getSmoothElevationAt` across 30–40 world units along riverbanks and export exact bank endpoint elevations for every bridge span. |

---

## 7. Performance Budget & Scalability

* **Terrain mesh:** `120 × 70` grid = **16,800 triangles** (`1` draw call).
* **Decal overlay:** `1` half-res `1200×700` `CanvasTexture` updated at max `~10 Hz`.
* **Unit billboards:** **1 draw call** via `InstancedMesh` (scales effortlessly past `1,000+` units).
* **Contact shadows:** **1 draw call** via `InstancedMesh`.
* **Props, bridges & barricades:** `~3–6` instanced/batched draw calls per biome; **0 ms/frame** static shadow cost (baked or one-shot).
* **Total scene:** **`~15–25` draw calls** even at Mythic scale (14,000 pts per side) — lighter on the CPU than hundreds of individual Canvas 2D draws per frame.

---

## 8. Locked Architecture Decisions

1. **Library:** Vendored **`three@0.188.0`** (`js/vendor/three/three.module.js` + `three.core.js`) loaded via native `<script type="importmap">` — zero-build, no CDN, no deprecated builds or APIs.
2. **Renderer Backend:** `WebGLRenderer` (WebGL 2) encapsulated inside `js/render/renderer3d.js`, with clean interface separation if `WebGPURenderer` + TSL is adopted later.
3. **Camera:** Fixed `~46°` tactical pitch (pan/zoom/shake/follow only; no orbit/tilt) so pixel-art sprites always read cleanly.
4. **Sprites:** Per-battle dynamic atlas + unlit `ShaderMaterial` (`toneMapped: false`) + `fwidth()` anti-shimmer texel AA — scales cleanly to unlimited future realms and animation frames.
5. **Props & Biomes:** Data-driven semantic prop archetypes and `theme3d` biome palettes with stylized low-poly 3D meshes and zero-per-frame-cost static shadows.
6. **2D Renderer Fallback:** Best-effort safe mode (`?renderer=2d` / `file://` / WebGL failure only). Never constrains 3D visual quality or simulation features.