# StratRealm — Next Steps & Roadmap

## Recently Completed
- **Faction Visuals, VFX & Bugfixes (`4c7f256` + follow-up pass)**:
  - **Custom procedural sprites replacing mismatched placeholders**: dedicated `nap_bearskin` (tall black bearskin caps, scarlet plumes, white X crossbelts, bayonets), `ax_mg` (field-grey tripod Heavy MG soldiers — zero dwarf beards), `ax_faust` (field-grey AT Faust launcher soldiers), `scales_jade` (`alt_jade_drake` emerald-jade scales & golden belly), and `scales_phoenix` (`hel_phoenix` blazing orange-gold wings).
  - **Cannon audio & black-powder smoke puffs**: added `nap_battery`, `ax_tiger`, and `ax_stuka` to cannon fire SFX plus double black-powder muzzle smoke clouds for `nap_battery`, `ter_culverin`, and `ax_tiger`.
  - **Dragon transformation VFX fix**: `_setTransformed()` now honors `tf.color` and `tf.icon` so `chi_guandao` and `chi_emperor` ascend in emerald-jade `#4ff5b4` / `🐲` instead of crimson vampire red.
  - **Exact Victory sparkline end state**: `simulation.js` now appends the final `(time, alive0, alive1)` sample when `phase = 'ended'` so `.timeline-sparkline svg` ends at exact `0` survivors for the defeated side (verified `CELESTIAL 1`, `SURVIVORS OVER TIME (17S)`, `0 HOPLITES`).
- **Gauntlet Setup & Campaign Depth (Pure Autobattler)**:
  - **2 new Run Doctrines** (`5` total): **Arcane** (`+40% mana, +4% ATK, -6% HP`) and **Iron Siege** (`+6 armor, +12% ATK, -12% spd`) alongside Vanguard, Rapid Swarm, and Champions.
  - **4 Relic Synergy Combos**: *Forge Master* (`Steel + Plate`: `+10% HP`), *Arcane Barrier* (`Arcane + Aegis`: `+15% ATK`), *Blitz Tempo* (`Boots + Mercury`: `+12% ATK SPD`), and *Imperial Sovereign* (`Crown + Resolve`: `+15% HP · +12% ATK`) — applied in `getPlayerMods()` and surfaced in the HUD badge and Reward header.
  - **Daily Challenge UTC Leaderboard**: persists best wave & slain count per UTC date in `localStorage` (`stratrealm_daily_best_v1`), displayed inside `.gauntlet-daily-bar`, plus copyable run summary text on `#btn-vic-share`.
  - **Above-the-fold Gauntlet Setup**: tightened `.realm-pick-grid` to 4 columns (`23` realms) and `.gauntlet-path-grid` to 5 columns (preserving 3-column `.gauntlet-encounter-grid`) so `BEGIN GAUNTLET` fits cleanly above the fold at `1280×800` (`bottom y=692 <= 800`).
- **22-Realm Equal-Budget Balance Pass (`21/22` in `33–67%` band across 110 battles @ 2,500 pts)**:
  - `eldritch 68%`, `celestial 65%`, `dragons 63%`, `marines 61%`, `highelves 59%`, `undead 56%`, `lizardmen 55%`, `vampires 55%`, `mechs 52%`, `tercios 52%`, `elves 49%`, `samurai 49%`, `napoleonic 48%`, `dwarves 46%`, `jedi 45%`, `hoplites 44%`, `angels 44%`, `cyberpunk 44%`, `giants 40%`, `axis 36%`, `xenos 35%`, `grail 34%`.
  - Key duels: `drg_elder` vs 30 Hoplites `4/5 (37%)`, `hel_dragonmage` vs 30 Hoplites `3/5 (28%)`, `cyb_smashborg` vs 25 Hoplites `4/5 (45%)`, `ax_tiger` (`460g`) vs 25 Hoplites (`325g`) `5/5` (`avgRem` trimmed `96% → 74%`).
- **Prior Verified Milestones**:
  - 5 new realms (`napoleonic`, `cyberpunk`, `axis`, `celestial`, `highelves`), `23` factions, `133` units, `23` biomes, `19` presets, 6 packed centerpiece PNG sprites (`ax_tiger_0`, `ax_stuka_0`, `cyb_mantis_0`, `cyb_smashborg_0`, `alt_jade_dragon_0`, `hel_dragonmage_0`).
  - 8-wave Gauntlet WebGL2 VRAM soak test (`0` leaks across Waves 1–8 up to `130` units), `file://` 2D Safe Mode fallback (`0` errors), `&sq=` custom URL sharing, `844×390` mobile landscape & `360×640` portrait HUD verification.

---

## 1. Custom Pixel Art Completion (New Realms)
- Generate remaining 3-pose custom PNG sprite sheets for the **26** new units + **`alt_jade_drake`** + poses `1,2` of the 6 centerpiece sprites (`ax_tiger`, `ax_stuka`, `cyb_mantis`, `cyb_smashborg`, `alt_jade_dragon`, `hel_dragonmage`) once image-generation quota resets.

## 2. Minor Balance & Polish Follow-Ups
- Keep an eye on `eldritch` (`68%`, `1%` above band) and `xen_drone` (`8g`) vs `hop_hoplite` (`13g`) (`2/5` — light trim if swarms feel too strong early in Gauntlet).
- Consider slightly reducing `axis` cost penalty or lifting `ax_trooper` HP slightly (`axis 36%`) if `ax_tiger` feels pricey in equal-budget matches.

## 3. Technical & Future Roadmap
- **Full seeded replay scrubber**: Optional lightweight keyframe snapshots (every `1s`) for scrubbing backward through finished battles without RAM bloat.
- **Terrain inspection overlay**: Optional dev/balance hotkey showing elevation levels, cover %, and impassable cells in 3D.
- **Future backend option**: Re-evaluate migrating `js/render/renderer3d.js` internally from `WebGLRenderer` (WebGL 2) to `WebGPURenderer` + TSL once browser/mobile WebGPU support matures (keeping simulation, data, and UI untouched).
