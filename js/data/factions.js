/* ============================================================
   StratRealm — 11 Iconic Fantasy, Sci-Fi & Cosmic Realms
   Each realm has a crisp silhouette, 6 distinct units (66 total),
   clear strengths/weaknesses, and equal-budget point balance.
   ============================================================ */
(function (M) {
  'use strict';

  const FACTIONS = {
    hoplites: {
      id: 'hoplites',
      name: 'Hellenic Hoplites',
      shortName: 'Hoplites',
      title: 'Bronze Phalanxes of Olympos',
      emblem: 'shield',
      colors: {
        primary: '#a82222',
        secondary: '#dca63d',
        trim: '#f4ecd8',
        skin: '#d9b28c',
        steel: '#c9a66b',
        glow: '#f5be4f',
        banner: '#8a1a1a'
      },
      strengths: [
        'Affordable bronze shield-walls that outnumber elites',
        'Anti-large spears & siege Ballistas shred dragons & giants',
        'Iron discipline & balanced combined-arms doctrine'
      ],
      weaknesses: [
        'Slow phalanx march vulnerable to flanking & fire cones',
        'No flying units of their own to contest air supremacy',
        'Tight shield formations suffer against AoE magic & breath'
      ],
      doctrine: 'Hold the line cheaply with hundreds of bronze shields while Ballistas and Lancers fell mighty beasts.',
      unitIds: [
        'hop_hoplite',
        'hop_peltast',
        'hop_myrmidon',
        'hop_cataphract',
        'hop_ballista',
        'hop_oracle'
      ]
    },

    elves: {
      id: 'elves',
      name: 'Wood Elves',
      shortName: 'Wood Elves',
      title: 'Arrow-Lords of the Eternal Canopy',
      emblem: 'leaf',
      colors: {
        primary: '#1f693c',
        secondary: '#86e065',
        trim: '#eef2e2',
        skin: '#e6ccb5',
        steel: '#9bb3a0',
        glow: '#88ff7a',
        banner: '#184d2d'
      },
      strengths: [
        'Finest extreme-range longbows & swift forest skirmishers',
        'Blistering Great Stag cavalry hunting mages & siege crews',
        'Regenerating Ancient Treants & entangling nature magic'
      ],
      weaknesses: [
        'Light armor melts in prolonged heavy melee brawls',
        'Treants & forest troops burn fiercely against Dragon fire',
        'Low front-line mass against charging giants or chariots'
      ],
      doctrine: 'Pin the enemy in roots, blot the sky with emerald arrows, and let immortal Treants anchor the glade.',
      unitIds: [
        'elf_spear',
        'elf_longbow',
        'elf_dancer',
        'elf_stagrider',
        'elf_treant',
        'elf_archdruid'
      ]
    },

    angels: {
      id: 'angels',
      name: 'Seraphim Host',
      shortName: 'Angels',
      title: 'Winged Choirs of the Dawn',
      emblem: 'wings',
      colors: {
        primary: '#d8cfb8',
        secondary: '#f0b83a',
        trim: '#ffffff',
        skin: '#ebd3bc',
        steel: '#ece8dc',
        glow: '#ffe074',
        banner: '#2a5f94'
      },
      strengths: [
        'Supreme aerial mobility — winged archers, Valkyries & Seraphs',
        'Sacred light burns undead hordes & inspires unbreakable morale',
        'Radiant healing prayers sustain elite smaller armies'
      ],
      weaknesses: [
        'High unit cost leaves Angels outnumbered against mortals',
        'Concentrated anti-air arrows & Ballistas punish winged squads',
        'Loses attrition if fragile healers fall early'
      ],
      doctrine: 'Soar cleanly past shield walls, smite dark legions with sacred radiance, and rally around blazing Seraphs.',
      unitIds: [
        'ang_sentinel',
        'ang_cherub',
        'ang_valkyrie',
        'ang_lancer',
        'ang_seraph',
        'ang_hierophant'
      ]
    },

    dragons: {
      id: 'dragons',
      name: 'Dragonflight',
      shortName: 'Dragons',
      title: 'Sovereigns of Flame & Scale',
      emblem: 'dragon',
      colors: {
        primary: '#8f1b18',
        secondary: '#ff8d24',
        trim: '#ffd97d',
        skin: '#a62a20',
        steel: '#473735',
        glow: '#ff6e24',
        banner: '#5e110f'
      },
      strengths: [
        'Colossal Elder Fire Dragons torch whole ranks in one breath',
        'Unmatched aerial shock power & near-complete fire resistance',
        'Terror auras shatter mortal courage on contact'
      ],
      weaknesses: [
        'Extreme cost — a single Elder Dragon equals ~42 Hoplites!',
        'Heavily outnumbered; piercing bolts & frost punish scales',
        'Weak if Ballistas or Longbows focus down young drakes'
      ],
      doctrine: 'Few against many: screen the brood with Scaleborn spears while towering dragons reduce armies to ash.',
      unitIds: [
        'drg_thrall',
        'drg_guard',
        'drg_drake',
        'drg_wyvern',
        'drg_elder',
        'drg_pyromancer'
      ]
    },

    giants: {
      id: 'giants',
      name: 'Frost Giants',
      shortName: 'Giants',
      title: 'Rime-Born Titans of Jotunheim',
      emblem: 'snowflake',
      colors: {
        primary: '#295b85',
        secondary: '#82e2ff',
        trim: '#e4f3fa',
        skin: '#b2d4e8',
        steel: '#889fb0',
        glow: '#61dcff',
        banner: '#1c3e5c'
      },
      strengths: [
        'Towering Rime Jotuns cleave and scatter dense infantry blocks',
        'Fear-immune berserkers & chilling arrows slow fast cavalry',
        'Near-immune to glacial frost & blizzard storms'
      ],
      weaknesses: [
        'Very vulnerable to Dragonfire, meteors & sacred bursts',
        'Slow giants get surrounded by cheap pike walls or arrows',
        'No flying units to chase winged archers or drakes'
      ],
      doctrine: 'Freeze enemy lines with blizzards, smash open shields with titanic clubs, and butcher survivors in frenzy.',
      unitIds: [
        'gia_axeman',
        'gia_hunter',
        'gia_berserker',
        'gia_wolfrider',
        'gia_jotun',
        'gia_frostweaver'
      ]
    },

    undead: {
      id: 'undead',
      name: 'Sunken Undead',
      shortName: 'Undead',
      title: 'Endless Bone Legions of Khem-Ra',
      emblem: 'skull',
      colors: {
        primary: '#1f4d78',
        secondary: '#d9a441',
        trim: '#e8dfc8',
        skin: '#dcd3bd',
        steel: '#b39559',
        glow: '#3bf0b4',
        banner: '#163554'
      },
      strengths: [
        'Lowest unit costs in the realm — massive fearless bone swarms',
        'Skeletons shrug off arrows and are completely immune to poison',
        'Liches resurrect fallen legions mid-battle & chariots flank'
      ],
      weaknesses: [
        'Brittle individual warriors crumble under blunt clubs & fire',
        'Devastated by Sacred Angel light & Seraph blades',
        'Outpaced by fast aerial hunters if Liches are exposed'
      ],
      doctrine: 'Drown elite dragons and angels under rivers of fearless bone while Liches raise the slain again.',
      unitIds: [
        'und_skeleton',
        'und_archer',
        'und_tombguard',
        'und_chariot',
        'und_colossus',
        'und_lich'
      ]
    },

    marines: {
      id: 'marines',
      name: 'Space Marines',
      shortName: 'Marines',
      title: 'Vanguard Chapter of the Stars',
      emblem: 'star',
      colors: {
        primary: '#255299',
        secondary: '#e3b341',
        trim: '#e6edf7',
        skin: '#c4cdd9',
        steel: '#5b6675',
        glow: '#5ce6ff',
        banner: '#183766'
      },
      strengths: [
        'Heavy power armor shrugs off arrows & mundane slashes',
        'Armor-piercing Bolt Rifles & splash Plasma Cannons shred tight phalanxes',
        'Fearless discipline, Jump-Packs & Orbital Lance Strikes'
      ],
      weaknesses: [
        'Expensive elites — heavily outnumbered by Hoplites & Undead',
        'Energy shields overload quickly against Lightning & Arcane',
        'Armor-piercing Ballistas & Dragonfire punish slow walkers'
      ],
      doctrine: 'Hold high ground with fearless squads, shatter flanks with plasma & jump-packs, and purge titans from orbit.',
      unitIds: [
        'mar_scout',
        'mar_tactical',
        'mar_assault',
        'mar_plasma',
        'mar_dreadnought',
        'mar_chaplain'
      ]
    },

    mechs: {
      id: 'mechs',
      name: 'Mecha Corps',
      shortName: 'Mechs',
      title: 'Aegis Heavy Frame Division',
      emblem: 'mech',
      colors: {
        primary: '#dce3ed',
        secondary: '#d9383a',
        trim: '#353e4a',
        skin: '#8b99ab',
        steel: '#687687',
        glow: '#4ff2ff',
        banner: '#2c3440'
      },
      strengths: [
        'Regenerating energy shields absorb arrow & bolt volleys',
        'Colossal Titan-X Mechs wield rail-beams & homing missiles',
        'Poison-proof, fearless robotic chassis with heavy fire support'
      ],
      weaknesses: [
        'Smallest army in the game — one Titan-X equals 52 Hoplites!',
        'Lightning & Arcane bursts overload energy shields fast',
        'Roots, Frost & fast flanking swarms punish slow walkers'
      ],
      doctrine: 'Screen Titan-X giants with drones & spider tanks while missile barrages and chest beams vaporize lines.',
      unitIds: [
        'mec_drone',
        'mec_striker',
        'mec_spider',
        'mec_interceptor',
        'mec_titanx',
        'mec_commander'
      ]
    },

    xenos: {
      id: 'xenos',
      name: 'Xenomorph Swarm',
      shortName: 'Xenos',
      title: 'Acid-Blooded Brood of the Void',
      emblem: 'bio',
      colors: {
        primary: '#231b30',
        secondary: '#82f53b',
        trim: '#c4ff8f',
        skin: '#312845',
        steel: '#4e4266',
        glow: '#92ff47',
        banner: '#192b18'
      },
      strengths: [
        'Dirt-cheap hyper-fast acid-blooded swarm overwhelming guns',
        'Immune to poison & terror; claws shred exposed backlines',
        'Hive Queens & Matriarchs constantly birth fresh Drones'
      ],
      weaknesses: [
        'Fragile chitin burns violently against Dragonfire & Flamers',
        'No heavy siege or AoE splash weapons; fragile vs explosive blasts',
        'Struggle against tight Dwarven & Marine shield-and-flame walls'
      ],
      doctrine: 'Flood the trenches in hundreds of shrieking Drones, circle fast, and let the Hive Queen devour the survivors.',
      unitIds: [
        'xen_drone',
        'xen_spitter',
        'xen_stalker',
        'xen_ravager',
        'xen_queen',
        'xen_matriarch'
      ]
    },

    dwarves: {
      id: 'dwarves',
      name: 'Steampunk Dwarves',
      shortName: 'Dwarves',
      title: 'Ironclad Brass Guilds of the Deep',
      emblem: 'gear',
      colors: {
        primary: '#2c6a70',
        secondary: '#d49a35',
        trim: '#f0dfbd',
        skin: '#d9b293',
        steel: '#6e6863',
        glow: '#ffcf66',
        banner: '#1f494d'
      },
      strengths: [
        'Unbreakable armored shield-walls built to endure charges',
        'Drakefire Flamers incinerate Xenos, Undead & Treants',
        'Clockwork Gyrocopters & riveted Forge Colossus steam-walkers'
      ],
      weaknesses: [
        'Slowest marching infantry on the battlefield',
        'Short range on flamers leaves them kiteable by Longbows',
        'Heavy brass constructs suffer against Lightning & EMP'
      ],
      doctrine: 'Anchor with iron shields, roast swarming horrors with steam flamers, and bomb lines from Brass Gyrocopters.',
      unitIds: [
        'dwf_ironbeard',
        'dwf_thunderer',
        'dwf_flamer',
        'dwf_gyro',
        'dwf_colossus',
        'dwf_runesmith'
      ]
    },

    eldritch: {
      id: 'eldritch',
      name: 'Cosmic Horrors',
      shortName: 'Eldritch',
      title: 'Sleepless Spawn Beyond the Stars',
      emblem: 'eye',
      colors: {
        primary: '#2c194f',
        secondary: '#c442f5',
        trim: '#d9c4ff',
        skin: '#647b8c',
        steel: '#4e3b6e',
        glow: '#5cf2d6',
        banner: '#1e1036'
      },
      strengths: [
        'Crushing terror auras that shatter mortal discipline on sight',
        'Regenerating Shoggoths, floating Eyes & Gravity Well sorcery',
        'The Deep Sleeper calls Orbital Starfall & rules the sky'
      ],
      weaknesses: [
        'Costly elites outnumbered by disciplined Hoplites & Marines',
        'Vulnerable to Sacred Angel light & concentrated bolt volleys',
        'Brittle Cultist screens collapse quickly without horror support'
      ],
      doctrine: 'Break minds with dread, drag tight squads into Gravity Wells, and let The Deep Sleeper blot out the stars.',
      unitIds: [
        'eld_cultist',
        'eld_eye',
        'eld_shoggoth',
        'eld_gaunt',
        'eld_sleeper',
        'eld_seer'
      ]
    }
  };

  const FACTION_ORDER = ['hoplites', 'elves', 'angels', 'dragons', 'giants', 'undead', 'marines', 'mechs', 'xenos', 'dwarves', 'eldritch'];

  M.data = M.data || {};
  M.data.FACTIONS = FACTIONS;
  M.data.FACTION_ORDER = FACTION_ORDER;
})(window.StratRealm = window.StratRealm || {});
