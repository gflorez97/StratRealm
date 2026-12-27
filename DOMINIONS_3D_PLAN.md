# StratRealm — Dominions-Style 3D Battlefield Plan (Option 1)

This document scopes migrating StratRealm's battlefield renderer from flat 2D Canvas to a **Dominions 5/6-style WebGL 3D heightmap terrain with crisp 2D pixel-art billboard sprites**, while keeping the zero-build GitHub Pages deployment, all 103+ unit sprites, and the entire battle simulation engine intact.

---

## 1. Will It Work on GitHub Pages As Hosted Now?

**Yes — fully compatible with GitHub Pages as hosted today (`https://gflorez97.github.io/StratRealm/`).**

| Hosting Mode | Works with WebGL 3D? | Notes |
| --- | --- | --- |
| **GitHub Pages (HTTPS)** | **Yes** | Same-origin HTTPS serves static HTML/JS/PNG cleanly with **zero CORS taint** on WebGL `texImage2D` uploads. Zero build step, CI, or server changes required. |
| **Local server (`play.bat` → `http://localhost:8080`)** | **Yes** | `play.bat` already runs `py -m http.server 8080`, so local testing works identically to GitHub Pages. |
| **Direct `file://` double-click on `index.html`** | **No (WebGL restriction)** | Browsers treat `file://` images as cross-origin tainted and block WebGL texture uploads (`SecurityError`). **Mitigation:** keep `play.bat` as the local launcher and retain the existing 2D `BattleRenderer` as an automatic fallback whenever WebGL fails to initialize or is blocked (plus `?renderer=2d`). |

### Current Asset & Bandwidth Snapshot (Verified from Repo)
- **Sprite PNGs on disk** (excluding `assets/sprites/_raw/`): **301 PNGs**, **1.14 MB total** (easily packs into a single `2048×2048` or `2048×4096` WebGL atlas).
- **Manifest entries**: **100** entries in `assets/sprites/manifest.json` (`assets/sprites/manifest.js`), with the remaining 5 units (`xen_stalker`, `xen_ravager`, `xen_matriarch`, `xen_queen`, `tmp_superman`) falling back to procedural Canvas sprites.
- **No bundler required**: Vendoring a single UMD script (`js/vendor/three.min.js`, ~600 KB minified / ~150 KB gzipped over GitHub Pages) preserves StratRealm's zero-build `<script>` architecture and avoids external CDN failures.
- **Simulation untouched**: `js/engine/simulation.js` remains pure 2D `(x, y)` + `elevationGrid` + `airZ`, so headless Node tests (`verify_terrain.mjs`), AI, combat formulas, Gauntlet, Duel Arena, and saved armies continue working identically.

---

## 2. Target Architecture

Use a **two-canvas layered stack** so 3D terrain looks crisp and dimensional while text/UI badges remain razor-sharp pixel art:

```text
+-------------------------------------------------------------------+
| DOM HUD / Menus / Unit Inspector / Cards (existing html/css/ui.js)|
+-------------------------------------------------------------------+
| <canvas id="battle-hud-canvas"> (2D overlay, pointer-events:none) |
|   HP bars, crowns, vet stars, squad banners, floating text,       |
|   setup deployment bounds, screen-space weather, minimap          |
+-------------------------------------------------------------------+
| <canvas id="battle-canvas"> (WebGL 3D via Three.js)               |
|   Heightmap terrain mesh + decal CanvasTexture + rock/slope shade |
|   Recessed water/lava/plasma/ice plane + raised bridges & walls   |
|   3D trees/props + billboarded unit sprites + ground shadows      |
|   3D projectile arcs, beams, meteors, particles, spell lights     |
+-------------------------------------------------------------------+
```

### Coordinate Mapping
- Keep simulation coordinates unchanged: `x ∈ [0, 2400]`, `y ∈ [0, 1400]` (`M.const.WORLD_W`, `M.const.WORLD_H`).
- Map to Three.js world space:
  - `threeX = simX`
  - `threeY = getElevationHeight(simX, simY)` (e.g., `0` baseline open ground, `+110..+145` plateau summits, `-26..-38` recessed riverbed/oasis bed)
  - `threeZ = simY`
