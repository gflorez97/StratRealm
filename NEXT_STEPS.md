# StratRealm — Next Steps & Roadmap

## Recently Completed
- **Matchup Intel & 12× Sim Lab + `26/26` `standard` (`5,000 pt`) Band Verification**:
  - **Custom PNG Art Status**: Re-probed `image-generator` at `18:22Z`; HTTP 429 cooldown dropped to **`35m`** (resets ~`18:57Z` / `19:57 CET`). Remaining **28** pose-0 PNGs stay queued for right after the reset.
  - **Pre-Battle Matchup Intel & 12× Monte Carlo Balance Lab** (`📊 Intel` in Custom Setup: `index.html`, `css/style.css`, `js/ui/ui.js`):
    - Side-by-side mirrored Army Profile bars (`EHP MASS`, `RANGED DPS`, `AVG SPEED`, `AIR UNITS`, `ANTI-LARGE`, `CASTERS`), smart terrain/counter warning chips (missing anti-air, mud/river heavy vehicles, rain vs fire, low anti-large, hyper-elite numerical gap), and an async **12-seed headless Monte Carlo simulator** (`80s` cap + power-edge scoring, Win % tug-of-war bar, `3×2` stat grid, Top Unit by kills).
  - **12-Opponent Deep `standard` (`5,000 pt`) Verification**:
    - Confirmed 5 of 6 prior edge realms were already inside `33–67%` (`clockwork 66%`, `eldritch 57%`, `napoleonic 66%`, `angels 37%`, `axis 36%`) and pinpointed **`giants` (`21%`, `2.5/12`)** as the sole real underperformer.
    - Buffed `gia_axeman`, `gia_hunter`, `gia_berserker`, `gia_wolfrider`, and `gia_jotun` (`js/data/units.js`), lifting **`giants` `21% → 43%` (`5.2/12`, `avgRem=18%`)** — **all `26/26` playable realms now sit cleanly inside `33–66%` at both `skirmish` and `standard` scales!**
- **Battle VFX Overhaul, Alt-Form Sprite Fixes & `standard` (`5,000 pt`) 26-Faction Balance**:
  - **Custom PNG Art Status**: Probed `image-generator` and hit an active HTTP 429 cooldown (`~3h38m` from `2027-01-01T15:18Z`); the remaining **28** pose-0 custom PNGs (`lyc_*` except packed `alt_werewolf_0`, `clk_*`, `sim_*`, `sai_*`, `alt_alpha_lycan`, `alt_super_saiyan`, `alt_great_ape`, `alt_golden_legend`) stay queued for the next quota reset.
  - **Fallback Sprite Bug Fixes (`js/render/sprites.js`)**:
    - Fixed `alt_great_ape` (was falling through to frost giant → now **52×50 brown-furred Great Ape** in blue/white Saiyan battle armor, `avgRGB=(87,66,53)`), `alt_alpha_lycan` & `alt_werewolf` (were falling through to vampire bat → now **48×44 Dread Fenrir Alpha** & **38×38 Bloodmoon Werewolf**), `alt_super_saiyan` & `alt_golden_legend` (were falling through to `jedi_master` → now golden-haired aura fighters), and `sim_kong` (was falling through to frost giant → now **52×50 charcoal Silverback Alpha Kong**, `avgRGB=(58,64,57)`).
  - **3D/Simulation Battle VFX Overhaul (`js/render/renderer3d.js`, `js/engine/simulation.js`)**:
    - Replaced flat square particles with a soft radial `CanvasTexture` (`size: 13.5`, `alphaTest: 0.08`).
    - Expanded `beamMesh` (`512 → 1024`) to render **thick glowing additive crescent melee slash arcs** (with razor `#ffffff` core), **vertical sky-flare pillars** on transforms/meteors/legendary deaths, and **dual-core energy projectile trails with brief muzzle cross-flares**.
    - Fixed `hitFlash` & `uSpellCol` additive bleaching in the unit sprite shader so swarmed giants/Oozaru keep rich fur & armor colors (`final_step_101.png`, zero console errors), switched `transformFlash` from crimson-pink to warm gold, tinted transform particle bursts per form color, added pulsing ground aura rings on transformed units, added a radial impact screen vignette, and enriched corpse blood droplets, crater soot rings, and gold/arcane scorch runes.
  - **`standard` (`5,000 pt`) Multi-Biome 26-Faction Balance (`15/26 → 20/26` in `33–67%`, all `26/26` in `29–70%`)**:
    - Calibrated combined-arms & Legendary costs/stats across `samurai` (`95% → 46%`), `mechs` (`73% → 44%`), `jedi` (`75% → 61%`), `eldritch` (`79% → 69%`), `angels` (`75% → 33%`), `xenos` (`69% → 50%`), `dwarves` (`65% → 50%`), `celestial` (`71% → 45%`), `grail` (`71% → 54%`), `hoplites` (`24% → 54%`), `undead` (`29% → 51%`), `simians` (`23% → 63%`), `clockwork` (`33% → 70%`), `napoleonic` (`9% → 29%`), keeping `saiyans` at **`56%`** (`4u/4,810g`) and `marines` at **`41%`**.
    - Re-verified post-buff solo duels: `1× sai_prince` (`4,000g`) beat `330` Hoplites (`6,391/8,340 HP`, `211` slain + routed) and `1× jed_grandmaster` (`480g`) beat `40` Hoplites (`1,491/1,776 HP`, `38` slain); `verify_realism.mjs` `7/7` passed.
