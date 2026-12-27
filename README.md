# StratRealm

A zero-build, browser-based autonomous **Fantasy × Historical × Sci-Fi × Cosmic Horror** battle simulator inspired by *Dominions*, featuring **handcrafted 3-pose pixel-art sprites**, **18 iconic realms (`103` units)**, **Unique champions limited to one copy per team**, **unit transformations (Vampires ↔ Bats / Dread Bat-Horror)**, **18 faction-themed battle environments** with **elevation terraces, tactical barricades, cover zones, causeway roads, shallow river fords, mud/rubble/ice physics & dynamic weather modifiers** (including *Neon Megacity*, *Temporal Nexus* & *Crimson Vampire Keep*), **regenerating energy shields**, **retro pixel-art unit cards**, **momentum-based charge physics**, and **equal gold-budget army balancing**.

## Game Modes

- **Gauntlet Run (Roguelike)**: Start with a tight warband (~6–16 units) and grow it battle by battle through escalating enemy waves (Boss Legendary waves from Wave 6+, Wave 8 milestone + Endless scaling). After every victory, **all units are fully reestablished at 100% max health** while keeping earned **Veterans (`★`) / Heroes (`★★`)**, and you pick **1-of-4 card rewards** (Realm/Mercenary Reinforcements, Relics, Drill variants, or cross-realm Bounty cards). Best wave is saved in `localStorage`.
- **Custom Battle**: Build equal-budget armies from scratch across 18 realms, browse **14 battle presets**, clear/draft single units, and **save/load custom army builds** to either side (automatically mirrored).
- **Duel Arena**: Pit champions head-to-head (`1v1`, `3v3`, `5v5`, `10v10`, or `1 vs 20`) in a tight zoomed open arena with quick iconic showdowns.
- **Battle Spectacle**: Live **Kill Feed**, **Legendary Slain banners** with brief slow-mo hit-stop & shake pulse, **Veteran/Hero promotions**, **persistent battlefield clutter** (broken spears, shields, torn banners), **biology-aware blood/acid/scorch wear**, **dynamic weather & mood escalation**, and distinct **weapon-family Web Audio cues**.

## Play Online