- Units with `airZ` or `flying` hover above terrain height: `threeY = max(terrainY, waterY) + flyHeight + bob`.
- **Camera**: Fixed tilted perspective (`FOV ~34–38°`, pitch `~44–50°` above horizontal, looking north toward `-Z`) — no orbit/tilt controls, chosen specifically so 2D pixel-art billboard sprites always face the viewer cleanly while vertical elevation, cliff sides, riverbanks, bridges, and barricades read unmistakably.

### Why Vendored Three.js Over Raw WebGL
- **Locked choice — Vendored Three.js (`js/vendor/three.min.js`)**: ~600 KB static file; handles context resize, raycasting, `InstancedMesh`, shadow maps, `CanvasTexture`, tone mapping, and lighting out of the box with low maintenance burden.
- (Raw WebGL1/2 was considered and ruled out due to ~500–800 lines of custom shaders/math maintenance.)

---

## 3. Files to Add / Modify

| File | Action | Purpose |
| --- | --- | --- |
| `js/vendor/three.min.js` | **Add** | Vendored UMD Three.js build (zero-build, GitHub Pages-safe). Pin exact version in header comment. |
| `js/render/renderer3d.js` | **Add** | New `BattleRenderer3D` implementing the same public surface as `BattleRenderer` (`resize`, `clearDecals`, `flushDecals`, `render`, `getMinimapRect`, `viewW`, `viewH`, plus `screenToWorld(sx, sy, sim)` raycast). |
| `js/render/terrain.js` | **Modify** | Export `props`, `riverPts`, `oasis`, and `patches` arrays plus continuous `sampleHeight(wx, wy)` (or export `terrain.elevationGrid` helper with bilinear interpolation). Stop relying solely on painted 2D ellipse contours for hill height readability. |
| `js/render/sprites.js` | **Modify** | Add `buildWebGLAtlas()` packing all ready unit PNGs + procedural fallbacks (including alt forms and pose 2 attack-FX frames) into a single `NEAREST`-filtered sprite atlas with UV lookup metadata `{ u0, v0, u1, v1, w, h, anchorY }`. Rebuild/patch slot when async PNG finishes loading. |
| `js/render/renderer.js` | **Keep (Best-Effort Fallback)** | Remains intact for `?renderer=2d`, `file://` direct open, and WebGL failure fallback. Must **never** constrain simulation capabilities or 3D visual features. |
| `js/engine/director.js` | **Modify** | Extend `Camera` with fixed `pitch`, `fov`, 3D frustum clamping, and `screenToWorld` hook delegating to renderer ground-plane/heightmap raycast when 3D is active. |
| `js/core/constants.js` | **Modify** | Add `RENDER_3D` config block (`ELEV_SCALE`, `WATER_Y`, `DEFAULT_PITCH_DEG`, `FOV`, `MESH_SEG_X`, `MESH_SEG_Y`). |
| `js/main.js` | **Modify** | Select `BattleRenderer3D` vs `BattleRenderer` (auto-fallback if WebGL unavailable, `file:`, or `?renderer=2d`), pass `#battle-hud-canvas`, route pointer picking/dragging through 3D raycast `screenToWorld`. |
| `index.html` | **Modify** | Add `<canvas id="battle-hud-canvas">`, load `js/vendor/three.min.js` and `js/render/renderer3d.js`, bump `?v=` cache-bust tags. |
| `css/style.css` | **Modify** | Position `#battle-hud-canvas` directly over `#battle-canvas` (`position: fixed; inset: 0; pointer-events: none; z-index: 1;`). |
| `js/ui/ui.js` | **Minor / Optional** | Optional graphics toggle (`3D / 2D Safe Mode`) and subtle fallback banner if WebGL is unavailable. |

---

## 4. Exact Task Checklist

