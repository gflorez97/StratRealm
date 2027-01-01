/* ============================================================
   StratRealm — 103 Iconic, Balanced Unit Types
   6 units per realm across 17 realms plus the Temporal Testing Realm:
   Elite, Mobile/Cavalry/Flyer, Signature Legendary, Signature Mage.
   Costs scale sharply with power (e.g. Elder Fire Dragon = 420g
   vs Bronze Hoplite = 10g) for genuine few-vs-many balance!
   ============================================================ */
(function (M) {
  'use strict';

  const UNITS = {
    // ========================================================
    //  HELLENIC HOPLITES (Bronze Walls, Lancers & Ballistas)
    // ========================================================
    hop_hoplite: {
      id: 'hop_hoplite', faction: 'hoplites', name: 'Bronze Hoplite',
      role: 'pike', cost: 12, squadSize: 28,
      hp: 140, armor: 16, shield: 0.48, speed: 64,
      attack: 22, damageType: 'pierce', cooldown: 1.04, range: 31,
      radius: 8, scale: 0.98, mass: 1.25, morale: 92,
      resists: { pierce: 0.85, fire: 0.9 },
      traits: ['antiLarge', 'disciplined', 'brace'],
      desc: 'Cheap disciplined bronze shield-wall spearman.',
      visual: { body: 'human', armorStyle: 'bronze_plate', weapon: 'spear', shield: 'round', helm: 'crest', cape: true }
    },
    hop_peltast: {
      id: 'hop_peltast', faction: 'hoplites', name: 'Peltast Archer',
      role: 'ranged', cost: 12, squadSize: 22,
      hp: 84, armor: 5, shield: 0.14, speed: 70,
      attack: 27, damageType: 'pierce', cooldown: 1.24, range: 325,
      projType: 'javelin', projSpeed: 440,
      radius: 7, scale: 0.94, mass: 0.85, morale: 74,
      resists: {},
      traits: ['armorPierce'],
      desc: 'Nimble skirmisher hurling bronze-tipped javelins through heavy armor and beast scales.',
      visual: { body: 'human', armorStyle: 'light', weapon: 'javelin', shield: 'buckler', helm: 'crest', cape: false }
    },
    hop_myrmidon: {
      id: 'hop_myrmidon', faction: 'hoplites', name: 'Myrmidon Elite',
      role: 'infantry', cost: 18, squadSize: 18,
      hp: 174, armor: 16, shield: 0.36, speed: 72,
      attack: 34, damageType: 'slash', cooldown: 0.92, range: 22,
      radius: 8.5, scale: 1.06, mass: 1.45, morale: 95,
      resists: { fire: 0.9 },
      traits: ['disciplined', 'charge'],
      desc: 'Fierce bronze-clad veteran shock infantry slicing through weakened ranks.',
      visual: { body: 'human', armorStyle: 'plate', weapon: 'gladius', shield: 'tower', helm: 'plume', cape: true, glow: '#f5be4f' }
    },
    hop_cataphract: {
      id: 'hop_cataphract', faction: 'hoplites', name: 'Bronze Lancer',
      role: 'cavalry', cost: 34, squadSize: 10,
      hp: 262, armor: 16, shield: 0.24, speed: 136,
      attack: 45, damageType: 'pierce', cooldown: 1.18, range: 30,
      radius: 13, scale: 1.18, mass: 3.0, morale: 90,
      resists: { fire: 0.95 },
      traits: ['charge', 'mounted'],
      desc: 'Heavy armored cavalry slamming into flanks with devastating lance momentum.',
      visual: { body: 'cavalry', mount: 'horse_armored', armorStyle: 'bronze_plate', weapon: 'lance', shield: 'round', helm: 'crest', cape: true }
    },
    hop_ballista: {
      id: 'hop_ballista', faction: 'hoplites', name: 'Siege Ballista',
      role: 'ranged', cost: 60, squadSize: 3,
      hp: 185, armor: 12, shield: 0.0, speed: 24,
      attack: 180, damageType: 'pierce', cooldown: 2.2, range: 600,
      projType: 'ballista_bolt', projSpeed: 640, splash: 22,
      radius: 16, scale: 1.42, mass: 4.5, morale: 85,
      resists: { pierce: 0.65, poison: 0.2, fire: 1.35 },
      traits: ['armorPierce', 'antiLarge', 'construct'],
      desc: 'Wooden torsion engine firing giant bolts that impale enemies from afar.',
      visual: { body: 'ballista' }
    },
    hop_oracle: {
      id: 'hop_oracle', faction: 'hoplites', name: 'Oracle of Olympos',
      role: 'mage', cost: 70, squadSize: 2,
      hp: 112, armor: 5, shield: 0.12, speed: 56,
      attack: 16, damageType: 'sacred', cooldown: 1.75, range: 325,
      projType: 'orb_gold', projSpeed: 390,
      mana: 115, manaRegen: 9,
      spells: ['solar_beam', 'mass_heal', 'blazing_armor'],
      radius: 9, scale: 1.12, mass: 1.0, morale: 92,
      resists: { sacred: 0.4, fire: 0.8 },
      traits: ['caster', 'sacredAura'],
      desc: 'Golden priestess weaving Solar Beams, shields & prayers.',
      visual: { body: 'mage', armorStyle: 'robe', weapon: 'sun_staff', helm: 'mitre', cape: true, glow: '#ffd966' }
    },

    // ========================================================
    //  WOOD ELVES (Longbows, Blade Dancers, Stags & Treants)
    // ========================================================
    elf_spear: {
      id: 'elf_spear', faction: 'elves', name: 'Glade Spearman',
      role: 'pike', cost: 10, squadSize: 24,
      hp: 100, armor: 6, shield: 0.32, speed: 78,
      attack: 20, damageType: 'pierce', cooldown: 1.0, range: 30,
      radius: 7.5, scale: 0.98, mass: 0.95, morale: 82,
      resists: { poison: 0.5, fire: 1.25 },
      traits: ['antiLarge', 'agile'],
      desc: 'Fleet-footed woodland spearman.',
      visual: { body: 'human', armorStyle: 'leaf', weapon: 'spear', shield: 'leaf', helm: 'hood', cape: true }
    },
    elf_longbow: {
      id: 'elf_longbow', faction: 'elves', name: 'Elven Longbow',
      role: 'ranged', cost: 14, squadSize: 22,
      hp: 64, armor: 3, shield: 0.0, speed: 74,
      attack: 23, damageType: 'pierce', cooldown: 1.48, range: 445,
      projType: 'arrow_green', projSpeed: 540,
      radius: 7, scale: 0.96, mass: 0.8, morale: 78,
      resists: { poison: 0.6, fire: 1.25 },
      traits: ['armorPierce', 'agile'],
      desc: 'Master woodland archers firing armor-piercing arrows from extreme range.',
      visual: { body: 'human', armorStyle: 'leaf', weapon: 'longbow', shield: 'none', helm: 'hood', cape: true }
    },
    elf_dancer: {
      id: 'elf_dancer', faction: 'elves', name: 'Blade Dancer',
      role: 'infantry', cost: 24, squadSize: 16,
      hp: 98, armor: 4, shield: 0.20, speed: 106,
      attack: 35, damageType: 'slash', cooldown: 0.78, range: 21,
      radius: 7.5, scale: 1.0, mass: 0.88, morale: 88,
      resists: { poison: 0.35, fire: 1.25 },
      traits: ['agile', 'charge', 'poisonHit'],
      desc: 'Blistering twin-blade duelist darting past shields with venom-edged strikes.',
      visual: { body: 'human', armorStyle: 'leaf', weapon: 'dual_blade', shield: 'none', helm: 'circlet', cape: true, glow: '#86e065' }
    },
    elf_stagrider: {
      id: 'elf_stagrider', faction: 'elves', name: 'Great Stag Rider',
      role: 'cavalry', cost: 42, squadSize: 10,
      hp: 178, armor: 9, shield: 0.18, speed: 156,
      attack: 34, damageType: 'pierce', cooldown: 1.12, range: 29,
      radius: 12.5, scale: 1.2, mass: 2.4, morale: 88,
      resists: { poison: 0.5, fire: 1.25 },
      traits: ['charge', 'mounted', 'agile'],
      desc: 'Swift woodland cavalry, leaping around lines riding a stag.',
      visual: { body: 'cavalry', mount: 'stag', armorStyle: 'leaf', weapon: 'lance', shield: 'leaf', helm: 'antler', cape: true }
    },
    elf_treant: {
      id: 'elf_treant', faction: 'elves', name: 'Ancient Treant',
      role: 'legendary', cost: 155, squadSize: 1,
      hp: 1360, armor: 14, shield: 0.0, speed: 44,
      attack: 66, damageType: 'blunt', cooldown: 1.85, range: 48,
      radius: 25, scale: 2.55, mass: 16.5, morale: 100,
      resists: { pierce: 0.35, poison: 0.1, blunt: 0.8, fire: 1.75 },
      traits: ['cleave', 'regen', 'fear', 'fearless', 'large', 'stomp'],
      desc: 'Towering walking oak regenerating steadily in battle — but vulnerable to fire!',
      visual: { body: 'treant', armorStyle: 'bark', weapon: 'branch', glow: '#86f56b' }
    },
    elf_archdruid: {
      id: 'elf_archdruid', faction: 'elves', name: 'Archdruid',
      role: 'mage', cost: 78, squadSize: 2,
      hp: 96, armor: 4, shield: 0.08, speed: 62,
      attack: 16, damageType: 'poison', cooldown: 1.72, range: 340,
      projType: 'orb_green', projSpeed: 420,
      mana: 120, manaRegen: 9.5,
      spells: ['entangling_roots', 'healing_grove', 'thorn_volley'],
      radius: 9, scale: 1.14, mass: 0.95, morale: 90,
      resists: { poison: 0.2, fire: 1.4 },
      traits: ['caster', 'regen'],
      desc: 'Nature sage pinning advances in roots & healing Ancient Treants mid-fight.',
      visual: { body: 'mage', armorStyle: 'leaf', weapon: 'druid_staff', helm: 'antler', cape: true, glow: '#88ff7a' }
    },

    // ========================================================
    //  SERAPHIM HOST — ANGELS (Wings, Sacred Light, Seraphs)
    // ========================================================
    ang_sentinel: {
      id: 'ang_sentinel', faction: 'angels', name: 'Temple Sentinel',
      role: 'pike', cost: 16, squadSize: 22,
      hp: 104, armor: 12, shield: 0.36, speed: 58,
      attack: 21, damageType: 'sacred', cooldown: 1.18, range: 30,
      radius: 8, scale: 1.04, mass: 1.3, morale: 96,
      resists: { sacred: 0.25, poison: 0.5, fire: 0.75 },
      traits: ['antiLarge', 'disciplined', 'brace'],
      desc: 'Ivory-and-gold guardian holding sacred ground against darkness.',
      visual: { body: 'human', armorStyle: 'marble', weapon: 'sun_halberd', shield: 'tower', helm: 'halo', cape: true, glow: '#ffe074' }
    },
    ang_cherub: {
      id: 'ang_cherub', faction: 'angels', name: 'Skybow Angel',
      role: 'flying', cost: 25, squadSize: 12,
      hp: 76, armor: 5, shield: 0.08, speed: 104,
      attack: 20, damageType: 'sacred', cooldown: 1.65, range: 345,
      projType: 'orb_gold', projSpeed: 490,
      radius: 9, scale: 1.05, mass: 1.1, morale: 94,
      resists: { sacred: 0.2, fire: 0.65, poison: 0.5 },
      traits: ['flying', 'armorPierce'],
      desc: 'Winged heavenly archer hovering over obstacles to rain sacred bolts.',
      visual: { body: 'human', armorStyle: 'marble', weapon: 'longbow', shield: 'none', helm: 'halo', wings: 'angel', cape: false, glow: '#ffe88a' }
    },
    ang_valkyrie: {
      id: 'ang_valkyrie', faction: 'angels', name: 'Radiant Valkyrie',
      role: 'flying', cost: 52, squadSize: 6,
      hp: 174, armor: 10, shield: 0.24, speed: 140,
      attack: 31, damageType: 'sacred', cooldown: 1.22, range: 26,
      radius: 12, scale: 1.24, mass: 1.9, morale: 100,
      resists: { sacred: 0.15, fire: 0.5, poison: 0.45 },
      traits: ['flying', 'fearless', 'sacredAura', 'charge'],
      desc: 'Armored winged sword-maiden plunging directly into enemies.',
      visual: { body: 'human', armorStyle: 'plate', weapon: 'flame_sword', shield: 'round', helm: 'halo', wings: 'angel', cape: true, glow: '#ffe170' }
    },
    ang_lancer: {
      id: 'ang_lancer', faction: 'angels', name: 'Dawn Lancer',
      role: 'flying', cost: 68, squadSize: 5,
      hp: 188, armor: 11, shield: 0.22, speed: 148,
      attack: 37, damageType: 'sacred', cooldown: 1.32, range: 34,
      radius: 13.5, scale: 1.32, mass: 2.8, morale: 100,
      resists: { sacred: 0.15, fire: 0.5, pierce: 0.8 },
      traits: ['flying', 'charge', 'antiLarge', 'fearless'],
      desc: 'Heavy winged lancer built to dive and duel flying enemies in mid-air!',
      visual: { body: 'human', armorStyle: 'plate', weapon: 'lance', shield: 'kite', helm: 'sun_crown', wings: 'angel', cape: true, glow: '#ffd966' }
    },
    ang_seraph: {
      id: 'ang_seraph', faction: 'angels', name: 'Archangel Seraph',
      role: 'legendary', cost: 260, squadSize: 1,
      hp: 1000, armor: 11, shield: 0.22, speed: 92,
      attack: 66, damageType: 'sacred', cooldown: 1.62, range: 34,
      mana: 110, manaRegen: 12,
      spells: ['sunburst'],
      radius: 14.5, scale: 1.45, mass: 3.2, morale: 100,
      resists: { sacred: 0.05, fire: 0.3, poison: 0.1, pierce: 0.8 },
      traits: ['flying', 'cleave', 'sacredAura', 'fear', 'terror', 'fearless'],
      desc: 'Blazing six-winged Archangel radiating healing light and blinding Sunbursts.',
      visual: { body: 'seraph', wings: 'seraph', weapon: 'sun_sword', helm: 'sun_crown', glow: '#ffe57a' }
    },
    ang_hierophant: {
      id: 'ang_hierophant', faction: 'angels', name: 'Choir Hierophant',
      role: 'mage', cost: 82, squadSize: 2,
      hp: 104, armor: 6, shield: 0.18, speed: 58,
      attack: 18, damageType: 'sacred', cooldown: 1.7, range: 335,
      projType: 'orb_gold', projSpeed: 400,
      mana: 125, manaRegen: 10,
      spells: ['sunburst', 'solar_beam', 'mass_heal', 'blazing_armor'],
      radius: 9, scale: 1.14, mass: 1.0, morale: 98,
      resists: { sacred: 0.15, fire: 0.55 },
      traits: ['caster', 'sacredAura', 'fearless'],
      desc: 'Radiant choir-priest smiting dark hordes with Solar Beams and Radiant Prayers.',
      visual: { body: 'mage', armorStyle: 'robe', weapon: 'sun_staff', helm: 'halo', wings: 'angel', cape: true, glow: '#ffe380' }
    },

    // ========================================================
    //  DRAGONFLIGHT (Expensive Iconic Drakes & Elder Dragons!)
    // ========================================================
    drg_thrall: {
      id: 'drg_thrall', faction: 'dragons', name: 'Scaleborn Spear',
      role: 'pike', cost: 11, squadSize: 22,
      hp: 82, armor: 9, shield: 0.25, speed: 66,
      attack: 16, damageType: 'pierce', cooldown: 1.08, range: 26,
      radius: 8, scale: 0.96, mass: 1.15, morale: 80,
      resists: { fire: 0.2, frost: 1.4 },
      traits: ['antiLarge'],
      desc: 'Loyal dragonkin retainer screening the brood and shrugging off friendly dragonfire.',
      visual: { body: 'human', armorStyle: 'obsidian', weapon: 'spear', shield: 'kite', helm: 'horns_small', cape: false, glow: '#ff6e24' }
    },
    drg_guard: {
      id: 'drg_guard', faction: 'dragons', name: 'Ironscale Guard',
      role: 'infantry', cost: 48, squadSize: 12,
      hp: 168, armor: 15, shield: 0.16, speed: 66,
      attack: 29, damageType: 'slash', cooldown: 1.2, range: 26,
      radius: 10.5, scale: 1.24, mass: 2.2, morale: 95,
      resists: { fire: 0.05, frost: 1.35, pierce: 0.75 },
      traits: ['cleave', 'fearless', 'fear'],
      desc: 'Heavy armored dragonborn warrior near-immune to flame and shrugging off arrows.',
      visual: { body: 'human', armorStyle: 'obsidian', weapon: 'hell_blade', shield: 'tower', helm: 'horns_big', cape: true, glow: '#ff8a24' }
    },
    drg_drake: {
      id: 'drg_drake', faction: 'dragons', name: 'Firebreath Drake',
      role: 'flying', cost: 150, squadSize: 4,
      hp: 162, armor: 8, shield: 0.0, speed: 122,
      attack: 31, damageType: 'fire', cooldown: 2.25, range: 225,
      projType: 'firebomb', projSpeed: 370, splash: 48,
      radius: 16, scale: 1.62, mass: 4.6, morale: 94,
      resists: { fire: 0.05, frost: 1.5, pierce: 1.05 },
      traits: ['flying', 'aoeShot', 'fear'],
      desc: 'Young winged crimson drake spitting explosive fireballs onto clustered infantry.',
      visual: { body: 'dragon_small', wings: 'dragon', armorStyle: 'scales_red', glow: '#ff8224' }
    },
    drg_wyvern: {
      id: 'drg_wyvern', faction: 'dragons', name: 'Ashwing Wyvern',
      role: 'flying', cost: 152, squadSize: 3,
      hp: 235, armor: 10, shield: 0.0, speed: 142,
      attack: 40, damageType: 'slash', cooldown: 1.38, range: 38,
      radius: 20, scale: 1.92, mass: 7.5, morale: 96,
      resists: { fire: 0.1, frost: 1.45, poison: 0.35 },
      traits: ['flying', 'cleave', 'charge', 'fear', 'large'],
      desc: 'Savage diving hunter that tears apart enemies with his claws.',
      visual: { body: 'dragon_wyvern', wings: 'dragon', armorStyle: 'scales_dark', glow: '#ff5d1f' }
    },
    drg_elder: {
      id: 'drg_elder', faction: 'dragons', name: 'Elder Fire Dragon',
      role: 'legendary', cost: 565, squadSize: 1,
      hp: 2420, armor: 16, shield: 0.0, speed: 94,
      attack: 112, damageType: 'fire', cooldown: 1.68, range: 66,
      mana: 0, manaRegen: 0,
      spells: ['flame_wave'],
      radius: 36, scale: 3.65, mass: 34.0, morale: 100,
      resists: { fire: 0.0, poison: 0.2, frost: 1.45, pierce: 0.92 },
      traits: ['flying', 'cleave', 'fear', 'terror', 'fearless', 'large', 'stomp'],
      desc: 'Colossal sovereign dragon incinerating entire ranks with blazing sulfur breath.',
      visual: { body: 'dragon', wings: 'dragon', armorStyle: 'scales_red', glow: '#ff9624' }
    },
    drg_pyromancer: {
      id: 'drg_pyromancer', faction: 'dragons', name: 'Wyrm-Speaker',
      role: 'mage', cost: 95, squadSize: 2,
      hp: 106, armor: 6, shield: 0.08, speed: 60,
      attack: 20, damageType: 'fire', cooldown: 1.65, range: 325,
      projType: 'orb_fire', projSpeed: 400,
      mana: 120, manaRegen: 9.5,
      spells: ['meteor_strike', 'hellfire_ring'],
      radius: 9.5, scale: 1.15, mass: 1.0, morale: 90,
      resists: { fire: 0.05, frost: 1.5 },
      traits: ['caster', 'fear'],
      desc: 'Ancient dragon priest calling apocalyptic Meteor Strikes from a burning sky.',
      visual: { body: 'mage', armorStyle: 'obsidian', weapon: 'fire_staff', helm: 'horns_big', cape: true, glow: '#ff7024' }
    },

    // ========================================================
    //  FROST GIANTS (Jotunheim — Huge Cleave, Wolves, Blizzards)
    // ========================================================
    gia_axeman: {
      id: 'gia_axeman', faction: 'giants', name: 'Fjord Axeman',
      role: 'infantry', cost: 12, squadSize: 24,
      hp: 134, armor: 12, shield: 0.30, speed: 62,
      attack: 24, damageType: 'slash', cooldown: 1.1, range: 21,
      radius: 8.5, scale: 1.02, mass: 1.25, morale: 86,
      resists: { frost: 0.15, fire: 1.25 },
      traits: ['disciplined'],
      desc: 'Tough northern shieldman with an axe.',
      visual: { body: 'human', armorStyle: 'mail', weapon: 'axe', shield: 'round', helm: 'horned', cape: true }
    },
    gia_hunter: {
      id: 'gia_hunter', faction: 'giants', name: 'Frost-Bow Hunter',
      role: 'ranged', cost: 15, squadSize: 18,
      hp: 80, armor: 5, shield: 0.05, speed: 68,
      attack: 26, damageType: 'frost', cooldown: 1.40, range: 345,
      projType: 'frost_arrow', projSpeed: 480,
      radius: 7.5, scale: 0.98, mass: 0.95, morale: 80,
      resists: { frost: 0.15, fire: 1.25 },
      traits: ['chill'],
      desc: 'Fires rime-tipped arrows that slow enemy armies.',
      visual: { body: 'human', armorStyle: 'fur', weapon: 'bow', shield: 'none', helm: 'hood', cape: true, glow: '#75e4ff' }
    },
    gia_berserker: {
      id: 'gia_berserker', faction: 'giants', name: 'Berserker',
      role: 'infantry', cost: 24, squadSize: 16,
      hp: 176, armor: 8, shield: 0.08, speed: 100,
      attack: 38, damageType: 'slash', cooldown: 0.82, range: 22,
      radius: 9, scale: 1.1, mass: 1.4, morale: 100,
      resists: { frost: 0.15, fire: 1.2 },
      traits: ['fearless', 'frenzy'],
      desc: 'Fear-immune wolf-pelt fanatic hacking furiously with twin battle axes.',
      visual: { body: 'human', armorStyle: 'fur', weapon: 'dual_axe', shield: 'none', helm: 'wolf', cape: false }
    },
    gia_wolfrider: {
      id: 'gia_wolfrider', faction: 'giants', name: 'Frost Wolf Rider',
      role: 'cavalry', cost: 36, squadSize: 10,
      hp: 215, armor: 12, shield: 0.14, speed: 146,
      attack: 36, damageType: 'slash', cooldown: 1.05, range: 25,
      radius: 12.5, scale: 1.16, mass: 2.35, morale: 86,
      resists: { frost: 0.15, fire: 1.3 },
      traits: ['charge', 'mounted', 'chill'],
      desc: 'Swift giant-wolf rider circling flanks to devour enemies.',
      visual: { body: 'cavalry', mount: 'wolf', armorStyle: 'fur', weapon: 'spear', shield: 'round', helm: 'horned', cape: false }
    },
    gia_jotun: {
      id: 'gia_jotun', faction: 'giants', name: 'Rime Jotun Giant',
      role: 'legendary', cost: 150, squadSize: 1,
      hp: 1580, armor: 15, shield: 0.0, speed: 62,
      attack: 92, damageType: 'blunt', cooldown: 1.62, range: 46,
      radius: 23, scale: 2.35, mass: 14.0, morale: 98,
      resists: { frost: 0.05, pierce: 0.72, fire: 1.55 },
      traits: ['cleave', 'fear', 'chill', 'large', 'stomp'],
      desc: 'Massive frost giant smashing entire squares of infantry with one club swing.',
      visual: { body: 'giant', armorStyle: 'fur', weapon: 'ice_club', helm: 'horned', glow: '#75e4ff' }
    },
    gia_frostweaver: {
      id: 'gia_frostweaver', faction: 'giants', name: 'Frostweaver',
      role: 'mage', cost: 76, squadSize: 2,
      hp: 96, armor: 5, shield: 0.1, speed: 56,
      attack: 17, damageType: 'frost', cooldown: 1.72, range: 325,
      projType: 'orb_ice', projSpeed: 400,
      mana: 120, manaRegen: 9.5,
      spells: ['blizzard', 'glacial_spike', 'frost_shield'],
      radius: 9, scale: 1.14, mass: 1.0, morale: 88,
      resists: { frost: 0.1, fire: 1.35 },
      traits: ['caster'],
      desc: 'Northern storm-witch calling howling Blizzards that freeze enemies!',
      visual: { body: 'mage', armorStyle: 'fur', weapon: 'ice_staff', helm: 'antler', cape: true, glow: '#73ecff' }
    },

    // ========================================================
    //  SUNKEN UNDEAD (Cheap Bone Swarms, Chariots & Liches)
    // ========================================================
    und_skeleton: {
      id: 'und_skeleton', faction: 'undead', name: 'Bone Spearman',
      role: 'pike', cost: 7, squadSize: 38,
      hp: 70, armor: 3, shield: 0.22, speed: 66,
      attack: 15, damageType: 'pierce', cooldown: 1.06, range: 25,
      radius: 7, scale: 0.92, mass: 0.72, morale: 100,
      resists: { pierce: 0.55, poison: 0.0, frost: 0.7, sacred: 1.28, fire: 1.25, blunt: 1.3 },
      traits: ['undead', 'fearless', 'antiLarge'],
      desc: 'Dirt-cheap fearless skeleton swarming the battlefield in endless waves.',
      visual: { body: 'skeleton', armorStyle: 'none', weapon: 'spear', shield: 'kite', helm: 'skull' }
    },
    und_archer: {
      id: 'und_archer', faction: 'undead', name: 'Dust Archer',
      role: 'ranged', cost: 9, squadSize: 26,
      hp: 52, armor: 2, shield: 0.0, speed: 60,
      attack: 15, damageType: 'poison', cooldown: 1.5, range: 320,
      projType: 'poison_arrow', projSpeed: 440,
      radius: 7, scale: 0.92, mass: 0.7, morale: 100,
      resists: { pierce: 0.55, poison: 0.0, sacred: 1.65, fire: 1.3 },
      traits: ['undead', 'fearless', 'poisonHit'],
      desc: 'Volleys relentless clouds of cursed venom arrows without ever routing.',
      visual: { body: 'skeleton', armorStyle: 'cloth', weapon: 'bow', shield: 'none', helm: 'nemes' }
    },
    und_tombguard: {
      id: 'und_tombguard', faction: 'undead', name: 'Tomb Guard',
      role: 'infantry', cost: 18, squadSize: 20,
      hp: 138, armor: 14, shield: 0.34, speed: 62,
      attack: 24, damageType: 'slash', cooldown: 1.06, range: 23,
      radius: 8.5, scale: 1.04, mass: 1.25, morale: 100,
      resists: { pierce: 0.52, poison: 0.0, frost: 0.65, sacred: 1.24, fire: 1.2, blunt: 1.2 },
      traits: ['undead', 'fearless', 'disciplined'],
      desc: 'Armored bronze-and-bone elite wielding a gilded khopesh blade.',
      visual: { body: 'skeleton', armorStyle: 'bronze', weapon: 'khopesh', shield: 'tower', helm: 'nemes', glow: '#3bf0b4' }
    },
    und_chariot: {
      id: 'und_chariot', faction: 'undead', name: 'Scarab Chariot',
      role: 'chariot', cost: 44, squadSize: 8,
      hp: 240, armor: 13, shield: 0.15, speed: 150,
      attack: 38, damageType: 'slash', cooldown: 1.12, range: 33,
      radius: 14, scale: 1.3, mass: 3.6, morale: 100,
      resists: { pierce: 0.62, poison: 0.0, sacred: 1.5, fire: 1.25 },
      traits: ['charge', 'cleave', 'undead', 'fearless', 'mounted'],
      desc: 'Scythed bronze war chariot carving bloody lanes through mortal ranks.',
      visual: { body: 'chariot', armorStyle: 'bronze', weapon: 'spear', helm: 'nemes', glow: '#3bf0b4' }
    },
    und_colossus: {
      id: 'und_colossus', faction: 'undead', name: 'Bone Colossus',
      role: 'legendary', cost: 210, squadSize: 1,
      hp: 2180, armor: 19, shield: 0.0, speed: 48,
      attack: 102, damageType: 'blunt', cooldown: 1.75, range: 46,
      radius: 24, scale: 2.4, mass: 15.0, morale: 100,
      resists: { pierce: 0.42, poison: 0.0, fire: 0.75, frost: 0.65, sacred: 1.18 },
      traits: ['cleave', 'fear', 'terror', 'fearless', 'construct', 'large', 'stomp'],
      desc: 'Living obsidian Ushabti statue crushing legions underfoot.',
      visual: { body: 'colossus', armorStyle: 'obsidian_gold', weapon: 'khopesh_giant', helm: 'anubis_crown', glow: '#3bf0b4' }
    },
    und_lich: {
      id: 'und_lich', faction: 'undead', name: 'Lich Hierarch',
      role: 'mage', cost: 84, squadSize: 2,
      hp: 96, armor: 4, shield: 0.12, speed: 52,
      attack: 17, damageType: 'arcane', cooldown: 1.75, range: 330,
      projType: 'orb_jade', projSpeed: 390,
      mana: 125, manaRegen: 10.5,
      spells: ['raise_dead', 'plague_swarm', 'soul_drain'],
      radius: 9, scale: 1.15, mass: 0.9, morale: 100,
      resists: { poison: 0.0, pierce: 0.65, sacred: 1.65, fire: 1.4 },
      traits: ['caster', 'undead', 'fearless', 'fear'],
      desc: 'Death-sorcerer raising fresh skeletal warriors from the mud mid-battle.',
      visual: { body: 'skeleton', armorStyle: 'robe', weapon: 'ankh_staff', helm: 'crown', cape: true, glow: '#3bf0b4' }
    },

    // ========================================================
    //  SPACE MARINES (Power Armor, Bolt Rifles, Dreadnought)
    // ========================================================
    mar_scout: {
      id: 'mar_scout', faction: 'marines', name: 'Scout Trooper',
      role: 'ranged', cost: 18, squadSize: 20,
      hp: 82, armor: 8, shield: 0.0, speed: 82,
      attack: 24, damageType: 'pierce', cooldown: 1.38, range: 365,
      projType: 'bolt_round', projSpeed: 620,
      radius: 7.5, scale: 0.98, mass: 0.95, morale: 88,
      resists: { poison: 0.6, lightning: 1.15 },
      traits: ['armorPierce', 'agile'],
      desc: 'Light recon marine with long-range carbine.',
      visual: { body: 'marine_scout', glow: '#5ce6ff' }
    },
    mar_tactical: {
      id: 'mar_tactical', faction: 'marines', name: 'Tactical Marine',
      role: 'ranged', cost: 78, squadSize: 12,
      hp: 210, armor: 16, shield: 0.14, speed: 62, energyShield: 55,
      attack: 30, damageType: 'pierce', cooldown: 1.08, range: 295,
      projType: 'bolt_round', projSpeed: 600,
      radius: 9.5, scale: 1.12, mass: 1.7, morale: 100,
      resists: { pierce: 0.78, slash: 0.8, poison: 0.4, lightning: 1.4, fire: 1.32 },
      traits: ['fearless', 'disciplined', 'armorPierce'],
      desc: 'Power-armored shock soldier firing armor-piercing Bolt Rounds behind an energy shield.',
      visual: { body: 'marine', glow: '#5ce6ff' }
    },
    mar_assault: {
      id: 'mar_assault', faction: 'marines', name: 'Jump-Pack Assault',
      role: 'flying', cost: 75, squadSize: 6,
      hp: 200, armor: 14, shield: 0.14, speed: 142, energyShield: 45,
      attack: 38, damageType: 'slash', cooldown: 0.96, range: 26,
      radius: 11, scale: 1.18, mass: 2.0, morale: 100,
      resists: { pierce: 0.82, poison: 0.45, lightning: 1.4, fire: 1.25 },
      traits: ['flying', 'fearless', 'charge'],
      desc: 'Rocket-boosted marine that flies towards enemies, equipped with a chainsword.',
      visual: { body: 'marine_jump', glow: '#ff9633' }
    },
    mar_plasma: {
      id: 'mar_plasma', faction: 'marines', name: 'Plasma Devastator',
      role: 'ranged', cost: 96, squadSize: 6,
      hp: 175, armor: 15, shield: 0.0, speed: 54, energyShield: 50,
      attack: 42, damageType: 'arcane', cooldown: 1.8, range: 335,
      projType: 'plasma_bolt', projSpeed: 490, splash: 32,
      radius: 10, scale: 1.15, mass: 1.8, morale: 100,
      resists: { pierce: 0.78, poison: 0.4, lightning: 1.4, fire: 1.2 },
      traits: ['fearless', 'aoeShot', 'armorPierce'],
      desc: 'Heavy plasma gunner firing superheated bolts that melt enemy protections.',
      visual: { body: 'marine_plasma', glow: '#4ff2ff' }
    },
    mar_dreadnought: {
      id: 'mar_dreadnought', faction: 'marines', name: 'Iron Dreadnought',
      role: 'legendary', cost: 440, squadSize: 1,
      hp: 1480, armor: 18, shield: 0.12, speed: 44, energyShield: 240,
      attack: 66, damageType: 'pierce', cooldown: 1.72, range: 300,
      projType: 'bolt_round', projSpeed: 640, splash: 32,
      mana: 90, manaRegen: 8,
      spells: ['missile_barrage'],
      radius: 20, scale: 2.0, mass: 11.0, morale: 100,
      resists: { poison: 0.0, pierce: 0.65, slash: 0.72, lightning: 1.5, fire: 1.25 },
      traits: ['construct', 'fearless', 'fear', 'aoeShot', 'armorPierce', 'large', 'stomp'],
      desc: 'Towering armored war-walker with energy shield, rotary cannon & missile pod.',
      visual: { body: 'dreadnought', glow: '#5ce6ff' }
    },
    mar_chaplain: {
      id: 'mar_chaplain', faction: 'marines', name: 'Tech-Chaplain',
      role: 'mage', cost: 102, squadSize: 2,
      hp: 190, armor: 15, shield: 0.15, speed: 60, energyShield: 75,
      attack: 28, damageType: 'arcane', cooldown: 1.55, range: 335,
      projType: 'plasma_bolt', projSpeed: 500,
      mana: 120, manaRegen: 10,
      spells: ['orbital_strike', 'nano_repair', 'emp_pulse'],
      radius: 9.5, scale: 1.15, mass: 1.3, morale: 100,
      resists: { poison: 0.3, lightning: 1.35 },
      traits: ['caster', 'fearless'],
      desc: 'Command officer calling Orbital Lance strikes, Nano-Repairs & EMP Pulses.',
      visual: { body: 'marine_chaplain', glow: '#5ce6ff' }
    },

    // ========================================================
    //  MECHA CORPS (Energy Shields, Drones, Titan-X Giant Mech)
    // ========================================================
    mec_drone: {
      id: 'mec_drone', faction: 'mechs', name: 'Scout Drone',
      role: 'flying', cost: 14, squadSize: 20,
      hp: 38, armor: 4, shield: 0.0, speed: 122, energyShield: 10,
      attack: 12, damageType: 'arcane', cooldown: 1.48, range: 255,
      projType: 'laser_orb', projSpeed: 590,
      radius: 7, scale: 0.92, mass: 0.7, morale: 100,
      resists: { poison: 0.0, lightning: 1.5, pierce: 0.85 },
      traits: ['flying', 'construct', 'fearless'],
      desc: 'Agile hovering laser drone screening heavy mechs against swarms.',
      visual: { body: 'drone', glow: '#4ff2ff' }
    },
    mec_striker: {
      id: 'mec_striker', faction: 'mechs', name: 'Striker Frame',
      role: 'ranged', cost: 64, squadSize: 10,
      hp: 124, armor: 12, shield: 0.10, speed: 70, energyShield: 34,
      attack: 24, damageType: 'arcane', cooldown: 1.45, range: 315,
      projType: 'laser_orb', projSpeed: 600,
      radius: 10, scale: 1.18, mass: 1.9, morale: 100,
      resists: { poison: 0.0, pierce: 0.82, lightning: 1.5, arcane: 0.9, fire: 1.15 },
      traits: ['construct', 'fearless', 'armorPierce'],
      desc: 'Sleek bipedal robot protected by regenerating energy shields.',
      visual: { body: 'mech_striker', glow: '#4ff2ff' }
    },
    mec_spider: {
      id: 'mec_spider', faction: 'mechs', name: 'Spider Tank',
      role: 'ranged', cost: 128, squadSize: 5,
      hp: 195, armor: 14, shield: 0.0, speed: 44, energyShield: 40,
      attack: 38, damageType: 'fire', cooldown: 2.65, range: 410,
      projType: 'missile', projSpeed: 410, splash: 46,
      radius: 15, scale: 1.45, mass: 4.5, morale: 100,
      resists: { poison: 0.0, pierce: 0.76, lightning: 1.5, fire: 0.9 },
      traits: ['construct', 'fearless', 'aoeShot'],
      desc: 'Quad-legged artillery mech firing explosive homing missile pods.',
      visual: { body: 'spider_tank', glow: '#ff8a24' }
    },
    mec_interceptor: {
      id: 'mec_interceptor', faction: 'mechs', name: 'Valkyrie Jet-Mech',
      role: 'flying', cost: 168, squadSize: 4,
      hp: 165, armor: 10, shield: 0.0, speed: 148, energyShield: 30,
      attack: 28, damageType: 'fire', cooldown: 2.15, range: 275,
      projType: 'missile', projSpeed: 500, splash: 30,
      radius: 14, scale: 1.42, mass: 3.2, morale: 100,
      resists: { poison: 0.0, lightning: 1.5, pierce: 0.95 },
      traits: ['flying', 'construct', 'fearless', 'aoeShot'],
      desc: 'Transforming jet fighter streaking overhead unleashing missile volleys.',
      visual: { body: 'jet_mech', glow: '#4ff2ff' }
    },
    mec_titanx: {
      id: 'mec_titanx', faction: 'mechs', name: 'Colossus Titan-X',
      role: 'legendary', cost: 610, squadSize: 1,
      hp: 1580, armor: 17, shield: 0.16, speed: 58, energyShield: 260,
      attack: 72, damageType: 'arcane', cooldown: 1.72, range: 74,
      mana: 140, manaRegen: 11,
      spells: ['rail_beam', 'missile_barrage'],
      radius: 30, scale: 3.15, mass: 24.0, morale: 100,
      resists: { poison: 0.0, pierce: 0.68, slash: 0.76, lightning: 1.55, fire: 1.0 },
      traits: ['construct', 'cleave', 'fear', 'terror', 'fearless', 'large', 'stomp'],
      desc: 'Towering bipedal titan wielding plasma cleave strikes, chest rail-beam & missiles.',
      visual: { body: 'mech_titan', glow: '#4ff2ff' }
    },
    mec_commander: {
      id: 'mec_commander', faction: 'mechs', name: 'Aegis Commander',
      role: 'mage', cost: 115, squadSize: 2,
      hp: 125, armor: 10, shield: 0.12, speed: 62, energyShield: 35,
      attack: 24, damageType: 'arcane', cooldown: 1.6, range: 340,
      projType: 'laser_orb', projSpeed: 600,
      mana: 125, manaRegen: 10,
      spells: ['missile_barrage', 'emp_pulse', 'nano_repair'],
      radius: 10, scale: 1.18, mass: 1.6, morale: 100,
      resists: { poison: 0.0, lightning: 1.45 },
      traits: ['caster', 'construct', 'fearless'],
      desc: 'Tactical command frame firing EMP Pulses, Missile Barrages & Nano-Repairs.',
      visual: { body: 'mech_cmd', glow: '#4ff2ff' }
    },

    // ========================================================
    //  XENOMORPH SWARM (Fast Bio-Aliens, Acid & Hive Queen)
    // ========================================================
    xen_drone: {
      id: 'xen_drone', faction: 'xenos', name: 'Drone Crawler',
      role: 'infantry', cost: 8, squadSize: 36,
      hp: 52, armor: 2, shield: 0.0, speed: 124,
      attack: 11, damageType: 'slash', cooldown: 1.0, range: 20,
      radius: 7, scale: 0.94, mass: 0.78, morale: 100,
      resists: { poison: 0.0, pierce: 0.82, fire: 1.25 },
      traits: ['fearless', 'poisonHit', 'agile'],
      desc: 'Blistering acid-blooded hive drone swarming guns in terrifying numbers. Burns easily!',
      visual: { body: 'xeno_drone', glow: '#8aff47' }
    },
    xen_spitter: {
      id: 'xen_spitter', faction: 'xenos', name: 'Acid Spitter',
      role: 'ranged', cost: 14, squadSize: 20,
      hp: 94, armor: 5, shield: 0.0, speed: 82,
      attack: 28, damageType: 'poison', cooldown: 1.35, range: 330,
      projType: 'orb_green', projSpeed: 470,
      radius: 8, scale: 1.0, mass: 0.9, morale: 100,
      resists: { poison: 0.0, fire: 1.25 },
      traits: ['fearless', 'armorPierce', 'poisonHit'],
      desc: 'Launches corrosive acid globs that eat straight through steel & bronze armor.',
      visual: { body: 'xeno_spitter', glow: '#9bff4f' }
    },
    xen_stalker: {
      id: 'xen_stalker', faction: 'xenos', name: 'Stalker Runner',
      role: 'cavalry', cost: 24, squadSize: 12,
      hp: 172, armor: 8, shield: 0.0, speed: 166,
      attack: 37, damageType: 'slash', cooldown: 0.78, range: 24,
      radius: 11, scale: 1.15, mass: 1.85, morale: 100,
      resists: { poison: 0.0, fire: 1.25 },
      traits: ['fearless', 'charge', 'fear', 'agile', 'armorPierce'],
      desc: 'Quad-limbed alien predator streaking onto enemies.',
      visual: { body: 'xeno_stalker', glow: '#8aff47' }
    },
    xen_ravager: {
      id: 'xen_ravager', faction: 'xenos', name: 'Winged Ravager',
      role: 'flying', cost: 44, squadSize: 6,
      hp: 208, armor: 9, shield: 0.0, speed: 148,
      attack: 38, damageType: 'slash', cooldown: 0.98, range: 26,
      radius: 12, scale: 1.24, mass: 2.1, morale: 100,
      resists: { poison: 0.0, fire: 1.5 },
      traits: ['flying', 'fearless', 'charge', 'poisonHit'],
      desc: 'Swooping chitin horror dropping from the smoke onto rear-guard squads.',
      visual: { body: 'xeno_flyer', glow: '#8aff47' }
    },
    xen_queen: {
      id: 'xen_queen', faction: 'xenos', name: 'Hive Queen',
      role: 'legendary', cost: 295, squadSize: 1,
      hp: 2350, armor: 17, shield: 0.0, speed: 94,
      attack: 104, damageType: 'slash', cooldown: 1.36, range: 52,
      mana: 120, manaRegen: 13,
      spells: ['acid_breath', 'spawn_brood'],
      radius: 25, scale: 2.6, mass: 16.5, morale: 100,
      resists: { poison: 0.0, pierce: 0.72, fire: 1.25 },
      traits: ['cleave', 'fear', 'terror', 'fearless', 'large', 'stomp', 'armorPierce'],
      desc: 'Towering crested alien monarch spraying acid cones and spawning fresh Drones!',
      visual: { body: 'xeno_queen', glow: '#9bff4f' }
    },
    xen_matriarch: {
      id: 'xen_matriarch', faction: 'xenos', name: 'Brood Matriarch',
      role: 'mage', cost: 74, squadSize: 2,
      hp: 155, armor: 6, shield: 0.0, speed: 62,
      attack: 18, damageType: 'poison', cooldown: 1.65, range: 310,
      projType: 'orb_green', projSpeed: 420,
      mana: 130, manaRegen: 11,
      spells: ['spawn_brood', 'plague_swarm'],
      radius: 10, scale: 1.18, mass: 1.2, morale: 100,
      resists: { poison: 0.0, fire: 1.55 },
      traits: ['caster', 'fearless', 'fear'],
      desc: 'Living hatchery spawning waves of Drone Crawlers & toxic spore clouds.',
      visual: { body: 'xeno_matriarch', glow: '#8aff47' }
    },

    // ========================================================
    //  STEAMPUNK DWARVES (Shields, Flamers, Gyrocopters, Brass Golem)
    // ========================================================
    dwf_ironbeard: {
      id: 'dwf_ironbeard', faction: 'dwarves', name: 'Ironbeard Guard',
      role: 'pike', cost: 13, squadSize: 24,
      hp: 140, armor: 15, shield: 0.34, speed: 46,
      attack: 20, damageType: 'blunt', cooldown: 1.14, range: 24,
      radius: 8, scale: 0.94, mass: 1.55, morale: 96,
      resists: { fire: 0.75, poison: 0.85, pierce: 0.82, lightning: 1.2 },
      traits: ['antiLarge', 'disciplined', 'brace'],
      desc: 'Stout heavily-armored dwarf shield-wall virtually immovable against charges.',
      visual: { body: 'dwarf', armorStyle: 'bronze_plate', weapon: 'axe', shield: 'tower', helm: 'iron' }
    },
    dwf_thunderer: {
      id: 'dwf_thunderer', faction: 'dwarves', name: 'Thunderer Rifle',
      role: 'ranged', cost: 19, squadSize: 16,
      hp: 86, armor: 9, shield: 0.0, speed: 46,
      attack: 28, damageType: 'pierce', cooldown: 1.78, range: 355,
      projType: 'bolt_round', projSpeed: 620,
      radius: 8, scale: 0.94, mass: 1.2, morale: 92,
      resists: { fire: 0.75, poison: 0.9 },
      traits: ['armorPierce', 'disciplined'],
      desc: 'Black-powder rifle line firing heavy lead shots straight through armor.',
      visual: { body: 'dwarf_rifle', glow: '#ffd070' }
    },
    dwf_flamer: {
      id: 'dwf_flamer', faction: 'dwarves', name: 'Drakefire Flamer',
      role: 'ranged', cost: 36, squadSize: 10,
      hp: 96, armor: 10, shield: 0.0, speed: 46,
      attack: 25, damageType: 'fire', cooldown: 1.65, range: 210,
      projType: 'firebomb', projSpeed: 340, splash: 34,
      radius: 8.5, scale: 0.96, mass: 1.25, morale: 94,
      resists: { fire: 0.5, poison: 0.9 },
      traits: ['aoeShot', 'disciplined'],
      desc: 'Steam-powered flamethrower crew that roasts organic enemies alive!',
      visual: { body: 'dwarf_flamer', glow: '#ff8a24' }
    },
    dwf_gyro: {
      id: 'dwf_gyro', faction: 'dwarves', name: 'Clockwork Gyro',
      role: 'flying', cost: 78, squadSize: 5,
      hp: 168, armor: 12, shield: 0.0, speed: 138,
      attack: 28, damageType: 'fire', cooldown: 1.7, range: 265,
      projType: 'firebomb', projSpeed: 400, splash: 38,
      radius: 13, scale: 1.32, mass: 2.5, morale: 92,
      resists: { poison: 0.0, fire: 0.7, lightning: 1.4 },
      traits: ['flying', 'aoeShot', 'construct'],
      desc: 'Brass spinning-rotor flying machine dropping bombs onto infantry & flyers.',
      visual: { body: 'gyrocopter', glow: '#ffd070' }
    },
    dwf_colossus: {
      id: 'dwf_colossus', faction: 'dwarves', name: 'Forge Colossus',
      role: 'legendary', cost: 365, squadSize: 1,
      hp: 1680, armor: 16, shield: 0.10, speed: 42,
      attack: 72, damageType: 'fire', cooldown: 1.65, range: 48,
      mana: 100, manaRegen: 8.5,
      spells: ['steam_barrage', 'flame_wave'],
      radius: 24, scale: 2.45, mass: 16.0, morale: 100,
      resists: { fire: 0.35, poison: 0.35, pierce: 0.72, lightning: 1.45 },
      traits: ['construct', 'cleave', 'fear', 'terror', 'fearless', 'large', 'stomp'],
      desc: 'Riveted brass boiler-golem venting magma breath & lobbing mortar salvos.',
      visual: { body: 'dwarf_colossus', glow: '#ff9c33' }
    },
    dwf_runesmith: {
      id: 'dwf_runesmith', faction: 'dwarves', name: 'Runesmith',
      role: 'mage', cost: 84, squadSize: 2,
      hp: 122, armor: 13, shield: 0.16, speed: 48,
      attack: 20, damageType: 'fire', cooldown: 1.75, range: 310,
      projType: 'orb_gold', projSpeed: 400,
      mana: 115, manaRegen: 9.5,
      spells: ['steam_barrage', 'blazing_armor', 'mass_heal'],
      radius: 9, scale: 1.0, mass: 1.35, morale: 98,
      resists: { fire: 0.5, poison: 0.4 },
      traits: ['caster', 'disciplined'],
      desc: 'Master guild engineer calling brass Mortar Salvos & forging runes of armor.',
      visual: { body: 'dwarf_rune', glow: '#ffd070' }
    },

    // ========================================================
    //  COSMIC HORRORS (Eldritch Eyes, Shoggoths, Deep Sleeper)
    // ========================================================
    eld_cultist: {
      id: 'eld_cultist', faction: 'eldritch', name: 'Void Cultist',
      role: 'infantry', cost: 9, squadSize: 30,
      hp: 62, armor: 3, shield: 0.08, speed: 68,
      attack: 14, damageType: 'arcane', cooldown: 1.06, range: 20,
      radius: 7.5, scale: 0.96, mass: 0.85, morale: 100,
      resists: { arcane: 0.55, sacred: 1.45 },
      traits: ['fearless'],
      desc: 'Mindless robed fanatic shielding eldritch horrors from frontal steel.',
      visual: { body: 'cultist', glow: '#c442f5' }
    },
    eld_eye: {
      id: 'eld_eye', faction: 'eldritch', name: 'Eye of Madness',
      role: 'flying', cost: 36, squadSize: 12,
      hp: 92, armor: 5, shield: 0.0, speed: 94,
      attack: 29, damageType: 'arcane', cooldown: 1.55, range: 345,
      projType: 'orb_arcane', projSpeed: 500,
      radius: 9.5, scale: 1.12, mass: 1.0, morale: 100,
      resists: { poison: 0.0, arcane: 0.45, sacred: 1.35 },
      traits: ['flying', 'fearless', 'fear', 'armorPierce'],
      desc: 'Floating tentacled eye staring straight through armor with arcane gaze beams.',
      visual: { body: 'eld_eye', glow: '#c442f5' }
    },
    eld_shoggoth: {
      id: 'eld_shoggoth', faction: 'eldritch', name: 'Shoggoth Mass',
      role: 'infantry', cost: 72, squadSize: 8,
      hp: 270, armor: 8, shield: 0.0, speed: 62,
      attack: 36, damageType: 'blunt', cooldown: 1.25, range: 26,
      radius: 13, scale: 1.42, mass: 4.2, morale: 100,
      resists: { pierce: 0.45, blunt: 0.65, poison: 0.0, fire: 1.45, sacred: 1.3 },
      traits: ['regen', 'cleave', 'fear', 'fearless'],
      desc: 'Writhing regenerating mass of eyes and tentacles shrugging off bullets & spears.',
      visual: { body: 'shoggoth', glow: '#5cf2d6' }
    },
    eld_gaunt: {
      id: 'eld_gaunt', faction: 'eldritch', name: 'Night-Gaunt',
      role: 'flying', cost: 74, squadSize: 5,
      hp: 210, armor: 10, shield: 0.14, speed: 152,
      attack: 36, damageType: 'arcane', cooldown: 1.12, range: 26,
      radius: 12, scale: 1.26, mass: 2.1, morale: 100,
      resists: { arcane: 0.45, poison: 0.0, sacred: 1.35 },
      traits: ['flying', 'fearless', 'charge', 'fear'],
      desc: 'Faceless winged nightmare swooping onto backline commanders & Siege crews.',
      visual: { body: 'eld_gaunt', glow: '#c442f5' }
    },
    eld_sleeper: {
      id: 'eld_sleeper', faction: 'eldritch', name: 'The Deep Sleeper',
      role: 'legendary', cost: 510, squadSize: 1,
      hp: 1850, armor: 14, shield: 0.18, speed: 78,
      attack: 88, damageType: 'arcane', cooldown: 1.65, range: 60,
      mana: 140, manaRegen: 13,
      spells: ['gravity_well', 'starfall'],
      radius: 32, scale: 3.3, mass: 28.0, morale: 100,
      resists: { poison: 0.0, arcane: 0.25, pierce: 0.72, sacred: 1.35 },
      traits: ['flying', 'regen', 'cleave', 'fear', 'terror', 'fearless', 'large', 'stomp'],
      desc: 'Colossal winged tentacle-faced godling! Pulls armies into Gravity Wells & Starfalls.',
      visual: { body: 'eld_sleeper', glow: '#5cf2d6' }
    },
    eld_seer: {
      id: 'eld_seer', faction: 'eldritch', name: 'Star-Seer',
      role: 'mage', cost: 96, squadSize: 2,
      hp: 112, armor: 5, shield: 0.12, speed: 58,
      attack: 20, damageType: 'arcane', cooldown: 1.68, range: 340,
      projType: 'orb_arcane', projSpeed: 480,
      mana: 130, manaRegen: 10.5,
      spells: ['gravity_well', 'starfall', 'soul_drain'],
      radius: 9.5, scale: 1.15, mass: 1.0, morale: 100,
      resists: { arcane: 0.35, poison: 0.2, sacred: 1.4 },
      traits: ['caster', 'fearless', 'fear'],
      desc: 'Cosmic prophet tearing rifts in space with Gravity Wells and Orbital Starfall.',
      visual: { body: 'cultist', glow: '#5cf2d6' }
    },

    // ========================================================
    //  SHOGUNATE YOKAI (Samurai, Tengu Spirits, Onmyoji & Oni!)
    // ========================================================
    sam_ashigaru: {
      id: 'sam_ashigaru', faction: 'samurai', name: 'Ashigaru Yari',
      role: 'pike', cost: 13, squadSize: 26,
      hp: 116, armor: 11, shield: 0.22, speed: 64,
      attack: 23, damageType: 'pierce', cooldown: 1.02, range: 31,
      radius: 8, scale: 0.98, mass: 1.18, morale: 88,
      resists: { pierce: 0.9 },
      traits: ['antiLarge', 'disciplined', 'brace'],
      desc: 'Disciplined lacquered spearman bracing long yari pikes.',
      visual: { body: 'samurai_yari', glow: '#6cf2e0' }
    },
    sam_yumi: {
      id: 'sam_yumi', faction: 'samurai', name: 'Yumi Marksman',
      role: 'ranged', cost: 16, squadSize: 20,
      hp: 66, armor: 5, shield: 0.0, speed: 70,
      attack: 21, damageType: 'pierce', cooldown: 1.42, range: 385,
      projType: 'arrow_red', projSpeed: 520,
      radius: 7, scale: 0.96, mass: 0.85, morale: 78,
      resists: {},
      traits: ['armorPierce', 'disciplined'],
      desc: 'Skilled bowman loosing tall asymmetrical yumi arrows cleanly through plate.',
      visual: { body: 'samurai_bow', glow: '#e3b142' }
    },
    sam_samurai: {
      id: 'sam_samurai', faction: 'samurai', name: 'Katana Samurai',
      role: 'infantry', cost: 35, squadSize: 14,
      hp: 156, armor: 16, shield: 0.14, speed: 82,
      attack: 35, damageType: 'slash', cooldown: 0.84, range: 24,
      radius: 8.5, scale: 1.08, mass: 1.48, morale: 96,
      resists: { slash: 0.85, fire: 0.92 },
      traits: ['disciplined', 'charge', 'armorPierce'],
      desc: 'Clan blade-master in lacquered plate carving rapidly through armored infantry.',
      visual: { body: 'samurai', glow: '#e3b142' }
    },
    sam_tengu: {
      id: 'sam_tengu', faction: 'samurai', name: 'Tengu Blade',
      role: 'flying', cost: 50, squadSize: 6,
      hp: 190, armor: 9, shield: 0.14, speed: 152,
      attack: 35, damageType: 'slash', cooldown: 1.0, range: 27,
      radius: 11, scale: 1.18, mass: 1.9, morale: 96,
      resists: { arcane: 0.78, poison: 0.6 },
      traits: ['flying', 'charge', 'agile', 'fear'],
      desc: 'Red-masked winged folklore spirit diving swiftly onto archers and artillery.',
      visual: { body: 'tengu', wings: 'angel', glow: '#6cf2e0' }
    },
    sam_onmyoji: {
      id: 'sam_onmyoji', faction: 'samurai', name: 'Onmyoji Mystic',
      role: 'mage', cost: 86, squadSize: 2,
      hp: 102, armor: 5, shield: 0.1, speed: 58,
      attack: 19, damageType: 'arcane', cooldown: 1.7, range: 335,
      projType: 'orb_cyan', projSpeed: 420,
      mana: 125, manaRegen: 10,
      spells: ['chain_lightning', 'arcane_ward', 'healing_grove'],
      radius: 9, scale: 1.12, mass: 1.0, morale: 92,
      resists: { arcane: 0.55, lightning: 0.6, sacred: 0.75 },
      traits: ['caster', 'disciplined'],
      desc: 'Court spirit-priest unleashing Chain Lightning, Aether Shields & healing wards.',
      visual: { body: 'onmyoji', glow: '#6cf2e0' }
    },
    sam_oni: {
      id: 'sam_oni', faction: 'samurai', name: 'Shogun Oni Titan',
      role: 'legendary', cost: 330, squadSize: 1,
      hp: 1980, armor: 16, shield: 0.0, speed: 68,
      attack: 98, damageType: 'blunt', cooldown: 1.56, range: 44,
      mana: 100, manaRegen: 9,
      spells: ['hellfire_ring'],
      radius: 22, scale: 2.18, mass: 12.5, morale: 100,
      resists: { fire: 0.4, poison: 0.35, sacred: 1.35 },
      traits: ['cleave', 'fear', 'terror', 'fearless', 'large', 'stomp', 'frenzy'],
      desc: 'Towering horned folklore ogre swinging an iron kanabo & erupting in hellfire.',
      visual: { body: 'oni', glow: '#ff6e24' }
    },

    // ========================================================
    //  SPANISH TERCIOS (Pikes, Arquebus, Lancers & Culverin!)
    // ========================================================
    ter_pikeman: {
      id: 'ter_pikeman', faction: 'tercios', name: 'Tercio Pikeman',
      role: 'pike', cost: 13, squadSize: 28,
      hp: 124, armor: 14, shield: 0.24, speed: 60,
      attack: 20, damageType: 'pierce', cooldown: 1.02, range: 35,
      radius: 8, scale: 0.98, mass: 1.28, morale: 92,
      resists: { pierce: 0.88 },
      traits: ['antiLarge', 'disciplined', 'brace'],
      desc: 'Morion-helmed veteran wielding an extra-long pike to stop enemies.',
      visual: { body: 'tercio_pike', glow: '#dfb24c' }
    },
    ter_arquebus: {
      id: 'ter_arquebus', faction: 'tercios', name: 'Arquebusier',
      role: 'ranged', cost: 15, squadSize: 20,
      hp: 74, armor: 6, shield: 0.0, speed: 62,
      attack: 27, damageType: 'pierce', cooldown: 1.50, range: 350,
      projType: 'bolt_round', projSpeed: 600,
      radius: 7.5, scale: 0.96, mass: 0.9, morale: 84,
      resists: {},
      traits: ['armorPierce', 'disciplined'],
      desc: 'Matchlock gunner firing heavy lead shot that punches cleanly through armor.',
      visual: { body: 'tercio_gun', glow: '#ffbb55' }
    },
    ter_rodelero: {
      id: 'ter_rodelero', faction: 'tercios', name: 'Rodelero',
      role: 'infantry', cost: 21, squadSize: 16,
      hp: 148, armor: 15, shield: 0.44, speed: 74,
      attack: 27, damageType: 'slash', cooldown: 0.92, range: 22,
      radius: 8.5, scale: 1.04, mass: 1.38, morale: 94,
      resists: { slash: 0.86, pierce: 0.88 },
      traits: ['disciplined', 'agile'],
      desc: 'Steel-buckler swordsman darting past pikes to carve open enemy squares.',
      visual: { body: 'tercio_sword', glow: '#dfb24c' }
    },
    ter_jinete: {
      id: 'ter_jinete', faction: 'tercios', name: 'Caballero Lancer',
      role: 'cavalry', cost: 38, squadSize: 10,
      hp: 228, armor: 16, shield: 0.24, speed: 142,
      attack: 37, damageType: 'pierce', cooldown: 1.16, range: 31,
      radius: 13, scale: 1.2, mass: 3.1, morale: 94,
      resists: { fire: 0.95 },
      traits: ['charge', 'mounted', 'disciplined'],
      desc: 'Gilded steel conquistador lancer crushing exposed flanks at full gallop.',
      visual: { body: 'cavalry', mount: 'horse_armored', armorStyle: 'plate', weapon: 'lance', shield: 'round', helm: 'plume', cape: true }
    },
    ter_culverin: {
      id: 'ter_culverin', faction: 'tercios', name: 'Royal Culverin',
      role: 'ranged', cost: 92, squadSize: 3,
      hp: 195, armor: 13, shield: 0.0, speed: 24,
      attack: 162, damageType: 'fire', cooldown: 2.45, range: 590,
      projType: 'firebomb', projSpeed: 540, splash: 42,
      radius: 16, scale: 1.44, mass: 4.8, morale: 88,
      resists: { pierce: 0.65, poison: 0.2, fire: 0.9 },
      traits: ['armorPierce', 'aoeShot', 'construct'],
      desc: 'Golden siege cannon blasting dense infantry blocks & armor from across the field.',
      visual: { body: 'cannon', glow: '#ff9633' }
    },
    ter_confessor: {
      id: 'ter_confessor', faction: 'tercios', name: 'Battle Confessor',
      role: 'mage', cost: 78, squadSize: 2,
      hp: 96, armor: 6, shield: 0.15, speed: 56,
      attack: 16, damageType: 'sacred', cooldown: 1.72, range: 320,
      projType: 'orb_gold', projSpeed: 400,
      mana: 115, manaRegen: 9.5,
      spells: ['blazing_armor', 'mass_heal', 'sandstorm'],
      radius: 9, scale: 1.12, mass: 1.0, morale: 96,
      resists: { sacred: 0.45, fire: 0.85 },
      traits: ['caster', 'sacredAura', 'disciplined'],
      desc: 'Standard-bearing chaplain blessing steel ranks & calling blinding sandstorms.',
      visual: { body: 'mage', armorStyle: 'robe', weapon: 'sun_staff', helm: 'mitre', cape: true, glow: '#ffd966' }
    },

    // ========================================================
    //  STARLIGHT ORDER (Plasma-Blade Knights & Force Masters!)
    // ========================================================
    jed_padawan: {
      id: 'jed_padawan', faction: 'jedi', name: 'Initiate Blade',
      role: 'infantry', cost: 29, squadSize: 20,
      hp: 128, armor: 6, shield: 0.36, speed: 88, energyShield: 36,
      attack: 31, damageType: 'arcane', cooldown: 0.92, range: 24,
      radius: 7.5, scale: 0.98, mass: 1.0, morale: 94,
      resists: { arcane: 0.8, lightning: 1.35 },
      traits: ['agile', 'disciplined', 'armorPierce'],
      desc: 'Quick robed apprentice deflecting bolts and slicing cleanly through light armor.',
      visual: { body: 'jedi', saber: '#45f0ff', glow: '#45f0ff' }
    },
    jed_sentinel: {
      id: 'jed_sentinel', faction: 'jedi', name: 'Saber Sentinel',
      role: 'infantry', cost: 49, squadSize: 12,
      hp: 156, armor: 8, shield: 0.44, speed: 92, energyShield: 42,
      attack: 38, damageType: 'arcane', cooldown: 0.88, range: 25,
      radius: 8.5, scale: 1.06, mass: 1.3, morale: 100,
      resists: { arcane: 0.72, pierce: 0.82, lightning: 1.4 },
      traits: ['charge', 'agile', 'fearless', 'armorPierce'],
      desc: 'Twin-blade guardian lunging into heavy armor behind a deflecting energy ward.',
      visual: { body: 'jedi_dual', saber: '#5cf57a', glow: '#5cf57a' }
    },
    jed_consular: {
      id: 'jed_consular', faction: 'jedi', name: 'Order Consular',
      role: 'ranged', cost: 42, squadSize: 10,
      hp: 94, armor: 6, shield: 0.34, speed: 82, energyShield: 32,
      attack: 29, damageType: 'arcane', cooldown: 1.4, range: 315,
      projType: 'orb_cyan', projSpeed: 540,
      radius: 8.5, scale: 1.04, mass: 1.1, morale: 98,
      resists: { arcane: 0.65, lightning: 1.38 },
      traits: ['fearless', 'disciplined', 'armorPierce'],
      desc: 'Serene diplomat projecting armor-piercing energy bolts across the battle line.',
      visual: { body: 'jedi_robe', saber: '#55f0ff', glow: '#55f0ff' }
    },
    jed_guardian: {
      id: 'jed_guardian', faction: 'jedi', name: 'Starwing Knight',
      role: 'flying', cost: 78, squadSize: 5,
      hp: 180, armor: 9, shield: 0.38, speed: 152, energyShield: 28,
      attack: 36, damageType: 'arcane', cooldown: 1.05, range: 28,
      radius: 11.5, scale: 1.2, mass: 2.0, morale: 100,
      resists: { arcane: 0.7, pierce: 0.84, lightning: 1.4 },
      traits: ['flying', 'charge', 'agile', 'fearless', 'armorPierce'],
      desc: 'Vaulting plasma-blade knight leaping straight over pike walls onto backlines.',
      visual: { body: 'jedi_jump', saber: '#9d7bff', glow: '#9d7bff' }
    },
    jed_sage: {
      id: 'jed_sage', faction: 'jedi', name: 'Master Sage',
      role: 'mage', cost: 98, squadSize: 2,
      hp: 128, armor: 7, shield: 0.36, speed: 68, energyShield: 40,
      attack: 22, damageType: 'arcane', cooldown: 1.55, range: 340,
      projType: 'orb_cyan', projSpeed: 500,
      mana: 135, manaRegen: 11,
      spells: ['gravity_well', 'arcane_ward', 'emp_pulse', 'mass_heal'],
      radius: 9.5, scale: 1.15, mass: 1.2, morale: 100,
      resists: { arcane: 0.5, lightning: 1.35 },
      traits: ['caster', 'fearless', 'sacredAura'],
      desc: 'Council elder bending Gravity Wells, Aether Shields, EMP Pulses & healing light.',
      visual: { body: 'jedi_sage', saber: '#5cf57a', glow: '#45f0ff' }
    },
    jed_grandmaster: {
      id: 'jed_grandmaster', faction: 'jedi', name: 'Grandmaster Prime',
      role: 'legendary', cost: 480, squadSize: 1,
      hp: 1320, armor: 12, shield: 0.60, speed: 128, energyShield: 340,
      attack: 105, damageType: 'arcane', cooldown: 1.02, range: 28,
      mana: 130, manaRegen: 11,
      spells: ['gravity_well', 'arcane_ward', 'solar_beam'],
      radius: 10, scale: 1.14, mass: 1.55, morale: 100,
      resists: { arcane: 0.45, sacred: 0.65, pierce: 0.8, lightning: 1.45 },
      traits: ['cleave', 'agile', 'charge', 'fearless', 'fear', 'armorPierce', 'sacredAura'],
      desc: 'Blazing plasma-blade champion deflecting volleys and carving through whole ranks.',
      visual: { body: 'jedi_master', saber: '#45f0ff', glow: '#45f0ff' }
    },

    // ========================================================
    //  SAURIAN DOMINION (Lizardmen, Raptors & Apex Carnosaur!)
    // ========================================================
    liz_skink: {
      id: 'liz_skink', faction: 'lizardmen', name: 'Skink Skirmisher',
      role: 'ranged', cost: 9, squadSize: 24,
      hp: 66, armor: 4, shield: 0.16, speed: 94,
      attack: 20, damageType: 'poison', cooldown: 1.38, range: 285,
      projType: 'poison_arrow', projSpeed: 470,
      radius: 7, scale: 0.92, mass: 0.82, morale: 80,
      resists: { poison: 0.35, frost: 1.3 },
      traits: ['poisonHit', 'agile'],
      desc: 'Fleet crested scout firing venom-tipped blowdarts along exposed flanks.',
      visual: { body: 'skink', glow: '#55f29a' }
    },
    liz_saurus: {
      id: 'liz_saurus', faction: 'lizardmen', name: 'Saurus Warrior',
      role: 'infantry', cost: 19, squadSize: 18,
      hp: 148, armor: 14, shield: 0.28, speed: 64,
      attack: 25, damageType: 'slash', cooldown: 1.08, range: 24,
      radius: 9, scale: 1.08, mass: 1.95, morale: 100,
      resists: { poison: 0.55, frost: 1.25 },
      traits: ['disciplined', 'fearless', 'antiLarge'],
      desc: 'Tough jade-scaled temple guardian with obsidian clubs & unshakeable nerve.',
      visual: { body: 'saurus', glow: '#ebb438' }
    },
    liz_raptor: {
      id: 'liz_raptor', faction: 'lizardmen', name: 'Raptor Rider',
      role: 'cavalry', cost: 39, squadSize: 10,
      hp: 205, armor: 10, shield: 0.16, speed: 158,
      attack: 37, damageType: 'pierce', cooldown: 1.02, range: 29,
      radius: 13, scale: 1.24, mass: 3.0, morale: 96,
      resists: { poison: 0.5, frost: 1.28 },
      traits: ['mounted', 'charge', 'frenzy', 'armorPierce'],
      desc: 'Ferocious feathered-raptor shock pack tearing straight through armored flanks.',
      visual: { body: 'raptor_rider', glow: '#ebb438' }
    },
    liz_pteran: {
      id: 'liz_pteran', faction: 'lizardmen', name: 'Sky-Wing Skink',
      role: 'flying', cost: 42, squadSize: 6,
      hp: 142, armor: 6, shield: 0.08, speed: 142,
      attack: 31, damageType: 'poison', cooldown: 1.55, range: 260,
      projType: 'orb_green', projSpeed: 460,
      radius: 12, scale: 1.32, mass: 2.0, morale: 88,
      resists: { poison: 0.4, frost: 1.28 },
      traits: ['flying', 'poisonHit', 'agile'],
      desc: 'Gliding pterosaur rider raining venom darts from safely above the melee.',
      visual: { body: 'pterosaur', glow: '#55f29a' }
    },
    liz_oracle: {
      id: 'liz_oracle', faction: 'lizardmen', name: 'Sun-Scale Priest',
      role: 'mage', cost: 86, squadSize: 2,
      hp: 108, armor: 7, shield: 0.1, speed: 60,
      attack: 18, damageType: 'sacred', cooldown: 1.7, range: 335,
      projType: 'orb_gold', projSpeed: 410,
      mana: 125, manaRegen: 10,
      spells: ['solar_beam', 'spore_breath', 'healing_grove'],
      radius: 9.5, scale: 1.15, mass: 1.1, morale: 96,
      resists: { sacred: 0.45, poison: 0.35, frost: 1.3 },
      traits: ['caster', 'sacredAura'],
      desc: 'Golden temple seer channeling Solar Beams, Venom Spore Clouds & healing groves.',
      visual: { body: 'saurus_mage', glow: '#ebb438' }
    },
    liz_rex: {
      id: 'liz_rex', faction: 'lizardmen', name: 'Apex Carnosaur',
      role: 'legendary', cost: 320, squadSize: 1,
      hp: 2100, armor: 15, shield: 0.0, speed: 88,
      attack: 108, damageType: 'pierce', cooldown: 1.48, range: 60,
      radius: 31, scale: 3.2, mass: 26.0, morale: 100,
      resists: { poison: 0.3, pierce: 0.78, frost: 1.45 },
      traits: ['cleave', 'charge', 'fear', 'terror', 'fearless', 'large', 'stomp', 'frenzy', 'armorPierce'],
      desc: 'Colossal apex dinosaur crushing armored squares in terrifying blood-frenzy charges.',
      visual: { body: 'carnosaur', glow: '#ff6e24' }
    },

    // ========================================================
    //  ORDER OF THE GRAIL (Arthurian Knights, Pegasi & Sun-Grail Lord!)
    // ========================================================
    grl_halberd: {
      id: 'grl_halberd', faction: 'grail', name: 'Citadel Halberdier',
      role: 'pike', cost: 13, squadSize: 24,
      hp: 128, armor: 14, shield: 0.34, speed: 60,
      attack: 21, damageType: 'pierce', cooldown: 1.08, range: 32,
      radius: 8, scale: 0.98, mass: 1.32, morale: 94,
      resists: { slash: 0.88, pierce: 0.9 },
      traits: ['antiLarge', 'disciplined', 'brace'],
      desc: 'Steadfast white-steel guard bracing halberds & heraldic shields against monsters and cavalry.',
      visual: { body: 'grail_halberd', glow: '#ffe48a' }
    },
    grl_longbow: {
      id: 'grl_longbow', faction: 'grail', name: 'Realm Longbowman',
      role: 'ranged', cost: 15, squadSize: 22,
      hp: 60, armor: 4, shield: 0.0, speed: 70,
      attack: 26, damageType: 'pierce', cooldown: 1.5, range: 410,
      projType: 'arrow', projSpeed: 540,
      radius: 7, scale: 0.95, mass: 0.82, morale: 80,
      resists: {},
      traits: ['armorPierce'],
      desc: 'Yeoman archer firing disciplined volleys behind the shining steel wall.',
      visual: { body: 'grail_archer', glow: '#ffe48a' }
    },
    grl_paladin: {
      id: 'grl_paladin', faction: 'grail', name: 'Grail Paladin',
      role: 'infantry', cost: 28, squadSize: 12,
      hp: 198, armor: 17, shield: 0.38, speed: 74,
      attack: 39, damageType: 'sacred', cooldown: 0.98, range: 24,
      radius: 8.8, scale: 1.08, mass: 1.65, morale: 100,
      resists: { sacred: 0.45, fire: 0.85, arcane: 0.82 },
      traits: ['disciplined', 'fearless', 'sacredAura', 'charge', 'armorPierce'],
      desc: 'Blessed Arthurian champion whose shining blade & sacred aura bolster nearby ranks.',
      visual: { body: 'grail_paladin', glow: '#ffe48a' }
    },
    grl_knight: {
      id: 'grl_knight', faction: 'grail', name: 'Knight of the Realm',
      role: 'cavalry', cost: 40, squadSize: 10,
      hp: 250, armor: 17, shield: 0.28, speed: 148,
      attack: 46, damageType: 'pierce', cooldown: 1.18, range: 32,
      radius: 13.5, scale: 1.24, mass: 3.6, morale: 96,
      resists: { slash: 0.85, fire: 0.9 },
      traits: ['mounted', 'charge', 'disciplined'],
      desc: 'Heavy barded warhorse lancer hurling infantry skyward on thunderous charges.',
      visual: { body: 'grail_knight', glow: '#ffe48a' }
    },
    grl_damsel: {
      id: 'grl_damsel', faction: 'grail', name: 'Pegasus Knight',
      role: 'flying', cost: 58, squadSize: 5,
      hp: 205, armor: 13, shield: 0.22, speed: 158,
      attack: 44, damageType: 'sacred', cooldown: 1.22, range: 33,
      radius: 13.5, scale: 1.32, mass: 2.8, morale: 100,
      resists: { sacred: 0.35, arcane: 0.78, fire: 0.8 },
      traits: ['flying', 'mounted', 'charge', 'antiLarge', 'fearless'],
      desc: 'Winged white steed & royal knight diving straight past pikes onto enemies.',
      visual: { body: 'grail_pegasus', glow: '#ffe48a' }
    },
    grl_champion: {
      id: 'grl_champion', faction: 'grail', name: 'Sun-Grail Lord',
      role: 'legendary', cost: 280, squadSize: 1,
      hp: 1500, armor: 18, shield: 0.36, speed: 136,
      attack: 94, damageType: 'sacred', cooldown: 1.16, range: 35,
      mana: 115, manaRegen: 10,
      spells: ['blazing_armor', 'sunburst', 'mass_heal'],
      radius: 14.5, scale: 1.3, mass: 4.4, morale: 100,
      resists: { sacred: 0.25, arcane: 0.7, fire: 0.65, poison: 0.4 },
      traits: ['mounted', 'charge', 'cleave', 'sacredAura', 'fearless', 'fear', 'disciplined', 'armorPierce'],
      desc: 'Golden-crowned high king astride a radiant charger, shattering lines & blessing armies.',
      visual: { body: 'grail_lord', glow: '#ffe48a' }
    },

    // ========================================================
    //  CRIMSON COVENANT (Vampires, Life Drain & Bat Transformations!)
    // ========================================================
    vam_thrall: {
      id: 'vam_thrall', faction: 'vampires', name: 'Blood Thrall',
      role: 'infantry', cost: 9, squadSize: 28,
      hp: 69, armor: 4, shield: 0.08, speed: 78,
      attack: 16, damageType: 'slash', cooldown: 1.08, range: 21,
      radius: 7.5, scale: 0.96, mass: 0.92, morale: 100,
      resists: { poison: 0.3, sacred: 1.45, fire: 1.25 },
      traits: ['lifeDrain', 'fearless', 'agile'],
      desc: 'Pale night-stalker slashing rapidly to siphon fresh blood from living foes.',
      visual: { body: 'vamp_thrall', glow: '#ff3b5c' }
    },
    vam_crossbow: {
      id: 'vam_crossbow', faction: 'vampires', name: 'Dusk Arbalest',
      role: 'ranged', cost: 16, squadSize: 20,
      hp: 71, armor: 6, shield: 0.0, speed: 66,
      attack: 26, damageType: 'pierce', cooldown: 1.58, range: 355,
      projType: 'arrow_red', projSpeed: 560,
      radius: 7.5, scale: 0.96, mass: 0.9, morale: 92,
      resists: { poison: 0.4, sacred: 1.4 },
      traits: ['armorPierce', 'fearless'],
      desc: 'Gothic hooded crossbowman loosing heavy crimson-tipped bolts through armor.',
      visual: { body: 'vamp_crossbow', glow: '#ff3b5c' }
    },
    vam_noble: {
      id: 'vam_noble', faction: 'vampires', name: 'Vampire Duelist',
      role: 'infantry', cost: 44, squadSize: 12,
      hp: 155, armor: 11, shield: 0.16, speed: 94,
      attack: 38, damageType: 'slash', cooldown: 0.88, range: 24,
      radius: 8.5, scale: 1.06, mass: 1.35, morale: 100,
      resists: { poison: 0.2, arcane: 0.8, sacred: 1.5, fire: 1.3 },
      traits: ['transform', 'lifeDrain', 'agile', 'charge', 'fearless', 'armorPierce'],
      transform: {
        mode: 'bat_swoop',
        triggerDist: 175,
        exitDist: 72,
        formKey: 'alt_vamp_bat',
        label: 'Shadow Bat',
        callout: 'BATS!',
        flying: true,
        speedMult: 1.62,
        atkMult: 1.0
      },
      desc: 'Aristocratic blood-blade transforming into a flying Shadow Bat over walls to ambush backlines!',
      visual: { body: 'vamp_noble', glow: '#ff3b5c' }
    },
    vam_knight: {
      id: 'vam_knight', faction: 'vampires', name: 'Blood Knight',
      role: 'cavalry', cost: 46, squadSize: 10,
      hp: 221, armor: 15, shield: 0.22, speed: 146,
      attack: 44, damageType: 'pierce', cooldown: 1.18, range: 32,
      radius: 13.5, scale: 1.24, mass: 3.6, morale: 100,
      resists: { poison: 0.2, sacred: 1.45, fire: 1.25 },
      traits: ['mounted', 'charge', 'lifeDrain', 'fear', 'fearless', 'armorPierce'],
      desc: 'Crimson-armored vampire lancer riding an undead Nightmare steed in terrifying charges.',
      visual: { body: 'vamp_knight', glow: '#ff3b5c' }
    },
    vam_matron: {
      id: 'vam_matron', faction: 'vampires', name: 'Nocturne Countess',
      role: 'mage', cost: 78, squadSize: 2,
      hp: 136, armor: 6, shield: 0.14, speed: 62,
      attack: 25, damageType: 'arcane', cooldown: 1.62, range: 340,
      projType: 'orb_arcane', projSpeed: 460,
      mana: 130, manaRegen: 10.5,
      spells: ['blood_swarm', 'soul_drain', 'raise_dead'],
      radius: 9.5, scale: 1.14, mass: 1.0, morale: 100,
      resists: { arcane: 0.55, poison: 0.15, sacred: 1.5, fire: 1.3 },
      traits: ['caster', 'lifeDrain', 'fear', 'fearless'],
      desc: 'Scarlet-gowned blood sorceress summoning Crimson Bat Storms, Soul Drains & skeletons.',
      visual: { body: 'vamp_matron', glow: '#ff3b5c' }
    },
    vam_count: {
      id: 'vam_count', faction: 'vampires', name: 'Crimson Count',
      role: 'legendary', cost: 275, squadSize: 1,
      hp: 1530, armor: 15, shield: 0.24, speed: 96,
      attack: 84, damageType: 'slash', cooldown: 1.10, range: 28,
      mana: 110, manaRegen: 10,
      spells: ['blood_swarm', 'soul_drain'],
      radius: 10.5, scale: 1.16, mass: 1.85, morale: 100,
      resists: { poison: 0.0, arcane: 0.55, sacred: 1.48, fire: 1.25 },
      traits: ['transform', 'lifeDrain', 'cleave', 'fear', 'fearless', 'charge', 'armorPierce'],
      transform: {
        mode: 'low_hp',
        hpThreshold: 0.55,
        formKey: 'alt_vamp_horror',
        label: 'Dread Bat-Horror',
        callout: 'AWAKEN!',
        flying: true,
        speedMult: 1.38,
        atkMult: 1.24,
        massMult: 5.6,
        radiusAdd: 12,
        rangeAdd: 18,
        healPct: 0.16,
        addTraits: ['flying', 'terror', 'cleave', 'large']
      },
      desc: 'Regal Vampire Lord who transforms below 55% HP into a colossal winged Dread Bat-Horror!',
      visual: { body: 'vamp_count', glow: '#ff3b5c' }
    },

    // ========================================================
    //  TEMPORAL TESTING REALM (Future Unique Units)
    // ========================================================
    tmp_superman: {
      id: 'tmp_superman', faction: 'temporal', name: 'Superman',
      role: 'unique', unique: true, uniqueLabel: 'One per team', cost: 1800, squadSize: 1,
      hp: 5200, armor: 30, shield: 0.20, speed: 210,
      attack: 260, damageType: 'blunt', cooldown: 0.82, range: 38,
      energyShield: 900,
      mana: 80, manaRegen: 10,
      spells: ['solar_beam'],
      radius: 17, scale: 1.55, mass: 18.0, morale: 100,
      resists: { blunt: 0.55, pierce: 0.35, slash: 0.55, fire: 0.25, frost: 0.25, lightning: 0.35, sacred: 0.55, poison: 0.05, arcane: 0.45 },
      traits: ['unique', 'flying', 'fearless', 'large', 'cleave', 'charge', 'antiLarge', 'armorPierce', 'stomp', 'regen'],
      abilities: [
        { id: 'solar_vision', name: 'Solar Heat Vision', desc: 'Long-range superheated attacks pierce armor and tear through dense ranks.' },
        { id: 'godlike_strength', name: 'Godlike Strength', desc: 'Cleave strikes scatter armies and heavy charges launch entire formations.' },
        { id: 'solar_resilience', name: 'Solar Resilience', desc: 'Regenerates health and carries exceptional physical and elemental protection.' }
      ],
      desc: 'A singular alien champion whose speed, strength and invulnerability redefine the battlefield.',
      visual: { body: 'human', armorStyle: 'super_suit', weapon: 'punch', cape: true, helm: 'none', glow: '#66b7ff' }
    },

    // ========================================================
    //  GRANDE ARMÉE (Napoleonic Muskets, Dragoons & Artillery)
    // ========================================================
    nap_grenadier: {
      id: 'nap_grenadier', faction: 'napoleonic', name: 'Old Guard Grenadier',
      role: 'pike', cost: 15, squadSize: 24,
      hp: 128, armor: 11, shield: 0.22, speed: 62,
      attack: 23, damageType: 'pierce', cooldown: 1.04, range: 32,
      radius: 8, scale: 1.02, mass: 1.35, morale: 100,
      resists: { pierce: 0.88 },
      traits: ['antiLarge', 'disciplined', 'brace', 'fearless'],
      desc: 'Tall bearskin-capped Guard infantry holding steadfast behind gleaming bayonets.',
      visual: { body: 'nap_bearskin', glow: '#ffd670' }
    },
    nap_fusilier: {
      id: 'nap_fusilier', faction: 'napoleonic', name: 'Line Fusilier',
      role: 'ranged', cost: 15, squadSize: 22,
      hp: 68, armor: 4, shield: 0.0, speed: 66,
      attack: 28, damageType: 'pierce', cooldown: 1.55, range: 430,
      projType: 'bolt_round', projSpeed: 640,
      radius: 7.2, scale: 0.96, mass: 0.88, morale: 86,
      resists: {},
      traits: ['armorPierce', 'disciplined'],
      desc: 'Disciplined musket line delivering crisp long-distance flintlock volleys.',
      visual: { body: 'tercio_gun', armorStyle: 'light', weapon: 'gun', glow: '#ffd670' }
    },
    nap_voltigeur: {
      id: 'nap_voltigeur', faction: 'napoleonic', name: 'Voltigeur Skirmisher',
      role: 'ranged', cost: 21, squadSize: 16,
      hp: 74, armor: 5, shield: 0.08, speed: 86,
      attack: 31, damageType: 'pierce', cooldown: 1.40, range: 455,
      projType: 'bolt_round', projSpeed: 680,
      radius: 7.2, scale: 0.96, mass: 0.85, morale: 88,
      resists: {},
      traits: ['agile', 'armorPierce', 'disciplined'],
      desc: 'Swift rifled light infantry harassing officers and artillery from extreme range.',
      visual: { body: 'tercio_gun', armorStyle: 'light', weapon: 'gun', glow: '#78e8ff' }
    },
    nap_dragoon: {
      id: 'nap_dragoon', faction: 'napoleonic', name: 'Imperial Dragoon',
      role: 'cavalry', cost: 38, squadSize: 10,
      hp: 224, armor: 13, shield: 0.16, speed: 154,
      attack: 40, damageType: 'slash', cooldown: 1.08, range: 30,
      radius: 13, scale: 1.2, mass: 3.1, morale: 92,
      resists: { slash: 0.88 },
      traits: ['mounted', 'charge', 'disciplined'],
      desc: 'Plumed brass-helmed horseman sabering straight through exposed flanks & gun lines.',
      visual: { body: 'cavalry', mount: 'horse_armored', armorStyle: 'plate', weapon: 'lance', shield: 'none', helm: 'plume', cape: true, glow: '#ffd670' }
    },
    nap_battery: {
      id: 'nap_battery', faction: 'napoleonic', name: 'Gribeauval Battery',
      role: 'ranged', cost: 92, squadSize: 3,
      hp: 185, armor: 12, shield: 0.0, speed: 24,
      attack: 168, damageType: 'fire', cooldown: 2.38, range: 620,
      projType: 'firebomb', projSpeed: 580, splash: 42,
      radius: 16, scale: 1.44, mass: 4.8, morale: 90,
      resists: { pierce: 0.65, poison: 0.2 },
      traits: ['armorPierce', 'aoeShot', 'construct'],
      desc: 'Long-range bronze field battery tearing wide lanes through tight formations.',
      visual: { body: 'cannon', glow: '#ffaa44' }
    },
    nap_marshal: {
      id: 'nap_marshal', faction: 'napoleonic', name: 'Grand Marshal',
      role: 'legendary', cost: 245, squadSize: 1,
      hp: 1440, armor: 15, shield: 0.26, speed: 134,
      attack: 86, damageType: 'slash', cooldown: 1.12, range: 32,
      mana: 120, manaRegen: 10.5,
      spells: ['steam_barrage', 'blazing_armor', 'mass_heal'],
      radius: 14, scale: 1.24, mass: 4.2, morale: 100,
      resists: { fire: 0.8, arcane: 0.85 },
      traits: ['mounted', 'charge', 'disciplined', 'fearless', 'sacredAura', 'fear', 'armorPierce'],
      desc: 'Golden-epaulette commander on a white charger calling artillery barrages & rallying troops.',
      visual: { body: 'grail_lord', glow: '#ffd670' }
    },

    // ========================================================
    //  NIGHT-CHROME SYNDICATE (Cyberpunk Cyborgs & Mantis Blades)
    // ========================================================
    cyb_merc: {
      id: 'cyb_merc', faction: 'cyberpunk', name: 'Chrome Runner',
      role: 'infantry', cost: 16, squadSize: 24,
      hp: 78, armor: 6, shield: 0.10, speed: 92, energyShield: 10,
      attack: 18, damageType: 'slash', cooldown: 0.98, range: 22,
      radius: 7.5, scale: 0.98, mass: 1.0, morale: 92,
      resists: { poison: 0.45, lightning: 1.38 },
      traits: ['agile', 'armorPierce'],
      desc: 'Sub-dermal street merc darting through fire with glowing monowire edges.',
      visual: { body: 'jedi', saber: '#ff3fb4', glow: '#3ef0ff' }
    },
    cyb_smartgun: {
      id: 'cyb_smartgun', faction: 'cyberpunk', name: 'Smart-Gun Solo',
      role: 'ranged', cost: 26, squadSize: 18,
      hp: 64, armor: 6, shield: 0.0, speed: 76, energyShield: 12,
      attack: 22, damageType: 'pierce', cooldown: 1.38, range: 345,
      projType: 'plasma_bolt', projSpeed: 640,
      radius: 7.8, scale: 1.0, mass: 1.05, morale: 90,
      resists: { poison: 0.4, lightning: 1.4 },
      traits: ['armorPierce', 'agile'],
      desc: 'Augmented marksman firing smart-linked hyper-velocity rounds past armor.',
      visual: { body: 'marine_scout', glow: '#3ef0ff' }
    },
    cyb_mantis: {
      id: 'cyb_mantis', faction: 'cyberpunk', name: 'Mantis Assassin',
      role: 'infantry', cost: 44, squadSize: 12,
      hp: 122, armor: 7, shield: 0.18, speed: 134, energyShield: 18,
      attack: 34, damageType: 'slash', cooldown: 0.86, range: 25,
      radius: 8.5, scale: 1.06, mass: 1.35, morale: 100,
      resists: { poison: 0.3, lightning: 1.42 },
      traits: ['agile', 'charge', 'frenzy', 'fearless', 'armorPierce'],
      desc: 'Sandevistan cyber-blade killer slashing in blinding neon blurs through heavy plate.',
      visual: { body: 'jedi_dual', saber: '#ff3fb4', glow: '#ff3fb4' }
    },
    cyb_trauma: {
      id: 'cyb_trauma', faction: 'cyberpunk', name: 'Combat AV Gunship',
      role: 'flying', cost: 76, squadSize: 5,
      hp: 158, armor: 11, shield: 0.0, speed: 142, energyShield: 18,
      attack: 24, damageType: 'fire', cooldown: 1.75, range: 265,
      projType: 'missile', projSpeed: 510, splash: 32,
      radius: 13, scale: 1.34, mass: 2.8, morale: 100,
      resists: { poison: 0.0, lightning: 1.45, pierce: 0.86 },
      traits: ['flying', 'construct', 'aoeShot', 'fearless'],
      desc: 'Armored VTOL extraction craft hovering overhead firing suppression rockets.',
      visual: { body: 'jet_mech', glow: '#ff3fb4' }
    },
    cyb_netrunner: {
      id: 'cyb_netrunner', faction: 'cyberpunk', name: 'Cyber Netrunner',
      role: 'mage', cost: 86, squadSize: 2,
      hp: 112, armor: 6, shield: 0.14, speed: 68, energyShield: 42,
      attack: 20, damageType: 'lightning', cooldown: 1.55, range: 350,
      projType: 'arc_bolt', projSpeed: 560,
      mana: 135, manaRegen: 11,
      spells: ['emp_pulse', 'chain_lightning', 'arcane_ward'],
      radius: 9, scale: 1.08, mass: 1.0, morale: 96,
      resists: { lightning: 0.65, poison: 0.35 },
      traits: ['caster', 'fearless'],
      desc: 'Neural hacker overloading enemy shields and frying squads with quickhacks.',
      visual: { body: 'marine_chaplain', glow: '#3ef0ff' }
    },
    cyb_smashborg: {
      id: 'cyb_smashborg', faction: 'cyberpunk', name: 'Chrome Juggernaut',
      role: 'legendary', cost: 375, squadSize: 1,
      hp: 1380, armor: 15, shield: 0.12, speed: 74, energyShield: 140,
      attack: 68, damageType: 'blunt', cooldown: 1.62, range: 46,
      mana: 120, manaRegen: 10,
      spells: ['missile_barrage', 'rail_beam'],
      radius: 22, scale: 2.15, mass: 14.5, morale: 100,
      resists: { poison: 0.0, pierce: 0.66, slash: 0.72, lightning: 1.48 },
      traits: ['construct', 'cleave', 'fear', 'terror', 'fearless', 'large', 'stomp', 'armorPierce'],
      desc: 'Full-conversion cyber-borg brute crushing lines with shoulder rockets & rail-beam.',
      visual: { body: 'dreadnought', glow: '#ff3fb4' }
    },

    // ========================================================
    //  IRON EAGLE CORPS (WW2 Axis-Inspired Combined Arms)
    // ========================================================
    ax_trooper: {
      id: 'ax_trooper', faction: 'axis', name: 'Grenadier Rifle',
      role: 'ranged', cost: 15, squadSize: 24,
      hp: 74, armor: 6, shield: 0.0, speed: 64,
      attack: 20, damageType: 'pierce', cooldown: 1.46, range: 350,
      projType: 'bolt_round', projSpeed: 640,
      radius: 7.4, scale: 0.96, mass: 0.95, morale: 90,
      resists: { pierce: 0.92 },
      traits: ['disciplined', 'brace', 'armorPierce'],
      desc: 'Field-grey rifleman firing steady bolt-action volleys from prepared cover.',
      visual: { body: 'tercio_gun', glow: '#d6b15c' }
    },
    ax_mgteam: {
      id: 'ax_mgteam', faction: 'axis', name: 'Heavy MG Crew',
      role: 'ranged', cost: 28, squadSize: 14,
      hp: 76, armor: 6, shield: 0.0, speed: 44,
      attack: 14, damageType: 'pierce', cooldown: 0.78, range: 370,
      projType: 'bolt_round', projSpeed: 680,
      radius: 8.5, scale: 1.0, mass: 1.25, morale: 92,
      resists: {},
      traits: ['disciplined', 'armorPierce'],
      desc: 'Rapid-fire suppression machine gun tearing cleanly through dense charges.',
      visual: { body: 'ax_mg', glow: '#ff9b40' }
    },
    ax_panzerfaust: {
      id: 'ax_panzerfaust', faction: 'axis', name: 'AT Faust Squad',
      role: 'ranged', cost: 36, squadSize: 10,
      hp: 92, armor: 8, shield: 0.0, speed: 62,
      attack: 44, damageType: 'fire', cooldown: 2.35, range: 260,
      projType: 'missile', projSpeed: 480, splash: 32,
      radius: 8.5, scale: 1.02, mass: 1.15, morale: 94,
      resists: { fire: 0.85 },
      traits: ['antiLarge', 'armorPierce', 'aoeShot', 'disciplined'],
      desc: 'Anti-armor shaped-charge troopers devastating giants, walkers and heavy tanks.',
      visual: { body: 'ax_faust', glow: '#ff9b40' }
    },
    ax_stuka: {
      id: 'ax_stuka', faction: 'axis', name: 'Iron Dive-Bomber',
      role: 'flying', cost: 86, squadSize: 4,
      hp: 178, armor: 10, shield: 0.0, speed: 158,
      attack: 32, damageType: 'fire', cooldown: 2.3, range: 270,
      projType: 'firebomb', projSpeed: 500, splash: 46,
      radius: 14, scale: 1.44, mass: 3.4, morale: 96,
      resists: { poison: 0.0, lightning: 1.35 },
      traits: ['flying', 'construct', 'aoeShot', 'fear', 'fearless'],
      desc: 'Screaming monoplane dive-bomber dropping heavy HE ordnance onto tight blocks.',
      visual: { body: 'gyrocopter', glow: '#ff9b40' }
    },
    ax_officer: {
      id: 'ax_officer', faction: 'axis', name: 'Artillery Spotter',
      role: 'mage', cost: 82, squadSize: 2,
      hp: 110, armor: 8, shield: 0.08, speed: 60,
      attack: 18, damageType: 'pierce', cooldown: 1.65, range: 350,
      projType: 'bolt_round', projSpeed: 620,
      mana: 120, manaRegen: 10,
      spells: ['missile_barrage', 'orbital_strike', 'blazing_armor'],
      radius: 9, scale: 1.04, mass: 1.0, morale: 96,
      resists: {},
      traits: ['caster', 'disciplined'],
      desc: 'Radio forward observer calling heavy howitzer salvos & smoke-screen wards.',
      visual: { body: 'tercio_pike', glow: '#d6b15c' }
    },
    ax_tiger: {
      id: 'ax_tiger', faction: 'axis', name: 'Heavy Panzer Tank',
      role: 'legendary', cost: 460, squadSize: 1,
      hp: 1580, armor: 17, shield: 0.0, speed: 38,
      attack: 76, damageType: 'fire', cooldown: 2.45, range: 295,
      projType: 'firebomb', projSpeed: 560, splash: 38,
      mana: 90, manaRegen: 8,
      spells: ['steam_barrage'],
      radius: 25, scale: 2.1, mass: 22.0, morale: 100,
      resists: { pierce: 0.78, slash: 0.80, poison: 0.0, fire: 0.78, lightning: 1.45 },
      traits: ['construct', 'fearless', 'fear', 'terror', 'aoeShot', 'armorPierce', 'large', 'stomp'],
      desc: 'Thick steel-plated heavy tank shrugging off small arms & shattering lines with 88mm HE.',
      visual: { body: 'spider_tank', glow: '#ff9b40' }
    },

    // ========================================================
    //  JADE DYNASTY (Chinese Warriors & Dragon Transformations!)
    // ========================================================
    chi_ji: {
      id: 'chi_ji', faction: 'celestial', name: 'Jade Ji Halberdier',
      role: 'pike', cost: 13, squadSize: 26,
      hp: 124, armor: 12, shield: 0.24, speed: 62,
      attack: 20, damageType: 'pierce', cooldown: 1.06, range: 33,
      radius: 8, scale: 0.98, mass: 1.24, morale: 92,
      resists: { pierce: 0.9 },
      traits: ['antiLarge', 'disciplined', 'brace'],
      desc: 'Imperial lacquered halberdier bracing gilded ji polearms against beast charges.',
      visual: { body: 'samurai_yari', glow: '#4ff5b4' }
    },
    chi_chukonu: {
      id: 'chi_chukonu', faction: 'celestial', name: 'Cho-Ko-Nu Repeater',
      role: 'ranged', cost: 18, squadSize: 20,
      hp: 74, armor: 5, shield: 0.0, speed: 70,
      attack: 18, damageType: 'pierce', cooldown: 0.92, range: 325,
      projType: 'arrow_green', projSpeed: 540,
      radius: 7.2, scale: 0.96, mass: 0.85, morale: 84,
      resists: {},
      traits: ['armorPierce', 'disciplined'],
      desc: 'Repeating-crossbow marksman unleashing a blistering storm of bolts.',
      visual: { body: 'samurai_bow', glow: '#4ff5b4' }
    },
    chi_guandao: {
      id: 'chi_guandao', faction: 'celestial', name: 'Dragon-Blood Hero',
      role: 'infantry', cost: 38, squadSize: 10,
      hp: 192, armor: 13, shield: 0.14, speed: 84,
      attack: 40, damageType: 'slash', cooldown: 0.92, range: 26,
      radius: 9, scale: 1.08, mass: 1.55, morale: 100,
      resists: { fire: 0.65, lightning: 0.78 },
      traits: ['transform', 'cleave', 'charge', 'disciplined', 'fearless', 'armorPierce'],
      transform: {
        mode: 'low_hp',
        hpThreshold: 0.60,
        formKey: 'alt_jade_drake',
        label: 'Jade River Drake',
        callout: 'ASCEND!',
        color: '#4ff5b4',
        icon: '🐲',
        flying: true,
        speedMult: 1.52,
        atkMult: 1.28,
        massMult: 2.2,
        radiusAdd: 4,
        rangeAdd: 10,
        healPct: 0.22,
        addTraits: ['flying', 'fear', 'cleave']
      },
      desc: 'Elite Guan-Dao champion who ascends below 60% HP into a soaring Jade River Drake!',
      visual: { body: 'samurai', glow: '#4ff5b4' }
    },
    chi_lancer: {
      id: 'chi_lancer', faction: 'celestial', name: 'Jade Steppe Lancer',
      role: 'cavalry', cost: 44, squadSize: 10,
      hp: 220, armor: 13, shield: 0.18, speed: 152,
      attack: 40, damageType: 'pierce', cooldown: 1.12, range: 30,
      radius: 13, scale: 1.2, mass: 3.1, morale: 94,
      resists: { fire: 0.85 },
      traits: ['mounted', 'charge', 'agile', 'disciplined'],
      desc: 'Armored silk-plumed horse lancer smashing exposed lines at full gallop.',
      visual: { body: 'cavalry', mount: 'horse_armored', armorStyle: 'plate', weapon: 'lance', shield: 'none', helm: 'plume', cape: true, glow: '#4ff5b4' }
    },
    chi_taoist: {
      id: 'chi_taoist', faction: 'celestial', name: 'Celestial Taoist',
      role: 'mage', cost: 84, squadSize: 2,
      hp: 106, armor: 5, shield: 0.12, speed: 60,
      attack: 19, damageType: 'lightning', cooldown: 1.65, range: 340,
      projType: 'orb_cyan', projSpeed: 460,
      mana: 125, manaRegen: 10,
      spells: ['chain_lightning', 'healing_grove', 'arcane_ward'],
      radius: 9, scale: 1.12, mass: 1.0, morale: 96,
      resists: { lightning: 0.55, arcane: 0.65 },
      traits: ['caster', 'disciplined'],
      desc: 'Imperial mystic calling jade Chain Lightning, wards & soothing celestial mist.',
      visual: { body: 'onmyoji', glow: '#4ff5b4' }
    },
    chi_emperor: {
      id: 'chi_emperor', faction: 'celestial', name: 'Dragon Sovereign',
      role: 'legendary', cost: 345, squadSize: 1,
      hp: 1680, armor: 16, shield: 0.28, speed: 92,
      attack: 92, damageType: 'sacred', cooldown: 1.14, range: 32,
      mana: 130, manaRegen: 11,
      spells: ['chain_lightning', 'flame_wave'],
      radius: 12, scale: 1.24, mass: 2.2, morale: 100,
      resists: { fire: 0.28, lightning: 0.4, sacred: 0.6 },
      traits: ['transform', 'cleave', 'sacredAura', 'fear', 'fearless', 'charge', 'armorPierce'],
      transform: {
        mode: 'low_hp',
        hpThreshold: 0.65,
        formKey: 'alt_jade_dragon',
        label: 'Celestial Lung Dragon',
        callout: 'DRAGON!',
        color: '#4ff5b4',
        icon: '🐲',
        flying: true,
        speedMult: 1.44,
        atkMult: 1.32,
        massMult: 8.5,
        radiusAdd: 16,
        rangeAdd: 26,
        healPct: 0.24,
        addTraits: ['flying', 'terror', 'cleave', 'large', 'stomp']
      },
      desc: 'Golden Emperor who transforms below 65% HP into a colossal flying Jade Celestial Dragon!',
      visual: { body: 'jedi_master', saber: '#4ff5b4', glow: '#f0be4a' }
    },

    // ========================================================
    //  AURELIA HIGH ELVES (Ithilmar Plate, Phoenix & Star Dragon!)
    // ========================================================
    hel_spear: {
      id: 'hel_spear', faction: 'highelves', name: 'Aurelia Spearman',
      role: 'pike', cost: 14, squadSize: 24,
      hp: 120, armor: 13, shield: 0.36, speed: 70,
      attack: 21, damageType: 'pierce', cooldown: 1.02, range: 33,
      radius: 7.8, scale: 0.98, mass: 1.18, morale: 94,
      resists: { arcane: 0.85, pierce: 0.88 },
      traits: ['antiLarge', 'disciplined', 'brace', 'agile'],
      desc: 'Shining white-and-sapphire shield-wall holding steady with razor-long ithilmar spears.',
      visual: { body: 'grail_halberd', glow: '#7de8ff' }
    },
    hel_archer: {
      id: 'hel_archer', faction: 'highelves', name: 'Seaguard Archer',
      role: 'ranged', cost: 16, squadSize: 22,
      hp: 74, armor: 5, shield: 0.08, speed: 74,
      attack: 26, damageType: 'pierce', cooldown: 1.44, range: 440,
      projType: 'arrow', projSpeed: 560,
      radius: 7.2, scale: 0.96, mass: 0.85, morale: 88,
      resists: { arcane: 0.88 },
      traits: ['armorPierce', 'agile', 'disciplined'],
      desc: 'Elven longbowman loosing silver-fletched armor-piercing volleys across the field.',
      visual: { body: 'grail_archer', glow: '#7de8ff' }
    },
    hel_swordmaster: {
      id: 'hel_swordmaster', faction: 'highelves', name: 'Tower Swordmaster',
      role: 'infantry', cost: 28, squadSize: 12,
      hp: 166, armor: 14, shield: 0.24, speed: 88,
      attack: 39, damageType: 'slash', cooldown: 0.84, range: 26,
      radius: 8.5, scale: 1.06, mass: 1.38, morale: 98,
      resists: { arcane: 0.78, fire: 0.88 },
      traits: ['agile', 'disciplined', 'charge', 'armorPierce', 'fearless'],
      desc: 'White-plumed greatsword master carving effortlessly through enemy plate and shields.',
      visual: { body: 'grail_paladin', glow: '#7de8ff' }
    },
    hel_silverhelm: {
      id: 'hel_silverhelm', faction: 'highelves', name: 'Silver Helm Rider',
      role: 'cavalry', cost: 48, squadSize: 10,
      hp: 228, armor: 16, shield: 0.26, speed: 158,
      attack: 44, damageType: 'pierce', cooldown: 1.12, range: 32,
      radius: 13.5, scale: 1.24, mass: 3.4, morale: 96,
      resists: { arcane: 0.82 },
      traits: ['mounted', 'charge', 'disciplined', 'agile'],
      desc: 'Gleaming heavy cavalry mounted on swift white ithilmar-barded elven steeds.',
      visual: { body: 'grail_knight', glow: '#7de8ff' }
    },
    hel_phoenix: {
      id: 'hel_phoenix', faction: 'highelves', name: 'Sun-Crest Phoenix',
      role: 'flying', cost: 78, squadSize: 4,
      hp: 188, armor: 8, shield: 0.0, speed: 146,
      attack: 32, damageType: 'fire', cooldown: 1.62, range: 235,
      projType: 'firebomb', projSpeed: 460, splash: 38,
      radius: 15, scale: 1.55, mass: 3.5, morale: 100,
      resists: { fire: 0.12, sacred: 0.5, arcane: 0.7 },
      traits: ['flying', 'aoeShot', 'fear', 'fearless', 'regen'],
      desc: 'Blazing immortal sky-bird showering sacred embers and rallying Aurelian skies.',
      visual: { body: 'dragon_small', armorStyle: 'scales_phoenix', glow: '#ffe48a' }
    },
    hel_dragonmage: {
      id: 'hel_dragonmage', faction: 'highelves', name: 'Star-Dragon Archmage',
      role: 'legendary', cost: 485, squadSize: 1,
      hp: 2400, armor: 14, shield: 0.12, speed: 102, energyShield: 140,
      attack: 86, damageType: 'fire', cooldown: 1.72, range: 62,
      mana: 140, manaRegen: 13,
      spells: ['flame_wave', 'solar_beam', 'arcane_ward'],
      radius: 33, scale: 3.35, mass: 29.0, morale: 100,
      resists: { fire: 0.1, arcane: 0.35, sacred: 0.55, frost: 1.3, pierce: 0.90 },
      traits: ['flying', 'caster', 'cleave', 'fear', 'terror', 'fearless', 'large', 'stomp', 'armorPierce'],
      desc: 'Radiant High Elf Archmage astride a colossal Star Dragon unleashing fire & solar beams!',
      visual: { body: 'dragon', glow: '#7de8ff' }
    },

    // ========================================================
    //  BLOODMOON PACK (Wolves, Dire Hounds & Werewolves!)
    // ========================================================
    lyc_pup: {
      id: 'lyc_pup', faction: 'lycan', name: 'Bloodmoon Wolf',
      role: 'infantry', cost: 9, squadSize: 28,
      hp: 76, armor: 4, shield: 0.0, speed: 122,
      attack: 16, damageType: 'slash', cooldown: 0.90, range: 20,
      radius: 7.4, scale: 0.96, mass: 0.92, morale: 96,
      resists: { frost: 0.72, fire: 1.18 },
      traits: ['agile', 'charge', 'fearless'],
      desc: 'Snarling grey-pelt wolves sprinting in tight packs to overwhelm loose flanks.',
      visual: { body: 'lyc_wolf', glow: '#ff5e5e' }
    },
    lyc_hunter: {
      id: 'lyc_hunter', faction: 'lycan', name: 'Silverfang Stalker',
      role: 'ranged', cost: 16, squadSize: 18,
      hp: 96, armor: 5, shield: 0.0, speed: 82,
      attack: 31, damageType: 'pierce', cooldown: 1.44, range: 345,
      projType: 'arrow', projSpeed: 540,
      radius: 7.4, scale: 0.96, mass: 0.88, morale: 88,
      resists: { frost: 0.78 },
      traits: ['agile', 'armorPierce'],
      desc: 'Fur-cloaked pack hunter loosing barbed bone bolts at exposed backlines.',
      visual: { body: 'vamp_crossbow', glow: '#ff5e5e' }
    },
    lyc_direwolf: {
      id: 'lyc_direwolf', faction: 'lycan', name: 'Dire Wolf Rider',
      role: 'cavalry', cost: 34, squadSize: 12,
      hp: 260, armor: 13, shield: 0.0, speed: 152,
      attack: 37, damageType: 'slash', cooldown: 1.04, range: 30,
      radius: 13.0, scale: 1.24, mass: 3.1, morale: 98,
      resists: { frost: 0.72, sacred: 1.2 },
      traits: ['mounted', 'charge', 'fear', 'lifeDrain'],
      desc: 'Pack champion astride a giant blood-eyed dire wolf tearing into flanks.',
      visual: { body: 'cavalry', armorStyle: 'fur_wolf', glow: '#ff5e5e' }
    },
    lyc_werewolf: {
      id: 'lyc_werewolf', faction: 'lycan', name: 'Feral Werewolf',
      role: 'infantry', cost: 46, squadSize: 8,
      hp: 252, armor: 12, shield: 0.0, speed: 106,
      attack: 41, damageType: 'slash', cooldown: 0.88, range: 26,
      radius: 9.2, scale: 1.12, mass: 1.85, morale: 100,
      resists: { frost: 0.72, sacred: 1.38, fire: 1.2 },
      traits: ['transform', 'lifeDrain', 'agile', 'charge', 'fearless', 'fear'],
      transform: {
        mode: 'low_hp',
        hpThreshold: 0.76,
        formKey: 'alt_werewolf',
        label: 'Bloodmoon Lycan',
        callout: 'HOWL!',
        color: '#ff4757',
        icon: '🐺',
        speedMult: 1.28,
        atkMult: 1.36,
        massMult: 1.85,
        radiusAdd: 4,
        healPct: 0.24,
        addTraits: ['frenzy', 'cleave', 'lifeDrain', 'fear']
      },
      desc: 'Cursed warrior who shifts below 76% HP into a towering feral werewolf!',
      visual: { body: 'lyc_werewolf', glow: '#ff5e5e' }
    },
    lyc_howler: {
      id: 'lyc_howler', faction: 'lycan', name: 'Moon-Howler Shaman',
      role: 'mage', cost: 80, squadSize: 2,
      hp: 112, armor: 5, shield: 0.0, speed: 66,
      attack: 19, damageType: 'frost', cooldown: 1.62, range: 325,
      projType: 'orb_arcane', projSpeed: 450,
      mana: 120, manaRegen: 10,
      spells: ['blood_swarm', 'healing_grove', 'frost_breath'],
      radius: 9, scale: 1.10, mass: 1.0, morale: 96,
      resists: { frost: 0.55, sacred: 1.28 },
      traits: ['caster', 'fear'],
      desc: 'Wolf-pelt mystic summoning crimson swarms, frost breaths & healing howls.',
      visual: { body: 'vamp_matron', glow: '#ff5e5e' }
    },
    lyc_alpha: {
      id: 'lyc_alpha', faction: 'lycan', name: 'Alpha Lycan King',
      role: 'legendary', cost: 295, squadSize: 1,
      hp: 1850, armor: 15, shield: 0.0, speed: 104,
      attack: 88, damageType: 'slash', cooldown: 1.06, range: 34,
      radius: 13.5, scale: 1.28, mass: 3.4, morale: 100,
      resists: { frost: 0.55, sacred: 1.38, fire: 1.18 },
      traits: ['transform', 'lifeDrain', 'cleave', 'fear', 'fearless', 'charge', 'armorPierce'],
      transform: {
        mode: 'low_hp',
        hpThreshold: 0.68,
        formKey: 'alt_alpha_lycan',
        label: 'Dread Fenrir Alpha',
        callout: 'FENRIR!',
        color: '#ff2b55',
        icon: '🌕',
        speedMult: 1.32,
        atkMult: 1.38,
        massMult: 6.2,
        radiusAdd: 14,
        rangeAdd: 18,
        healPct: 0.28,
        addTraits: ['terror', 'cleave', 'large', 'stomp', 'frenzy']
      },
      desc: 'Sovereign wolf-lord who erupts below 68% HP into a colossal Dread Fenrir beast!',
      visual: { body: 'alt_vamp_horror', glow: '#ff5e5e' }
    },

    // ========================================================
    //  BRASS AUTOMATONS (Steampunk Clockwork & Steam Titans!)
    // ========================================================
    clk_halberd: {
      id: 'clk_halberd', faction: 'clockwork', name: 'Cogwork Halberdier',
      role: 'pike', cost: 15, squadSize: 24,
      hp: 140, armor: 15, shield: 0.24, speed: 54,
      attack: 22, damageType: 'pierce', cooldown: 1.06, range: 32,
      radius: 8, scale: 0.98, mass: 1.48, morale: 100,
      resists: { poison: 0.0, pierce: 0.78, lightning: 1.28 },
      traits: ['construct', 'antiLarge', 'brace', 'disciplined', 'fearless'],
      desc: 'Riveted brass clockwork guard bracing a gear-driven anti-large halberd.',
      visual: { body: 'clk_automaton', glow: '#e0a93e' }
    },
    clk_musket: {
      id: 'clk_musket', faction: 'clockwork', name: 'Steam-Lock Rifleman',
      role: 'ranged', cost: 21, squadSize: 18,
      hp: 88, armor: 10, shield: 0.0, speed: 54,
      attack: 31, damageType: 'pierce', cooldown: 1.56, range: 385,
      projType: 'bolt_round', projSpeed: 640,
      radius: 7.6, scale: 0.96, mass: 1.15, morale: 100,
      resists: { poison: 0.0, pierce: 0.80, lightning: 1.25 },
      traits: ['construct', 'armorPierce', 'disciplined', 'fearless'],
      desc: 'Brass automaton firing high-pressure steam-bolt slugs cleanly through plate.',
      visual: { body: 'clk_automaton', glow: '#61efff' }
    },
    clk_crawler: {
      id: 'clk_crawler', faction: 'clockwork', name: 'Saw-Gear Strider',
      role: 'infantry', cost: 62, squadSize: 8,
      hp: 248, armor: 14, shield: 0.0, speed: 78,
      attack: 40, damageType: 'slash', cooldown: 1.12, range: 28,
      radius: 10.5, scale: 1.18, mass: 2.8, morale: 100,
      resists: { poison: 0.0, pierce: 0.74, lightning: 1.3 },
      traits: ['construct', 'cleave', 'charge', 'fearless'],
      desc: 'Steam-driven four-legged sawbot shredding dense infantry blocks apart.',
      visual: { body: 'spider_tank', armorStyle: 'brass', glow: '#e0a93e' }
    },
    clk_gyro: {
      id: 'clk_gyro', faction: 'clockwork', name: 'Aether Gyro-Skiff',
      role: 'flying', cost: 74, squadSize: 4,
      hp: 162, armor: 11, shield: 0.0, speed: 140,
      attack: 29, damageType: 'fire', cooldown: 1.72, range: 265,
      projType: 'firebomb', projSpeed: 420, splash: 38,
      radius: 14, scale: 1.48, mass: 3.1, morale: 100,
      resists: { poison: 0.0, pierce: 0.82, lightning: 1.28 },
      traits: ['flying', 'construct', 'aoeShot', 'fearless'],
      desc: 'Canvas-and-brass dirigible skiff dropping boiling oil canisters from above.',
      visual: { body: 'gyrocopter', glow: '#e0a93e' }
    },
    clk_arcsmith: {
      id: 'clk_arcsmith', faction: 'clockwork', name: 'Arc-Coil Engineer',
      role: 'mage', cost: 86, squadSize: 2,
      hp: 120, armor: 11, shield: 0.0, speed: 52, energyShield: 35,
      attack: 21, damageType: 'lightning', cooldown: 1.62, range: 325,
      projType: 'orb_cyan', projSpeed: 490,
      mana: 120, manaRegen: 10,
      spells: ['steam_barrage', 'chain_lightning', 'nano_repair'],
      radius: 9, scale: 1.12, mass: 1.3, morale: 100,
      resists: { poison: 0.0, lightning: 0.55 },
      traits: ['caster', 'construct', 'fearless'],
      desc: 'Tesla-pack artificer calling steam barrages, lightning arcs & field repairs.',
      visual: { body: 'dwarf_runesmith', glow: '#61efff' }
    },
    clk_juggernaut: {
      id: 'clk_juggernaut', faction: 'clockwork', name: 'Boiler Leviathan',
      role: 'legendary', cost: 490, squadSize: 1,
      hp: 1940, armor: 17, shield: 0.0, speed: 48, energyShield: 80,
      attack: 100, damageType: 'blunt', cooldown: 1.72, range: 54,
      mana: 100, manaRegen: 9,
      spells: ['steam_barrage', 'hellfire_ring'],
      radius: 30, scale: 2.95, mass: 30.0, morale: 100,
      resists: { poison: 0.0, pierce: 0.65, fire: 0.72, lightning: 1.35 },
      traits: ['construct', 'cleave', 'fear', 'terror', 'fearless', 'large', 'stomp'],
      desc: 'Colossal furnace-hearted brass titan stomping lines in clouds of scalding steam!',
      visual: { body: 'colossus', armorStyle: 'brass', glow: '#e0a93e' }
    },

    // ========================================================
    //  IRONBARK TROOP (Monkeys, Chimps & Silverback Gorillas!)
    // ========================================================
    sim_macaque: {
      id: 'sim_macaque', faction: 'simians', name: 'Macaque Striker',
      role: 'infantry', cost: 9, squadSize: 28,
      hp: 80, armor: 4, shield: 0.0, speed: 112,
      attack: 18, damageType: 'slash', cooldown: 0.88, range: 20,
      radius: 6.8, scale: 0.90, mass: 0.78, morale: 88,
      resists: { poison: 0.72, fire: 1.18 },
      traits: ['agile', 'charge', 'frenzy'],
      desc: 'Lightning-fast treetop skirmisher swarming in noisy blade-wielding packs.',
      visual: { body: 'sim_monkey', glow: '#b4f05c' }
    },
    sim_capuchin: {
      id: 'sim_capuchin', faction: 'simians', name: 'Sling Capuchin',
      role: 'ranged', cost: 10, squadSize: 24,
      hp: 78, armor: 2, shield: 0.0, speed: 94,
      attack: 28, damageType: 'blunt', cooldown: 1.24, range: 315,
      projType: 'arrow', projSpeed: 500,
      radius: 6.5, scale: 0.88, mass: 0.68, morale: 82,
      resists: { poison: 0.75 },
      traits: ['agile', 'armorPierce'],
      desc: 'Nimble monkey slinger hurling dense ironbark stones over shield walls.',
      visual: { body: 'sim_monkey', glow: '#8fbf43' }
    },
    sim_chimp: {
      id: 'sim_chimp', faction: 'simians', name: 'Chimp Spear-Leaper',
      role: 'pike', cost: 19, squadSize: 16,
      hp: 158, armor: 9, shield: 0.0, speed: 96,
      attack: 30, damageType: 'pierce', cooldown: 0.96, range: 30,
      radius: 7.8, scale: 0.96, mass: 1.12, morale: 92,
      resists: { poison: 0.75 },
      traits: ['agile', 'antiLarge', 'charge'],
      desc: 'Acrobatic chimpanzee warrior wielding hardened bamboo anti-large spears.',
      visual: { body: 'sim_chimp', glow: '#b4f05c' }
    },
    sim_baboon: {
      id: 'sim_baboon', faction: 'simians', name: 'Alpha Mandrill Charger',
      role: 'cavalry', cost: 32, squadSize: 10,
      hp: 265, armor: 12, shield: 0.0, speed: 146,
      attack: 40, damageType: 'blunt', cooldown: 1.02, range: 26,
      radius: 10.5, scale: 1.16, mass: 2.6, morale: 96,
      resists: { poison: 0.75 },
      traits: ['charge', 'frenzy', 'fear', 'agile'],
      desc: 'Fanged war-painted mandrill smashing flanks with blistering primate fury.',
      visual: { body: 'sim_chimp', glow: '#ff8a4c' }
    },
    sim_silverback: {
      id: 'sim_silverback', faction: 'simians', name: 'Silverback Bruiser',
      role: 'infantry', cost: 58, squadSize: 6,
      hp: 440, armor: 13, shield: 0.0, speed: 74,
      attack: 58, damageType: 'blunt', cooldown: 1.24, range: 30,
      radius: 13.5, scale: 1.48, mass: 6.2, morale: 98,
      resists: { poison: 0.65, blunt: 0.78 },
      traits: ['cleave', 'fear', 'charge', 'large'],
      desc: 'Massive chest-beating silverback gorilla tossing lighter infantry skyward.',
      visual: { body: 'sim_gorilla', glow: '#b4f05c' }
    },
    sim_kong: {
      id: 'sim_kong', faction: 'simians', name: 'Ironbark Alpha Kong',
      role: 'legendary', cost: 315, squadSize: 1,
      hp: 2820, armor: 15, shield: 0.0, speed: 82,
      attack: 128, damageType: 'blunt', cooldown: 1.46, range: 52,
      radius: 29, scale: 2.9, mass: 30.0, morale: 100,
      resists: { poison: 0.5, blunt: 0.7, fire: 1.2 },
      traits: ['cleave', 'fear', 'terror', 'fearless', 'large', 'stomp', 'charge'],
      desc: 'Colossal ancient gorilla monarch whose earth-splitting fists send armies flying!',
      visual: { body: 'giant', armorStyle: 'gorilla_kong', glow: '#b4f05c' }
    },

    // ========================================================
    //  STAR-APE WARRIORS (Saiyan Ki Brawlers, Great Apes & SSJ!)
    // ========================================================
    sai_scout: {
      id: 'sai_scout', faction: 'saiyans', name: 'Star-Ape Brawler',
      role: 'infantry', cost: 560, squadSize: 3,
      hp: 1450, armor: 18, shield: 0.0, speed: 148, energyShield: 160,
      attack: 120, damageType: 'blunt', cooldown: 0.72, range: 28,
      radius: 9.0, scale: 1.08, mass: 4.5, morale: 100,
      resists: { blunt: 0.65, fire: 0.72, arcane: 0.75 },
      traits: ['agile', 'charge', 'fearless', 'cleave', 'armorPierce', 'stomp'],
      desc: 'Demi-god martial brawler capable of scattering dozens of regular soldiers per strike!',
      visual: { body: 'sai_warrior', glow: '#ffe64f' }
    },
    sai_blaster: {
      id: 'sai_blaster', faction: 'saiyans', name: 'Ki-Volley Elite',
      role: 'ranged', cost: 920, squadSize: 2,
      hp: 1280, armor: 16, shield: 0.0, speed: 128, energyShield: 180,
      attack: 118, damageType: 'lightning', cooldown: 1.32, range: 470,
      projType: 'orb_gold', projSpeed: 680, splash: 44,
      radius: 9.0, scale: 1.08, mass: 3.8, morale: 100,
      resists: { fire: 0.70, lightning: 0.70 },
      traits: ['agile', 'armorPierce', 'fearless', 'aoeShot'],
      desc: 'Elite warrior blasting wide explosive golden ki waves across entire enemy battalions.',
      visual: { body: 'sai_warrior', glow: '#5ee8ff' }
    },
    sai_elite: {
      id: 'sai_elite', faction: 'saiyans', name: 'Saiyan Veteran',
      role: 'infantry', cost: 1450, squadSize: 2,
      hp: 2650, armor: 21, shield: 0.0, speed: 142, energyShield: 320,
      attack: 162, damageType: 'sacred', cooldown: 0.72, range: 30,
      radius: 9.6, scale: 1.14, mass: 6.2, morale: 100,
      resists: { pierce: 0.50, fire: 0.62, lightning: 0.62, arcane: 0.70 },
      traits: ['transform', 'agile', 'charge', 'fearless', 'cleave', 'armorPierce', 'stomp'],
      transform: {
        mode: 'low_hp',
        hpThreshold: 0.68,
        formKey: 'alt_super_saiyan',
        label: 'Super Saiyan',
        callout: 'AWAKEN!',
        color: '#ffe64f',
        icon: '⚡',
        flying: true,
        speedMult: 1.38,
        atkMult: 1.42,
        massMult: 1.8,
        healPct: 0.34,
        addTraits: ['flying', 'cleave', 'frenzy', 'fear', 'stomp']
      },
      desc: 'Veteran worth ~100 humans who erupts below 68% HP into flying Super Saiyan form!',
      visual: { body: 'sai_warrior', glow: '#ffd43b' }
    },
    sai_ozaru: {
      id: 'sai_ozaru', faction: 'saiyans', name: 'Moon-Kin Vanguard',
      role: 'infantry', cost: 1880, squadSize: 1,
      hp: 3850, armor: 21, shield: 0.0, speed: 112, energyShield: 220,
      attack: 175, damageType: 'blunt', cooldown: 0.90, range: 36,
      radius: 10.6, scale: 1.20, mass: 7.0, morale: 100,
      resists: { blunt: 0.58, fire: 0.65, pierce: 0.76 },
      traits: ['transform', 'charge', 'fearless', 'cleave', 'fear'],
      transform: {
        mode: 'low_hp',
        hpThreshold: 0.74,
        formKey: 'alt_great_ape',
        label: 'Great Ape (Oozaru)',
        callout: 'OOZARU!',
        color: '#ff942e',
        icon: '🌕',
        speedMult: 0.96,
        atkMult: 1.44,
        massMult: 10.0,
        radiusAdd: 19,
        rangeAdd: 28,
        healPct: 0.32,
        addTraits: ['terror', 'cleave', 'large', 'stomp']
      },
      desc: 'Tailed powerhouse transforming below 74% HP into a colossal rampaging Great Ape!',
      visual: { body: 'sai_warrior', glow: '#ff942e' }
    },
    sai_sage: {
      id: 'sai_sage', faction: 'saiyans', name: 'Ki Grandmaster',
      role: 'mage', cost: 1380, squadSize: 1,
      hp: 1680, armor: 18, shield: 0.0, speed: 110, energyShield: 280,
      attack: 102, damageType: 'lightning', cooldown: 1.02, range: 430,
      projType: 'orb_gold', projSpeed: 640, splash: 42,
      mana: 240, manaRegen: 22,
      spells: ['solar_beam', 'chain_lightning', 'starfall'],
      radius: 9.6, scale: 1.14, mass: 3.6, morale: 100,
      resists: { lightning: 0.45, arcane: 0.52, fire: 0.65 },
      traits: ['caster', 'agile', 'fearless', 'armorPierce', 'aoeShot'],
      desc: 'Ascended ki master firing piercing Solar Beams, Chain Lightning & Starfall storms.',
      visual: { body: 'sai_warrior', glow: '#ffe64f' }
    },
    sai_prince: {
      id: 'sai_prince', faction: 'saiyans', name: 'Prince of Pride',
      role: 'legendary', cost: 4000, squadSize: 1,
      hp: 6200, armor: 23, shield: 0.0, speed: 142, energyShield: 540,
      attack: 225, damageType: 'sacred', cooldown: 0.76, range: 38,
      mana: 240, manaRegen: 24,
      spells: ['solar_beam', 'starfall', 'flame_wave'],
      radius: 12.6, scale: 1.28, mass: 8.5, morale: 100,
      resists: { pierce: 0.55, fire: 0.40, lightning: 0.40, sacred: 0.48, arcane: 0.48 },
      traits: ['transform', 'caster', 'agile', 'cleave', 'charge', 'fearless', 'fear', 'armorPierce', 'stomp'],
      transform: {
        mode: 'low_hp',
        hpThreshold: 0.65,
        formKey: 'alt_golden_legend',
        label: 'Golden Legend',
        callout: 'SUPER!',
        color: '#ffe64f',
        icon: '💥',
        flying: true,
        speedMult: 1.42,
        atkMult: 1.48,
        massMult: 3.2,
        rangeAdd: 18,
        healPct: 0.36,
        addTraits: ['flying', 'terror', 'cleave', 'frenzy', 'stomp']
      },
      desc: 'Royal demi-god worth ~240 humans who ascends below 65% HP into a Golden Legend!',
      visual: { body: 'sai_super', glow: '#ffe64f' }
    }
  };

  M.data = M.data || {};
  M.data.UNITS = UNITS;
})(window.StratRealm = window.StratRealm || {});
