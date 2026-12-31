# StratRealm — Next Steps & Roadmap

## Recently Completed
- **Custom Pixel Art Batch, Multi-Biome Balance Calibration & Replayability Suite**:
  - **14 New Custom Pixel-Art Sprites Packed** (`manifestKeys: 111 → 125`, `missingPose0: 26 → 12`, **Napoleonic 6/6 complete**): packed `nap_grenadier`, `nap_fusilier`, `nap_voltigeur`, `nap_dragoon`, `nap_battery`, `nap_marshal`, `alt_jade_drake`, `chi_emperor`, `chi_guandao`, `hel_phoenix`, `hel_swordmaster`, `cyb_merc`, `cyb_netrunner`, and `ax_panzerfaust` (clean magenta chroma-key, feet `anchorY` aligned `45/48` & `61/64`, zero hate symbols). Remaining **12** missing pose-0 sprites (`cyb_smartgun`, `cyb_trauma`, `ax_trooper`, `ax_mgteam`, `ax_officer`, `chi_ji`, `chi_chukonu`, `chi_lancer`, `chi_taoist`, `hel_spear`, `hel_archer`, `hel_silverhelm`) + pose `1,2` variants wait for the next image-gen quota window.
  - **Multi-Biome Flying vs Ground Balance (`15/22 → 19/22` in `33–67%` across 8 mixed biomes, 110 battles)**:
    - Added **organic aerial flight stamina** (`+3.2`/s when flying fast), **`×1.20` ranged anti-air bonus** vs airborne targets, and gentle stat/cost tuning (`drg_elder`, `drg_drake`, `eld_cultist`, `eld_eye`, `eld_gaunt`, `vam_noble`, `nap_fusilier`, `nap_voltigeur`, `grl_longbow`, `xen_drone`, `hop_hoplite`).
    - Former outliers landed squarely in band: `dragons 86% → 67%`, `eldritch 72% → 43%`, `vampires 68% → 63%`, `hoplites 24% → 55%`, `xenos 25% → 52%`, `napoleonic 31% → 51%`, `grail 32% → 44%`, `mechs 65% → 38%` (mild tail: `tercios 73%`, `angels 32%`, `dwarves 24%`).
  - **Tournament Cup Mode** (`js/engine/tournament.js`): automated **8- or 16-realm single-elimination bracket** with retro pixel-art tree, **Watch Match**, **Sim Match**, **Sim Current Round**, and `localStorage` **Crown History**.
  - **Deep Post-Battle Analytics** (`#victory-overlay`): added **Kills by Cause** stacked bar & chips (`melee`, `ranged`, `spell`, `charge`, `flank`, `dot`), **MVP Portrait Strip** with crisp unit sprite canvases, and **`dmg/g` efficiency**.
  - **Gauntlet Depth v2**: added **4 risk-reward Cursed Relics** (`Glass Cannon`, `Blood Oath`, `Reckless Haste`, `Void Pact`), telegraphed **Biome-Specific Boss Hazards** (`LAVA GEYSER!`, `BLIZZARD PULSE!`, `ARCANE SURGE!`, `TREMOR SQUALL!`), and a **`localStorage` Run History** strip.
  - **Custom Scenario JSON Export/Import** (`📤 JSON` / `📥 Load` in Setup topbar): portable validated JSON save/share for full custom battles including squads, seed, biome, lighting, and encounter modifier.