### Phase 0 — Groundwork & Safety Net
- [ ] Download/vendor a pinned Three.js UMD release to `js/vendor/three.min.js` (verify no CDN dependency, works offline via `play.bat`).
- [ ] Add `<canvas id="battle-hud-canvas">` stacked above `#battle-canvas` in `index.html` and style it in `css/style.css` with `pointer-events: none`.
- [ ] Add `M.const.RENDER_3D` constants in `js/core/constants.js`.
- [ ] Add renderer selection & fallback logic in `js/main.js`:
  - Default to `BattleRenderer3D` when `location.protocol !== 'file:'`, WebGL context creation succeeds, and `?renderer=2d` is not set.
  - Catch WebGL creation errors and `webglcontextlost` gracefully; fall back cleanly to existing 2D `BattleRenderer`.
- [ ] **Done when:** App boots on `http://localhost:8080`, clears to a test scene in 3D, falls back cleanly with `?renderer=2d`, and produces zero console errors.

### Phase 1 — Export Rich Terrain Data from `terrain.js`
- [ ] Export `props`, `riverPts`, `oasis`, and tactical `patches` on the object returned by `M.terrain.buildTerrain(biomeId, seed)`.
- [ ] Add bilinear `getSmoothElevationAt(wx, wy)` sampling `elevationGrid` so the 3D terrain mesh has smooth ramps and terraces instead of stair-stepped `24px` blocks.
- [ ] Separate **base terrain albedo** painting (grass/sand/snow/road/mud/rubble/oasis banks) from **flat 2D hill ring overlays** — let 3D geometry & lighting express elevation natively (optionally keeping only faint subtle ridge contour lines where helpful for readability).
- [ ] Ensure riverbeds carve cleanly below water level (`elevation < 0`) and bridge spans export exact world bounds `{ x, y, halfW, halfH, deckY }` plus shallow ford coordinates.
- [ ] **Done when:** `buildTerrain` returns full geometry descriptors for all 18 biomes and passes existing `verify_terrain.mjs` with zero regressions.

### Phase 2 — 3D Heightmap Terrain, Water, Bridges & Barricades
- [ ] Build displaced terrain `PlaneGeometry(WORLD_W, WORLD_H, 120, 70)` (~16,800 triangles) inside `BattleRenderer3D`, rotated onto XZ plane and displaced along Y via `getSmoothElevationAt`.
- [ ] Apply a composite ground shader/material blending:
  - Baked biome ground albedo texture (`terrain.canvas` with `SRGBColorSpace`).
  - **Slope-based cliff/strata shading** in fragment shader (or vertex colors) so steep faces automatically show rock/earth/ice/basalt cliff tone instead of stretched grass.
  - Persistent decal layer (`decalCanvas` as a dirty-flagged alpha `CanvasTexture` layered seamlessly over the terrain mesh so blood, corpses, scorch marks, craters, frost, and arrows drape over hills!).
- [ ] Add recessed **water / lava / plasma** plane at `y = WATER_Y`:
  - Animated UV ripple / lava glow / plasma flow shader.
  - Subtle shoreline foam/edge darkening where `terrainY` approaches `WATER_Y`.
  - Keep `ice` frozen rivers solid & specular (matching `TERRAIN.ICE` gameplay).
- [ ] Build extruded **3D stone bridges / sci-fi decks** spanning river channels with side parapets and raised deck collision visuals, plus slightly submerged stepping-stone meshes at **shallow fords** (`TERRAIN.SHALLOW`).
- [ ] Build extruded **3D biome-themed barricades / cover walls** (wood stakes, sandbags, ice ramparts, steel bulkheads) sitting squarely on terrain height, with soft ground-conforming emerald cover strip cues painted on the decal/overlay layer (not floating flat discs).
- [ ] Add directional sunlight (consistent top-left lighting matching sprite art highlights) + cool hemisphere fill + biome `ambientTint` / subtle atmospheric distance tint (no heavy fog or rolling cloud shadows).
- [ ] Add a clean dark **diorama skirt/slab** around the outer `[0..2400, 0..1400]` edges so the battlefield looks like a crisp tabletop war map rather than a paper-thin floating sheet.
- [ ] **Done when:** All 18 biomes render unmistakable hills, cliffs, roads, mud/rubble patches, riverbanks, bridges, fords, and barricades at 60+ fps.

