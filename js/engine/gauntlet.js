/* ============================================================
   StratRealm — Roguelike Gauntlet Engine
   Escalating wave progression, persistent army carryover,
   veteran ranks, relics/boons, and 1-of-4 card rewards.
   ============================================================ */
(function (M) {
  'use strict';

  const BEST_KEY = 'stratrealm_gauntlet_best_v1';
  const DAILY_BEST_KEY = 'stratrealm_daily_best_v1';
  const HISTORY_KEY = 'stratrealm_gauntlet_history_v1';

  function loadRunHistory() {
    try {
      const arr = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
      return Array.isArray(arr) ? arr.slice(0, 20) : [];
    } catch (_) {
      return [];
    }
  }

  function saveRunHistory(entry) {
    try {
      const list = loadRunHistory();
      list.unshift(entry);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 20)));
    } catch (_) {}
  }

  const RELIC_SYNERGIES = [
    {
      id: 'syn_forge', name: 'Forge Master', icon: '⚒',
      requires: ['rel_steel', 'rel_plate'],
      bonus: '+10% HP',
      apply(stats) { stats.hpMult *= 1.10; }
    },
    {
      id: 'syn_spellshield', name: 'Arcane Barrier', icon: '✦',
      requires: ['rel_arcane', 'rel_aegis'],
      bonus: '+15% ATK',
      apply(stats) { stats.atkMult *= 1.15; }
    },
    {
      id: 'syn_blitz', name: 'Blitz Tempo', icon: '⚡',
      requires: ['rel_boots', 'rel_quickmarch'],
      bonus: '+12% ATK SPD',
      apply(stats) { stats.cdMult *= 0.88; }
    },
    {
      id: 'syn_sovereign', name: 'Imperial Sovereign', icon: '♛',
      requires: ['rel_crown', 'rel_resolve'],
      bonus: '+15% HP · +12% ATK',
      apply(stats) { stats.hpMult *= 1.15; stats.atkMult *= 1.12; }
    }
  ];

  function loadDailyBest(dateStr) {
    try {
      const key = dateStr || todayLabel();
      const map = JSON.parse(localStorage.getItem(DAILY_BEST_KEY) || '{}');
      return map && map[key] ? map[key] : null;
    } catch (_) {
      return null;
    }
  }

  function saveDailyBest(wave, factionId, slain, dateStr) {
    try {
      const key = dateStr || todayLabel();
      const map = JSON.parse(localStorage.getItem(DAILY_BEST_KEY) || '{}') || {};
      const prev = map[key];
      if (!prev || wave > prev.wave || (wave === prev.wave && slain > prev.slain)) {
        map[key] = { wave, factionId: factionId || 'hoplites', slain: slain || 0 };
        localStorage.setItem(DAILY_BEST_KEY, JSON.stringify(map));
      }
    } catch (_) {}
  }

  const ENCOUNTER_MODS = {
    narrow_bridge: { id: 'narrow_bridge', label: 'Narrow Bridge', icon: '🌉', desc: 'Only the center bridge remains open — fierce chokepoint!' },
    air_superiority: { id: 'air_superiority', label: 'Air Superiority', icon: '🦅', desc: 'All flying units gain +20% Speed & +15% Attack.' },
    fog_of_war: { id: 'fog_of_war', label: 'Dense Fog', icon: '🌫', desc: 'Heavy mist cuts ranged sight & projectile reach by 22%.' },
    endless_reinforcements: { id: 'endless_reinforcements', label: 'Reinforcements', icon: '⚑', desc: '4 light enemy reinforcements arrive every 22s (up to 3 waves).' }
  };
  const ENCOUNTER_MOD_LIST = Object.keys(ENCOUNTER_MODS);

  function todaySeed() {
    const now = new Date();
    const y = now.getUTCFullYear();
    const m = String(now.getUTCMonth() + 1).padStart(2, '0');
    const d = String(now.getUTCDate()).padStart(2, '0');
    return parseInt(String(y) + m + d, 10);
  }

  function todayLabel() {
    const now = new Date();
    return now.toISOString().slice(0, 10);
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const RELICS = [
    {
      id: 'rel_steel', name: 'Tempered Steel', tier: 'uncommon', icon: '⚔',
      desc: 'All your units gain +15% Attack damage for the rest of the run.',
      stat: '+15% ATK',
      apply(stats) { stats.atkMult *= 1.15; }
    },
    {
      id: 'rel_plate', name: 'Runed Plate', tier: 'uncommon', icon: '🛡',
      desc: 'Forged wards grant all your units +5 Armor permanently.',
      stat: '+5 ARM',
      apply(stats) { stats.armorAdd += 5; }
    },
    {
      id: 'rel_fury', name: 'Warhorn Fury', tier: 'rare', icon: '🔥',
      desc: 'Your army strikes relentlessly with +14% faster Attack Speed.',
      stat: '+14% SPD',
      apply(stats) { stats.cdMult *= 0.87; }
    },
    {
      id: 'rel_vitality', name: 'Titansblood Tonic', tier: 'uncommon', icon: '♥',
      desc: 'Bolsters every unit in your host with +18% Max Health.',
      stat: '+18% HP',
      apply(stats) { stats.hpMult *= 1.18; }
    },
    {
      id: 'rel_aegis', name: 'Aegis Capacitors', tier: 'rare', icon: '◈',
      desc: 'Grants every unit a regenerating +25 Energy Shield (+60 for Legendaries).',
      stat: '+25 E-SHD',
      apply(stats) { stats.shieldAdd += 25; }
    },
    {
      id: 'rel_arcane', name: 'Arcane Conduit', tier: 'rare', icon: '✦',
      desc: 'Spellcasters gain +35% Max Mana & faster Mana regeneration.',
      stat: '+35% MANA',
      apply(stats) { stats.manaMult *= 1.35; }
    },
    {
      id: 'rel_boots', name: 'Windstep Greaves', tier: 'common', icon: '»',
      desc: 'March & flank swiftly with +18% Movement Speed.',
      stat: '+18% MOVE',
      apply(stats) { stats.speedMult *= 1.18; }
    },
    {
      id: 'rel_crown', name: 'Banner of Kings', tier: 'legendary', icon: '♛',
      desc: 'Legendary heirloom: +12% HP, +12% ATK, and unbreakable morale.',
      stat: 'ALL +12%',
      apply(stats) { stats.hpMult *= 1.12; stats.atkMult *= 1.12; stats.fearless = true; }
    },
    {
      id: 'rel_mercy', name: 'Phoenix Token', tier: 'rare', icon: '❖',
      desc: 'Raises every unit recovery floor with +10% Max Health and +8% Attack.',
      stat: '+10% HP · +8% ATK',
      apply(stats) { stats.hpMult *= 1.10; stats.atkMult *= 1.08; }
    },
    {
      id: 'rel_quickmarch', name: 'Mercury Sigil', tier: 'rare', icon: '»',
      desc: 'Accelerates the whole army with +12% movement and +8% attack speed.',
      stat: '+12% MOVE · +8% SPD',
      apply(stats) { stats.speedMult *= 1.12; stats.cdMult *= 0.92; }
    },
    {
      id: 'rel_resolve', name: 'Crimson Standard', tier: 'legendary', icon: '⚑',
      desc: 'A war banner that grants +30 Energy Shield and makes every unit fearless.',
      stat: '+30 E-SHD · FEARLESS',
      apply(stats) { stats.shieldAdd += 30; stats.fearless = true; }
    },
    {
      id: 'rel_glass_cannon', name: 'Glass Cannon', tier: 'cursed', cursed: true, icon: '☠',
      desc: 'CURSED: +32% Attack damage across your army, at the cost of -20% Max HP.',
      stat: '+32% ATK · -20% HP',
      apply(stats) { stats.atkMult *= 1.32; stats.hpMult *= 0.80; }
    },
    {
      id: 'rel_berserk_blood', name: 'Blood Oath', tier: 'cursed', cursed: true, icon: '🩸',
      desc: 'CURSED: +22% faster Attack Speed, but every unit sacrifices -4 Armor.',
      stat: '+22% SPD · -4 ARM',
      apply(stats) { stats.cdMult *= 0.82; stats.armorAdd -= 4; }
    },
    {
      id: 'rel_zealot_march', name: 'Reckless Haste', tier: 'cursed', cursed: true, icon: '⚡',
      desc: 'CURSED: +24% Movement Speed to overrun lines, but -12% Max HP.',
      stat: '+24% MOVE · -12% HP',
      apply(stats) { stats.speedMult *= 1.24; stats.hpMult *= 0.88; }
    },
    {
      id: 'rel_void_pact', name: 'Void Pact', tier: 'cursed', cursed: true, icon: '✧',
      desc: 'CURSED: +55% Mana & +15% ATK for dark casters and blades, -10% Max HP.',
      stat: '+55% MANA · +15% ATK · -10% HP',
      apply(stats) { stats.manaMult *= 1.55; stats.atkMult *= 1.15; stats.hpMult *= 0.90; }
    }
  ];

  function loadBestWave() {
    try {
      const v = parseInt(localStorage.getItem(BEST_KEY) || '0', 10);
      return Number.isFinite(v) && v > 0 ? v : 0;
    } catch (_) {
      return 0;
    }
  }

  function saveBestWave(wave) {
    try {
      const prev = loadBestWave();
      if (wave > prev) localStorage.setItem(BEST_KEY, String(wave));
    } catch (_) {}
  }

  function emptyMods() {
    return {
      hpMult: 1,
      atkMult: 1,
      armorAdd: 0,
      cdMult: 1,
      speedMult: 1,
      shieldAdd: 0,
      manaMult: 1,
      fearless: false
    };
  }

  // Compact roguelike wave ramp: starts as a tiny skirmish warband (~6-16 units) and builds into a grand host!
  const WAVE_BUDGETS = [0, 120, 210, 330, 500, 720, 980, 1280, 1650];

  function getWaveBudget(wave) {
    if (wave < WAVE_BUDGETS.length) return WAVE_BUDGETS[wave];
    return Math.round(WAVE_BUDGETS[WAVE_BUDGETS.length - 1] * Math.pow(1.16, wave - (WAVE_BUDGETS.length - 1)));
  }

  /** Build a tight 3-squad starter warband (~210-260 pts, ~7-16 units) for any of the 18 realms! */
  function buildStarterWarband(factionId, side) {
    const D = M.data;
    const C = M.const;
    const fac = D.FACTIONS[factionId] || D.FACTIONS.hoplites;
    const units = fac.unitIds.map(id => D.UNITS[id]).filter(Boolean);
    const nonTitan = units.filter(u => u.role !== 'legendary' && u.role !== 'unique' && u.role !== 'mage').sort((a, b) => a.cost - b.cost);

    // Pick 3 iconic starter roles: frontline core, ranged/support, and 1 small elite/cavalry squad
    const nonUnique = units.filter(u => !u.unique && u.role !== 'unique');
    const front = nonTitan.find(u => u.role === 'pike' || u.role === 'infantry') || nonTitan[0] || nonUnique[0] || units[0];
    const ranged = nonTitan.find(u => u.id !== front.id && (u.role === 'ranged' || u.range > 80)) ||
                   nonTitan.find(u => u.id !== front.id) || front;
    const elite = nonTitan.find(u => u.id !== front.id && u.id !== ranged.id && u.cost >= ranged.cost) ||
                  nonTitan.find(u => u.id !== front.id && u.id !== ranged.id) || ranged;

    const specs = [
      { def: front, share: 0.42, min: 2, max: 14, fx: 0.80, fy: 0.50, form: 'line', ord: 'advance' },
      { def: ranged, share: 0.30, min: 1, max: 8, fx: 0.46, fy: 0.38, form: 'loose', ord: ranged.range > 80 ? 'skirmish' : 'advance' },
      { def: elite, share: 0.28, min: 1, max: 4, fx: 0.64, fy: 0.66, form: (elite.role === 'cavalry' || elite.role === 'flying') ? 'wedge' : 'line', ord: 'charge' }
    ];

    const baseBudget = 240;
    const cheapestNonUnique = (nonUnique.length ? nonUnique : units).slice().sort((a, b) => a.cost - b.cost)[0];
    if (cheapestNonUnique && cheapestNonUnique.cost > baseBudget * 1.4) {
      return [{
        uid: side + '_start_0',
        side,
        factionId: fac.id,
        unitId: cheapestNonUnique.id,
        count: 1,
        maxCount: 1,
        x: side === 0 ? (C.DEPLOY_MARGIN_X + 0.72 * C.DEPLOY_ZONE_W) : (C.WORLD_W - (C.DEPLOY_MARGIN_X + 0.72 * C.DEPLOY_ZONE_W)),
        y: C.WORLD_H * 0.5,
        formation: 'line',
        order: 'charge',
        vetRank: 0
      }];
    }
    const zoneMinY = C.DEPLOY_MARGIN_Y + 80;
    const zoneMaxY = C.WORLD_H - C.DEPLOY_MARGIN_Y - 80;
    const squads = [];
    const mergedById = {};

    specs.forEach((sp, idx) => {
      const def = sp.def;
      if (!def) return;
      const isUnique = !!(def.unique || def.role === 'unique');
      if (isUnique && mergedById[def.id]) return;
      const cnt = isUnique ? 1 : Math.max(sp.min, Math.min(sp.max, Math.round((baseBudget * sp.share) / def.cost)));
      if (mergedById[def.id]) {
        mergedById[def.id].count += cnt;
        mergedById[def.id].maxCount += cnt;
        return;
      }
      const xLeft = C.DEPLOY_MARGIN_X + sp.fx * C.DEPLOY_ZONE_W;
      const sq = {
        uid: side + '_start_' + idx,
        side,
        factionId: fac.id,
        unitId: def.id,
        count: cnt,
        maxCount: cnt,
        x: side === 0 ? xLeft : C.WORLD_W - xLeft,
        y: zoneMinY + sp.fy * (zoneMaxY - zoneMinY),
        formation: sp.form,
        order: sp.ord,
        vetRank: 0
      };
      mergedById[def.id] = sq;
      squads.push(sq);
    });
    return squads;
  }

  class GauntletRun {
    constructor() {
      this.active = false;
      this.factionId = 'hoplites';
      this.path = 'vanguard';
      this.encounterChoices = [];
      this.nextEncounter = null;
      this.rerolls = 1;
      this.objective = null;
      this.objectiveReward = null;
      this.moraleBoostWaves = 0;
      this._historySavedForWave = -1;
      this._lastHistoryOutcome = null;
      this.wave = 1;
      this.maxMilestone = 8;
      this.endless = false;
      this.squads = [];      // persistent player army squad configs (with maxCount!)
      this.relics = [];      // acquired relic IDs
      this.enemyFaction = 'undead';
      this.biomeId = 'steppe';
      this.rewards = [];
      this.totalSlain = 0;
      this.bestWave = loadBestWave();
      this.pendingMilestone = false;
      this.dailyMode = false;
      this.runSeed = null;
      this._rngFn = Math.random;
    }

    _rand() {
      return this._rngFn ? this._rngFn() : Math.random();
    }

    startNew(factionId, pathId, dailySeed) {
      this.active = true;
      this.factionId = factionId || 'hoplites';
      this.path = pathId || 'vanguard';
      this.wave = 1;
      this.endless = false;
      this.relics = [];
      this.rewards = [];
      this.totalSlain = 0;
      this.pendingMilestone = false;
      this.encounterChoices = [];
      this.nextEncounter = null;
      this.rerolls = 1;
      this.objective = null;
      this.objectiveReward = null;
      this.moraleBoostWaves = 0;
      this._historySavedForWave = -1;
      this._lastHistoryOutcome = null;
      if (dailySeed) {
        this.dailyMode = true;
        this.runSeed = dailySeed | 0;
        this._rngFn = mulberry32(this.runSeed);
      } else {
        this.dailyMode = false;
        this.runSeed = null;
        this._rngFn = Math.random;
      }

      // Start small! A tight ~210-260 pt warband (3 compact squads) that builds up battle by battle.
      this.squads = buildStarterWarband(this.factionId, 0);
      this.rollNextEncounter();
    }

    startDaily(factionId, pathId) {
      this.startNew(factionId, pathId, todaySeed());
    }

    getActiveSynergies() {
      const owned = new Set(this.relics || []);
      return RELIC_SYNERGIES.filter(syn => syn.requires.every(id => owned.has(id)));
    }

    getPlayerMods() {
      const m = emptyMods();
      for (const rid of this.relics) {
        const r = RELICS.find(x => x.id === rid);
        if (r) r.apply(m);
      }
      for (const syn of this.getActiveSynergies()) {
        syn.apply(m);
      }
      if (this.path === 'vanguard') {
        m.armorAdd += 2;
        m.speedMult *= 0.98;
      } else if (this.path === 'swarm') {
        m.hpMult *= 0.92;
        m.speedMult *= 1.12;
        m.cdMult *= 0.96;
      } else if (this.path === 'champions') {
        m.hpMult *= 1.08;
        m.atkMult *= 1.08;
      } else if (this.path === 'arcane') {
        m.manaMult *= 1.40;
        m.atkMult *= 1.04;
        m.hpMult *= 0.94;
      } else if (this.path === 'siege') {
        m.armorAdd += 6;
        m.atkMult *= 1.12;
        m.speedMult *= 0.88;
      }
      if ((this.moraleBoostWaves || 0) > 0) m.fearless = true;
      return m;
    }

    getEnemyMods() {
      // Early and mid-run encounters are intentionally forgiving. Bosses remain
      // dangerous, but the run now scales in small increments instead of a spike.
      let base;
      if (this.wave <= 2) {
        base = {
          hpMult: 0.82,
          atkMult: 0.84,
          armorAdd: 0,
          cdMult: 1.05,
          speedMult: 0.96,
          shieldAdd: 0,
          manaMult: 1,
          fearless: false
        };
      } else if (this.wave <= 5) {
        const growth = this.wave - 2;
        base = {
          hpMult: 0.88 + growth * 0.015,
          atkMult: 0.90 + growth * 0.015,
          armorAdd: 0,
          cdMult: 1.03,
          speedMult: 0.98,
          shieldAdd: 0,
          manaMult: 1,
          fearless: false
        };
      } else if (this.wave <= 8) {
        const growth = this.wave - 5;
        base = {
          hpMult: 0.96 + growth * 0.035,
          atkMult: 0.95 + growth * 0.025,
          armorAdd: growth,
          cdMult: 1,
          speedMult: 1,
          shieldAdd: 0,
          manaMult: 1,
          fearless: false
        };
      } else {
        const extra = this.wave - 8;
        base = {
          hpMult: 1.07 + extra * 0.055,
          atkMult: 1.025 + extra * 0.04,
          armorAdd: Math.min(6, 2 + extra),
          cdMult: 1,
          speedMult: 1,
          shieldAdd: 0,
          manaMult: 1,
          fearless: false
        };
      }
      const encounter = this.nextEncounter ? this.nextEncounter.path : null;
      if (encounter === 'swarm') {
        base.hpMult *= 0.82;
        base.atkMult *= 0.90;
        base.speedMult *= 1.05;
      } else if (encounter === 'champions') {
        base.hpMult *= 1.14;
        base.atkMult *= 1.10;
        base.armorAdd += 2;
      }
      return base;
    }

    _eligibleEnemyFactions() {
      const D = M.data;
      const cap = this.wave <= 2 ? getWaveBudget(this.wave) * 1.8 : this.wave <= 4 ? getWaveBudget(this.wave) * 1.15 : Infinity;
      const pool = D.FACTION_ORDER.filter(f => {
        if (f === this.factionId || f === 'temporal') return false;
        if (!Number.isFinite(cap)) return true;
        const fac = D.FACTIONS[f];
        if (!fac || !fac.unitIds) return false;
        const minCost = Math.min(...fac.unitIds.map(id => (D.UNITS[id] && !D.UNITS[id].unique && D.UNITS[id].role !== 'unique') ? D.UNITS[id].cost : Infinity));
        return minCost <= cap;
      });
      return pool.length ? pool : D.FACTION_ORDER.filter(f => f !== this.factionId && f !== 'temporal');
    }

    rollNextEncounter() {
      const fList = this._eligibleEnemyFactions();
      const pool = fList.filter(f => f !== this.enemyFaction);
      const pickList = pool.length > 0 ? pool : fList;
      this.enemyFaction = pickList[Math.floor(this._rand() * pickList.length)];
      const bList = M.data.BIOME_ORDER;
      this.biomeId = bList[Math.floor(this._rand() * bList.length)];
      this._rollEncounterChoices();
    }

    _rollEncounterChoices() {
      const D = M.data;
      const paths = [
        { id: 'vanguard', name: 'Vanguard Advance', icon: '⚔', desc: 'Standard composition with an elite front line and balanced pressure.' },
        { id: 'swarm', name: 'Overwhelming Swarm', icon: '♟', desc: 'More enemies, lower individual strength. Better Bounty rewards.' },
        { id: 'champions', name: 'Champion Host', icon: '♛', desc: 'Fewer enemies, stronger troops and a richer Relic reward.' }
      ];
      const usedFacs = new Set();
      const usedBiomes = new Set();
      const usedMods = new Set();
      const allFacs = this._eligibleEnemyFactions();
      const riverBiomes = D.BIOME_ORDER.filter(b => D.BIOMES[b] && D.BIOMES[b].hasRiver && D.BIOMES[b].riverType !== 'ice');
      this.encounterChoices = paths.map((p, idx) => {
        const fPool = allFacs.filter(f => !usedFacs.has(f));
        const pickFacs = fPool.length ? fPool : allFacs;
        const faction = pickFacs[Math.floor(this._rand() * pickFacs.length)];
        usedFacs.add(faction);
        let mod = null;
        if (this.wave >= 2 || this._rand() < 0.75) {
          const mPool = ENCOUNTER_MOD_LIST.filter(m => !usedMods.has(m));
          const pickMods = mPool.length ? mPool : ENCOUNTER_MOD_LIST;
          mod = pickMods[Math.floor(this._rand() * pickMods.length)];
          usedMods.add(mod);
        }
        const bCandidates = (mod === 'narrow_bridge' && riverBiomes.length) ? riverBiomes : D.BIOME_ORDER;
        const bPool = bCandidates.filter(b => !usedBiomes.has(b));
        const pickBiomes = bPool.length ? bPool : bCandidates;
        const biome = pickBiomes[Math.floor(this._rand() * pickBiomes.length)];
        usedBiomes.add(biome);
        const lightRoll = this._rand();
        const lighting = lightRoll < 0.14 ? 'night' : lightRoll < 0.24 ? 'blood_moon' : lightRoll < 0.30 ? 'eclipse' : null;
        return {
          id: 'enc_' + this.wave + '_' + idx,
          path: p.id,
          name: p.name,
          icon: p.icon,
          desc: p.desc,
          faction,
          biome,
          lighting,
          mod,
          rewardHint: p.id === 'champions' ? 'Relic quality: rare+' : p.id === 'swarm' ? 'Army Bounty: extra units' : 'Balanced reward'
        };
      });
      this.nextEncounter = null;
    }

    chooseEncounter(choiceId) {
      const choice = this.encounterChoices.find(c => c.id === choiceId);
      if (!choice) return false;
      this.enemyFaction = choice.faction;
      this.biomeId = choice.biome;
      this.nextEncounter = choice;
      this.encounterChoices = [];
      return true;
    }

    buildWaveConfig() {
      let budget = getWaveBudget(this.wave);
      if (this.nextEncounter && this.nextEncounter.path === 'swarm') budget = Math.round(budget * 1.12);
      if (this.nextEncounter && this.nextEncounter.path === 'champions') budget = Math.round(budget * 0.88);
      const C = M.const;
      const D = M.data;
      const zoneMinY = C.DEPLOY_MARGIN_Y + 60;
      const zoneMaxY = C.WORLD_H - C.DEPLOY_MARGIN_Y - 60;
      let enemySquads = [];

      if (this.wave <= 2) {
        // Early waves: compact matching warband (2-3 crisp enemy squads, no overwhelming spam!)
        const eFac = D.FACTIONS[this.enemyFaction] || D.FACTIONS.undead;
        const eUnits = eFac.unitIds.map(id => D.UNITS[id]).filter(Boolean);
        const nonUnique = eUnits.filter(u => !u.unique && u.role !== 'unique');
        const nonTitan = nonUnique.filter(u => u.role !== 'legendary' && u.role !== 'mage').sort((a, b) => a.cost - b.cost);
        const fallbackUnits = nonTitan.length ? nonTitan : (nonUnique.length ? nonUnique : D.FACTIONS.undead.unitIds.map(id => D.UNITS[id]).filter(u => u && !u.unique && u.role !== 'legendary'));
        const front = fallbackUnits.find(u => u.role === 'pike' || u.role === 'infantry') || fallbackUnits[0];
        const second = fallbackUnits.find(u => u.id !== front.id && (u.role === 'ranged' || u.range > 80)) ||
                       fallbackUnits.find(u => u.id !== front.id) || front;
        const third = (this.wave >= 2) ? (fallbackUnits.find(u => u.id !== front.id && u.id !== second.id) || second) : null;

        const eSpecs = third
          ? [
              { def: front, share: 0.44, max: 14, fx: 0.80, fy: 0.50, form: 'line', ord: 'advance' },
              { def: second, share: 0.30, max: 8, fx: 0.46, fy: 0.34, form: 'loose', ord: second.range > 80 ? 'skirmish' : 'advance' },
              { def: third, share: 0.26, max: 5, fx: 0.62, fy: 0.68, form: 'line', ord: 'charge' }
            ]
          : [
              { def: front, share: 0.60, max: 12, fx: 0.80, fy: 0.52, form: 'line', ord: 'advance' },
              { def: second, share: 0.40, max: 6, fx: 0.48, fy: 0.38, form: 'loose', ord: second.range > 80 ? 'skirmish' : 'advance' }
            ];

        enemySquads = eSpecs.map((sp, idx) => {
          const cnt = Math.max(1, Math.min(sp.max, Math.round((budget * sp.share) / sp.def.cost)));
          const xLeft = C.DEPLOY_MARGIN_X + sp.fx * C.DEPLOY_ZONE_W;
          return {
            uid: '1_g' + this.wave + '_' + idx,
            side: 1,
            factionId: this.enemyFaction,
            unitId: sp.def.id,
            count: cnt,
            x: C.WORLD_W - xLeft,
            y: zoneMinY + sp.fy * (zoneMaxY - zoneMinY),
            formation: sp.form,
            order: sp.ord
          };
        });
      } else {
        // Wave 3+: progressively richer combined-arms templates scaled cleanly to budget
        const tpl = D.DEFAULT_TEMPLATES[this.enemyFaction] || D.DEFAULT_TEMPLATES.hoplites;
        const maxSlots = this.wave === 3 ? 4 : this.wave === 4 ? 5 : this.wave === 5 ? 6 : tpl.length;
        const picked = [];
        for (let i = 0; i < tpl.length && picked.length < maxSlots; i++) {
          const item = tpl[i];
          const def = D.UNITS[item.unitId];
          if (!def) continue;
          // Hold back full Legendaries until Wave 5+ so early battles stay balanced and dramatic
          if (def.role === 'legendary' && this.wave < 5) continue;
          if (def.role === 'unique' || def.unique) continue;
          picked.push(item);
        }
        if (picked.length === 0) picked.push(tpl[0]);
        const sumW = picked.reduce((a, x) => a + x.weight, 0) || 1;

        enemySquads = picked.map((item, idx) => {
          const def = D.UNITS[item.unitId];
          let count = Math.max(1, Math.round((budget * (item.weight / sumW)) / def.cost));
          if (def.role === 'mage') count = Math.min(this.wave <= 4 ? 1 : 6, count);
          if (def.role === 'legendary') count = Math.max(1, Math.min(this.wave <= 6 ? 1 : 4, count));
          if (def.role === 'unique' || def.unique) count = 1;
          const xLeft = C.DEPLOY_MARGIN_X + item.fx * C.DEPLOY_ZONE_W;
          return {
            uid: '1_g' + this.wave + '_' + idx,
            side: 1,
            factionId: this.enemyFaction,
            unitId: item.unitId,
            count,
            x: C.WORLD_W - xLeft,
            y: zoneMinY + item.fy * (zoneMaxY - zoneMinY),
            formation: item.formation,
            order: item.order
          };
        });

        // Milestone / Boss waves!
        // Wave 3, 6, 9, ... and the Wave 8 finale receive a bonus Legendary or fallback boss unit.
        if (this.wave % 3 === 0 || this.wave === this.maxMilestone) {
          const fac = D.FACTIONS[this.enemyFaction];
          const bossId = fac.unitIds.find(id => D.UNITS[id].role === 'unique') ||
            fac.unitIds.find(id => D.UNITS[id].role === 'legendary') ||
            fac.unitIds[fac.unitIds.length - 1];
          enemySquads.push({
            uid: '1_gboss_' + this.wave,
            side: 1,
            factionId: this.enemyFaction,
            unitId: bossId,
            count: 1,
            x: C.WORLD_W - C.DEPLOY_MARGIN_X - C.DEPLOY_ZONE_W * 0.72,
            y: C.WORLD_H * 0.5,
            formation: 'line',
            order: 'charge',
            bossMechanic: this.wave % 6 === 0 ? 'regeneration' : this.wave % 9 === 0 ? 'summon' : 'shield'
          });
        }
      }

      // Every player squad launches cleanly reestablished at 100% maxCount and full HP!
      const playerSquads = this.squads.map(s => Object.assign({}, s, { count: s.maxCount || s.count }));

      return {
        biomeId: this.biomeId,
        lighting: (this.nextEncounter && this.nextEncounter.lighting) || null,
        encounterMod: (this.nextEncounter && this.nextEncounter.mod) || null,
        scale: 'standard',
        leftFaction: this.factionId,
        rightFaction: this.enemyFaction,
        squads: [...playerSquads, ...enemySquads],
        seed: this.dailyMode && this.runSeed ? ((this.runSeed + this.wave * 7919) >>> 0) : Math.floor(this._rand() * 999999),
        gauntlet: true,
        dailyMode: !!this.dailyMode,
        sideMods: [this.getPlayerMods(), this.getEnemyMods()]
      };
    }

    /** Reestablish EVERY unit at 100% strength & max HP, preserve veteran ranks, and roll 4 reward cards! */
    processVictory(sim) {
      this.totalSlain += sim.stats.sides[0].killed || 0;
      if (this.wave > this.bestWave) {
        this.bestWave = this.wave;
        saveBestWave(this.wave);
      }
      if (this.dailyMode) saveDailyBest(this.wave, this.factionId, this.totalSlain);

      // Preserve highest earned Veteran / Hero rank per player squad!
      const maxVetBySq = {};
      for (let i = 0; i < sim.units.length; i++) {
        const u = sim.units[i];
        if (u.side !== 0 || u.summoned) continue;
        if ((u.vetRank || 0) > (maxVetBySq[u.squadUid] || 0)) {
          maxVetBySq[u.squadUid] = u.vetRank || 0;
        }
      }

      // Full restoration: every unit & squad is reestablished at full count and max health after every battle!
      this.squads = this.squads.map(sq => {
        const maxC = sq.maxCount || sq.count;
        return Object.assign({}, sq, {
          count: maxC,
          maxCount: maxC,
          vetRank: Math.max(sq.vetRank || 0, maxVetBySq[sq.uid] || 0)
        });
      });

      this.pendingMilestone = (this.wave === this.maxMilestone && !this.endless);
      this.rewards = this._rollRewards();
      const duration = sim.time || 0;
      const routes = sim.stats.sides[0].routed || 0;
      if (duration <= 75 && sim.stats.sides[0].lost <= Math.max(2, sim.stats.sides[0].startCount * 0.20)) {
        this.objective = 'Swift Victory';
        this.objectiveReward = 'relic reroll (+1)';
        this.rerolls = Math.min(3, (this.rerolls || 0) + 1);
      } else if (routes === 0) {
        this.objective = 'Stand Unbroken';
        this.objectiveReward = 'extra veteran';
        for (const sq of this.squads) {
          if (!sq.vetRank && sq.maxCount >= 4) sq.vetRank = 1;
        }
      } else if (sim.stats.sides[0].killed >= sim.stats.sides[1].startCount) {
        this.objective = 'Decisive Kill';
        this.objectiveReward = 'bonus bounty (+2 units)';
        const elig = this.squads
          .filter(sq => {
            const d = M.data.UNITS[sq.unitId];
            return d && d.role !== 'legendary' && d.role !== 'unique' && !d.unique;
          })
          .sort((a, b) => (a.maxCount || a.count) - (b.maxCount || b.count));
        if (elig.length) {
          const sq = elig[0];
          const next = Math.min(240, (sq.maxCount || sq.count) + 2);
          sq.maxCount = next;
          sq.count = next;
        }
      } else {
        this.objective = 'Surviving Host';
        this.objectiveReward = 'army morale (fearless next wave)';
        this.moraleBoostWaves = 1;
      }
    }

    _rollRewards() {
      const D = M.data;
      const cards = [];
      const myFac = D.FACTIONS[this.factionId];
      const nextBudget = getWaveBudget(this.wave + 1);

      // Card 1: Realm Reinforcement or Mercenary Unit (scales steadily with wave — Legendaries unlock Wave 4+!)
      const isMerc = Math.random() < 0.42;
      const mercPool = this._eligibleEnemyFactions();
      const srcFacId = isMerc
        ? mercPool[Math.floor(Math.random() * mercPool.length)]
        : this.factionId;
      const srcFac = D.FACTIONS[srcFacId];
      const candidates = srcFac.unitIds.map(id => D.UNITS[id]).filter(u => {
        if (this.wave < 4 && u.role === 'legendary') return false;
        if (this.wave === 1 && u.cost > 95) return false;
        if (u.role === 'unique' || u.unique) {
          if (this.squads.some(sq => sq.unitId === u.id)) return false;
        }
        return true;
      });
      const pickU = candidates[Math.floor(Math.random() * candidates.length)] || D.UNITS[myFac.unitIds[0]];
      const targetSpend = nextBudget * (pickU.role === 'legendary' ? 0.28 : 0.44);
      const addCount = Math.max(1, Math.round(targetSpend / pickU.cost));
      const qty = (pickU.role === 'unique' || pickU.unique)
        ? 1
        : pickU.role === 'legendary' ? Math.max(1, Math.min(this.wave >= 7 ? 2 : 1, addCount)) : Math.max(1, Math.min(28, addCount));
      cards.push({
        id: 'rew_unit_' + pickU.id + '_' + Math.floor(Math.random() * 9999),
        kind: 'unit',
        unitId: pickU.id,
        factionId: srcFacId,
        count: qty,
        isMerc,
        title: (isMerc ? 'Mercenary: ' : 'Reinforce: ') + pickU.name,
        sub: '×' + qty + ' ' + srcFac.shortName + ' ' + pickU.role.toUpperCase(),
        desc: pickU.desc
      });

      // Card 2: Relic / Army Boon (35% chance on Wave 2+ to offer a risk-reward Cursed Relic!)
      const relPool = RELICS.filter(r => !this.relics.includes(r.id));
      const cursedPool = relPool.filter(r => r.cursed);
      const stdPool = relPool.filter(r => !r.cursed);
      if (relPool.length > 0) {
        const pickCursed = this.wave >= 2 && cursedPool.length > 0 && Math.random() < 0.35;
        const pool = pickCursed ? cursedPool : (stdPool.length ? stdPool : relPool);
        const rel = pool[Math.floor(Math.random() * pool.length)];
        const synergy = this.getRelicSynergy(rel);
        cards.push({
          id: 'rew_rel_' + rel.id + '_' + Math.floor(Math.random() * 9999),
          kind: 'relic',
          relic: rel,
          title: rel.name,
          sub: (rel.cursed ? 'CURSED RELIC · ' : 'RELIC · ') + rel.stat,
          desc: rel.desc + (synergy ? ' ' + synergy : '')
        });
      } else {
        cards.push({
          id: 'rew_full_army_' + this.wave,
          kind: 'rally',
          rallyType: 'secondwind',
          tier: 'legendary',
          title: 'Second Wind',
          sub: 'FULL RELIC ARMORY',
          desc: 'Every non-Legendary and non-Unique squad expands by +25% (+2 minimum).'
        });
      }

      // Card 3: randomized army doctrine OR Boss Bounty Champion on Wave 3/6/9+
      if (this.wave % 3 === 0) {
        const otherF = this._eligibleEnemyFactions();
        const fId = otherF[Math.floor(Math.random() * otherF.length)];
        const poolU = D.FACTIONS[fId].unitIds.map(id => D.UNITS[id]).filter(Boolean);
        const available = poolU.filter(u =>
          u.role !== 'mage' &&
          (u.role !== 'unique' || !this.squads.some(sq => sq.unitId === u.id))
        );
        const champPool = this.wave >= 6
          ? available.filter(u => u.role === 'legendary' || u.role === 'unique')
          : available.filter(u => u.role !== 'legendary');
        const champ = champPool.sort((a, b) => b.cost - a.cost)[0] || available[0] || poolU[0];
        const cQty = (champ.role === 'legendary' || champ.role === 'unique' || champ.unique) ? 1 : (champ.cost >= 80 ? 1 : 2);
        cards.push({
          id: 'rew_boss_' + champ.id,
          kind: 'unit',
          unitId: champ.id,
          factionId: fId,
          count: cQty,
          isMerc: true,
          title: 'Champion: ' + champ.name,
          sub: 'BOSS BOUNTY · ×' + cQty + ' ' + D.FACTIONS[fId].shortName,
          desc: champ.desc
        });
      } else {
        const rallyVariant = Math.floor(Math.random() * 3);
        if (rallyVariant === 0) {
          cards.push({
            id: 'rew_rally_expand_' + this.wave,
            kind: 'rally',
            rallyType: 'expand',
            tier: 'uncommon',
            title: 'Drill & Expand Ranks',
            sub: 'ARMY UPGRADE',
            desc: 'Expand every non-Legendary and non-Unique squad by +35% (+2 min).'
          });
        } else if (rallyVariant === 1) {
          cards.push({
            id: 'rew_rally_veterans_' + this.wave,
            kind: 'rally',
            rallyType: 'veterans',
            tier: 'rare',
            title: 'Veteran Council',
            sub: 'ELITE TRAINING',
            desc: 'Promote up to three squads by +1 Veteran Rank (★★ max).'
          });
        } else {
          cards.push({
            id: 'rew_rally_legendary_' + this.wave,
            kind: 'rally',
            rallyType: 'legion',
            tier: 'rare',
            title: 'Battlefield Legion',
            sub: 'MASS REINFORCEMENT',
            desc: 'Expand every infantry, pike and ranged squad by +18%, without exceeding 240 units.'
          });
        }
      }

      // Card 4: cross-realm bounty reinforcement or a second tactical army option.
      if (Math.random() < 0.28) {
        cards.push({
          id: 'rew_gamble_' + this.wave,
          kind: 'gamble',
          tier: 'legendary',
          title: 'Fortune of War',
          sub: '50% · BONUS RELIC',
          desc: 'Risk this choice: 50% chance to gain a bonus Relic, 50% chance to lose up to 2 units from a random light squad.'
        });
      } else {
      const bountyFactions = this._eligibleEnemyFactions();
      const bountyFactionId = bountyFactions[Math.floor(Math.random() * bountyFactions.length)];
      const bountyPool = D.FACTIONS[bountyFactionId].unitIds
        .map(id => D.UNITS[id])
        .filter(u => u && u.role !== 'mage' && !(this.wave === 1 && u.cost > 95) && (u.role !== 'unique' || !this.squads.some(sq => sq.unitId === u.id)));
      const bountyUnit = bountyPool.sort((a, b) => b.cost - a.cost)[Math.floor(Math.random() * Math.min(3, bountyPool.length))] || bountyPool[0];
      if (bountyUnit) {
        const bountyQty = bountyUnit.role === 'legendary' || bountyUnit.role === 'unique' || bountyUnit.unique
          ? 1
          : Math.max(1, Math.min(12, Math.round((nextBudget * 0.18) / bountyUnit.cost)));
        cards.push({
          id: 'rew_bounty_' + bountyUnit.id + '_' + Math.floor(Math.random() * 9999),
          kind: 'unit',
          unitId: bountyUnit.id,
          factionId: bountyFactionId,
          count: bountyQty,
          isMerc: true,
          title: 'Bounty: ' + bountyUnit.name,
          sub: '×' + bountyQty + ' ' + D.FACTIONS[bountyFactionId].shortName + ' · BATTLEFORGED',
          desc: bountyUnit.desc
        });
      }
      }

      return cards;
    }

    getRelicSynergy(rel) {
      if (!rel) return null;
      let count = 0;
      const roles = {};
      for (const sq of this.squads) {
        const def = M.data.UNITS[sq.unitId];
        if (!def) continue;
        count += sq.maxCount || sq.count;
        roles[def.role] = (roles[def.role] || 0) + (sq.maxCount || sq.count);
      }
      if (rel.id === 'rel_boots' || rel.id === 'rel_quickmarch') {
        return roles.cavalry || roles.flying ? 'Synergy: cavalry/flying hosts gain the strongest value.' : 'Best with cavalry or flying squads.';
      }
      if (rel.id === 'rel_arcane') {
        return roles.mage ? 'Synergy: ' + roles.mage + ' mage units amplify this Relic.' : 'Best with a mage-heavy army.';
      }
      if (rel.id === 'rel_steel' || rel.id === 'rel_plate') {
        return roles.legendary || roles.unique ? 'Synergy: elite units receive the full stat increase.' : 'Steady value for every squad.';
      }
      if (rel.id === 'rel_vitality' || rel.id === 'rel_mercy') {
        return count ? 'Synergy: scales across ' + count + ' surviving units.' : null;
      }
      if (rel.id === 'rel_crown' || rel.id === 'rel_resolve') {
        return 'Synergy: morale and durability benefit every frontline role.';
      }
      return null;
    }

    applyReward(reward) {
      const C = M.const;
      if (!reward) return;
      if (reward.kind === 'gamble') {
        if (Math.random() < 0.50) {
          const pool = RELICS.filter(r => !this.relics.includes(r.id));
          if (pool.length) {
            const rel = pool[Math.floor(Math.random() * pool.length)];
            this.relics.push(rel.id);
          } else {
            const eligible = this.squads.filter(sq => (sq.vetRank || 0) < 2).slice(0, 2);
            for (const sq of eligible) sq.vetRank = (sq.vetRank || 0) + 1;
          }
        } else {
          const candidates = this.squads.filter(sq => M.data.UNITS[sq.unitId] && M.data.UNITS[sq.unitId].cost < 30);
          if (candidates.length) {
            const sq = candidates[Math.floor(Math.random() * candidates.length)];
            const loss = Math.min(sq.count || 1, 2);
            sq.count = Math.max(0, sq.count - loss);
            sq.maxCount = sq.count;
          }
          this.squads = this.squads.filter(sq => (sq.count || sq.maxCount || 0) > 0);
        }
      } else if (reward.kind === 'unit') {
        const def = M.data.UNITS[reward.unitId];
        if ((def.role === 'unique' || def.unique) && this.squads.some(sq => sq.unitId === def.id)) return;
        const isBack = def.role === 'mage' || def.role === 'ranged';
        const x = C.DEPLOY_MARGIN_X + C.DEPLOY_ZONE_W * (isBack ? (0.36 + Math.random() * 0.16) : (0.66 + Math.random() * 0.22));
        const y = C.DEPLOY_MARGIN_Y + 90 + Math.random() * (C.WORLD_H - C.DEPLOY_MARGIN_Y * 2 - 180);
        this.squads.push({
          uid: '0_r' + this.wave + '_' + Date.now() + '_' + Math.floor(Math.random() * 999),
          side: 0,
          factionId: reward.factionId,
          unitId: reward.unitId,
          count: reward.count,
          maxCount: reward.count,
          x, y,
          formation: def.role === 'cavalry' || def.role === 'flying' ? 'wedge' : def.role === 'ranged' ? 'loose' : 'line',
          order: def.role === 'mage' ? 'cast' : def.role === 'ranged' ? 'skirmish' : 'advance',
          vetRank: 0
        });
      } else if (reward.kind === 'relic' && reward.relic) {
        this.relics.push(reward.relic.id);
      } else if (reward.kind === 'rally') {
        if (reward.rallyType === 'veterans') {
          const eligible = this.squads
            .filter(sq => (sq.vetRank || 0) < 2)
            .sort((a, b) => ((b.maxCount || b.count) * M.data.UNITS[b.unitId].cost) - ((a.maxCount || a.count) * M.data.UNITS[a.unitId].cost));
          for (let i = 0; i < Math.min(3, eligible.length); i++) {
            eligible[i].vetRank = (eligible[i].vetRank || 0) + 1;
            eligible[i].count = eligible[i].maxCount || eligible[i].count;
          }
        } else if (reward.rallyType === 'secondwind') {
          for (const sq of this.squads) {
            const def = M.data.UNITS[sq.unitId];
            if (!def || def.role === 'legendary' || def.role === 'unique' || def.unique) continue;
            const baseMax = sq.maxCount || sq.count;
            sq.maxCount = Math.min(240, Math.max(baseMax + 2, Math.ceil(baseMax * 1.25)));
            sq.count = sq.maxCount;
          }
        } else if (reward.rallyType === 'legion') {
          for (const sq of this.squads) {
            const def = M.data.UNITS[sq.unitId];
            if (!def || (def.role !== 'infantry' && def.role !== 'pike' && def.role !== 'ranged')) continue;
            const baseMax = sq.maxCount || sq.count;
            sq.maxCount = Math.min(240, Math.max(baseMax + 2, Math.ceil(baseMax * 1.18)));
            sq.count = sq.maxCount;
          }
        } else {
          for (const sq of this.squads) {
            const def = M.data.UNITS[sq.unitId];
            if (!def || def.role === 'legendary' || def.role === 'unique' || def.unique) continue;
            const baseMax = sq.maxCount || sq.count;
            sq.maxCount = Math.min(240, Math.max(baseMax + 2, Math.ceil(baseMax * 1.35)));
            sq.count = sq.maxCount;
          }
        }
      }
      if ((this.moraleBoostWaves || 0) > 0) this.moraleBoostWaves--;
      this.wave++;
      this.pendingMilestone = false;
      this.rewards = [];
      this.rollNextEncounter();
    }

    skipReward() {
      this.rerolls = Math.min(4, (this.rerolls || 0) + 1);
      const elig = this.squads
        .filter(sq => {
          const d = M.data.UNITS[sq.unitId];
          return d && d.role !== 'legendary' && d.role !== 'unique' && !d.unique;
        })
        .sort((a, b) => (a.maxCount || a.count) - (b.maxCount || b.count));
      if (elig.length) {
        const sq = elig[0];
        const next = Math.min(240, (sq.maxCount || sq.count) + 2);
        sq.maxCount = next;
        sq.count = next;
      } else if (this.squads.length) {
        this.squads[0].vetRank = Math.min(2, (this.squads[0].vetRank || 0) + 1);
      }
      if ((this.moraleBoostWaves || 0) > 0) this.moraleBoostWaves--;
      this.wave++;
      this.pendingMilestone = false;
      this.rewards = [];
      this.rollNextEncounter();
    }

    recordDailyResult() {
      if (this.dailyMode) saveDailyBest(Math.max(1, this.wave), this.factionId, this.totalSlain);
    }

    recordRunHistory(outcome) {
      if (this._historySavedForWave === this.wave && outcome === this._lastHistoryOutcome) return;
      this._historySavedForWave = this.wave;
      this._lastHistoryOutcome = outcome;
      saveRunHistory({
        date: todayLabel(),
        factionId: this.factionId,
        path: this.path || 'vanguard',
        wave: this.wave,
        slain: this.totalSlain || 0,
        relics: this.relics.length,
        dailyMode: !!this.dailyMode,
        outcome: outcome || 'defeat'
      });
    }

    getShareSummary() {
      const fac = M.data.FACTIONS[this.factionId];
      const syns = this.getActiveSynergies().map(s => s.name).join(', ');
      return (
        'StratRealm ' + (this.dailyMode ? 'Daily Gauntlet (' + todayLabel() + ')' : 'Gauntlet') +
        ' — Wave ' + this.wave + ' · ' + (fac ? fac.name : this.factionId) +
        ' (' + this.path + ') · ' + this.relics.length + ' Relics' +
        (syns ? ' [' + syns + ']' : '') +
        ' · ' + this.totalSlain + ' slain'
      );
    }

    getArmyTotals() {
      const U = M.data.UNITS;
      let units = 0, pts = 0;
      for (const s of this.squads) {
        units += s.count;
        pts += s.count * (U[s.unitId] ? U[s.unitId].cost : 0);
      }
      return { units, pts, squads: this.squads.length };
    }
  }

  M.gauntlet = {
    RELICS,
    RELIC_SYNERGIES,
    ENCOUNTER_MODS,
    GauntletRun,
    loadBestWave,
    loadDailyBest,
    saveDailyBest,
    loadRunHistory,
    saveRunHistory,
    getWaveBudget,
    buildStarterWarband,
    todaySeed,
    todayLabel
  };
})(window.StratRealm = window.StratRealm || {});
