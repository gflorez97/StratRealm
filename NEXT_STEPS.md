# StratRealm — Next Steps & Roadmap

## Recently Completed
- **Terrain, Elevation, Cover & Weather Engine**: 24px elevation/cover grids, hill/ridge combat bonuses (`+10%` ranged / `+8%` melee downhill, high-ground ranged reach), ranged cover mitigation (`12–20%`), mud/road/shallow-ford/rubble/ice physics, 16 biome weather modifiers with HUD badges & live Unit Inspector terrain pills, and zero blocked initial spawns across all 18 biomes.
- **Dominions-Style 3D Battlefield (Three.js r188 ESM)**:
  - Vendored `three@0.188.0` (`three.module.js` + `three.core.js`) via native `<script type="importmap">` — zero-build, GitHub Pages & `play.bat` compatible, with `?renderer=2d` / `file://` safe-mode fallback.
  - Smooth heightmap terrain (`120×70`), slope-based cliff strata shading, tabletop diorama slab with river-mouth cross-section caps, animated water/lava/plasma/ice surfaces with shoreline foam, biome sky horizon gradients, sculpted sun + rim lighting, and half-res terrain-draped decals.
  - Paved stone/basalt/steel 3D bridges with flush wedge approach ramps and piers, exposed cobble shallow fords, `getWalkHeightAt` deck alignment, and strict non-flying water/lava/obstacle blocking (including knockback, summons, setup drag, and routing units).
  - Distinct low-poly 3D biome landmarks (sakura cherry trees, Torii gates, Grail pavilions, neon Megacity towers, Gothic vampire crypts, stepped Sun Temples, brass foundry smokestacks, Tercio ramparts, void monoliths, chronal machines) with baked static shadows, dashed cover rings, and tree canopy fade for selected units.
  - Per-battle dynamic sprite atlas (`buildBattleAtlas` + `preloadExternalManifest` + live `onExternalLoaded` card portrait refresh), unlit `fwidth()` anti-shimmer pixel-art billboards, tiered giant/titan scaling, widened formations, terrain-conforming AoE rings/shockwaves, thick additive 3D beams/chains, meteor & projectile trails, 6-slot pooled spell lights, and crisp `#battle-hud-canvas` overlay (HP bars, crowns, live-bearer squad banners, `▲ HIGH` markers, selection beacon, weather, minimap).

---

## 1. Immediate 3D Polish & Hardening (Next Sprint)
- **Throttle clustered combat callouts**: Cap/stagger simultaneous `HIGH!`, `COVER!`, and `BLOCK!` floating texts per area so intense bridge clashes stay crisp and readable.
- **Missing unit PNG sprites (5 units / 15 PNGs)**: Generate Nano Banana sprite sets for `xen_stalker`, `xen_ravager`, `xen_matriarch`, `xen_queen`, and `tmp_superman` so 100% of the roster uses custom PNG art.
- **End-to-end soak & fallback verification**:
  - Run an 8+ wave Gauntlet Run verifying `clearBattleScene()` and dynamic atlas rebuilds keep GPU geometry/texture counts flat (zero VRAM leaks).
  - Test direct `file://` double-click fallback into 2D safe mode and surface a subtle banner when WebGL auto-falls back.
  - Surface the `3D / 2D Safe Mode` toggle on the Title screen and mobile drawer menu (currently in `#setup-topbar`).
- **Remaining minor terrain/visual polish**:
  - Smooth the remaining 2 bilinear shoreline edge cells beside `-36` riverbeds (`cherry_citadel`, `orbital`).
  - Render persistent scorch/blood decals on top of bridge decks (not only the riverbed underneath).
  - Add an optional **Reduced Spectacle / Performance Mode** (adaptive particle/decal/trail limits for low-end mobile GPUs and Mythic `14,000+` pt battles).
  - Clean up unused `cloudTint` fields in `js/data/biomes.js` and audit `DOMINIONS_3D_PLAN.md` checklist status.

## 2. Battlefield Spectacle & Interactive Environments
- **Destructible bridges, barricades & props**: Leverage the keyed `bridgeMeshes` and `barricadeMeshes` Maps in `js/render/renderer3d.js` to add cracked states, artillery collapses, and rerouting around ruined spans.
- **Encounter lighting modifiers**: Wire `renderer3d.setLightingOverride('night' | 'blood_moon' | 'eclipse')` into Gauntlet encounters and Custom Battle selectors (plus matching moonlight/torch ambience and weather variants).
- **Objectives & magic sites**: Use `renderer3d.addGroundMarker(...)` for capturable shrines, healing wells, mana nexuses, and commander-ability target reticles.
- **Presentation polish**: Add distinct biome ambient audio beds, faction victory animations/fanfare, and richer pre-battle matchup title cards.

## 3. Strategic & Tactical Depth
- **Live battle commands**: Add direct squad focus-fire, retreat, hold-ridge, and rally shortcuts.
- **Formation-specific passive bonuses**: Give Phalanx anti-charge brace, Wedge charge impact bonus, Skirmish extra ranged cover, and Line improved morale retention.
- **Commander abilities**: Limited-charge active orders per army (warhorn rally, volley fire, arcane surge, artillery strike).
- **Colorblind & clarity options**: Add distinct faction shape/emblem patterns on squad flags and HP bars (especially helpful in mirror or red-vs-red matchups like Hoplites vs Dragons).

## 4. Content, Roster & Gauntlet Progression
- **Gauntlet depth**: Add more campaign branches beyond Vanguard/Swarm/Champion Host, multi-phase boss mechanics (heal shrines, weather shifts, alternating shields/immunities), relic synergies, reward skips/rerolls, and objective chains.
- **Encounter modifiers**: Add *Night Battle*, *Blood Moon*, *Narrow Bridge*, *Air Superiority*, and *Endless Reinforcements* modifiers.
- **Roster & doctrines**: Expand Unique heroes with distinct abilities and add faction doctrines without blanket realm-wide stat multipliers.
- **Daily seeded runs & sharing**: Add daily seeded Gauntlet challenges, shareable battle URL seeds/setups, and unlockable cosmetic banners/decals.

## 5. Replay, Review, Accessibility & Future Tech
- **Seeded battle replays**: Expand battle timelines into replayable snapshots with a timeline scrubber, decisive-moment jump markers, and per-side damage breakdown charts.
- **Frame-step & debug controls**: Add single-tick (`1/60s`) pause-step controls and optional terrain/cover/elevation overlay toggle for balancing and inspection.
- **Accessibility**: Add reduced camera shake/motion toggle, larger HUD text scaling, and mobile landscape layout polish.
- **Future backend option**: Re-evaluate migrating `js/render/renderer3d.js` internally from `WebGLRenderer` (WebGL 2) to `WebGPURenderer` + TSL once mobile/desktop WebGPU support and shader tooling mature (gameplay, data, and UI remain decoupled).