### Phase 3 — 3D Camera & Exact Ground Raycasting
- [ ] Update `Camera` in `js/engine/director.js` to drive a Three.js `PerspectiveCamera` with fixed tactical pitch (`~46°`), smooth pan/zoom/cinematic follow/screen shake, and proper world-edge clamping accounting for perspective trapezoid width.
- [ ] Replace flat `cam.screenToWorld(sx, sy, vw, vh)` calls in `js/main.js` with a fast ground-plane/terrain-mesh raycast (`renderer.screenToWorld(sx, sy)`):
  - Setup phase squad selection & drag-and-drop placement.
  - Battle phase unit picking (`pickUnitAt` — check projected screen positions of nearby units first for pinpoint click feel on elevated ridges!).
  - Wheel/pinch zoom anchored accurately on the raycasted ground point under the cursor/fingers.
- [ ] Ensure `cam.fitWorld(viewW, viewH)` frames the whole battlefield neatly on both desktop (`1280×720+`) and mobile portrait screens (`390×844`).
- [ ] Verify minimap click-to-pan continues working identically.
- [ ] **Done when:** Clicking elevated/low units, dragging squads in setup, zooming into a corner, and pinching on mobile all hit exact world targets with zero offset drift.

### Phase 4 — Crisp Pixel-Art Texture Atlas & Billboarded Units
- [ ] Add `buildWebGLAtlas()` in `js/render/sprites.js`:
  - Pack all 301 PNG frames (3 poses × 100 units) + 5 procedural fallbacks + transformed alt forms (`alt_vamp_bat`, `alt_vamp_horror`) into a power-of-two canvas atlas (with 1–2 px padding/extruded edges to prevent texture bleeding).
  - Set `minFilter = THREE.NearestFilter`, `magFilter = THREE.NearestFilter`, `generateMipmaps = false` for razor-sharp retro pixel art.
  - Mirror horizontally via negative U span when `u.facing < 0` (cuts atlas size in half!).
  - Handle async PNG load completion by re-uploading only the dirty tile via `gl.texSubImage2D` or flagging `atlasTex.needsUpdate = true`.
- [ ] Render all living units using a **single batched `THREE.InstancedMesh`** (or custom `BufferGeometry` up to `M.const.MAX_UNITS`) with bottom-anchored camera-facing vertical quads:
  - Custom vertex shader billboards horizontally toward the camera while keeping feet pinned cleanly to `(u.x, groundY + flyY + bob, u.y)` (tilted slightly to match camera pitch so sprites never look paper-thin or slice into hillsides).
  - Fragment shader uses `alphaTest: 0.5` (hard pixel cutoff, **zero transparency sorting glitches** across 500–2,000 units!), hit-flash tint, transform flash, and subtle per-unit blood/scorch fleck tint driven by `u.bloodLevel` & `u.stainColor`.
- [ ] Render grounded elliptical **contact shadows** via a separate `InstancedMesh` slightly offset above local terrain surface (using local terrain normal so shadows hug hill slopes cleanly without Z-fighting).
- [ ] Render **legendary/unique ground crest rings**, **selected unit halo**, **casting mage rune circles**, and **status markers** (burn/freeze/poison/root/stun) conforming cleanly to terrain height & unit position.
- [ ] **Done when:** Battles up to Mythic scale render crisp, un-blurred, properly depth-sorted units standing on hills, climbing slopes, flying over water, and hiding behind barricades/trees.

### Phase 5 — 3D Props, Trees & Persistent Terrain Decals
- [ ] Convert `decalCanvas` (`2400×1400`) updates in `flushDecals(sim)` to mark a Three.js `CanvasTexture` dirty (`needsUpdate = true`) only on frames when new decals arrive (`sim.decalQueue.length > 0`). Clear via `clearDecals()`.
- [ ] Render scenic props from `terrain.props` as **stylized low-poly 3D meshes** grounded at `getSmoothElevationAt(p.x, p.y)`:
  - Trees (`deep_forest`, `ice_pines`, `ruins_trees`): layered low-poly trunks + tiered foliage cones/icosahedrons with biome tints (soft canopy fade/transparency if a selected/hovered unit sits behind a tall tree).
  - Pillars / obelisks / crypts / torii / pylons / monoliths: textured low-poly extruded boxes/cylinders/arches/obelisks matching existing `drawProp()` biome palettes and casting crisp shadows onto lower ground.
  - Ensure props stay strictly clear of army spawn bands (preserve the `bd39d26` fix).
