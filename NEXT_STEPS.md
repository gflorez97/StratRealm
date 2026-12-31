# StratRealm — Next Steps & Roadmap

## Recently Completed
- **Five New Iconic Realms (`23` total factions, `133` units, `23` battlefields, `19` presets)**:
  - **Grande Armée (`napoleonic`)**: Long-range muskets, Voltigeurs, Imperial Dragoons, Gribeauval Batteries, and Grand Marshal on `waterloo_ridge` (*Imperial Mud Ridge*, `Gunsmoke`).
  - **Night-Chrome Syndicate (`cyberpunk`)**: Augmented street mercs, Smart-Gun Solos, Mantis Assassins, Combat AV Gunships, Cyber Netrunners, and Chrome Juggernaut on `neo_district` (*Chrome Corporate Plaza*, `Neon Rain`).
  - **Iron Eagle Corps (`axis`)**: Field-grey riflemen, Heavy MG crews, AT Faust anti-armor squads, Iron Dive-Bombers, Artillery Spotters, and Heavy Panzer Tank on `iron_hedgerow` — tasteful brass-chevron & crimson tactical stripes only, zero hate symbols.
  - **Jade Dynasty (`celestial`)**: Jade Ji Halberdiers, Cho-Ko-Nu repeaters, Jade Steppe Lancers, Celestial Taoists, plus **Dragon-Blood Heroes** & **Dragon Sovereign** transforming mid-battle into flying `alt_jade_drake` and `alt_jade_dragon` Celestial Lung Dragons on `jade_citadel`.
  - **Aurelia High Elves (`highelves`)**: Aurelia Spearmen, Seaguard Archers, Tower Swordmasters, Silver Helm Riders, Sun-Crest Phoenixes, and **Star-Dragon Archmage** on `white_tower`.
  - Converted & packed 6 new centerpiece pixel-art sprites (`ax_tiger_0`, `ax_stuka_0`, `cyb_mantis_0`, `cyb_smashborg_0`, `alt_jade_dragon_0`, `hel_dragonmage_0`) into `assets/sprites/manifest.js` (lime `#00FF00` chroma-key for Cyberpunk sprites to preserve neon magenta accents; magenta `#FF00FF` for the others). Remaining new roster slots use faction-colored procedural bodies cleanly.
- **Battlefield Spectacle & Environmental Depth**:
  - Tall additive **shrine aura beam columns** on `Healing Well` & `Mana Nexus` so contested objectives stand out at wide zooms.
  - **Flickering smoke plumes** on cracked/breached barricades and collapsed bridges.
  - **Weather-paired lighting flashes/pulses** (lightning spikes during `sparks`/`neon_rain`; subtle swells under `Blood Moon` / `Eclipse`).
  - **Victory celebration hop animation** on winning survivors during the end-of-battle moment.
  - **Post-battle SVG alive-count sparkline** (`.timeline-sparkline svg`) inside `#victory-overlay` replacing the plain text timeline strip.
- **Gauntlet Depth & Shareable Custom URLs (Pure Autobattler)**:
  - **4 new encounter modifiers**: `narrow_bridge` (center crossing only), `air_superiority` (`+20%` flyer speed / `+15%` attack), `fog_of_war` (`-22%` ranged reach), and `endless_reinforcements` (`4` light East troops every `22s`, up to 3 waves).
  - **Multi-phase boss shift** (`<50% HP` once): weather shift to `blood_moon`, `+10%` heal, `+20%` shield surge, `+12%` attack, `+10%` speed, shockwave & banner.
  - **Reward Skip** (`⏭ Skip (+1 Reroll, +2)` units to smallest non-legendary squad) and **Daily Seeded Gauntlet** (UTC `YYYYMMDD` deterministic seed button).
  - **Custom-drafted shareable URLs**: `&sq=` compact encoded squad list round-trips exact armies cleanly.
- **Verified Polish, VRAM Soak, `file://` Fallback & Mobile HUD**:
  - **8-wave Gauntlet WebGL2 VRAM soak test** (headless Chrome + SwiftShader): zero leaks across Waves 1–8 up to 130 units (`void_rift` Wave 2 → Wave 8: `geom=32, tex=5, prog=15`; `desert` Wave 3 → Wave 6: `geom=33, tex=5, prog=16`).
  - **`file://` 2D Safe Mode fallback**: `#renderer-fallback-banner` displays cleanly (`is3D=false`, `229` units booted, `0` uncaught errors).
  - **Responsive HUD verified** at `1280×800`, `844×390` mobile landscape, and `360×640` compact portrait with `0` console errors and `0` failed requests.
- **22-Realm Equal-Budget Balance Pass (110-battle round-robin @ 2,500 pts + 20-battle midpoint confirmation)**:
  - Round 3 put **17/22** realms in `33–67%` (`marines 66%`, `highelves 61%`, `undead 58%`, `elves 55%`, `samurai 50%`, `lizardmen 50%`, `hoplites 49%`, `mechs 48%`, `axis 48%`, `giants 47%`, `tercios 46%`, `jedi 44%`, `cyberpunk 44%`, `angels 42%`, `dwarves 42%`, `celestial 41%`, `grail 34%`).
  - Midpoint follow-up (10 matches each vs 10 opponents) brought **`vampires`** `82% → 62%` and **`napoleonic`** `22% → 45%`.
  - Lore duels verified: `xen_drone` (`8g`) vs `hop_hoplite` (`13g`) `0/5`, `drg_elder` vs 30 Hoplites `4/5`, `hel_dragonmage` vs 30 Hoplites `3/5`, `cyb_smashborg` vs 25 Hoplites `4/5`.

---

## 1. Custom Pixel Art Completion (New Realms)
- Generate remaining 3-pose custom PNG sprite sheets for the **26** new units + **`alt_jade_drake`** + poses `1,2` of the 6 newly added centerpiece sprites (`ax_tiger`, `ax_stuka`, `cyb_mantis`, `cyb_smashborg`, `alt_jade_dragon`, `hel_dragonmage`) once image-generation quota resets.

## 2. Balance & Roster Refinement
- Run a fresh full 110+ battle sweep covering the `vampires` / `napoleonic` midpoint tweaks and nudge remaining light edge cases (`dragons 73%`, `eldritch 68%`, `xenos 30%`, and `ax_tiger` vs 25 Hoplites `5/5, avgRem 96%` — consider slightly lower anti-melee splash or higher cost if players report tanks dominating spear walls).
- Tighten `.realm-pick-grid` slightly inside `#gauntlet-setup-overlay` so `BEGIN GAUNTLET` sits above the fold at `1280×800` without scrolling.

## 3. Gauntlet & Campaign Depth (Pure Autobattler)
- Add **2–3 more campaign paths** (e.g., *Arcane Conclave*, *Ironclad Siege*) beyond Vanguard / Rapid Swarm / Champion Host.
- Expand **relic synergy combos** (tag-based bonus when holding matching pairs like Steel + Plate or Arcane + Conduit).
- Add **Daily Challenge local leaderboard** (`localStorage` best wave per UTC date) with shareable run result summary text.

## 4. Technical & Future Roadmap
- **Full seeded replay scrubber**: Optional lightweight keyframe snapshots (every `1s`) for scrubbing backward through finished battles without RAM bloat.
- **Terrain inspection overlay**: Optional dev/balance hotkey showing elevation levels, cover %, and impassable cells in 3D.
- **Future backend option**: Re-evaluate migrating `js/render/renderer3d.js` internally from `WebGLRenderer` (WebGL 2) to `WebGPURenderer` + TSL once browser/mobile WebGPU support matures (keeping simulation, data, and UI untouched).