- **Engine & Movement / Flow-Field Pathfinding Overhaul** (`js/engine/simulation.js`):
  - **Zero-GC Global `48px` Terrain Flow-Field (`50×30 = 1,500` cells)**: pre-allocated typed arrays (`_navCost`, `_navDist0/1`, `_navDx0/1`, `_navDy0/1`, `_fordLoad`) using 36-pass alternating-direction Chamfer relaxation with bank-clearance penalties (`+0.85` on shoreline edge subcells) and road-corner protection; automatically marked dirty on barricade breach and bridge collapse (`_navDirty`, `_navVersion`).
  - **Load-Balanced Multi-Bridge Selection & Hysteresis**: `_pickBestFord()` balances distance, goal alignment, and live bridge congestion (`_fordLoad`) across 7 staggered crossing lanes with sticky commit locking so units stop flip-flopping on riverbanks, and invalidates immediately if a span collapses.
  - **Clean Formation / Retreat / Wall Escape Mechanics**: fixed non-routing tactical/survival retreat border-pinning (now withdraws to own rear flank instead of `y=-40`/`WORLD_H+40`), relaxed `hold` slot hysteresis (`16px → 28px`) to stop rank-2 thrashing, gated forward-slip around engaged friendly spines to advancing squads, throttled line-of-sight obstacle checks (`& 7` frame mask), recovered blocked border cells via adjacent flow sampling, and pooled `_peelSet` to cut target-search GC.
  - **Verified Benchmark Deltas (30s battles @ `1/30s`, `verify_pathfinding.mjs`)**:
    - Narrow bridge choke (`hop vs ter`): `9.5% → 2.9%` stuck (`122/1286 → 25/859`, kills `81 → 108`).
    - Collapsed North bridge reroute: `5.7% → 3.0%` stuck (`34/595 → 24/801`, crossed `0 → 38`).
    - Desert oasis obstacle (`nap vs und`): `3.1% → 1.3%` stuck (`63/2037 → 25/1934`, crossed `70 → 80`).
    - Forest & barricades (`grail vs liz`): `1.9% → 1.5%` stuck (`14/743 → 15/1002`, crossed `54 → 65`).
    - River 3-bridge (`hoplites vs sam`): `1.5% → 2.1%` stuck (`9/618 → 15/710`, crossed `0 → 1`).
    - `Mythic` river perf (`1,884` units): **`56.71 → 29.73 ms/tick`** (`1.9×` faster; standalone `steppe` `1,733` units: `22.85 ms/tick`).
- **Wave 2 — Spectacle, Audio & "Watchability"**:
  - **Cinematic Director v2** (`js/engine/director.js`): event-priority camera focus queue (`bridge_collapse` p4, `boss_phase2` p4, `transform` p3, `heavy_slam` p2) smoothly tracking dramatic beats and returning to hotspots.
  - **Faction-Distinct WebAudio SFX** (`js/audio/sound.js`): added `playVolley()` (musket volley crack), `playMgBurst()` (suppression chatter), `playDiveWhistle()` (`ax_stuka`), and `playGong()` (celestial Jade Dragon ascensions).
  - **Environmental Storytelling & Status Pips** (`simulation.js`, `renderer3d.js`): drifting gunsmoke banks over firing lines in `gunpowder` weather, shallow-ford crossing water ripples, and subtle unit status pips (`wet`, `bogged`, `fatigued`, `routing`) at zoomed views.
- **Wave 3 — Simulation Realism, Tactics & Fairness**:
  - **Barricade Line-of-Sight Occlusion**: flat-trajectory shots (`bolt_round`, `plasma_bolt`, `laser_orb`) collide with intact stone barricades and chip wall HP (`projsLeft=0, wallHp=226`), while arcing `arrow` / `firebomb` shots lob cleanly over cover (`projsLeft=1, wallHp=240`).
  - **Stamina / Fatigue System**: living organic units tire from sprinting, mud, shallow water, and uphill climbs (recovering when pacing/holding or marching on roads); constructs and undead remain tireless (`mantis=48.1, borg=100.0`). Shown as a live `Stamina` bar inside the Unit Inspector.
  - **Dynamic Mid-Battle Weather Shifts**: longer clashes evolve organically once per battle (e.g., `Clear → Rain`, `Calm Canopy → Snow`, `Blossom Gale → Gunsmoke`) with a HUD weather pill update and callout banner.
  - **Bridge Traffic Queuing & Shield-Wall Cohesion**: lane-staggered crossing offsets prevent crowding on narrow bridges, and braced pike/shield walls resist lateral knockback overlap more tightly.
  - **Smart Anti-Air & Counter-Artillery Targeting**: long-range / MG / smartgun shooters prioritize airborne flyers (`×0.76` score), while cavalry/flyers/flankers prioritize exposed cannons & ballistas (`×0.28`).
  - **Multi-Biome 110-Battle Sweep (across 8 mixed biomes: `steppe`, `jade_citadel`, `waterloo_ridge`, `iron_hedgerow`, `neo_district`, `deepwood`, `caldera`, `tundra`)**:
    - `15/22` in `33–67%` (`tercios 61%`, `undead 56%`, `samurai 56%`, `elves 55%`, `celestial 55%`, `angels 52%`, `cyberpunk 52%`, `marines 49%`, `highelves 49%`, `lizardmen 47%`, `dwarves 46%`, `jedi 42%`, `giants 39%`, `axis 38%`, `mechs 65%`).
    - Mixed river/wall/mud terrain predictably lifts flying/swooping realms (`dragons 86%`, `eldritch 72%`, `vampires 68%`) and pressures pure ground armies (`hoplites 24%`, `xenos 25%`, `napoleonic 31%`, `grail 32%`).