- [ ] **Done when:** Units visibly walk **behind** hills, barricades, pillars, and trees with accurate occlusion, and corpses/blood/craters wrap faithfully across sloped hillsides.

### Phase 6 — 3D Projectiles, Beams, Meteors & Dynamic Spell Lighting
- [ ] Render **projectiles** in true 3D `(x, terrainY + arcHeight, y)` oriented along velocity vector (arrows, bolts, spears, fireballs, plasma bolts, cannonballs, spells) with trail sprites.
- [ ] Render **meteors** falling diagonally from high sky onto target `(tx, targetGroundY, ty)` with growing terrain-hugging impact shadow.
- [ ] Render **beams & lightning chains** as additive 3D ribbons/tubes connecting caster `(x, y + chestH, z)` to target `(tx, ty + chestH, tz)`.
- [ ] Render **shockwaves, zones & light pools** as terrain-conformed decals/meshes (or sample height at ring vertices) so explosions never poke straight through hillsides.
- [ ] Render **particles** (blood droplets, smoke, dust, embers, bone chips, construct sparks) via batched `THREE.Points` / `InstancedMesh` bouncing off `getSmoothElevationAt`.
- [ ] Add a small pooled array of **dynamic `THREE.PointLight`s** (e.g., 4–6 lights) attached to active fireballs, meteors, solar beams, and arcane blasts so spells visibly illuminate nearby hills and cliffs!
- [ ] **Done when:** All 31 spells and projectile types match simulation timings and visually shine against 3D slopes without washing out readability.

### Phase 7 — Crisp 2D Overlay HUD Canvas (`#battle-hud-canvas`)
- [ ] Project 3D unit/squad anchors via `vector.project(camera)` → 2D screen pixels `(sx, sy)` and render on `#battle-hud-canvas` using existing crisp pixel styling:
  - Squad standard flags anchored to `sq.bearerId` (preserving the `5d68928` live-bearer fix!).
  - Legendary/Unique/Hero/Selected mini HP bars, golden crowns, Unique crests, and `★/★★` veteran badges.
  - Floating combat callouts (`CHARGE!`, `COVER!`, `HIGH!`, `BLOCK!`, crits).
  - Pre-battle deployment zone lines & draggable squad labels projected along terrain.
  - Screen-space ambient weather (`snow`, `sand`, `embers`, `petals`, `blood_mist`, `neon_rain`, `void_motes`, `chronal_sparks`, etc.) — zero cloud shadows.
  - Minimap (reuse existing `_drawMinimap` layout and click-to-pan bounds).
- [ ] **Done when:** Zero blurry WebGL font textures; every label, crown, badge, and banner lines up cleanly over its 3D unit at all zoom levels and DPRs.

### Phase 8 — Performance, Polish, Verification & Release
- [ ] Cap renderer pixel ratio sensibly (`Math.min(window.devicePixelRatio || 1, 2)` on desktop, `1.5` on mobile / low-end detection).
- [ ] Handle `webglcontextlost` / `webglcontextrestored` cleanly (rebuild textures/atlas or degrade to 2D fallback without crashing).
- [ ] Visually audit **all 18 biomes** (especially `steppe`, `caldera`, `tundra`, `desert`, `deepwood`, `astral`, `megacity`, `orbital`, `vampire_keep`, `cherry_citadel`).
- [ ] Verify **both desktop (`1280×1040`) and mobile portrait (`390×844`)** layouts, Unit Inspector picking on hillsides, Gauntlet, Duel Arena, and Custom Battle.
- [ ] Run `verify_terrain.mjs` + `node --check` on all edited/added JS files.
- [ ] Test live on **GitHub Pages** (`https://gflorez97.github.io/StratRealm/`) after pushing, verifying asset caching (`?v=` query bumps) and confirming `?renderer=2d` fallback still works.
- [ ] Update `README.md` with controls, 3D/2D fallback flag, and `play.bat` note (for offline local play).

