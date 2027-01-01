/* ============================================================
   StratRealm — Balanced Point-Budget Armies
   Every preset & default army allocates an EQUAL gold budget
   per side using weighted unit-composition shares so e.g.
   420g Elder Fire Dragons face 10g Bronze Hoplites fairly!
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
    ],
    samurai: [
      { unitId: 'sam_ashigaru', fx: 0.84, fy: 0.34, formation: 'box',   order: 'hold',     weight: 0.15 },
      { unitId: 'sam_ashigaru', fx: 0.84, fy: 0.66, formation: 'box',   order: 'hold',     weight: 0.15 },
      { unitId: 'sam_samurai',  fx: 0.70, fy: 0.38, formation: 'line',  order: 'charge',   weight: 0.11 },
      { unitId: 'sam_samurai',  fx: 0.70, fy: 0.62, formation: 'line',  order: 'charge',   weight: 0.11 },
      { unitId: 'sam_oni',      fx: 0.78, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.14 },
      { unitId: 'sam_tengu',    fx: 0.56, fy: 0.18, formation: 'wedge', order: 'flankN',   weight: 0.11 },
      { unitId: 'sam_yumi',     fx: 0.42, fy: 0.36, formation: 'loose', order: 'skirmish', weight: 0.08 },
      { unitId: 'sam_yumi',     fx: 0.42, fy: 0.64, formation: 'loose', order: 'skirmish', weight: 0.08 },
      { unitId: 'sam_onmyoji',  fx: 0.22, fy: 0.50, formation: 'line',  order: 'cast',     weight: 0.07 }
    ],
    tercios: [
      { unitId: 'ter_pikeman',   fx: 0.84, fy: 0.34, formation: 'box',   order: 'hold',     weight: 0.16 },
      { unitId: 'ter_pikeman',   fx: 0.84, fy: 0.66, formation: 'box',   order: 'hold',     weight: 0.16 },
      { unitId: 'ter_rodelero',  fx: 0.72, fy: 0.50, formation: 'line',  order: 'advance',  weight: 0.12 },
      { unitId: 'ter_jinete',    fx: 0.58, fy: 0.16, formation: 'wedge', order: 'flankN',   weight: 0.08 },
      { unitId: 'ter_jinete',    fx: 0.58, fy: 0.84, formation: 'wedge', order: 'flankS',   weight: 0.08 },
      { unitId: 'ter_arquebus',  fx: 0.46, fy: 0.34, formation: 'line',  order: 'skirmish', weight: 0.11 },
      { unitId: 'ter_arquebus',  fx: 0.46, fy: 0.66, formation: 'line',  order: 'skirmish', weight: 0.11 },
      { unitId: 'ter_culverin',  fx: 0.28, fy: 0.50, formation: 'line',  order: 'cast',     weight: 0.11 },
      { unitId: 'ter_confessor', fx: 0.22, fy: 0.36, formation: 'line',  order: 'cast',     weight: 0.07 }
    ],
    jedi: [
      { unitId: 'jed_padawan',     fx: 0.82, fy: 0.34, formation: 'line',  order: 'advance',  weight: 0.13 },
      { unitId: 'jed_padawan',     fx: 0.82, fy: 0.66, formation: 'line',  order: 'advance',  weight: 0.13 },
      { unitId: 'jed_sentinel',    fx: 0.72, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.16 },
      { unitId: 'jed_grandmaster', fx: 0.76, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.17 },
      { unitId: 'jed_guardian',    fx: 0.58, fy: 0.18, formation: 'wedge', order: 'flankN',   weight: 0.14 },
      { unitId: 'jed_consular',    fx: 0.44, fy: 0.36, formation: 'loose', order: 'skirmish', weight: 0.09 },
      { unitId: 'jed_consular',    fx: 0.44, fy: 0.64, formation: 'loose', order: 'skirmish', weight: 0.09 },
      { unitId: 'jed_sage',        fx: 0.24, fy: 0.50, formation: 'line',  order: 'cast',     weight: 0.09 }
    ],
    lizardmen: [
      { unitId: 'liz_saurus', fx: 0.84, fy: 0.34, formation: 'box',   order: 'advance',  weight: 0.15 },
      { unitId: 'liz_saurus', fx: 0.84, fy: 0.66, formation: 'box',   order: 'advance',  weight: 0.15 },
      { unitId: 'liz_rex',    fx: 0.76, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.19 },
      { unitId: 'liz_raptor', fx: 0.58, fy: 0.16, formation: 'wedge', order: 'flankN',   weight: 0.09 },
      { unitId: 'liz_raptor', fx: 0.58, fy: 0.84, formation: 'wedge', order: 'flankS',   weight: 0.09 },
      { unitId: 'liz_pteran', fx: 0.50, fy: 0.26, formation: 'loose', order: 'skirmish', weight: 0.11 },
      { unitId: 'liz_skink',  fx: 0.42, fy: 0.44, formation: 'loose', order: 'skirmish', weight: 0.07 },
      { unitId: 'liz_skink',  fx: 0.42, fy: 0.64, formation: 'loose', order: 'skirmish', weight: 0.07 },
      { unitId: 'liz_oracle', fx: 0.24, fy: 0.50, formation: 'line',  order: 'cast',     weight: 0.08 }
    ],
    grail: [
      { unitId: 'grl_halberd',  fx: 0.84, fy: 0.34, formation: 'box',   order: 'hold',     weight: 0.15 },
      { unitId: 'grl_halberd',  fx: 0.84, fy: 0.66, formation: 'box',   order: 'hold',     weight: 0.15 },
      { unitId: 'grl_paladin',  fx: 0.72, fy: 0.50, formation: 'line',  order: 'advance',  weight: 0.13 },
      { unitId: 'grl_knight',   fx: 0.60, fy: 0.18, formation: 'wedge', order: 'flankN',   weight: 0.12 },
      { unitId: 'grl_knight',   fx: 0.60, fy: 0.82, formation: 'wedge', order: 'flankS',   weight: 0.12 },
      { unitId: 'grl_damsel',   fx: 0.54, fy: 0.30, formation: 'wedge', order: 'charge',   weight: 0.11 },
      { unitId: 'grl_champion', fx: 0.76, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.10 },
      { unitId: 'grl_longbow',  fx: 0.38, fy: 0.50, formation: 'loose', order: 'skirmish', weight: 0.12 }
    ],
    vampires: [
      { unitId: 'vam_thrall',   fx: 0.86, fy: 0.30, formation: 'loose', order: 'charge',   weight: 0.14 },
      { unitId: 'vam_thrall',   fx: 0.86, fy: 0.70, formation: 'loose', order: 'charge',   weight: 0.14 },
      { unitId: 'vam_noble',    fx: 0.72, fy: 0.24, formation: 'wedge', order: 'flankN',   weight: 0.10 },
      { unitId: 'vam_noble',    fx: 0.72, fy: 0.76, formation: 'wedge', order: 'flankS',   weight: 0.10 },
      { unitId: 'vam_knight',   fx: 0.60, fy: 0.16, formation: 'wedge', order: 'flankN',   weight: 0.10 },
      { unitId: 'vam_knight',   fx: 0.60, fy: 0.84, formation: 'wedge', order: 'flankS',   weight: 0.10 },
      { unitId: 'vam_count',    fx: 0.76, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.12 },
      { unitId: 'vam_crossbow', fx: 0.42, fy: 0.50, formation: 'loose', order: 'skirmish', weight: 0.12 },
      { unitId: 'vam_matron',   fx: 0.22, fy: 0.50, formation: 'line',  order: 'cast',     weight: 0.08 }
    ],
    temporal: [
      { unitId: 'tmp_superman', fx: 0.70, fy: 0.50, formation: 'wedge', order: 'charge', weight: 1.00 }
    ],
    napoleonic: [
      { unitId: 'nap_grenadier', fx: 0.84, fy: 0.34, formation: 'box',   order: 'hold',     weight: 0.16 },
      { unitId: 'nap_grenadier', fx: 0.84, fy: 0.66, formation: 'box',   order: 'hold',     weight: 0.16 },
      { unitId: 'nap_dragoon',   fx: 0.62, fy: 0.16, formation: 'wedge', order: 'flankN',   weight: 0.10 },
      { unitId: 'nap_dragoon',   fx: 0.62, fy: 0.84, formation: 'wedge', order: 'flankS',   weight: 0.10 },
      { unitId: 'nap_fusilier',  fx: 0.46, fy: 0.34, formation: 'line',  order: 'skirmish', weight: 0.12 },
      { unitId: 'nap_fusilier',  fx: 0.46, fy: 0.66, formation: 'line',  order: 'skirmish', weight: 0.12 },
      { unitId: 'nap_voltigeur', fx: 0.38, fy: 0.50, formation: 'loose', order: 'skirmish', weight: 0.08 },
      { unitId: 'nap_battery',   fx: 0.24, fy: 0.46, formation: 'line',  order: 'cast',     weight: 0.09 },
      { unitId: 'nap_marshal',   fx: 0.70, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.07 }
    ],
    cyberpunk: [
      { unitId: 'cyb_merc',      fx: 0.84, fy: 0.32, formation: 'loose', order: 'charge',   weight: 0.14 },
      { unitId: 'cyb_merc',      fx: 0.84, fy: 0.68, formation: 'loose', order: 'charge',   weight: 0.14 },
      { unitId: 'cyb_mantis',    fx: 0.72, fy: 0.22, formation: 'wedge', order: 'flankN',   weight: 0.11 },
      { unitId: 'cyb_mantis',    fx: 0.72, fy: 0.78, formation: 'wedge', order: 'flankS',   weight: 0.11 },
      { unitId: 'cyb_smashborg', fx: 0.74, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.15 },
      { unitId: 'cyb_trauma',    fx: 0.58, fy: 0.28, formation: 'wedge', order: 'flankN',   weight: 0.12 },
      { unitId: 'cyb_smartgun',  fx: 0.44, fy: 0.50, formation: 'loose', order: 'skirmish', weight: 0.15 },
      { unitId: 'cyb_netrunner', fx: 0.24, fy: 0.50, formation: 'line',  order: 'cast',     weight: 0.08 }
    ],
    axis: [
      { unitId: 'ax_trooper',     fx: 0.80, fy: 0.32, formation: 'line',  order: 'hold',     weight: 0.15 },
      { unitId: 'ax_trooper',     fx: 0.80, fy: 0.68, formation: 'line',  order: 'hold',     weight: 0.15 },
      { unitId: 'ax_tiger',       fx: 0.76, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.17 },
      { unitId: 'ax_panzerfaust', fx: 0.62, fy: 0.40, formation: 'loose', order: 'skirmish', weight: 0.10 },
      { unitId: 'ax_stuka',       fx: 0.56, fy: 0.18, formation: 'wedge', order: 'flankN',   weight: 0.13 },
      { unitId: 'ax_mgteam',      fx: 0.46, fy: 0.32, formation: 'line',  order: 'skirmish', weight: 0.11 },
      { unitId: 'ax_mgteam',      fx: 0.46, fy: 0.68, formation: 'line',  order: 'skirmish', weight: 0.11 },
      { unitId: 'ax_officer',     fx: 0.22, fy: 0.50, formation: 'line',  order: 'cast',     weight: 0.08 }
    ],
    celestial: [
      { unitId: 'chi_ji',      fx: 0.84, fy: 0.34, formation: 'box',   order: 'hold',     weight: 0.15 },
      { unitId: 'chi_ji',      fx: 0.84, fy: 0.66, formation: 'box',   order: 'hold',     weight: 0.15 },
      { unitId: 'chi_guandao', fx: 0.72, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.14 },
      { unitId: 'chi_lancer',  fx: 0.60, fy: 0.16, formation: 'wedge', order: 'flankN',   weight: 0.10 },
      { unitId: 'chi_lancer',  fx: 0.60, fy: 0.84, formation: 'wedge', order: 'flankS',   weight: 0.10 },
      { unitId: 'chi_emperor', fx: 0.74, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.13 },
      { unitId: 'chi_chukonu', fx: 0.44, fy: 0.42, formation: 'line',  order: 'skirmish', weight: 0.08 },
      { unitId: 'chi_chukonu', fx: 0.44, fy: 0.62, formation: 'line',  order: 'skirmish', weight: 0.08 },
      { unitId: 'chi_taoist',  fx: 0.24, fy: 0.50, formation: 'line',  order: 'cast',     weight: 0.07 }
    ],
    highelves: [
      { unitId: 'hel_spear',       fx: 0.84, fy: 0.34, formation: 'box',   order: 'hold',     weight: 0.15 },
      { unitId: 'hel_spear',       fx: 0.84, fy: 0.66, formation: 'box',   order: 'hold',     weight: 0.15 },
      { unitId: 'hel_swordmaster', fx: 0.72, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.13 },
      { unitId: 'hel_silverhelm',  fx: 0.60, fy: 0.16, formation: 'wedge', order: 'flankN',   weight: 0.10 },
      { unitId: 'hel_silverhelm',  fx: 0.60, fy: 0.84, formation: 'wedge', order: 'flankS',   weight: 0.10 },
      { unitId: 'hel_phoenix',     fx: 0.54, fy: 0.26, formation: 'wedge', order: 'charge',   weight: 0.10 },
      { unitId: 'hel_dragonmage',  fx: 0.70, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.15 },
      { unitId: 'hel_archer',      fx: 0.40, fy: 0.50, formation: 'loose', order: 'skirmish', weight: 0.12 }
    ],
    lycan: [
      { unitId: 'lyc_pup',      fx: 0.88, fy: 0.28, formation: 'loose', order: 'charge',   weight: 0.14 },
      { unitId: 'lyc_pup',      fx: 0.88, fy: 0.72, formation: 'loose', order: 'charge',   weight: 0.14 },
      { unitId: 'lyc_werewolf', fx: 0.78, fy: 0.44, formation: 'line',  order: 'charge',   weight: 0.15 },
      { unitId: 'lyc_werewolf', fx: 0.78, fy: 0.56, formation: 'line',  order: 'charge',   weight: 0.15 },
      { unitId: 'lyc_direwolf', fx: 0.60, fy: 0.14, formation: 'wedge', order: 'flankN',   weight: 0.08 },
      { unitId: 'lyc_direwolf', fx: 0.60, fy: 0.86, formation: 'wedge', order: 'flankS',   weight: 0.08 },
      { unitId: 'lyc_hunter',   fx: 0.44, fy: 0.42, formation: 'loose', order: 'skirmish', weight: 0.08 },
      { unitId: 'lyc_howler',   fx: 0.24, fy: 0.50, formation: 'line',  order: 'cast',     weight: 0.06 },
      { unitId: 'lyc_alpha',    fx: 0.72, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.12 }
    ],
    clockwork: [
      { unitId: 'clk_halberd',    fx: 0.84, fy: 0.34, formation: 'box',   order: 'hold',     weight: 0.16 },
      { unitId: 'clk_halberd',    fx: 0.84, fy: 0.66, formation: 'box',   order: 'hold',     weight: 0.16 },
      { unitId: 'clk_crawler',    fx: 0.72, fy: 0.44, formation: 'line',  order: 'advance',  weight: 0.10 },
      { unitId: 'clk_crawler',    fx: 0.72, fy: 0.56, formation: 'line',  order: 'advance',  weight: 0.10 },
      { unitId: 'clk_gyro',       fx: 0.56, fy: 0.20, formation: 'wedge', order: 'flankN',   weight: 0.10 },
      { unitId: 'clk_musket',     fx: 0.44, fy: 0.36, formation: 'line',  order: 'skirmish', weight: 0.09 },
      { unitId: 'clk_musket',     fx: 0.44, fy: 0.64, formation: 'line',  order: 'skirmish', weight: 0.09 },
      { unitId: 'clk_arcsmith',   fx: 0.24, fy: 0.50, formation: 'line',  order: 'cast',     weight: 0.07 },
      { unitId: 'clk_juggernaut', fx: 0.76, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.13 }
    ],
    simians: [
      { unitId: 'sim_macaque',    fx: 0.88, fy: 0.26, formation: 'loose', order: 'charge',   weight: 0.12 },
      { unitId: 'sim_macaque',    fx: 0.88, fy: 0.74, formation: 'loose', order: 'charge',   weight: 0.12 },
      { unitId: 'sim_chimp',      fx: 0.80, fy: 0.50, formation: 'line',  order: 'advance',  weight: 0.14 },
      { unitId: 'sim_silverback', fx: 0.74, fy: 0.38, formation: 'line',  order: 'charge',   weight: 0.12 },
      { unitId: 'sim_silverback', fx: 0.74, fy: 0.62, formation: 'line',  order: 'charge',   weight: 0.12 },
      { unitId: 'sim_baboon',     fx: 0.60, fy: 0.14, formation: 'wedge', order: 'flankN',   weight: 0.09 },
      { unitId: 'sim_baboon',     fx: 0.60, fy: 0.86, formation: 'wedge', order: 'flankS',   weight: 0.09 },
      { unitId: 'sim_capuchin',   fx: 0.42, fy: 0.50, formation: 'loose', order: 'skirmish', weight: 0.08 },
      { unitId: 'sim_kong',       fx: 0.70, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.12 }
    ],
    saiyans: [
      { unitId: 'sai_prince',  fx: 0.72, fy: 0.50, formation: 'line',  order: 'charge',   weight: 0.33 },
      { unitId: 'sai_ozaru',   fx: 0.68, fy: 0.24, formation: 'wedge', order: 'flankN',   weight: 0.14 },
      { unitId: 'sai_elite',   fx: 0.76, fy: 0.72, formation: 'line',  order: 'charge',   weight: 0.18 },
      { unitId: 'sai_blaster', fx: 0.44, fy: 0.62, formation: 'loose', order: 'skirmish', weight: 0.13 },
      { unitId: 'sai_scout',   fx: 0.84, fy: 0.38, formation: 'loose', order: 'charge',   weight: 0.12 },
      { unitId: 'sai_sage',    fx: 0.26, fy: 0.50, formation: 'line',  order: 'cast',     weight: 0.10 }
    ]
  };

  /**
   * Build balanced equal-budget squad objects for a side (0 = left, 1 = right).
   * Accurately respects budget even for ultra-expensive elite realms (e.g., Saiyans).
   */
  function buildDefaultArmy(factionId, side, scaleKey) {
    const C = M.const;
    const UNITS = M.data.UNITS;
    const scale = C.BATTLE_SCALES[scaleKey] || C.BATTLE_SCALES.standard;
    const budget = scale.budget || 5000;
    const tpl = DEFAULT_TEMPLATES[factionId] || DEFAULT_TEMPLATES.hoplites;
    const templateWeight = tpl.reduce((sum, item) => sum + (item.weight || 0), 0) || 1;
    const zoneMinY = C.DEPLOY_MARGIN_Y + 40;
    const zoneMaxY = C.WORLD_H - C.DEPLOY_MARGIN_Y - 40;

    const slots = tpl.map((item, idx) => {
      const def = UNITS[item.unitId];
      const allocPts = budget * ((item.weight || 0) / templateWeight);
      let count = (def.role === 'unique' || def.unique) ? 1 : Math.round(allocPts / def.cost);
      if (def.role === 'mage') count = Math.min(10, count);
      if (def.role === 'legendary') count = Math.min(18, count);
      return { item, idx, def, allocPts, count };
    });

    const getSpent = () => slots.reduce((s, x) => s + x.count * x.def.cost, 0);

    // Trim excess rounding overshoot (prevents small elite armies from overspending budget!)
    const trimOrder = slots.slice().sort((a, b) => (a.item.weight || 0) - (b.item.weight || 0) || b.def.cost - a.def.cost);
    let tGuard = 0;
    while (getSpent() > budget * 1.08 && tGuard++ < 40) {
      const cand = trimOrder.find(x => x.count > 0 && getSpent() - x.def.cost >= budget * 0.65);
      if (!cand) break;
      cand.count--;
    }

    // Ensure high-weight slots aren't dropped if rounding left big budget headroom,
    // without blowing past budget on ultra-expensive heroes at small scales!
    let spent = getSpent();
    const zeroSorted = slots.filter(x => x.count === 0 && !(x.def.role === 'unique' || x.def.unique))
      .sort((a, b) => (b.item.weight || 0) - (a.item.weight || 0));
    for (const x of zeroSorted) {
      if (spent + x.def.cost <= budget * 1.12) {
        x.count = 1;
        spent += x.def.cost;
      }
    }
    // Guarantee at least 1 unit even on extreme budgets
    if (getSpent() === 0 && slots.length) {
      const cheapest = slots.slice().sort((a, b) => a.def.cost - b.def.cost)[0];
      cheapest.count = 1;
    }
    // Greedily fill remaining unspent budget with best-fit affordable non-unique units (keeps small elite armies fair!)
    const fillOrder = slots.filter(x => !(x.def.role === 'unique' || x.def.unique))
      .sort((a, b) => b.def.cost - a.def.cost || (b.item.weight || 0) - (a.item.weight || 0));
    let guard = 0;
    while (fillOrder.length && guard++ < 40) {
      spent = getSpent();
      const cand = fillOrder.find(x =>
        spent + x.def.cost <= budget * 1.04 &&
        (x.def.role !== 'mage' || x.count < 10) &&
        (x.def.role !== 'legendary' || x.count < 18)
      );
      if (!cand) break;
      cand.count++;
    }

    return slots.filter(x => x.count > 0).map(x => {
      const { item, idx, def, count } = x;
      const xLeft = C.DEPLOY_MARGIN_X + item.fx * C.DEPLOY_ZONE_W;
      const xPos = side === 0 ? xLeft : C.WORLD_W - xLeft;
      const yPos = zoneMinY + item.fy * (zoneMaxY - zoneMinY);

      return {
        uid: side + '_' + idx + '_' + Math.floor(Math.random() * 99999),
        side,
        factionId,
        unitId: item.unitId,
        count,
        x: xPos,
        y: yPos,
        formation: item.formation,
        order: item.order
      };
    });
  }

  /** Curated iconic matchups showcasing realm contrast & balance! */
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
      id: 'samurai_vs_tercios',
      name: 'Shogunate vs Tercios',
      desc: 'Katana Samurai, Tengu & Oni Titans collide with Spanish pikes, Arquebus & Culverin!',
      leftFaction: 'samurai',
      rightFaction: 'tercios',
      biome: 'deepwood',
      scale: 'standard'
    },
    {
      id: 'jedi_vs_marines',
      name: 'Starlight vs Marines',
      desc: 'Plasma-blade Knights deflect bolt volleys & clash with Plasma Marines and Dreadnoughts!',
      leftFaction: 'jedi',
      rightFaction: 'marines',
      biome: 'orbital',
      scale: 'standard'
    },
    {
      id: 'dinosaurs_vs_dragons',
      name: 'Saurians vs Dragons',
      desc: 'Apex Carnosaur & Raptor packs duel Elder Fire Dragons across the steaming Caldera!',
      leftFaction: 'lizardmen',
      rightFaction: 'dragons',
      biome: 'caldera',
      scale: 'standard'
    },
    {
      id: 'samurai_vs_saurians',
      name: 'Oni vs Carnosaur',
      desc: 'Shogunate steel and Chain Lightning battle jungle dinosaurs in the Deepwood!',
      leftFaction: 'samurai',
      rightFaction: 'lizardmen',
      biome: 'steppe',
      scale: 'standard'
    },
    {
      id: 'grail_vs_vampires',
      name: 'Dawn of the Grail',
      desc: 'Shining Arthurian Knights & Pegasi clash with shapeshifting Vampires & the Crimson Count!',
      leftFaction: 'grail',
      rightFaction: 'vampires',
      biome: 'deepwood',
      scale: 'standard'
    },
    {
      id: 'grail_vs_dragons',
      name: 'Knights vs Dragons',
      desc: 'Heavy white-gold cavalry charges & Pegasus Knights duel Elder Fire Dragons!',
      leftFaction: 'grail',
      rightFaction: 'dragons',
      biome: 'steppe',
      scale: 'standard'
    },
    {
      id: 'mythic_sci_vs_fant',
      name: 'Mythic Crossover War',
      desc: '1,100+ Hoplites & Ballistas collide with Mecha Corps across a huge 14,000-pt field!',
      leftFaction: 'hoplites',
      rightFaction: 'mechs',
      biome: 'steppe',
      scale: 'legendary'
    },
    {
      id: 'napoleonic_vs_tercios',
      name: 'Powder & Steel',
      desc: 'Grande Armée Muskets, Dragoons & Gribeauval guns duel Spanish Tercios!',
      leftFaction: 'napoleonic',
      rightFaction: 'tercios',
      biome: 'waterloo_ridge',
      scale: 'standard'
    },
    {
      id: 'cyberpunk_vs_mechs',
      name: 'Chrome vs Titan-X',
      desc: 'Mantis-Blade assassins, Netrunners & Chrome Juggernauts storm Corporate Plaza!',
      leftFaction: 'cyberpunk',
      rightFaction: 'mechs',
      biome: 'neo_district',
      scale: 'standard'
    },
    {
      id: 'axis_vs_marines',
      name: 'Steel & Plasma',
      desc: 'Heavy Panzer tanks, MGs & Dive-Bombers clash with power-armored Space Marines!',
      leftFaction: 'axis',
      rightFaction: 'marines',
      biome: 'iron_hedgerow',
      scale: 'standard'
    },
    {
      id: 'celestial_vs_dragons',
      name: 'Jade vs Fire',
      desc: 'Dragon-Blood heroes & the Sovereign transform into Jade Dragons against Dragonflight!',
      leftFaction: 'celestial',
      rightFaction: 'dragons',
      biome: 'jade_citadel',
      scale: 'standard'
    },
    {
      id: 'highelves_vs_elves',
      name: 'Crown of Aurelia',
      desc: 'Star-Dragon Archmage & Silver Helms duel Ancient Treants and Wood Elf Longbows!',
      leftFaction: 'highelves',
      rightFaction: 'elves',
      biome: 'white_tower',
      scale: 'standard'
    },
    {
      id: 'lycan_vs_vampires',
      name: 'Bloodmoon Feud',
      desc: 'Howling Werewolves & the Alpha King clash with shapeshifting Vampire Counts!',
      leftFaction: 'lycan',
      rightFaction: 'vampires',
      biome: 'bloodmoon_wilds',
      scale: 'standard'
    },
    {
      id: 'clockwork_vs_dwarves',
      name: 'Steam & Iron',
      desc: 'Brass Automatons & the Boiler Leviathan collide with Ironbeard Dwarves & Forge Colossus!',
      leftFaction: 'clockwork',
      rightFaction: 'dwarves',
      biome: 'clockwork_foundry',
      scale: 'standard'
    },
    {
      id: 'simians_vs_lizardmen',
      name: 'Jungle Kings',
      desc: 'Silverback Gorillas & Alpha Kong battle Saurian warriors & Apex Carnosaurs!',
      leftFaction: 'simians',
      rightFaction: 'lizardmen',
      biome: 'jade_jungle',
      scale: 'standard'
    },
    {
      id: 'saiyans_vs_dragons',
      name: 'Legends of Ki',
      desc: 'A tiny elite Saiyan squad transforms into Super Saiyans & Great Apes vs Dragonflight!',
      leftFaction: 'saiyans',
      rightFaction: 'dragons',
      biome: 'capsule_wastes',
      scale: 'standard'
    }
  ];

  M.data = M.data || {};
  M.data.DEFAULT_TEMPLATES = DEFAULT_TEMPLATES;
  M.data.PRESETS = PRESETS;
  M.data.buildDefaultArmy = buildDefaultArmy;
})(window.StratRealm = window.StratRealm || {});