- **Wave 5 — UX, Replay, Accessibility & Profiling**:
  - **Seeded Replay Scrubber (`⏪ Replay`)**: `1s` keyframe snapshots (capped at `180` frames) with `#replay-scrubber-bar` slider; fixed `_idMap` lookup so scrubbing backward resurrects all slain units on the battlefield, minimap, and HUD (`00s · 1 vs 12`, `0 slain`).
  - **Camera Angle Presets (`F1–F3` + `∠` button)**: Tactical Top-Down (`F1 68°`), Classic Diorama (`F2 46°`), and Low Heroic Horizon (`F3 32°`).
  - **Accessibility & Copy Polish**: corrected Title spell count (`31 → 32` active spells matching `spells.js`), added **Okabe-Ito colorblind-safe Terrain Grid palette** (`◈ CB Grid`), and added a gentle one-time low-FPS mobile `Perf: On` toast.
  - **Epic-Scale Profiling**: `Mythic (14,000 pts)` headless benchmark ran `1,733` units at **`17.88–21.43 ms/tick`** (`817` particles, `2` replay frames in first `2s`).
- **Prior Verified Milestones (`4c7f256`, `f327e06`, `c3c4d2f`)**:
  - 5 new realms (`23` factions, `133` units, `23` biomes, `19` presets), directional ranged shields, flanking/rear melee bonuses, splash radial falloff, heavy-vehicle mud bogging, wetness/rain fire extinguishing, land-safe bridge evacuation, `T` Terrain Grid Overlay, Gauntlet Run Doctrines/Synergies/Daily Leaderboard, 8-wave VRAM soak (`0` leaks), and `file://` 2D Safe Mode fallback.

---

## 1. Remaining Custom Pixel Art (12 Units + Pose Variants)
- Generate pose `0` for the final **12** units (`cyb_smartgun`, `cyb_trauma`, `ax_trooper`, `ax_mgteam`, `ax_officer`, `chi_ji`, `chi_chukonu`, `chi_lancer`, `chi_taoist`, `hel_spear`, `hel_archer`, `hel_silverhelm`) once image-generation quota resets, plus attack/walk poses (`1`, `2`) for the **18** pose-0-only new-realm sprites.
- Audit feet `anchorY` alignment and scale consistency across all newly packed sprites after each batch.

## 2. Minor Multi-Biome Tail Polish
- Fine-tune the remaining 3 mild outliers from the 110-battle 8-biome sweep (`tercios 73%`, `angels 32%`, `dwarves 24%`) — e.g., slight `dwf_ironbeard` / `ang_sentinel` durability or cost trim and tiny `ter_*` nudge.

## 3. Optional Future Ideas
- **Future Fantasy / Sci-Fi Realms** (pure data-driven `theme3d` descriptors, keeping zero new realms until requested): see curated pitch concepts in conversation summary.
- **Custom Scenario Share Codes / Gallery**: host a curated community pack of JSON scenarios directly in the repo.
- **Replay Export / GIF Highlights**: optional WebM/canvas recorder button inside the Replay Scrubber dock.

## 4. Technical Horizon
- **Future backend option**: Re-evaluate migrating `js/render/renderer3d.js` internally from `WebGLRenderer` (WebGL 2) to `WebGPURenderer` + TSL once browser/mobile WebGPU support matures (keeping simulation, data, and UI untouched).
