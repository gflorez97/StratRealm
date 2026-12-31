# StratRealm — Next Steps & Roadmap

## Recently Completed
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

## 1. Custom Pixel Art Completion (New Realms)
- Generate remaining 3-pose custom PNG sprite sheets for the **26** new units + **`alt_jade_drake`** + poses `1,2` of the 6 centerpiece sprites (`ax_tiger`, `ax_stuka`, `cyb_mantis`, `cyb_smashborg`, `alt_jade_dragon`, `hel_dragonmage`) once image-generation quota resets.
- Audit feet `anchorY` alignment and scale consistency across all custom vs procedural sprites after packing.

## 2. Multi-Biome Balance Calibration
- Address the river/wall flying advantage observed in the 8-biome sweep (`dragons 86%`, `eldritch 72%`, `vampires 68%` vs `hoplites 24%`, `xenos 25%`, `napoleonic 31%`, `grail 32%`) — e.g., slightly higher stamina cost for sustained aerial flight or anti-air damage multiplier on braced pikes/muskets/MG teams, plus gentle `drg_drake`/`eld_gaunt` cost tuning if needed.

## 3. Game Modes, Replayability & Meta-Progression (Pure Autobattler)
- **Tournament Bracket Mode**: Automated 8- or 16-realm single-elimination cup you can watch round by round with a retro pixel-art bracket tree and champion crown history.
- **Deep Post-Battle Analytics (`#victory-overlay`)**: Add **unit efficiency (`dmg / gold`)**, **kills by cause** (melee, ranged, spell, charge, DoT, flank/rear), and a compact **MVP portrait strip**.
- **Gauntlet Depth v2**: Add **risk-reward Cursed Relics** (e.g., *Glass Cannon*: `+30% ATK / -20% HP`), **Biome-Specific Boss Hazards** (lava geysers, blizzard freeze pulses), and a **Gauntlet Run History** log in `localStorage`.
- **Custom Scenario JSON Export/Import**: Let players export/share curated battle scenarios (squad layouts, terrain seed, lighting, weather, encounter modifier) as portable JSON files.
- **Optional Future Realms** (via data-driven `theme3d` descriptors): *Imperial Legions*, *Norse Raiders & Valkyries*, *Desert Djinn/Sun Empire*, *Abyssal Atlanteans*, or *Sky-Corsairs*.

## 4. Technical Horizon
- **Future backend option**: Re-evaluate migrating `js/render/renderer3d.js` internally from `WebGLRenderer` (WebGL 2) to `WebGPURenderer` + TSL once browser/mobile WebGPU support matures (keeping simulation, data, and UI untouched).
