# StratRealm — Next Steps & Roadmap

## Recently Completed
- **Terrain & Simulation Realism + Fairness Pass**:
  - **Directional ranged shield block**: projectiles now check the frontal 140° shield arc (both on-arrival and swept-segment hits), so flanking/rear shots bypass shields instead of bouncing off a target's back (`frontDmg=0.0`, `rearDmg=72.0`).
  - **Flanking & rear melee bonuses**: side flanks deal `+12%` damage + morale shock (`FLANK!`), rear strikes deal `+22%` damage with `30%` armor bypass (`REAR!`, `38.7 → 44.9` vs heavy armor), both throttled cleanly in `_spawnFloatText()`.
  - **Splash projectile radial falloff**: replaced flat 100% edge blast damage with radial falloff (`100%` center → `52%` outer rim; verified `center=72.0`, `edge=39.2`, ratio `0.54`).
  - **Heavy-vehicle mud & ford bogging**: fixed the inverted `MUD` multiplier so heavy constructs (`mass >= 10`) bog down to `0.58×` speed in `MUD` and `0.68×` in `SHALLOW` (`mud=31.9`, `open=55.0`, `road=62.7`).
  - **Shallow-water wetness & weather fire extinguishing**: standing in `SHALLOW` water cuts incoming fire damage `-20%`, conducts lightning `+18%`, and decays burns `2.25×` faster; `neon_rain`, `snow`, and `steam` accelerate burn decay `1.35×` (`clear=3.00s`, `neon_rain=2.65s`).
  - **Land-safe bridge collapse evacuation**: `_damageStructuresAt()` evacuates units off ruined spans onto dry land via `_findOpenPos()` (`blocked=false`).
  - **Tactical Terrain Inspection Overlay (`T` key / `🗺 Grid` button)**: toggleable color-coded grid (`High Ground`, `Cover`, `Mud`, `Ford`, `Road`, `Impassable`) with bottom-left legend in both 3D WebGL and 2D Safe Mode; fixed slanted red riverbank cells beside bridges to sample flat water height.
- **Post-Realism 22-Realm Balance Verification (`110`-battle sweep + `30`-battle follow-up)**:
  - 110-battle sweep (`2,500` pts): `19/22` in `33–67%` (`giants 62%`, `celestial 61%`, `marines 60%`, `dragons 58%`, `elves 57%`, `samurai 57%`, `undead 56%`, `lizardmen 54%`, `mechs 53%`, `xenos 53%`, `eldritch 52%`, `cyberpunk 50%`, `grail 49%`, `highelves 47%`, `hoplites 45%`, `napoleonic 44%`, `angels 42%`, `jedi 42%`, `dwarves 35%`, `axis 33%`).
  - Targeted follow-up (`10` matches each vs `10` opponents) after nudging `ter_pikeman`/`ter_arquebus`/`ter_culverin`, `vam_noble`, and `ax_trooper`: **`tercios` `20% → 59%`**, **`vampires` `70% → 60%`**, **`axis` `33% → 48%`**.
  - Key duels: `drg_elder` vs 30 Hoplites `4/5 (37%)`, `hel_dragonmage` vs 30 Hoplites `2/5 (31%)`, `cyb_smashborg` vs 25 Hoplites `3/5 (31%)`, `ax_tiger` vs 25 Hoplites `5/5 (64%, down from 96%)`.
- **Prior Verified Milestones (`4c7f256`, `f327e06`)**:
  - 5 new realms (`napoleonic`, `cyberpunk`, `axis`, `celestial`, `highelves`), `23` factions, `133` units, `23` biomes, `19` presets, 6 packed centerpiece PNG sprites + custom procedural `nap_bearskin`/`ax_mg`/`ax_faust`/`scales_jade`/`scales_phoenix` sprites.
  - 5 Gauntlet Run Doctrines, 4 Relic Synergy Combos, Daily Challenge UTC `localStorage` leaderboard, 4 encounter modifiers, Boss Phase II, Reward Skip, `&sq=` URL sharing, SVG sparkline with exact end-of-battle `0`, 8-wave VRAM soak (`0` leaks), and `file://` 2D Safe Mode fallback.

---

## 1. Custom Pixel Art Completion (New Realms)
- Generate remaining 3-pose custom PNG sprite sheets for the **26** new units + **`alt_jade_drake`** + poses `1,2` of the 6 centerpiece sprites (`ax_tiger`, `ax_stuka`, `cyb_mantis`, `cyb_smashborg`, `alt_jade_dragon`, `hel_dragonmage`) once image-generation quota resets.

## 2. Optional Future Gameplay & Technical Roadmap
- **Full seeded replay scrubber**: Optional lightweight keyframe snapshots (every `1s`) for scrubbing backward through finished battles without RAM bloat.
- **Line-of-sight / barricade volley arc polish**: Visual indicator arcs showing when ranged squads are firing over friendly pike lines or taking cover penalties from barricades.
- **Dynamic fresh 110+ battle sweep**: Periodically re-run the full round-robin sweep covering the `tercios`/`vampires`/`axis` follow-up adjustments together with the rest of the roster.
- **Future backend option**: Re-evaluate migrating `js/render/renderer3d.js` internally from `WebGLRenderer` (WebGL 2) to `WebGPURenderer` + TSL once browser/mobile WebGPU support matures (keeping simulation, data, and UI untouched).