- **Lore-Accurate 26-Faction Balance & Dramatic Cost Scaling (`26/26` in `33–65%` Band)**:
  - **Dramatic Power-vs-Cost Scaling (`js/data/units.js`, `js/data/presets.js`, `js/engine/gauntlet.js`)**:
    - Scaled gold costs aggressively to match lore instead of homogenizing unit stats — **Star-Ape Warriors (`saiyans`)** now cost `560–4,000g` per warrior (`3u/2,570g` at `skirmish`, `4u/4,810g` at `standard`, `6u/9,370g` at `epic`, `11u/14,240g` at `legendary` vs `157–893` Hoplites).
    - **Verified Solo Lore Duels (Steppe, `1` vs Many Hoplites)**: `1× sai_scout` (`560g`) defeated `40` Hoplites (`942/1,951 HP` left); `1× sai_elite` (`1,450g`) defeated `100` Hoplites (`1,457/3,565 HP`, Super Saiyan); `1× sai_prince` (`4,000g`) defeated **`330` Hoplites** (`6,499/8,340 HP`, Golden Legend, `216` slain + routed); `1× jed_grandmaster` (`450g`) defeated `38` Hoplites (`1,604/1,776 HP`).
    - Rewrote `buildDefaultArmy()` with overshoot trimming + descending best-fit greedy fill so tiny elite armies never blow past their target gold budget.
    - Added **Gauntlet cost safeguards** (`buildStarterWarband()` spawns `1×` cheapest warrior when `cost > 1.4 × 240g`; `_eligibleEnemyFactions()` defers ultra-expensive factions until Wave 5+).
  - **Post-Tune Multi-Biome Balance (8 mixed biomes, 104-battle sweep + targeted `dwarves` / `saiyans` re-checks)**:
    - Full sweep moved `18/26 → 22/26` strictly inside `33–67%` (`0` above `65%`): `marines 79%→55%`, `dragons 79%→41%`, `jedi 65%→57%`, `tercios 66%→53%`, `grail 26%→59%`, `celestial 30%→63%`, `highelves 30%→43%`, `lycan 25%→40%`, `undead 25%→33%`, `hoplites 33%`, `simians 33%`.
    - Follow-up midpoint pass brought `dwarves` `24% → 48%` (`skirmish`) and final cost-only Saiyan pass brought `saiyans` to **`60%` (`skirmish`, `3u/2,570g`)** and **`46%` (`standard`, `4u/4,810g`)** — **all `26/26` playable realms sit cleanly inside `33–65%`**.
    - Verified `7/7` combat realism checks, `27/27` roster & `7/7` mid-battle transforms (`0` errors), and live Three.js battle (`Star-Ape Warriors vs Hellenic Hoplites`, `0` console errors).
