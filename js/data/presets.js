/* ============================================================
   PANTHEON: Clash of Realms — Balanced Point-Budget Armies
   Every preset & default army allocates an EQUAL gold budget
   per side using weighted unit-composition shares so e.g.
   340g Elder Fire Dragons face 10g Bronze Hoplites fairly!
   ============================================================ */
(function (M) {
  'use strict';

  /**
   * Share weights sum to ~1.0 per faction.
   * For each squad slot, count = max(1, round((budget * weight) / unit.cost)).
   */
  const DEFAULT_TEMPLATES = {
    hoplites: [
      { unitId: 'hop_hoplite',    fx: 0.86, fy: 0.30, formation: 'box',   order: 'hold',     weight: 0.14 },
      { unitId: 'hop_hoplite',    fx: 0.86, fy: 0.50, formation: 'box',   order: 'advance',  weight: 0.14 },
      { unitId: 'hop_hoplite',    fx: 0.86, fy: 0.70, formation: 'box',   order: 'hold',     weight: 0.14 },
      { unitId: 'hop_myrmidon',   fx: 0.70, fy: 0.42, formation: 'line',  order: 'charge',   weight: 0.08 },
      { unitId: 'hop_myrmidon',   fx: 0.70, fy: 0.58, formation: 'line',  order: 'charge',   weight: 0.08 },
      { unitId: 'hop_cataphract', fx: 0.60, fy: 0.14, formation: 'wedge', order: 'flankN',   weight: 0.08 },
      { unitId: 'hop_cataphract', fx: 0.60, fy: 0.86, formation: 'wedge', order: 'flankS',   weight: 0.08 },
      { unitId: 'hop_peltast',    fx: 0.48, fy: 0.36, formation: 'loose', order: 'skirmish', weight: 0.07 },
      { unitId: 'hop_peltast',    fx: 0.48, fy: 0.64, formation: 'loose', order: 'skirmish', weight: 0.07 },
      { unitId: 'hop_ballista',   fx: 0.28, fy: 0.50, formation: 'line',  order: 'cast',     weight: 0.07 },
      { unitId: 'hop_oracle',     fx: 0.22, fy: 0.36, formation: 'line',  order: 'cast',     weight: 0.05 }
    ],
    elves: [
      { unitId: 'elf_spear',      fx: 0.82, fy: 0.32, formation: 'box',   order: 'hold',     weight: 0.12 },
      { unitId: 'elf_spear',      fx: 0.82, fy: 0.68, formation: 'box',   order: 'hold',     weight: 0.12 },
      { unitId: 'elf_treant',     fx: 0.86, fy: 0.50, formation: 'line',  order: 'advance',  weight: 0.13 },
      { unitId: 'elf_dancer',     fx: 0.68, fy: 0.20, formation: 'loose', order: 'flankN',   weight: 0.08 },
      { unitId: 'elf_dancer',     fx: 0.68, fy: 0.80, formation: 'loose', order: 'flankS',   weight: 0.08 },
      { unitId: 'elf_stagrider',  fx: 0.58, fy: 0.12, formation: 'wedge', order: 'flankN',   weight: 0.08 },
      { unitId: 'elf_stagrider',  fx: 0.58, fy: 0.88, formation: 'wedge', order: 'flankS',   weight: 0.08 },
      { unitId: 'elf_longbow',    fx: 0.42, fy: 0.28, formation: 'line',  order: 'skirmish', weight: 0.09 },
      { unitId: 'elf_longbow',    fx: 0.42, fy: 0.50, formation: 'line',  order: 'skirmish', weight: 0.09 },
      { unitId: 'elf_longbow',    fx: 0.42, fy: 0.72, formation: 'line',  order: 'skirmish', weight: 0.08 },
      { unitId: 'elf_archdruid',  fx: 0.22, fy: 0.50, formation: 'line',  order: 'cast',     weight: 0.05 }
    ],
    angels: [
      { unitId: 'ang_sentinel',   fx: 0.82, fy: 0.36, formation: 'box',   order: 'advance',  weight: 0.15 },
      { unitId: 'ang_sentinel',   fx: 0.82, fy: 0.64, formation: 'box',   order: 'advance',  weight: 0.15 },
      { unitId: 'ang_seraph',     fx: 0.78, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.15 },
      { unitId: 'ang_valkyrie',   fx: 0.60, fy: 0.22, formation: 'wedge', order: 'flankN',   weight: 0.11 },
      { unitId: 'ang_lancer',     fx: 0.60, fy: 0.78, formation: 'wedge', order: 'flankS',   weight: 0.11 },
      { unitId: 'ang_cherub',     fx: 0.40, fy: 0.34, formation: 'loose', order: 'skirmish', weight: 0.13 },
      { unitId: 'ang_cherub',     fx: 0.40, fy: 0.66, formation: 'loose', order: 'skirmish', weight: 0.13 },
      { unitId: 'ang_hierophant', fx: 0.22, fy: 0.50, formation: 'line',  order: 'cast',     weight: 0.07 }
    ],
    dragons: [
      { unitId: 'drg_thrall',     fx: 0.84, fy: 0.30, formation: 'box',   order: 'advance',  weight: 0.11 },
      { unitId: 'drg_thrall',     fx: 0.84, fy: 0.70, formation: 'box',   order: 'advance',  weight: 0.11 },
      { unitId: 'drg_guard',      fx: 0.74, fy: 0.50, formation: 'box',   order: 'advance',  weight: 0.16 },
      { unitId: 'drg_elder',      fx: 0.68, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.21 },
      { unitId: 'drg_wyvern',     fx: 0.54, fy: 0.18, formation: 'wedge', order: 'flankN',   weight: 0.15 },
      { unitId: 'drg_drake',      fx: 0.46, fy: 0.76, formation: 'loose', order: 'skirmish', weight: 0.17 },
      { unitId: 'drg_pyromancer', fx: 0.22, fy: 0.46, formation: 'line',  order: 'cast',     weight: 0.09 }
    ],
    giants: [
      { unitId: 'gia_axeman',      fx: 0.84, fy: 0.32, formation: 'box',   order: 'advance',  weight: 0.13 },
      { unitId: 'gia_axeman',      fx: 0.84, fy: 0.68, formation: 'box',   order: 'advance',  weight: 0.13 },
      { unitId: 'gia_jotun',       fx: 0.86, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.22 },
      { unitId: 'gia_berserker',   fx: 0.72, fy: 0.20, formation: 'wedge', order: 'flankN',   weight: 0.10 },
      { unitId: 'gia_berserker',   fx: 0.72, fy: 0.80, formation: 'wedge', order: 'flankS',   weight: 0.10 },
      { unitId: 'gia_wolfrider',   fx: 0.56, fy: 0.14, formation: 'wedge', order: 'flankN',   weight: 0.09 },
      { unitId: 'gia_hunter',      fx: 0.42, fy: 0.42, formation: 'loose', order: 'skirmish', weight: 0.08 },
      { unitId: 'gia_hunter',      fx: 0.42, fy: 0.62, formation: 'loose', order: 'skirmish', weight: 0.08 },
      { unitId: 'gia_frostweaver', fx: 0.22, fy: 0.50, formation: 'line',  order: 'cast',     weight: 0.07 }
    ],
    undead: [
      { unitId: 'und_skeleton',  fx: 0.88, fy: 0.24, formation: 'line',  order: 'advance',  weight: 0.13 },
      { unitId: 'und_skeleton',  fx: 0.88, fy: 0.50, formation: 'line',  order: 'advance',  weight: 0.14 },
      { unitId: 'und_skeleton',  fx: 0.88, fy: 0.76, formation: 'line',  order: 'advance',  weight: 0.13 },
      { unitId: 'und_tombguard', fx: 0.70, fy: 0.36, formation: 'box',   order: 'advance',  weight: 0.10 },
      { unitId: 'und_tombguard', fx: 0.70, fy: 0.64, formation: 'box',   order: 'advance',  weight: 0.10 },
      { unitId: 'und_chariot',   fx: 0.58, fy: 0.14, formation: 'wedge', order: 'flankN',   weight: 0.08 },
      { unitId: 'und_chariot',   fx: 0.58, fy: 0.86, formation: 'wedge', order: 'flankS',   weight: 0.08 },
      { unitId: 'und_colossus',  fx: 0.76, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.10 },
      { unitId: 'und_archer',    fx: 0.42, fy: 0.42, formation: 'loose', order: 'skirmish', weight: 0.08 },
      { unitId: 'und_lich',      fx: 0.22, fy: 0.50, formation: 'line',  order: 'cast',     weight: 0.06 }
    ],
    marines: [
      { unitId: 'mar_tactical',    fx: 0.80, fy: 0.34, formation: 'line',  order: 'advance',  weight: 0.16 },
      { unitId: 'mar_tactical',    fx: 0.80, fy: 0.66, formation: 'line',  order: 'advance',  weight: 0.16 },
      { unitId: 'mar_dreadnought', fx: 0.78, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.17 },
      { unitId: 'mar_assault',     fx: 0.60, fy: 0.16, formation: 'wedge', order: 'flankN',   weight: 0.11 },
      { unitId: 'mar_assault',     fx: 0.60, fy: 0.84, formation: 'wedge', order: 'flankS',   weight: 0.10 },
      { unitId: 'mar_plasma',      fx: 0.48, fy: 0.42, formation: 'loose', order: 'skirmish', weight: 0.10 },
      { unitId: 'mar_scout',       fx: 0.40, fy: 0.64, formation: 'loose', order: 'skirmish', weight: 0.10 },
      { unitId: 'mar_chaplain',    fx: 0.22, fy: 0.50, formation: 'line',  order: 'cast',     weight: 0.10 }
    ],
    mechs: [
      { unitId: 'mec_striker',     fx: 0.78, fy: 0.34, formation: 'line',  order: 'advance',  weight: 0.14 },
      { unitId: 'mec_striker',     fx: 0.78, fy: 0.66, formation: 'line',  order: 'advance',  weight: 0.14 },
      { unitId: 'mec_drone',       fx: 0.86, fy: 0.50, formation: 'loose', order: 'skirmish', weight: 0.10 },
      { unitId: 'mec_titanx',      fx: 0.72, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.20 },
      { unitId: 'mec_interceptor', fx: 0.58, fy: 0.18, formation: 'wedge', order: 'flankN',   weight: 0.14 },
      { unitId: 'mec_spider',      fx: 0.38, fy: 0.36, formation: 'line',  order: 'skirmish', weight: 0.10 },
      { unitId: 'mec_spider',      fx: 0.38, fy: 0.64, formation: 'line',  order: 'skirmish', weight: 0.10 },
      { unitId: 'mec_commander',   fx: 0.22, fy: 0.50, formation: 'line',  order: 'cast',     weight: 0.08 }
    ],
    xenos: [
      { unitId: 'xen_drone',     fx: 0.90, fy: 0.26, formation: 'loose', order: 'charge',   weight: 0.14 },
      { unitId: 'xen_drone',     fx: 0.90, fy: 0.50, formation: 'loose', order: 'charge',   weight: 0.14 },
      { unitId: 'xen_drone',     fx: 0.90, fy: 0.74, formation: 'loose', order: 'charge',   weight: 0.14 },
      { unitId: 'xen_stalker',   fx: 0.66, fy: 0.14, formation: 'wedge', order: 'flankN',   weight: 0.10 },
      { unitId: 'xen_stalker',   fx: 0.66, fy: 0.86, formation: 'wedge', order: 'flankS',   weight: 0.10 },
      { unitId: 'xen_ravager',   fx: 0.58, fy: 0.24, formation: 'wedge', order: 'charge',   weight: 0.10 },
      { unitId: 'xen_queen',     fx: 0.76, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.12 },
      { unitId: 'xen_spitter',   fx: 0.42, fy: 0.50, formation: 'loose', order: 'skirmish', weight: 0.10 },
      { unitId: 'xen_matriarch', fx: 0.24, fy: 0.50, formation: 'line',  order: 'cast',     weight: 0.06 }
    ],
    dwarves: [
      { unitId: 'dwf_ironbeard', fx: 0.84, fy: 0.34, formation: 'box',   order: 'hold',     weight: 0.17 },
      { unitId: 'dwf_ironbeard', fx: 0.84, fy: 0.66, formation: 'box',   order: 'hold',     weight: 0.17 },
      { unitId: 'dwf_flamer',    fx: 0.72, fy: 0.44, formation: 'line',  order: 'advance',  weight: 0.10 },
      { unitId: 'dwf_flamer',    fx: 0.72, fy: 0.56, formation: 'line',  order: 'advance',  weight: 0.10 },
      { unitId: 'dwf_colossus',  fx: 0.80, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.14 },
      { unitId: 'dwf_gyro',      fx: 0.56, fy: 0.22, formation: 'wedge', order: 'flankN',   weight: 0.10 },
      { unitId: 'dwf_thunderer', fx: 0.44, fy: 0.36, formation: 'line',  order: 'skirmish', weight: 0.08 },
      { unitId: 'dwf_thunderer', fx: 0.44, fy: 0.64, formation: 'line',  order: 'skirmish', weight: 0.08 },
      { unitId: 'dwf_runesmith', fx: 0.24, fy: 0.50, formation: 'line',  order: 'cast',     weight: 0.06 }
    ],
    eldritch: [
      { unitId: 'eld_cultist',   fx: 0.86, fy: 0.30, formation: 'loose', order: 'advance',  weight: 0.11 },
      { unitId: 'eld_cultist',   fx: 0.86, fy: 0.70, formation: 'loose', order: 'advance',  weight: 0.11 },
      { unitId: 'eld_shoggoth',  fx: 0.76, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.16 },
      { unitId: 'eld_sleeper',   fx: 0.72, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.18 },
      { unitId: 'eld_gaunt',     fx: 0.56, fy: 0.20, formation: 'wedge', order: 'flankN',   weight: 0.12 },
      { unitId: 'eld_eye',       fx: 0.42, fy: 0.36, formation: 'loose', order: 'skirmish', weight: 0.12 },
      { unitId: 'eld_eye',       fx: 0.42, fy: 0.64, formation: 'loose', order: 'skirmish', weight: 0.11 },
      { unitId: 'eld_seer',      fx: 0.22, fy: 0.50, formation: 'line',  order: 'cast',     weight: 0.09 }
    ]
  };

  /**
   * Build balanced equal-budget squad objects for a side (0 = left, 1 = right).
   */
  function buildDefaultArmy(factionId, side, scaleKey) {
    const C = M.const;
    const UNITS = M.data.UNITS;
    const scale = C.BATTLE_SCALES[scaleKey] || C.BATTLE_SCALES.standard;
    const budget = scale.budget || 5000;
    const tpl = DEFAULT_TEMPLATES[factionId] || DEFAULT_TEMPLATES.hoplites;
    const zoneMinY = C.DEPLOY_MARGIN_Y + 40;
    const zoneMaxY = C.WORLD_H - C.DEPLOY_MARGIN_Y - 40;

    return tpl.map((item, idx) => {
      const def = UNITS[item.unitId];
      const allocPts = budget * item.weight;
      let count = Math.max(1, Math.round(allocPts / def.cost));
      // Keep single mage/titan squads tasteful while spending full budget naturally
      if (def.role === 'mage') count = Math.min(10, count);
      if (def.role === 'titan') count = Math.max(1, Math.min(18, count));

      const xLeft = C.DEPLOY_MARGIN_X + item.fx * C.DEPLOY_ZONE_W;
      const x = side === 0 ? xLeft : C.WORLD_W - xLeft;
      const y = zoneMinY + item.fy * (zoneMaxY - zoneMinY);

      return {
        uid: side + '_' + idx + '_' + Math.floor(Math.random() * 99999),
        side,
        factionId,
        unitId: item.unitId,
        count,
        x,
        y,
        formation: item.formation,
        order: item.order
      };
    });
  }

  /** Curated iconic matchups showcasing civilization contrast & balance! */
  const PRESETS = [
    {
      id: 'marines_vs_xenos',
      name: 'Marines vs Xenos',
      desc: 'Power armor & Plasma hold the Neon Megacity streets against a shrieking Xenomorph Hive!',
      leftFaction: 'marines',
      rightFaction: 'xenos',
      biome: 'megacity',
      scale: 'standard'
    },
    {
      id: 'mechs_vs_eldritch',
      name: 'Mechs vs Eldritch',
      desc: 'Titan-X giant mechs battle winged Deep Sleepers across a Steel Orbital Deck!',
      leftFaction: 'mechs',
      rightFaction: 'eldritch',
      biome: 'orbital',
      scale: 'standard'
    },
    {
      id: 'dwarves_vs_xenos',
      name: 'Dwarves vs Xenos',
      desc: 'Steampunk Drakefire Flamers & Gyrocopters purge acid-blooded Xenomorphs!',
      leftFaction: 'dwarves',
      rightFaction: 'xenos',
      biome: 'megacity',
      scale: 'standard'
    },
    {
      id: 'marines_vs_dragons',
      name: 'Marines vs Dragons',
      desc: 'Power-armored Bolt Rifles, Plasma & Dreadnoughts face Elder Fire Dragons!',
      leftFaction: 'marines',
      rightFaction: 'dragons',
      biome: 'caldera',
      scale: 'standard'
    },
    {
      id: 'mechs_vs_angels',
      name: 'Mechs vs Angels',
      desc: 'Giant Titan-X rail-beams & missile pods duel Six-Winged Seraphs in the stars.',
      leftFaction: 'mechs',
      rightFaction: 'angels',
      biome: 'astral',
      scale: 'standard'
    },
    {
      id: 'hoplites_vs_dragons',
      name: 'Hoplites vs Dragons',
      desc: 'Hundreds of bronze shields & Siege Ballistas stand firm against Fire Dragons!',
      leftFaction: 'hoplites',
      rightFaction: 'dragons',
      biome: 'steppe',
      scale: 'standard'
    },
    {
      id: 'angels_vs_eldritch',
      name: 'Angels vs Eldritch',
      desc: 'Radiant Seraphim descend into cosmic madness to banish The Deep Sleeper!',
      leftFaction: 'angels',
      rightFaction: 'eldritch',
      biome: 'orbital',
      scale: 'standard'
    },
    {
      id: 'mythic_sci_vs_fant',
      name: '1,200+ Crossover War',
      desc: 'Hoplites & Ballistas collide with Mecha Corps across a huge 14,000-pt field!',
      leftFaction: 'hoplites',
      rightFaction: 'mechs',
      biome: 'steppe',
      scale: 'legendary'
    }
  ];

  M.data = M.data || {};
  M.data.DEFAULT_TEMPLATES = DEFAULT_TEMPLATES;
  M.data.PRESETS = PRESETS;
  M.data.buildDefaultArmy = buildDefaultArmy;
})(window.Mythos = window.Mythos || {});
