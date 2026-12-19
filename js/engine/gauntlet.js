/* ============================================================
   StratRealm — Roguelike Gauntlet Engine
   Escalating wave progression, persistent army carryover,
   veteran ranks, relics/boons, and 1-of-3 card rewards.
   ============================================================ */
(function (M) {
  'use strict';

  const BEST_KEY = 'stratrealm_gauntlet_best_v1';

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
      desc: 'Grants every unit a regenerating +25 Energy Shield (+60 for Titans).',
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
      id: 'rel_crown', name: 'Banner of Kings', tier: 'mythic', icon: '♛',
      desc: 'Legendary heirloom: +12% HP, +12% ATK, and unbreakable morale.',
      stat: 'ALL +12%',
      apply(stats) { stats.hpMult *= 1.12; stats.atkMult *= 1.12; stats.fearless = true; }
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

  const WAVE_BUDGETS = [0, 2200, 2900, 3800, 4800, 6000, 7400, 9000, 10800];

  function getWaveBudget(wave) {
    if (wave < WAVE_BUDGETS.length) return WAVE_BUDGETS[wave];
    return Math.round(WAVE_BUDGETS[WAVE_BUDGETS.length - 1] * Math.pow(1.18, wave - (WAVE_BUDGETS.length - 1)));
  }

  class GauntletRun {
    constructor() {
      this.active = false;
      this.factionId = 'hoplites';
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
    }

    startNew(factionId) {
      this.active = true;
      this.factionId = factionId || 'hoplites';
      this.wave = 1;
      this.endless = false;
      this.relics = [];
      this.rewards = [];
      this.totalSlain = 0;
      this.pendingMilestone = false;

      // Build crisp 3,000-pt starting army scaled down cleanly
      const base = M.data.buildDefaultArmy(this.factionId, 0, 'skirmish');
      // Boost skirmish (2,500) slightly to ~3,000 feel for punchy Wave 1!
      this.squads = base.map(sq => {
        const c = Math.max(1, Math.round(sq.count * 1.15));
        return Object.assign({}, sq, { count: c, maxCount: c, vetRank: 0 });
      });
      this.rollNextEncounter();
    }

    getPlayerMods() {
      const m = emptyMods();
      for (const rid of this.relics) {
        const r = RELICS.find(x => x.id === rid);
        if (r) r.apply(m);
      }
      return m;
    }

    getEnemyMods() {
      // Gentle boss scaling past Wave 8
      if (this.wave <= 8) return emptyMods();
      const extra = this.wave - 8;
      return {
        hpMult: 1 + extra * 0.08,
        atkMult: 1 + extra * 0.06,
        armorAdd: Math.min(8, extra),
        cdMult: 1,
        speedMult: 1,
        shieldAdd: 0,
        manaMult: 1,
        fearless: false
      };
    }

    rollNextEncounter() {
      const fList = M.data.FACTION_ORDER.filter(f => f !== this.factionId);
      const pool = fList.filter(f => f !== this.enemyFaction);
      const pickList = pool.length > 0 ? pool : fList;
      this.enemyFaction = pickList[Math.floor(Math.random() * pickList.length)];
      const bList = M.data.BIOME_ORDER;
      this.biomeId = bList[Math.floor(Math.random() * bList.length)];
    }

    buildWaveConfig() {
      const budget = getWaveBudget(this.wave);
      const C = M.const;
      const D = M.data;
      const tpl = D.DEFAULT_TEMPLATES[this.enemyFaction] || D.DEFAULT_TEMPLATES.hoplites;
      const zoneMinY = C.DEPLOY_MARGIN_Y + 40;
      const zoneMaxY = C.WORLD_H - C.DEPLOY_MARGIN_Y - 40;

      const enemySquads = tpl.map((item, idx) => {
        const def = D.UNITS[item.unitId];
        let count = Math.max(1, Math.round((budget * item.weight) / def.cost));
        if (def.role === 'mage') count = Math.min(10, count);
        if (def.role === 'titan') count = Math.max(1, Math.min(14, count));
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

      // Every 3rd wave spawns a dramatic bonus Boss Titan!
      if (this.wave % 3 === 0) {
        const fac = D.FACTIONS[this.enemyFaction];
        const bossId = fac.unitIds.find(id => D.UNITS[id].role === 'titan') || fac.unitIds[fac.unitIds.length - 1];
        enemySquads.push({
          uid: '1_gboss_' + this.wave,
          side: 1,
          factionId: this.enemyFaction,
          unitId: bossId,
          count: 1,
          x: C.WORLD_W - C.DEPLOY_MARGIN_X - C.DEPLOY_ZONE_W * 0.72,
          y: C.WORLD_H * 0.5,
          formation: 'line',
          order: 'charge'
        });
      }

      return {
        biomeId: this.biomeId,
        scale: 'standard',
        leftFaction: this.factionId,
        rightFaction: this.enemyFaction,
        squads: [...this.squads.map(s => Object.assign({}, s)), ...enemySquads],
        seed: Math.floor(Math.random() * 999999),
        gauntlet: true,
        sideMods: [this.getPlayerMods(), this.getEnemyMods()]
      };
    }

    /** Record survivors, heal 25% of missing troops, and roll 3 reward cards! */
    processVictory(sim) {
      this.totalSlain += sim.stats.sides[0].killed || 0;
      if (this.wave > this.bestWave) {
        this.bestWave = this.wave;
        saveBestWave(this.wave);
      }

      // Count living warriors & highest veteran rank per player squad
      const aliveBySq = {};
      const maxVetBySq = {};
      for (let i = 0; i < sim.units.length; i++) {
        const u = sim.units[i];
        if (u.side !== 0 || !u.alive || u.summoned) continue;
        aliveBySq[u.squadUid] = (aliveBySq[u.squadUid] || 0) + 1;
        if ((u.vetRank || 0) > (maxVetBySq[u.squadUid] || 0)) {
          maxVetBySq[u.squadUid] = u.vetRank || 0;
        }
      }

      const nextSquads = [];
      for (const sq of this.squads) {
        const alive = aliveBySq[sq.uid] || 0;
        const maxC = sq.maxCount || sq.count;
        // Post-battle field recovery: revive 35% of losses (minimum 1 if squad had survivors, or 1 titan back at reduced state? Keep wipeouts dramatic unless reinforced!)
        if (alive > 0) {
          const recovered = Math.min(maxC, alive + Math.ceil((maxC - alive) * 0.35));
          nextSquads.push(Object.assign({}, sq, {
            count: recovered,
            maxCount: maxC,
            vetRank: Math.max(sq.vetRank || 0, maxVetBySq[sq.uid] || 0)
          }));
        } else if (maxC > 1 && Math.random() < 0.35) {
          // Stragglers rally back with ~30% strength
          nextSquads.push(Object.assign({}, sq, { count: Math.max(1, Math.round(maxC * 0.3)), maxCount: maxC }));
        }
      }
      // Guarantee player never enters reward screen with 0 squads
      if (nextSquads.length === 0 && this.squads.length > 0) {
        const hero = this.squads[0];
        nextSquads.push(Object.assign({}, hero, { count: Math.max(1, Math.round((hero.maxCount || hero.count) * 0.5)) }));
      }
      this.squads = nextSquads;

      this.pendingMilestone = (this.wave === this.maxMilestone && !this.endless);
      this.rewards = this._rollRewards();
    }

    _rollRewards() {
      const D = M.data;
      const cards = [];
      const myFac = D.FACTIONS[this.factionId];
      const nextBudget = getWaveBudget(this.wave + 1);

      // Card 1: Realm Reinforcement or Mercenary Unit (high waves unlock stronger/Titan cards!)
      const isMerc = Math.random() < 0.42;
      const srcFacId = isMerc
        ? D.FACTION_ORDER.filter(f => f !== this.factionId)[Math.floor(Math.random() * (D.FACTION_ORDER.length - 1))]
        : this.factionId;
      const srcFac = D.FACTIONS[srcFacId];
      const candidates = srcFac.unitIds.map(id => D.UNITS[id]).filter(u => {
        if (this.wave <= 2 && u.role === 'titan') return Math.random() < 0.45;
        return true;
      });
      const pickU = candidates[Math.floor(Math.random() * candidates.length)] || D.UNITS[myFac.unitIds[0]];
      const addCount = Math.max(1, Math.round((nextBudget * (pickU.role === 'titan' ? 0.14 : 0.22)) / pickU.cost));
      const qty = pickU.role === 'titan' ? Math.max(1, Math.min(2, addCount)) : Math.max(2, Math.min(48, addCount));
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

      // Card 2: Relic / Army Boon
      const relPool = RELICS.filter(r => !this.relics.includes(r.id));
      const rel = relPool.length > 0
        ? relPool[Math.floor(Math.random() * relPool.length)]
        : RELICS[Math.floor(Math.random() * RELICS.length)];
      cards.push({
        id: 'rew_rel_' + rel.id + '_' + Math.floor(Math.random() * 9999),
        kind: 'relic',
        relic: rel,
        title: rel.name,
        sub: 'RELIC · ' + rel.stat,
        desc: rel.desc
      });

      // Card 3: Field Rally (heal/reinforce existing army) OR a bonus Legendary Mercenary on boss waves!
      if (this.wave % 3 === 0) {
        const otherF = D.FACTION_ORDER.filter(f => f !== this.factionId);
        const fId = otherF[Math.floor(Math.random() * otherF.length)];
        const titan = D.FACTIONS[fId].unitIds.map(id => D.UNITS[id]).find(u => u.role === 'titan') || D.UNITS[D.FACTIONS[fId].unitIds[5]];
        cards.push({
          id: 'rew_boss_' + titan.id,
          kind: 'unit',
          unitId: titan.id,
          factionId: fId,
          count: 1,
          isMerc: true,
          title: 'Champion: ' + titan.name,
          sub: 'BOSS BOUNTY · ' + D.FACTIONS[fId].shortName,
          desc: titan.desc
        });
      } else {
        cards.push({
          id: 'rew_rally_' + this.wave,
          kind: 'rally',
          tier: 'common',
          title: 'Grand Rally & Mend',
          sub: 'ARMY RESTORE',
          desc: 'Refill every surviving squad to 100% strength and expand core squad caps by +20%!'
        });
      }

      return cards;
    }

    applyReward(reward) {
      const C = M.const;
      if (!reward) return;
      if (reward.kind === 'unit') {
        const def = M.data.UNITS[reward.unitId];
        const x = C.DEPLOY_MARGIN_X + C.DEPLOY_ZONE_W * (0.45 + Math.random() * 0.40);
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
        for (const sq of this.squads) {
          const def = M.data.UNITS[sq.unitId];
          const baseMax = sq.maxCount || sq.count;
          const nextMax = def.role === 'titan' ? baseMax : Math.ceil(baseMax * 1.2);
          sq.maxCount = Math.min(240, nextMax);
          sq.count = sq.maxCount;
        }
      }
      this.wave++;
      this.pendingMilestone = false;
      this.rewards = [];
      this.rollNextEncounter();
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
    GauntletRun,
    loadBestWave,
    getWaveBudget
  };
})(window.StratRealm = window.StratRealm || {});
