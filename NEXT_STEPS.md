# StratRealm — Next Steps & Roadmap

## Recently Completed
- **Terrain, Elevation, Cover & Weather Engine**: 24px elevation/cover grids, hill/ridge bonuses (`+10%` ranged / `+8%` melee downhill), ranged cover (`12–20%`), mud/road/shallow-ford/rubble/ice physics, 16 biome weather modifiers, zero blocked initial spawns across all 18 biomes, and zero submerged dry shoreline cells across all 18 biomes.
- **Dominions-Style 3D Battlefield (Three.js r188 ESM)**:
  - Vendored `three@0.188.0` via native `<script type="importmap">`, zero-build GitHub Pages & `play.bat` compatible, with `3D / 2D Safe Mode` toggles on Title, Setup, and Mobile tabs plus `#renderer-fallback-banner` on WebGL/`file://` fallback.
  - Heightmap terrain (`120×70`) with slope cliff strata, tabletop diorama slab with river-mouth caps, animated water/lava/plasma/ice surfaces, half-res decals draped over both terrain **and** bridge decks, low-poly 3D biome landmarks with baked static shadows, and tree canopy fade for selected units.
  - Full-span bank-height sampling for clip-free 3D bridges, shallow cobble fords, strict non-flying water/lava/obstacle blocking, throttled floating callouts (`COVER!`, `HIGH!`, `BLOCK!`, `CHARGE!`), and colorblind-friendly West/East shape pips (`●` / `◆`) on squad banners.
  - Reduced Spectacle / Performance Mode toggle (`localStorage`-persisted) capping DPR, particles, decals, weather motes, and projectile trails.
- **Complete Custom Pixel-Art Roster (`105/105` units + alt forms × 3 keyframes = `315` PNGs)**: Generated & packed complete 3-pose PNG sprite sets for `xen_stalker`, `xen_ravager`, `xen_matriarch`, `xen_queen`, and `tmp_superman`. Zero procedural fallbacks remain in the entire game!
- **Interactive Environments, Audio & Presentation**:
  - Destructible barricades (intact → cracked → passable `RUBBLE` + `12%` cover) and destructible bridges (only collapse if another crossing remains intact).
  - Encounter lighting modifiers (`Night`, `Blood Moon`, `Eclipse`) in Custom Setup, Gauntlet encounter choices, and live HUD badges.
  - Passive battlefield Magic Sites / Shrines (`Healing Well` & `Mana Nexus`) placed cleanly on dry banks away from rivers/bridges.
  - Biome/lighting-tuned procedural WebAudio ambience beds and faction-tuned victory fanfare flourishes.
- **Replay, Analytics & Accessibility (Pure Autobattler)**:
  - Pause + single-frame step (`1/60s`, `▸|` button / `.` key).
  - Shareable seeded battle URLs (`🔗` button during battle & Victory modal).
  - Victory modal horizontal damage share bar chart (`#vic-chart`) with top-3 role breakdown, plus accurate burn/poison/fire-death DoT damage and kill attribution.
  - `localStorage`-persisted Reduced Camera Shake/Motion and Larger HUD Text toggles, compact Title layout fitting above the fold at `1280×800`.
- **Lore-Faithful Cost & Balance Pass**: Calibrated Space Marines (`5% → 50%`, 1 Marine beats 4 Skeletons `3/5`), Starlight Order / Jedi (`50%`, priced for multi-Hoplite individual strength), Hoplites (`7% → 33%`), Samurai (`33% → 57%`), Dwarves, Tercios, Xenos (`0% → 23%`), Grail (`10% → 25%`), and Dragons (`drg_elder` buffed).

---

## 1. Immediate Polish & Balance Finishing Pass
- **Round-robin fine-tuning (equal-budget target ~40–60%)**:
  - Trim top outliers (`eldritch` `87%`, `dragons` `75%`, `vampires` `74%`) and nudge trailing armies (`xenos` `23%`, `grail` `25%`, `angels` `30%`, `hoplites` `33%`, `lizardmen` `34%`) using a larger 100+ battle seed sweep.
  - Check `xen_drone` (`8g`) vs `hop_hoplite` (`14g`) 1v1 realism (currently Drone wins `4/5` despite lower cost).
- **8-wave Gauntlet VRAM soak test & `file://` verification**:
  - Run a host-side Playwright/headless-Chromium script reading `app.renderer.renderer.info.memory` (`geometries`, `textures`) across Waves 1–8 to prove zero GPU leaks.
  - Verify direct `file://` double-click launch shows the 2D safe-mode banner cleanly and loads without console blockers.
- **Mobile landscape & narrow-screen HUD polish**:
  - Audit `#battle-controls` and `#victory-overlay` at `844×390` landscape and `360×640` compact portrait.

## 2. Battlefield Spectacle & Environmental Depth
- **Richer shrine & bridge destruction visuals**: Add flickering bridge-collapse smoke plumes, cracked plank decals, and shrine aura beam columns so contested objectives stand out in wide zooms.
- **Weather-paired lighting events**: Dynamic lightning flashes during `sparks`/`neon_rain` and drifting ash glow spikes during `Blood Moon` / `Eclipse`.
- **Distinct faction victory animations**: Celebratory horn/banner surge or leaping cheer animation on surviving squads during the victory slow-mo moment.
- **Post-battle timeline chart**: Expand the text `.battle-timeline` strip in `#victory-overlay` into a tiny crisp pixel-art sparkline showing alive-power curves over time (`0s → end`).

## 3. Content, Roster & Gauntlet Progression (Pure Autobattler)
- **Gauntlet depth**: Add more campaign branches beyond Vanguard/Swarm/Champion Host, multi-phase boss mechanics (alternating shields/weather shifts/shrine pulses), relic synergies, and reward skips.
- **New encounter modifiers**: *Narrow Bridge* (central span only), *Air Superiority* (bonus flyer speed), *Endless Reinforcements*, and *Fog of War* (tighter ranged visibility).
- **Daily seeded runs & custom URL armies**: Extend shareable URLs to encode exact drafted custom squad lists (not only faction default armies) plus a Daily Seeded Gauntlet challenge button.
- **Expand Unique heroes & new realms**: Add 2–3 new iconic realms/Unique champions using the data-driven `theme3d` biome descriptor (zero `renderer3d.js` changes needed).

## 4. Technical & Future Roadmap
- **Full seeded replay scrubber**: Optional lightweight keyframe snapshots (every `1s`) for scrubbing backward through finished battles without RAM bloat.
- **Terrain inspection overlay**: Optional dev/balance hotkey showing elevation levels, cover %, and impassable cells in 3D.
- **Future backend option**: Re-evaluate migrating `js/render/renderer3d.js` internally from `WebGLRenderer` (WebGL 2) to `WebGPURenderer` + TSL once browser/mobile WebGPU support matures (keeping simulation, data, and UI untouched).
