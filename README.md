# PANTHEON — Clash of Realms

A zero-build, browser-based autonomous fantasy battle simulator inspired by *Dominions*, featuring **handcrafted pixel-art sprites**, **6 iconic civilizations**, **equal gold-budget army balancing**, procedural painted battlefields, and live clashes between hundreds to **1,400+ mythical units**.

## Play Locally

- **Windows one-click**: Double-click `play.bat` (starts a local server at `http://localhost:8080` using Python and opens your browser).
- **Or direct open**: Double-click `index.html` directly (works over both `file://` and `http://` with zero build step or Node.js required).
- **Manual server**:
  ```bash
  py -m http.server 8080
  ```

## Civilizations (`6 × 6 = 36` units)

| Civilization | Theme & Signature Units |
| :--- | :--- |
| **Hellenic Hoplites** | Cheap bronze shield-walls, Peltasts, Myrmidons, Bronze Lancers, **Siege Ballistas**, Oracle of Olympos |
| **Wood Elves** | Glade Spearmen, extreme-range Longbows, Blade Dancers, Great Stag Riders, **Ancient Treants**, Archdruids |
| **Seraphim Host** | Winged Skybow Angels, Radiant Valkyries, Dawn Lancers, **Six-Winged Archangel Seraphs**, Choir Hierophants |
| **Dragonflight** | Scaleborn Spears, Ironscale Guards, Firebreath Drakes, Ashwing Wyverns, **Elder Fire Dragons**, Wyrm-Speakers |
| **Frost Giants** | Fjord Axemen, Frost-Bow Hunters, Berserkers, Frost Wolf Riders, **Rime Jotun Giants**, Frostweavers |
| **Sunken Undead** | Fearless Bone Spearman hordes, Dust Archers, Tomb Guards, Scarab Chariots, **Bone Colossi**, Lich Hierarchs |

## Battle Scales (Equal Gold Budgets)

- **Skirmish**: `2,500 pts` per side
- **Grand**: `5,000 pts` per side
- **Epic**: `9,000 pts` per side
- **Mythic**: `14,000 pts` per side

## Controls

- **Pan Camera**: Drag canvas or `WASD` / Arrow keys
- **Zoom**: Mouse wheel
- **Pause / Resume**: `Space`
- **Battle Speed**: `1`–`4` (`0.25×` slow-mo up to `4×`)
- **Director Auto-Camera**: `C`
- **Fit Entire Battlefield**: `F`
- **Mute Audio**: `M`
- **Unit Inspector**: Click any unit (including Dragon wings or Giant torsos) to inspect HP, morale, resists, spells, kills, and follow with camera
- **Setup Mode**: Drag squads directly onto the battlefield before launching

## Project Structure

```text
index.html                  # Game shell & HUD layout
play.bat                    # Local Windows HTTP server launcher
css/style.css               # Obsidian-and-gold wargame UI & pixelated canvas rendering
js/
  core/
    utils.js                # Seeded PRNG, noise, math, spatial hash grid
    constants.js            # World size, damage types, budget scales, orders/formations
  data/
    factions.js             # 6 civilizations, colors, strengths/weaknesses
    units.js                # 36 balanced units with costs, resists, traits & visual specs
    spells.js               # 23 spells (Solar Beam, Meteor Strike, Blizzard, Raise Dead...)
    biomes.js               # 6 battle environments
    presets.js              # Weighted equal-budget army generator & 6 matchup presets
  audio/
    sound.js                # Procedural Web Audio warhorn, clashes, arrows & spells
  render/
    sprites.js              # Handcrafted pixel-art sprite engine (outlined, 2 poses, mirrored)
    terrain.js              # Procedural biome terrain, rivers, bridges & props
    renderer.js             # Layered Canvas 2D renderer, persistent decals, spells & minimap
  engine/
    simulation.js           # Autonomous combat sim (spatial grid, morale, flying, spells)
    director.js             # Smooth camera & cinematic auto-director
  ui/
    ui.js                   # Title, setup drawers with thumbnails, live HUD & victory modal
  main.js                   # App lifecycle, input wiring & fixed-timestep loop
```
