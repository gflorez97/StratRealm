/* ============================================================
   StratRealm — 27 Iconic Fantasy, Historical, Sci-Fi & Cosmic Realms
   Each realm has a crisp silhouette, unique crest, frame style, and banner shape.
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
      frameStyle: 'ancient',
      bannerShape: 'gonfalon',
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
      doctrine: 'Lock bronze shields into an unbroken wall while torsion engines and companion riders break the foe.',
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
      frameStyle: 'sylvan',
      bannerShape: 'swallowtail',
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
      frameStyle: 'celestial',
      bannerShape: 'gonfalon',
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
      frameStyle: 'primal',
      bannerShape: 'tattered',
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
        'Extreme unit cost leaves Dragons heavily outnumbered on the field',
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
      frameStyle: 'primal',
      bannerShape: 'tattered',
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
        'Slow giants can be surrounded by tight spear walls or sustained volleys',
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
      frameStyle: 'necro',
      bannerShape: 'tattered',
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
        'Endless tide of tireless, fearless bone rising from sunken vaults',
        'Dry-bone ranks shrug off arrows and stand immune to poison',
        'Vault Liches awaken fallen ranks mid-battle behind scythed chariots'
      ],
      weaknesses: [
        'Brittle individual warriors crumble under blunt clubs & fire',
        'Devastated by Sacred Angel light & Seraph blades',
        'Outpaced by fast aerial hunters if Liches are exposed'
      ],
      doctrine: 'Drown proud hosts beneath an endless tide of fearless bone while vault liches raise the slain anew.',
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
      frameStyle: 'tactical',
      bannerShape: 'guidon',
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
        'High unit cost leaves small elite squads easily surrounded',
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
      frameStyle: 'cyber',
      bannerShape: 'holo',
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
        'Tiny elite army — losing a single Titan-X leaves a massive gap',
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
      frameStyle: 'necro',
      bannerShape: 'tattered',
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
        'Hyper-fast acid-blooded swarm surging over trenches in shrieking waves',
        'Immune to poison & terror; scything limbs shred exposed backlines',
        'Hive Queens & Matriarchs constantly birth fresh Drones'
      ],
      weaknesses: [
        'Fragile chitin burns violently against Dragonfire & Flamers',
        'No heavy siege or AoE splash weapons; fragile vs explosive blasts',
        'Struggle against tight Dwarven & Marine shield-and-flame walls'
      ],
      doctrine: 'Surge over the trenches in shrieking waves, close from every flank, and let the Hive Queen devour the broken.',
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
      frameStyle: 'forge',
      bannerShape: 'gonfalon',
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
      frameStyle: 'necro',
      bannerShape: 'tattered',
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
    },

    samurai: {
      id: 'samurai',
      name: 'Shogunate Yokai',
      shortName: 'Shogunate',
      title: 'Iron Clans & Mountain Spirits',
      emblem: 'torii',
      frameStyle: 'eastern',
      bannerShape: 'gonfalon',
      colors: {
        primary: '#9e1c24',
        secondary: '#e3b142',
        trim: '#f2ead8',
        skin: '#dec09f',
        steel: '#3e4252',
        glow: '#6cf2e0',
        banner: '#5e1116'
      },
      strengths: [
        'Disciplined yari pike walls brace firmly against cavalry charges',
        'Fast armored Katana Samurai & winged Tengu slice armor cleanly',
        'Onmyoji call Chain Lightning & Aether Shields beside a towering Oni'
      ],
      weaknesses: [
        'No heavy shields leave Yumi & Samurai exposed to dense arrow fire',
        'Small honored retinues can be pressed hard by sprawling, relentless hordes',
        'Oni Titan is vulnerable to focused armor-piercing bolts & sacred light'
      ],
      doctrine: 'Hold the center with braced yari spears, dive flanks with Tengu spirits, and shatter lines with Samurai and the Oni.',
      unitIds: [
        'sam_ashigaru',
        'sam_yumi',
        'sam_samurai',
        'sam_tengu',
        'sam_onmyoji',
        'sam_oni'
      ]
    },

    tercios: {
      id: 'tercios',
      name: 'Spanish Tercios',
      shortName: 'Tercios',
      title: 'Pike, Shot & Royal Steel',
      emblem: 'cross',
      frameStyle: 'imperial',
      bannerShape: 'swallowtail',
      colors: {
        primary: '#8c1b29',
        secondary: '#dfb24c',
        trim: '#f4eee0',
        skin: '#d9b594',
        steel: '#8f98a6',
        glow: '#ffbb55',
        banner: '#54121b'
      },
      strengths: [
        'Extra-long braced pikes & matchlock Arquebusiers halt heavy charges',
        'Steel-buckler Rodeleros & armored Caballero Lancers press flanks',
        'Explosive Royal Culverin cannons blast tight formations from afar'
      ],
      weaknesses: [
        'No flying units to intercept high-altitude bombers or drakes',
        'Slow artillery & marching pike blocks fear flanking swarms',
        'Tight combined-arms squares suffer under AoE spells & dragon breath'
      ],
      doctrine: 'Anchor with unbreakable pikes, punch through armor with Arquebus volleys, and shatter clustered foes with Culverin cannon.',
      unitIds: [
        'ter_pikeman',
        'ter_arquebus',
        'ter_rodelero',
        'ter_jinete',
        'ter_culverin',
        'ter_confessor'
      ]
    },

    jedi: {
      id: 'jedi',
      name: 'Starlight Order',
      shortName: 'Starlight',
      title: 'Plasma-Blade Peacekeepers',
      emblem: 'saber',
      frameStyle: 'cosmic',
      bannerShape: 'holo',
      colors: {
        primary: '#304e73',
        secondary: '#45f0ff',
        trim: '#ede3ce',
        skin: '#dfbe9f',
        steel: '#c9b38e',
        glow: '#5ceeff',
        banner: '#1c2f47'
      },
      strengths: [
        'Deflecting plasma blades, agility & energy shields parry ranged volleys',
        'Armor-piercing arcane strikes slice cleanly through heavy plate',
        'Master Sages & Grandmaster Prime bend Gravity Wells & Aether Shields'
      ],
      weaknesses: [
        'Lightly armored robes drop quickly once shields & parries break',
        'Lightning & EMP bursts overload energy shields violently',
        'High per-unit cost leaves small squads vulnerable to massed swarms'
      ],
      doctrine: 'Deflect enemy shots behind energy shields, vault into backlines with saber knights, and cleave through armor with plasma.',
      unitIds: [
        'jed_padawan',
        'jed_sentinel',
        'jed_consular',
        'jed_guardian',
        'jed_sage',
        'jed_grandmaster'
      ]
    },

    lizardmen: {
      id: 'lizardmen',
      name: 'Saurian Dominion',
      shortName: 'Saurians',
      title: 'Sun-Temples & Primal Dinosaurs',
      emblem: 'dino',
      frameStyle: 'primal',
      bannerShape: 'swallowtail',
      colors: {
        primary: '#217553',
        secondary: '#ebb438',
        trim: '#f5e6ba',
        skin: '#2e8c66',
        steel: '#cf3a2b',
        glow: '#55f29a',
        banner: '#144234'
      },
      strengths: [
        'Fearless armored Saurus infantry & blazing-fast Raptor shock riders',
        'Venom Skinks & gliding Sky-Wing riders harass exposed flanks',
        'Apex Carnosaur tears straight through armored ranks in frenzied leaps'
      ],
      weaknesses: [
        'Cold-blooded scales suffer extra damage from Frost & blizzards',
        'No long-range siege cannons to duel ballistas or artillery',
        'Aggressive melee predators can overextend into braced pike walls'
      ],
      doctrine: 'Soften lines with venom darts, crash flanks with Raptor packs, and unleash the Apex Carnosaur beside Sun-Scale magic.',
      unitIds: [
        'liz_skink',
        'liz_saurus',
        'liz_raptor',
        'liz_pteran',
        'liz_oracle',
        'liz_rex'
      ]
    },

    grail: {
      id: 'grail',
      name: 'Order of the Grail',
      shortName: 'Grail',
      title: 'Arthurian Knights & Shining Steel',
      emblem: 'chalice',
      frameStyle: 'imperial',
      bannerShape: 'swallowtail',
      colors: {
        primary: '#1f4b99',
        secondary: '#f0c44d',
        trim: '#f7f4eb',
        skin: '#dfbe9f',
        steel: '#dce4f0',
        glow: '#ffe48a',
        banner: '#16346b'
      },
      strengths: [
        'Thunderous heavy cavalry & Pegasus Knights throwing lighter ranks sky-high',
        'Steadfast steel-shielded Citadel halberdiers & longbow volleys',
        'Sacred healing prayers & Sun-Grail Lord inspiring unshakeable morale'
      ],
      weaknesses: [
        'Expensive elite knights suffer against braced anti-large pike walls',
        'Relies on forward charges that struggle over narrow bridges',
        'Heavy plate slows footmen against fast poison skirmishers'
      ],
      doctrine: 'Hold steady with Citadel steel & Longbows while Knights of the Realm and Pegasus riders shatter flanks with glorious lance charges.',
      unitIds: [
        'grl_halberd',
        'grl_longbow',
        'grl_paladin',
        'grl_knight',
        'grl_damsel',
        'grl_champion'
      ]
    },

    vampires: {
      id: 'vampires',
      name: 'Crimson Covenant',
      shortName: 'Vampires',
      title: 'Immortal Counts & Shapeshifters',
      emblem: 'bat',
      frameStyle: 'necro',
      bannerShape: 'tattered',
      colors: {
        primary: '#7d1222',
        secondary: '#d9cbd4',
        trim: '#f2e4ea',
        skin: '#c9bec8',
        steel: '#5d5669',
        glow: '#ff3b5c',
        banner: '#400914'
      },
      strengths: [
        'Vampiric Life Drain sustains night-blades through brutal close combat',
        'Shapeshifting nobles soar as bats over walls & rivers onto backlines',
        'The Crimson Count awakens into a colossal Winged Dread Bat-Horror when wounded'
      ],
      weaknesses: [
        'Sacred radiance, fire & blessed steel sear dark vampire flesh',
        'Life Drain recovers far less against constructs & soulless undead',
        'Light armor on thralls & duelists drops quickly to focused volleys'
      ],
      doctrine: 'Flood flanks with shapeshifting bats, drain strength in bloody melee, and awaken the Crimson Count into Dread Form to terrorize lines.',
      unitIds: [
        'vam_thrall',
        'vam_crossbow',
        'vam_noble',
        'vam_knight',
        'vam_matron',
        'vam_count'
      ]
    },

    temporal: {
      id: 'temporal',
      name: 'Temporal Testing Realm',
      shortName: 'Temporal',
      title: 'Era-Bending Trial Grounds',
      emblem: 'temporal',
      frameStyle: 'cosmic',
      bannerShape: 'holo',
      colors: {
        primary: '#173b69',
        secondary: '#e32636',
        trim: '#ffe067',
        skin: '#d7ad8c',
        steel: '#c9d8ef',
        glow: '#66b7ff',
        banner: '#7c1e27'
      },
      strengths: [
        'Hosts experimental unique units with army-defining abilities',
        'Ultra-durable champions turn local advantages into decisive charges',
        'Built for testing future cross-era and cross-realm ideas'
      ],
      weaknesses: [
        'Unique champions can be fielded only once per team',
        'Losing a unique creates a much larger strategic gap',
        'Experimental forces have limited ranged and support doctrine'
      ],
      doctrine: 'Test reality itself: deploy one irreplaceable champion and build the rest of the army around it.',
      unitIds: [
        'tmp_superman'
      ]
    },

    napoleonic: {
      id: 'napoleonic',
      name: 'Grande Armée',
      shortName: 'Napoleonic',
      title: 'Imperial Muskets, Dragoons & Field Guns',
      emblem: 'eagle',
      frameStyle: 'imperial',
      bannerShape: 'guidon',
      colors: {
        primary: '#1d3c78',
        secondary: '#e0b84c',
        trim: '#f2ecdc',
        skin: '#dfb896',
        steel: '#9aa4b4',
        glow: '#ffd670',
        banner: '#a8242e'
      },
      strengths: [
        'Devastating long-range flintlock musket volleys & Gribeauval artillery',
        'Swift mounted Dragoons crushing exposed flanks and gun crews',
        'Old Guard Grenadiers anchor lines with steadfast discipline'
      ],
      weaknesses: [
        'No flying units to contest aerial dragons or jets',
        'Black-powder muskets reload slower against fast melee rushers',
        'Dense linear ranks suffer heavily under AoE magic and breath cones'
      ],
      doctrine: 'Batter enemy squares with rolling cannon fire, break charges with bayonets, and sweep flanks with Dragoons.',
      unitIds: [
        'nap_grenadier',
        'nap_fusilier',
        'nap_voltigeur',
        'nap_dragoon',
        'nap_battery',
        'nap_marshal'
      ]
    },

    cyberpunk: {
      id: 'cyberpunk',
      name: 'Night-Chrome Syndicate',
      shortName: 'Cyberpunk',
      title: 'Cyborgs, Mantis Blades & Netrunners',
      emblem: 'chip',
      frameStyle: 'cyber',
      bannerShape: 'holo',
      colors: {
        primary: '#1c2233',
        secondary: '#ff3fb4',
        trim: '#e4f7ff',
        skin: '#c4a89a',
        steel: '#8598b0',
        glow: '#3ef0ff',
        banner: '#111622'
      },
      strengths: [
        'Sandevistan Mantis-Blade assassins blitz backlines at blistering speed',
        'Smart-link armor-piercing rifles & netrunner EMP pulses shred shields',
        'Combat AV gunships & a heavy full-conversion Cyber-Juggernaut'
      ],
      weaknesses: [
        'Lightly armored chrome runners drop fast once energy shields overload',
        'Lightning & EMP blasts punish heavily augmented cyborgs',
        'Small high-chrome strike cells can be overwhelmed by sweeping numbers'
      ],
      doctrine: 'Blind targets with Netrunner quickhacks, carve soft targets with Mantis Blades, and unleash the Juggernaut.',
      unitIds: [
        'cyb_merc',
        'cyb_smartgun',
        'cyb_mantis',
        'cyb_trauma',
        'cyb_netrunner',
        'cyb_smashborg'
      ]
    },

    axis: {
      id: 'axis',
      name: 'Iron Eagle Corps',
      shortName: 'Iron Corps',
      title: 'Mechanized Infantry, Armor & Dive Bombers',
      emblem: 'chevron',
      frameStyle: 'tactical',
      bannerShape: 'guidon',
      colors: {
        primary: '#464e4b',
        secondary: '#d6b15c',
        trim: '#e6e8e4',
        skin: '#d9b595',
        steel: '#768082',
        glow: '#ff9b40',
        banner: '#2a302e'
      },
      strengths: [
        'Suppressing machine-gun fire shreds infantry swarms from afar',
        'Heavy armored Panzer tank resists small arms & blasts open lines',
        'Anti-tank shaped charges, radio artillery & screaming Dive Bombers'
      ],
      weaknesses: [
        'Expensive heavy vehicles leave fewer troops to screen flanks',
        'Lightning, arcane bolts & anti-large specialists punish armor',
        'Slow tanks struggle around narrow bridges and steep rubble'
      ],
      doctrine: 'Pin infantry under MG bursts, shatter beasts with Panzerfausts, and crush breakthroughs with heavy armor.',
      unitIds: [
        'ax_trooper',
        'ax_mgteam',
        'ax_panzerfaust',
        'ax_stuka',
        'ax_officer',
        'ax_tiger'
      ]
    },

    celestial: {
      id: 'celestial',
      name: 'Jade Dynasty',
      shortName: 'Celestial',
      title: 'Imperial Warriors & Dragon-Blood Heroes',
      emblem: 'lung',
      frameStyle: 'eastern',
      bannerShape: 'swallowtail',
      colors: {
        primary: '#1c7856',
        secondary: '#f0be4a',
        trim: '#f2ead8',
        skin: '#dfc09f',
        steel: '#58646e',
        glow: '#4ff5b4',
        banner: '#b82520'
      },
      strengths: [
        'Elite Guan-Dao heroes & the Emperor transform into Celestial Dragons mid-battle!',
        'Repeating Cho-Ko-Nu crossbows rain rapid armor-piercing bolts',
        'Disciplined jade polearms backed by Taoist lightning & healing wards'
      ],
      weaknesses: [
        'Human forms remain vulnerable before awakening into Dragon form',
        'Modest armor on crossbow lines struggles against fast dive flyers',
        'High elite cost trims frontline numbers against endless swarms'
      ],
      doctrine: 'Hold steady behind Ji halberds and repeating bolts until your Dragon-Blood heroes awaken into the sky.',
      unitIds: [
        'chi_ji',
        'chi_chukonu',
        'chi_guandao',
        'chi_lancer',
        'chi_taoist',
        'chi_emperor'
      ]
    },

    highelves: {
      id: 'highelves',
      name: 'Aurelia High Elves',
      shortName: 'High Elves',
      title: 'Ithilmar Spears, Phoenixes & Star Dragons',
      emblem: 'phoenix',
      frameStyle: 'celestial',
      bannerShape: 'swallowtail',
      colors: {
        primary: '#2158a8',
        secondary: '#e6c252',
        trim: '#f4f8fc',
        skin: '#ead4c0',
        steel: '#dce5f0',
        glow: '#7de8ff',
        banner: '#e6edf5'
      },
      strengths: [
        'Disciplined gleaming shield-walls paired with supreme long-range archers',
        'Tower Swordmasters & Silver Helm cavalry shatter heavy armored blocks',
        'Radiant Star-Dragon Archmage combines ancient dragonfire with arcane wards'
      ],
      weaknesses: [
        'Elitist point costs leave smaller armies exposed to massed encirclement',
        'Fragile unshielded greatswords & archers suffer against heavy artillery',
        'Losing the Star-Dragon Archmage swings army power dramatically'
      ],
      doctrine: 'Outshoot foes with crystalline precision, anchor with shining spears, and dominate the skies atop a Star Dragon.',
      unitIds: [
        'hel_spear',
        'hel_archer',
        'hel_swordmaster',
        'hel_silverhelm',
        'hel_phoenix',
        'hel_dragonmage'
      ]
    },

    lycan: {
      id: 'lycan',
      name: 'Bloodmoon Pack',
      shortName: 'Lycan',
      title: 'Howling Wolves & Feral Werewolves',
      emblem: 'wolf',
      frameStyle: 'primal',
      bannerShape: 'tattered',
      colors: {
        primary: '#4a3d3b',
        secondary: '#c93838',
        trim: '#e2d8c5',
        skin: '#8f7d6e',
        steel: '#767980',
        glow: '#ff5e5e',
        banner: '#2a1f24'
      },
      strengths: [
        'Blistering pack charges & life-draining werewolf transformations mid-battle',
        'Werewolves & the Alpha King awaken into towering Bloodmoon beasts when bloodied',
        'Relentless pursuit shreds exposed archers, cannons, and retreating flanks'
      ],
      weaknesses: [
        'Light fur & leather armor suffers badly against silvered pikes & volley fire',
        'No natural flying units to contest high-altitude dragonfire or sky-archers',
        'Fierce bloodlust can scatter units away from disciplined formations'
      ],
      doctrine: 'Unleash fast wolf packs around the flanks until your Werewolves and Alpha howl into monstrous Bloodmoon forms.',
      unitIds: [
        'lyc_pup',
        'lyc_hunter',
        'lyc_direwolf',
        'lyc_werewolf',
        'lyc_howler',
        'lyc_alpha'
      ]
    },

    clockwork: {
      id: 'clockwork',
      name: 'Brass Automatons',
      shortName: 'Clockwork',
      title: 'Clockwork Gears & Steampunk Engines',
      emblem: 'boiler',
      frameStyle: 'forge',
      bannerShape: 'guidon',
      colors: {
        primary: '#78562b',
        secondary: '#e0a93e',
        trim: '#f2e0bd',
        skin: '#9e845c',
        steel: '#6e6456',
        glow: '#61efff',
        banner: '#42301a'
      },
      strengths: [
        'Tireless construct stamina & heavy riveted brass armor ignore fatigue and poison',
        'Steam-Lock rifles, Aether Gyro-Skiffs & Arc-Coil Engineers command mid-range',
        'Towering Boiler Leviathan crushes formations in scalding steam & cleave'
      ],
      weaknesses: [
        'Sluggish mechanical march struggles through mud, shallows & flanking cavalry',
        'Vulnerable to Lightning overload and heavy armor-piercing artillery',
        'Losing the Boiler Leviathan leaves a steep firepower gap'
      ],
      doctrine: 'Advance steadily like an unstoppable brass watchwork while Steam Rifles, Gyros, and Arc Coils grind foes to ash.',
      unitIds: [
        'clk_halberd',
        'clk_musket',
        'clk_crawler',
        'clk_gyro',
        'clk_arcsmith',
        'clk_juggernaut'
      ]
    },

    simians: {
      id: 'simians',
      name: 'Ironbark Troop',
      shortName: 'Simians',
      title: 'Canopy Monkeys, Chimps & Silverbacks',
      emblem: 'ape',
      frameStyle: 'sylvan',
      bannerShape: 'tattered',
      colors: {
        primary: '#52402c',
        secondary: '#8fbf43',
        trim: '#e6d8b8',
        skin: '#7a5c44',
        steel: '#6b6f64',
        glow: '#b4f05c',
        banner: '#384f22'
      },
      strengths: [
        'Agile macaques & leaping chimps swarm faster than nearly any infantry line',
        'High-mass Silverback Gorillas & Alpha Kong hurl enemies flying on impact',
        'Sling-Capuchins pepper shields constantly from nimble loose formations'
      ],
      weaknesses: [
        'Low armor leaves agile primates vulnerable to disciplined musket & arrow volleys',
        'Zero flying units or dedicated artillery engines for long-range sieges',
        'Frenzied charges can stall sharply against braced anti-large pike walls'
      ],
      doctrine: 'Swarm flanks with nimble monkeys while Silverback Gorillas and the Alpha Kong crash straight through the center.',
      unitIds: [
        'sim_macaque',
        'sim_capuchin',
        'sim_chimp',
        'sim_baboon',
        'sim_silverback',
        'sim_kong'
      ]
    },

    saiyans: {
      id: 'saiyans',
      name: 'Star-Ape Warriors',
      shortName: 'Saiyans',
      title: 'Elite Ki Brawlers, Great Apes & Golden Legends',
      emblem: 'ki',
      frameStyle: 'cosmic',
      bannerShape: 'holo',
      colors: {
        primary: '#1f3670',
        secondary: '#ffd43b',
        trim: '#f5f2e6',
        skin: '#e0b896',
        steel: '#d9dfe8',
        glow: '#ffe64f',
        banner: '#c95c1e'
      },
      strengths: [
        'Mythic martial champions standing defiant against overwhelming numbers',
        'Break their limits mid-battle into blazing Golden Warriors & Great Apes',
        'Thunderous shockwaves, radiant ki blasts & unyielding battle pride'
      ],
      weaknesses: [
        'A proud handful of warriors left isolated in sweeping encirclements',
        'Losing even a single champion drains the heart of the line',
        'Disciplined spears & sustained crossfire punish reckless pride'
      ],
      doctrine: 'Stand unbroken against a sea of steel until bruised pride ignites golden light and primal fury.',
      unitIds: [
        'sai_scout',
        'sai_blaster',
        'sai_elite',
        'sai_ozaru',
        'sai_sage',
        'sai_prince'
      ]
    }
  };

  const FACTION_ORDER = ['hoplites', 'elves', 'highelves', 'angels', 'grail', 'dragons', 'giants', 'undead', 'vampires', 'lycan', 'simians', 'samurai', 'celestial', 'tercios', 'napoleonic', 'dwarves', 'clockwork', 'lizardmen', 'axis', 'marines', 'mechs', 'cyberpunk', 'jedi', 'saiyans', 'xenos', 'eldritch', 'temporal'];

  M.data = M.data || {};
  M.data.FACTIONS = FACTIONS;
  M.data.FACTION_ORDER = FACTION_ORDER;
})(window.StratRealm = window.StratRealm || {});