- **4 New Realms (`27` Factions, `157` Units, `27` Biomes, `23` Presets), 100% Original Sprite Coverage & Calibration**:
  - **Completed ALL 12/12 Remaining Original-Realm Pose-0 Sprites + `alt_werewolf_0`** (`348` disk PNGs = `348` manifest PNGs, `0` orphans, `0` broken refs): packed `cyb_smartgun`, `cyb_trauma`, `ax_trooper`, `ax_mgteam`, `ax_officer`, `chi_ji`, `chi_chukonu`, `chi_lancer`, `chi_taoist`, `hel_spear`, `hel_archer`, `hel_silverhelm`, and `alt_werewolf` (zero hate symbols verified on `ax_*`).
  - **Added 4 New Playable Realms** (`js/data/factions.js`, `js/data/biomes.js`, `js/data/units.js`, `js/data/presets.js`, `js/render/sprites.js`):
    - **Bloodmoon Pack (`lycan`)** — Wolves, Silverfang Stalkers, Dire Wolf Riders, transforming **Feral Werewolves (`alt_werewolf_0`)**, Moon-Howler Shamans, and **Alpha Lycan King (`alt_alpha_lycan`)** on `bloodmoon_wilds`.
    - **Brass Automatons (`clockwork`)** — Cogwork Halberdiers, Steam-Lock Riflemen, Saw-Gear Striders, Aether Gyro-Skiffs, Arc-Coil Engineers, and **Boiler Leviathan** on `clockwork_foundry`.
    - **Ironbark Troop (`simians`)** — Macaque Strikers, Sling Capuchins, Chimp Spear-Leapers, Alpha Mandrill Chargers, **Silverback Bruisers**, and **Ironbark Alpha Kong** on `jade_jungle`.
    - **Star-Ape Warriors (`saiyans`)** — Hyper-elite, very expensive small squads (`13` warriors at `skirmish` vs `152` Hoplites!) with mid-battle **Super Saiyan (`alt_super_saiyan`)**, **Great Ape (`alt_great_ape`)**, and **Golden Legend (`alt_golden_legend`)** transformations on `capsule_wastes`.
  - **Item 2 Tail & New-Realm Calibration (8-biome checks)**:
    - `dwarves`: `24% → 34%` · `tercios`: `73% → 63%` · `angels`: `32% → 61%`
    - `saiyans`: `48%` (`13` units) · `lycan`: `50%` · `simians`: `53%` · `clockwork`: `65%`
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

## 1. Custom Pixel Art — 4 New Realms & Animation Poses
- Generate pose `0` custom PNGs for the remaining **28** new-realm units & alt forms (`lyc_*` except packed `alt_werewolf_0`, `clk_*`, `sim_*`, `sai_*`, `alt_alpha_lycan`, `alt_super_saiyan`, `alt_great_ape`, `alt_golden_legend`) once image-gen quota resets, plus attack/walk poses (`1`, `2`) for the pose-0-only sprites.
- Note: **100% of the original 23 realms now have custom pose-0 PNGs (`348/348` clean manifest).**

## 2. Deep, Professional Pure-Autobattler Improvements (Roadmap Ideas)
- **Playable Replay Theater & Event Bookmarks**: Upgrade `#replay-scrubber-bar` (currently drag-only) with **`▶ Play / ⏸` auto-playback**, speed selector, and clickable timeline pips for **First Blood**, **First Transform**, **Bridge Collapse**, **Boss Phase II**, and **Legendary Falls** (plus optional WebM clip capture).
- **Spatial Stereo WebAudio & Battle-Intensity Music** (`js/audio/sound.js`): Pass world `x` into `StereoPannerNode` so gunfire, dragon roars, and saber clashes pan across left/right speakers; add a dynamic ambient intensity layer (calm war drums → brass clash → boss choir).
- **Army Battle Plans / Doctrines (Zero Manual Micro)**: Preset formation + order blueprints (*Phalanx Box*, *Refused Flank*, *Hammer & Anvil*, *Double Envelopment*, *Reserve Counter*) applied with one click in Custom Setup.
- **Persistent Dynasty Ladder & Rivalry Matrix**: Cross-session Elo leaderboard and head-to-head record matrix across all 26 realms persisted in `localStorage` from watched battles & Tournaments (plus **Auto-Run Full Cup** button inside `tournament.js`).
- **Counter Tags & Synergies on Unit Cards**: Crisp corner counter badges (`vs Air`, `vs Large`, `vs Armor`, `Transforms`), plus optional faction-wide passive banners (*Phalanx Wall*, *Pack Howl*, *Ki Ascension*).
- **Automated `10,000 pt` / `epic` Balance Sweep**: Now that `skirmish` and `standard` are both `26/26` in band, run a periodic `epic` (`9,000 pt`) check verifying multi-Legendary synergies (e.g., `sai_prince` + `sai_ozaru` + `sai_sage`).
- **Camera Hitstop & Micro-Follow**: Brief subtle impact pause (`25–45ms` visual only, never mutating simulation dt) on Legendary deaths, Solar Beams, and Oozaru/Dragon ascensions + optional smooth follow-cam on the selected unit's kills (`F` key).
- **Shareable Base64 Scenario Codes & Curated Pack**: Short copy-pasteable scenario URL hash / code alongside JSON Export/Import.

## 4. Technical Horizon
- **Future backend option**: Re-evaluate migrating `js/render/renderer3d.js` internally from `WebGLRenderer` (WebGL 2) to `WebGPURenderer` + TSL once browser/mobile WebGPU support matures (keeping simulation, data, and UI untouched).