---

## 5. Risks & Mitigations

| Risk | Severity | Mitigation |
| --- | --- | --- |
| **Pixel-art blur or edge bleeding in 3D** | High | Disable mipmaps, use `THREE.NearestFilter`, pad/extrude every atlas tile by 1–2 px, use `alphaTest: 0.5`. |
| **`file://` double-click blocked by WebGL CORS** | Medium | Keep `play.bat` local server and auto-fall back to existing 2D `BattleRenderer` when `location.protocol === 'file:'`. |
| **Sprites clipping into steep hills or trees** | Medium | Keep slope gradients smooth around play areas, push bottom-anchored billboard pivot slightly forward toward camera (`depthBias` / slight `polygonOffset`), add soft translucent fade if a tall tree blocks a hovered/selected unit. |
| **Click-picking misses units on slopes** | Medium | Pick units in projected **screen-space** first (comparing pointer `(sx, sy)` to each unit's projected 2D box) and fall back to terrain raycasting only for ground dragging/panning. |
| **Low-end mobile GPU slowdown** | Medium | Avoid expensive real-time PCF shadows on 200+ units by default (use fast instanced contact shadow blobs + baked hill shading); keep terrain mesh modest (`~16.8k` tris); pool `4–6` point lights; keep `?renderer=2d` fallback. |
| **Decal canvas upload stutter during huge battles** | Low | Throttle `decalTex.needsUpdate = true` (e.g., max 15–20 Hz while queue is busy) instead of uploading a `2400×1400` texture every frame; test `1200×700` half-res decal texture if mobile uploads hitch. |
| **Extra repo weight from Three.js** | Low | Single ~600 KB minified file (~150 KB gzipped), well below GitHub Pages limits (1 GB repo / 100 MB per file). |

---

## 6. Rough Complexity & Performance Budget

- **Terrain mesh**: `120 × 70` grid = **16,800 triangles** (1 draw call).
- **Decal overlay**: 1 dynamic `CanvasTexture` (`2400×1400`, or `1200×700` on mobile).
- **Unit billboards**: **1–2 draw calls** via `InstancedMesh` (scales effortlessly past 1,000+ units).
- **Contact shadows**: **1 draw call** via `InstancedMesh`.
- **Props & barricades**: ~1–4 instanced/batched draw calls per biome.
- **Total scene**: typically **~15–30 draw calls** even in large battles — lighter on the CPU than drawing hundreds of individual Canvas 2D sprites per frame.
- **Scope**: Meaningful visual engine project (roughly 8 phases, ~1,200–1,800 lines in `renderer3d.js` plus targeted hooks in `sprites.js`, `terrain.js`, `director.js`, and `main.js`). Best built incrementally behind `?renderer=3d` before switching default from 2D → 3D.

---

## 7. Locked Decisions

All pre-implementation decisions are confirmed (status: **approved for planning — implementation not started yet**):

1. **Library**: **Vendored Three.js** (`js/vendor/three.min.js`) — zero-build, no CDN dependency, works on GitHub Pages and `play.bat`.
2. **Camera**: **Fixed pitch** (pan/zoom/shake/follow only, no orbit or tilt controls) to keep 2D pixel-art billboard sprites reading cleanly from a consistent angle.
3. **Props & Barricades**: **Stylized low-poly 3D meshes** for trees, pillars, ruins, crypts, torii, obelisks, pylons, bridges, fords, and barricades (with biome palettes and grounded shadows).
4. **2D Renderer Fallback**: **Keep `BattleRenderer` (2D) as best-effort `?renderer=2d` / `file://` safe mode only.** All new terrain, lighting, and visual features target `BattleRenderer3D` first — 2D fallback parity must **never** hold back simulation capabilities or 3D visual quality.