Play directly in your browser on **GitHub Pages**: [https://gflorez97.github.io/StratRealm/](https://gflorez97.github.io/StratRealm/)

## Play Locally

- **Windows one-click**: Double-click `play.bat` (starts a local server at `http://localhost:8080` using Python and opens your browser).
- **Or direct open**: Double-click `index.html` directly (works over both `file://` and `http://` with zero build step or Node.js required).
- **Manual server**:
  ```bash
  py -m http.server 8080
  ```

## Realms (`17 × 6 + 1 Unique = 103` units)

| Realm | Era | Theme & Signature Units |
| :--- | :--- | :--- |
| **Hellenic Hoplites** | Fantasy | Cheap bronze shield-walls, Peltasts, Myrmidons, Bronze Lancers, **Siege Ballistas**, Oracle of Olympos |
| **Wood Elves** | Fantasy | Glade Spearmen, extreme-range Longbows, Blade Dancers, Great Stag Riders, **Ancient Treants**, Archdruids |
| **Seraphim Host** | Fantasy | Winged Skybow Angels, Radiant Valkyries, Dawn Lancers, **Six-Winged Archangel Seraphs**, Choir Hierophants |
| **Dragonflight** | Fantasy | Scaleborn Spears, Ironscale Guards, Firebreath Drakes, Ashwing Wyverns, **Elder Fire Dragons**, Wyrm-Speakers |
| **Frost Giants** | Fantasy | Fjord Axemen, Frost-Bow Hunters, Berserkers, Frost Wolf Riders, **Rime Jotun Giants**, Frostweavers |
| **Sunken Undead** | Fantasy | Fearless Bone Spearman hordes, Dust Archers, Tomb Guards, Scarab Chariots, **Bone Colossi**, Lich Hierarchs |
| **Space Marines** | Sci-Fi | Scout Troopers, Bolt-Rifle Tactical Marines, Jump-Pack Assault, Plasma Devastators, **Iron Dreadnoughts**, Tech-Chaplains |
| **Mecha Corps** | Sci-Fi | Scout Drones, Striker Frames, Spider Tanks, Valkyrie Jet-Mechs, **Colossus Titan-X**, Aegis Commanders |
| **Xenomorph Swarm** | Sci-Fi / Horror | Acid-blooded Drone Crawlers, Acid Spitters, Stalker Runners, Winged Ravagers, **Hive Queen**, Brood Matriarchs |
| **Steampunk Dwarves** | Steampunk | Ironbeard shield-walls, Thunderer Rifles, Drakefire Flamers, Clockwork Gyros, **Forge Colossus**, Runesmiths |
| **Cosmic Horrors** | Eldritch | Void Cultists, floating Eyes of Madness, regenerating Shoggoths, Night-Gaunts, **The Deep Sleeper**, Star-Seers |
| **Shogunate Yokai** | Historical / Folklore | Braced Ashigaru Yari, Yumi Marksmen, Katana Samurai, winged Tengu Blades, **Shogun Oni Titan**, Onmyoji Mystics |
| **Spanish Tercios** | Historical | Extra-long Tercio Pikemen, Arquebusiers, steel-buckler Rodeleros, Caballero Lancers, **Royal Culverin**, Battle Confessors |
| **Starlight Order** | Sci-Fi | Plasma-blade Initiate Blades, twin-saber Sentinels, Consulars, Starwing Knights, **Grandmaster Prime**, Master Sages |
| **Saurian Dominion** | Fantasy / Primal | Venom Skink Skirmishers, Saurus Warriors, Raptor Riders, Sky-Wing Skinks, **Apex Carnosaur**, Sun-Scale Priests |
| **Order of the Grail** | Fantasy / Arthurian | Citadel Halberdiers, Realm Longbows, Grail Paladins, heavy **Knights of the Realm**, flying **Pegasus Knights**, **Sun-Grail Lord** |
| **Crimson Covenant** | Gothic / Horror | Life-draining Blood Thralls, Dusk Arbalests, **bat-shifting Vampire Duelists**, Blood Knights, Nocturne Countesses, transforming **Crimson Count** |
| **Temporal Testing Realm** | Experimental / Cross-Era | **Superman** and future Unique champions that may be deployed once per team |

## Battle Scales (Equal Gold Budgets)

- **Skirmish**: `2,500 pts` per side
- **Grand**: `5,000 pts` per side
- **Epic**: `9,000 pts` per side
- **Mythic**: `14,000 pts` per side

## Controls

- **Pan Camera**: Drag canvas or `WASD` / Arrow keys
- **Zoom**: Mouse wheel
- **Pause / Resume**: `Space`
- **Battle Speed**: `1`–`5` (`0.25×` slow-mo up to `4×`)
- **Director Auto-Camera**: `C`
- **Fit Entire Battlefield**: `F`
- **Mute Audio**: `M`
- **Unit Inspector**: Click any unit (including Dragon wings or Giant torsos) to inspect HP, morale, resists, spells, kills, and follow with camera
- **Setup Mode**: Drag squads directly onto the battlefield before launching

## Project Structure

```text
index.html                  # Game shell & HUD layout
play.bat                    # Local Windows HTTP server launcher
css/style.css               # Retro pixel-art UI, tiered unit cards & mobile layout
js/
  core/
    utils.js                # Seeded PRNG, noise, math, spatial hash grid
    constants.js            # World size, damage types, budget scales, orders/formations
  data/
    factions.js             # 18 realms, colors, strengths/weaknesses
    units.js                # 103 units with costs, weights, transforms, traits & unique champions
    spells.js               # 31 active spells / 32 defined (Solar Beam, Meteor Strike, Crimson Bat Storm...)
    biomes.js               # 18 faction-themed battle environments
    presets.js              # Weighted equal-budget army generator & 14 matchup presets
  audio/
    sound.js                # Procedural Web Audio warhorn, clashes, weapons, roar & spells
  render/
    sprites.js              # Handcrafted pixel-art sprite engine (outlined, 3 poses, mirrored)
    terrain.js              # Procedural biome terrain, rivers, bridges & props
    renderer.js             # Layered Canvas 2D renderer, persistent decals, clutter, spells & minimap
  engine/
    simulation.js           # Autonomous combat sim (spatial grid, morale, veterans, flying, spells)
    gauntlet.js             # Roguelike wave scaling, relics, carryover vets & reward cards
    director.js             # Smooth camera & cinematic auto-director
  ui/
    storage.js              # Browser localStorage save/load for custom army builds
    ui.js                   # Mode menu, Gauntlet, Duel Arena, tiered cards, kill feed & victory modal
  main.js                   # App lifecycle, input wiring & fixed-timestep loop
```
