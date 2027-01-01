/* ============================================================
   StratRealm — Autonomous Battle Simulation
   Spatial-hash accelerated combat engine supporting 2,000+ units,
   formations, flanking, damage types, morale, flying & 30 active spells.
   ============================================================ */
(function (M) {
  'use strict';

  const { clamp, distSq, angleDiff, createRNG, SpatialGrid } = M.utils;

  class BattleSimulation {
    constructor() {
      const C = M.const;
      this.grid = new SpatialGrid(C.WORLD_W, C.WORLD_H, C.GRID_CELL);
      this.units = [];
      this.squads = [];
      this.projectiles = [];
      this.particles = [];
      this.beams = [];
      this.chains = [];
      this.meteors = [];
      this.zones = [];
      this.shockwaves = [];
      this.slashes = [];
      this.floatingTexts = [];
      this._calloutCooldowns = new Map();
      this.barricadeStates = [];
      this.bridgeStates = [];
      this.shrines = [];
      this.lightingOverride = null;
      this.smoulders = [];
      this.flashAlpha = 0;
      this.flashColor = '#fff2cc';
      this.decalQueue = [];
      this.events = []; // audio & camera impulse events
      this.killFeed = [];
      this.legendaryBanner = null;
      this.cinematicBanner = null;
      this.slowMoTimer = 0;
      this.battleTimeline = [];
      this.timelineTimer = 0;
      this.replayFrames = [];
      this.replayTimer = 0;
      this._navDirty = true;
      this._navRefreshTimer = 0;
      this._fordLoadTimer = 0;
      this.weatherShifted = false;
      this.weatherShiftTime = 42;
      this.sideMods = [null, null];

      this.terrain = null;
      this.biomeId = 'steppe';
      this.leftFaction = 'hoplites';
      this.rightFaction = 'dragons';
      this.time = 0;
      this.phase = 'setup'; // 'setup' | 'running' | 'ended'
      this.winner = -1; // -1 none, 0 left, 1 right, 2 draw
      this.hotspot = { x: C.WORLD_W * 0.5, y: C.WORLD_H * 0.5, intensity: 0 };
      this.stats = this._emptyStats();
      this.rng = createRNG(42);
      this.nextUnitId = 1;
      this.frameCounter = 0;
      this._idMap = new Map();
      this._sqMap = new Map();
      this._peelSet = new Set();
      this._navCell = 48;
      this._navCols = Math.ceil(C.WORLD_W / 48);
      this._navRows = Math.ceil(C.WORLD_H / 48);
      const navN = this._navCols * this._navRows;
      this._navCost = new Float32Array(navN);
      this._navDist0 = new Float32Array(navN);
      this._navDist1 = new Float32Array(navN);
      this._navDx0 = new Float32Array(navN);
      this._navDy0 = new Float32Array(navN);
      this._navDx1 = new Float32Array(navN);
      this._navDy1 = new Float32Array(navN);
      this._navDirty = true;
      this._navVersion = 0;
      this._navRefreshTimer = 0;
      this._fordLoad = new Uint16Array(16);
      this._fordLoadTimer = 0;
      this._bossHazardTimer = 12;
      this._pendingBossHazard = null;
      this._navTmp = { dx: 0, dy: 0, dist: 1e9 };
      this._uniqueUnitIdsBySide = [new Set(), new Set()];
    }

    _emptyStats() {
      const mkCauses = () => ({ melee: 0, ranged: 0, spell: 0, charge: 0, dot: 0, flank: 0 });
      return {
        sides: [
          { startCount: 0, alive: 0, killed: 0, lost: 0, routed: 0, summoned: 0, startPower: 0, alivePower: 0, dmgDealt: 0, spellsCast: 0, roleDmg: {}, causeDmg: mkCauses(), causeKills: mkCauses() },
          { startCount: 0, alive: 0, killed: 0, lost: 0, routed: 0, summoned: 0, startPower: 0, alivePower: 0, dmgDealt: 0, spellsCast: 0, roleDmg: {}, causeDmg: mkCauses(), causeKills: mkCauses() }
        ],
        totalKills: 0,
        byTypeKills: {}
      };
    }

    loadSetup(config) {
      this.biomeId = config.biomeId || 'steppe';
      this.leftFaction = config.leftFaction || 'hoplites';
      this.rightFaction = config.rightFaction || 'dragons';
      const seed = config.seed || Math.floor(Math.random() * 100000);
      this.rng = createRNG(seed);
      this.terrain = M.terrain.buildTerrain(this.biomeId, seed);
      const wId = (this.terrain && this.terrain.biome && this.terrain.biome.weather) || 'pollen';
      this.weatherFx = Object.assign({}, (M.const.WEATHER_EFFECTS && M.const.WEATHER_EFFECTS[wId]) || { id: 'pollen', icon: '☀', label: 'Clear', speedMult: 1, rangeMult: 1, manaMult: 1, dmg: {}, summary: 'Clear sightlines' });
      this.weatherShifted = false;
      this.weatherShiftTime = 38 + this.rng() * 14;
      this.replayFrames = [];
      this.replayTimer = 0;
      this._navDirty = true;
      this._navRefreshTimer = 0;
      this._fordLoadTimer = 0;
      this._bossHazardTimer = 12;
      this._pendingBossHazard = null;
      this.encounterMod = config.encounterMod || null;
      this.dailyMode = !!config.dailyMode;
      this.isGauntlet = !!config.gauntlet;
      this.reinfWavesSpawned = 0;
      this.reinfTimer = 22;

      if (this.encounterMod === 'fog_of_war') {
        this.weatherFx.rangeMult = (this.weatherFx.rangeMult || 1) * 0.78;
        this.weatherFx.label = this.weatherFx.label + ' · Fog';
        this.weatherFx.summary = (this.weatherFx.summary ? this.weatherFx.summary + ' · ' : '') + 'Dense fog (-22% ranged reach)';
      }

      if (this.encounterMod === 'narrow_bridge' && this.terrain && this.terrain.bridges && this.terrain.bridges.length >= 2) {
        const t = this.terrain;
        const keep = t.bridges[Math.floor(t.bridges.length / 2)];
        const C = M.const;
        const waterType = t.biome && t.biome.riverType === 'lava' ? C.TERRAIN.LAVA : C.TERRAIN.WATER;
        const tCell = t.tCell || 24;
        for (const f of (t.fords || [])) {
          if (Math.abs(f.y - keep.y) <= keep.halfH + 6) continue;
          const gy0 = Math.max(0, Math.floor((f.y - f.halfH - 8) / tCell));
          const gy1 = Math.min(t.tRows - 1, Math.ceil((f.y + f.halfH + 8) / tCell));
          const gx0 = Math.max(0, Math.floor((f.x - f.halfW - 14) / tCell));
          const gx1 = Math.min(t.tCols - 1, Math.ceil((f.x + f.halfW + 14) / tCell));
          for (let gy = gy0; gy <= gy1; gy++) {
            const wy = gy * tCell + tCell * 0.5;
            const rx = t.getRiverXAt ? t.getRiverXAt(wy) : f.x;
            for (let gx = gx0; gx <= gx1; gx++) {
              const wx = gx * tCell + tCell * 0.5;
              if (Math.abs(wx - rx) < Math.max(f.halfW, 44)) {
                const gi = gy * t.tCols + gx;
                t.terrainGrid[gi] = waterType;
                t.elevationGrid[gi] = 0;
                t.elevLevelGrid[gi] = 0;
              }
            }
          }
        }
        t.bridges = [keep];
        t.fords = (t.fords || []).filter(f => Math.abs(f.y - keep.y) <= keep.halfH + 6);
      }

      this.units = [];
      this.squads = [];
      this.projectiles = [];
      this.particles = [];
      this.beams = [];
      this.chains = [];
      this.meteors = [];
      this.zones = [];
      this.shockwaves = [];
      this.slashes = [];
      this.floatingTexts = [];
      this._calloutCooldowns = new Map();
      this.lightingOverride = config.lighting || null;
      this.seed = seed;
      this.smoulders = [];
      this._initInteractiveTerrain();
      this.flashAlpha = 0;
      this.flashColor = '#fff2cc';
      this.decalQueue = [];
      this.events = [];
      this.killFeed = [];
      this.legendaryBanner = null;
      this.cinematicBanner = null;
      this.slowMoTimer = 0;
      this.sideMods = config.sideMods || [null, null];
      this.time = 0;
      this.phase = 'setup';
      this.winner = -1;
      this.nextUnitId = 1;
      this.stats = this._emptyStats();
      this._uniqueUnitIdsBySide = [new Set(), new Set()];
      this.battleTimeline = [];
      this.timelineTimer = 0;
      this.replayFrames = [];
      this.replayTimer = 0;
      this._navDirty = true;
      this._navRefreshTimer = 0;
      this._fordLoadTimer = 0;
      this.weatherShifted = false;
      this.weatherShiftTime = 42;

      const rawSquads = (config.squads || []);
      for (let i = 0; i < rawSquads.length; i++) {
        this._spawnSquad(rawSquads[i]);
      }
      this._recomputeStats();
      this.grid.ensureCapacity(this.units.length + 256);
    }

    _spawnSquad(sqCfg) {
      const def = M.data.UNITS[sqCfg.unitId];
      if (!def) return;
      const remaining = M.const.MAX_UNITS - this.units.length;
      if (remaining <= 0) return;
      const isUnique = !!def.unique || def.role === 'unique';
      if (isUnique) {
        if (this._uniqueUnitIdsBySide[sqCfg.side].has(def.id)) return;
        this._uniqueUnitIdsBySide[sqCfg.side].add(def.id);
      }
      const requestedCount = isUnique ? 1 : Math.max(1, Math.min(240, sqCfg.count | 0));
      const count = Math.min(requestedCount, remaining);
      const sq = {
        uid: sqCfg.uid,
        side: sqCfg.side,
        factionId: sqCfg.factionId,
        unitId: sqCfg.unitId,
        targetCount: count,
        anchorX: sqCfg.x,
        anchorY: sqCfg.y,
        formation: sqCfg.formation || 'line',
        order: sqCfg.order || 'advance',
        aliveCount: 0,
        flankPhase: 0, // 0 = moving to flank point, 1 = turning inward
        holdBroken: false,
        underFireTimer: 0,
        centerX: sqCfg.x,
        centerY: sqCfg.y,
        bearerId: -1,
        bearerCheckTimer: 0,
        bossMechanic: sqCfg.bossMechanic || null,
        tacticTimer: 0,
        tactic: 'advance',
        tacticObjectiveX: sqCfg.x,
        tacticObjectiveY: sqCfg.y,
        threatLevel: 0,
        casualtyRatio: 0,
        cohesion: 1
      };
      this.squads.push(sq);

      const slots = this.computeFormationOffsets(def, count, sq.formation, sqCfg.side);
      const terrain = this.terrain;
      const isFlying = !!(def.traits && def.traits.indexOf('flying') !== -1);
      for (let i = 0; i < slots.length; i++) {
        let sx = Math.max(40, Math.min(M.const.WORLD_W - 40, sqCfg.x + slots[i].x));
        let sy = Math.max(40, Math.min(M.const.WORLD_H - 40, sqCfg.y + slots[i].y));
        if (!isFlying && terrain && terrain.isBlocked(sx, sy)) {
          let found = false;
          for (let r = 24; r <= 216 && !found; r += 24) {
            for (let a = 0; a < 12; a++) {
              const ang = (a / 12) * Math.PI * 2;
              const tx = Math.max(40, Math.min(M.const.WORLD_W - 40, sx + Math.cos(ang) * r));
              const ty = Math.max(40, Math.min(M.const.WORLD_H - 40, sy + Math.sin(ang) * r));
              if (!terrain.isBlocked(tx, ty)) {
                sx = tx; sy = ty; found = true; break;
              }
            }
          }
        }
        const u = this._createUnit(def, sqCfg.side, sq.uid, sx, sy, i, sqCfg.vetRank || 0);
        if (terrain) {
          u.terrainType = terrain.getTerrainAt(sx, sy);
          u.elevation = terrain.getElevLevelAt ? terrain.getElevLevelAt(sx, sy) : 0;
          u.coverPct = terrain.getCoverAt ? terrain.getCoverAt(sx, sy) : 0;
        }
        u.slotOffX = slots[i].x;
        u.slotOffY = slots[i].y;
        u.gauntletBossMechanic = sq.bossMechanic || null;
        u.bossMechanicTimer = 0;
        u.bossSummonCount = 0;
        u.bossPhase2Done = false;
        u.bossPhase2Ready = !!sq.bossMechanic || (!!this.isGauntlet && sq.side === 1 && def.role === 'legendary');
        if (this.encounterMod === 'air_superiority' && u.flying) {
          u.atkVal *= 1.15;
          u.baseAtkVal *= 1.15;
          u.spdVal *= 1.20;
          u.baseSpdVal *= 1.20;
        }
        if (u.gauntletBossMechanic === 'shield') {
          u.maxEnergyShield = Math.max(u.maxEnergyShield || 0, u.maxHp * 0.18);
          u.energyShield = u.maxEnergyShield;
        }
        this.units.push(u);
      }
      sq.aliveCount = slots.length;
    }

    computeFormationOffsets(def, count, formation, side) {
      const slots = [];
      // Wider, cleaner formation spacing so individual units & 3D terrain breathe between ranks
      const spacing = count > 60 ? Math.max(19, def.radius * 2.65) : Math.max(23, def.radius * 3.05);
      const facing = side === 0 ? 1 : -1;

      if (count <= 1) {
        return [{ x: 0, y: 0 }];
      }

      if (formation === 'wedge') {
        let placed = 0;
        let row = 0;
        while (placed < count) {
          const cols = Math.min(count - placed, row + 1);
          for (let c = 0; c < cols; c++) {
            const x = -row * spacing * 0.92 * facing;
            const y = (c - (cols - 1) * 0.5) * spacing * 1.08;
            slots.push({ x, y });
            placed++;
          }
          row++;
        }
        return slots;
      }

      const looseMult = formation === 'loose' ? 1.38 : 1.0;
      const sp = spacing * looseMult;
      let rows;
      if (formation === 'box') {
        rows = Math.max(1, Math.round(Math.sqrt(count * 0.65)));
      } else if (formation === 'loose') {
        rows = Math.max(1, Math.round(Math.sqrt(count * 0.45)));
      } else {
        // line: wide along Y, thin along X
        rows = Math.max(1, Math.min(count, Math.ceil(count / Math.max(4, Math.ceil(Math.sqrt(count * 2.4))))));
      }
      const cols = Math.ceil(count / rows);

      for (let i = 0; i < count; i++) {
        const r = Math.floor(i / cols);
        const c = i % cols;
        const rowLen = Math.min(cols, count - r * cols);
        const x = (rows * 0.5 - r - 0.5) * sp * 0.85 * facing;
        const y = (c - (rowLen - 1) * 0.5) * sp;
        slots.push({ x, y });
      }
      return slots;
    }

    _createUnit(def, side, squadUid, x, y, slotIdx, vetRank) {
      const hasTrait = (t) => def.traits && def.traits.indexOf(t) !== -1;
      const mod = (this.sideMods && this.sideMods[side]) || null;
      const vr = vetRank || 0;
      const vetHp = vr >= 2 ? 1.32 : vr === 1 ? 1.18 : 1.0;
      const vetAtk = vr >= 2 ? 1.30 : vr === 1 ? 1.16 : 1.0;
      const maxHp = Math.round(def.hp * (mod ? mod.hpMult : 1) * vetHp);
      const baseSh = (def.energyShield || 0) + (mod && mod.shieldAdd ? (def.role === 'legendary' || def.role === 'unique' ? mod.shieldAdd * 2.4 : mod.shieldAdd) : 0);
      const maxMana = Math.round((def.mana || 0) * (mod ? mod.manaMult : 1));
      return {
        id: this.nextUnitId++,
        def,
        unitId: def.id,
        side,
        squadUid,
        slotIdx,
        x,
        y,
        vx: 0,
        vy: 0,
        facing: side === 0 ? 1 : -1,
        angle: side === 0 ? 0 : Math.PI,
        hp: maxHp,
        maxHp,
        atkVal: def.attack * (mod ? mod.atkMult : 1) * vetAtk,
        baseAtkVal: def.attack * (mod ? mod.atkMult : 1) * vetAtk,
        armorVal: Math.max(0, (def.armor || 0) + (mod ? mod.armorAdd : 0)),
        baseArmorVal: Math.max(0, (def.armor || 0) + (mod ? mod.armorAdd : 0)),
        cdVal: def.cooldown * (mod ? mod.cdMult : 1),
        spdVal: def.speed * (mod ? mod.speedMult : 1),
        baseSpdVal: def.speed * (mod ? mod.speedMult : 1),
        weight: def.mass || 1.0,
        baseWeight: def.mass || 1.0,
        radius: def.radius,
        baseRadius: def.radius,
        hitRadius: def.radius * (hasTrait('large') || def.role === 'legendary' ? 1.12 : def.role === 'unique' ? 1.08 : def.role === 'chariot' ? 1.08 : 1.0),
        baseHitRadius: def.radius * (hasTrait('large') || def.role === 'legendary' ? 1.12 : def.role === 'unique' ? 1.08 : def.role === 'chariot' ? 1.08 : 1.0),
        rangeVal: def.range,
        baseRange: def.range,
        manaRegenMult: mod ? mod.manaMult : 1,
        terrainType: 0,
        elevation: 0,
        coverPct: 0,
        vetRank: vr,
        transformed: false,
        altSpriteKey: (def.transform && def.transform.formKey) || null,
        transformCooldown: 0,
        transformFlash: 0,
        baseFlying: hasTrait('flying'),
        extraTraits: [],
        energyShield: baseSh,
        maxEnergyShield: baseSh,
        shieldDelay: 0,
        shieldHitFlash: 0,
        morale: def.morale || 80,
        maxMorale: def.morale || 80,
        stamina: 100,
        maxStamina: 100,
        mana: maxMana,
        maxMana,
        alive: true,
        routing: false,
        flying: hasTrait('flying'),
        fearless: hasTrait('fearless') || !!(mod && mod.fearless),
        kills: 0,
        dmgDealt: 0,
        attackTimer: this.rng() * 0.45,
        spellTimer: 1.5 + this.rng() * 3.0,
        casting: null, // { spell, timer, tx, ty, targetId }
        animTime: this.rng() * 10,
        attackPoseTimer: 0,
        hitFlash: 0,
        targetId: -1,
        retargetTimer: 0.1 + this.rng() * 0.65,
        avoidDir: this.rng() < 0.5 ? 1 : -1,
        stuckCheckTimer: 0.55 + this.rng() * 0.35,
        lastCheckX: x,
        lastCheckY: y,
        detourTimer: 0,
        detourAngle: 0,
        meleeLoad: 0,
        incomingDmg: 0,
        threatScore: 0,
        aiState: 'advance',
        retreatTimer: 0,
        inRangeLocked: false,
        lastDesiredSpeed: 0,
        slotOffX: 0,
        slotOffY: 0,
        lastTerrainBlocked: false,
        recentBlockedTimer: 0,
        stallCount: 0,
        facingLockTimer: 0,
        kbVx: 0,
        kbVy: 0,
        airZ: 0,
        airVz: 0,
        airTilt: 0,
        chargeMeter: 0,
        chargeCooldown: 0,
        // statuses
        slowTimer: 0,
        burnTimer: 0,
        poisonTimer: 0,
        burnStacks: 0,
        poisonStacks: 0,
        burnTickTimer: 0,
        poisonTickTimer: 0,
        slowStrength: 1.0,
        rootTimer: 0,
        blindTimer: 0,
        shieldTimer: 0,
        armorTimer: 0,
        bloodLevel: 0,
        bloodColor: (def.traits && (def.traits.indexOf('undead') !== -1 || def.traits.indexOf('construct') !== -1))
          ? null
          : def.faction === 'xenos' ? '#7ef53b'
          : def.faction === 'eldritch' ? '#b84cf5'
          : '#7d0e14',
        hitAngle: side === 0 ? Math.PI : 0,
        summoned: false
      };
    }

    _pushFeed(text, color, kind) {
      // Deduplicate identical spammy spell/promotion lines within 3s so the feed stays readable!
      if (this.killFeed.some(f => f.text === text && f.life > 2.5)) return;
      this.killFeed.unshift({ text, color: color || '#ffe38e', kind: kind || 'info', life: 5.5, maxLife: 5.5 });
      if (this.killFeed.length > 5) this.killFeed.length = 5;
    }

    _findOpenPos(x, y, maxR = 160) {
      const C = M.const;
      const terrain = this.terrain;
      const cx = clamp(x, 36, C.WORLD_W - 36);
      const cy = clamp(y, 36, C.WORLD_H - 36);
      if (!terrain || !terrain.isBlocked(cx, cy)) return { x: cx, y: cy };
      for (let r = 16; r <= maxR; r += 16) {
        for (let a = 0; a < 12; a++) {
          const ang = (a / 12) * Math.PI * 2;
          const tx = clamp(cx + Math.cos(ang) * r, 36, C.WORLD_W - 36);
          const ty = clamp(cy + Math.sin(ang) * r, 36, C.WORLD_H - 36);
          if (!terrain.isBlocked(tx, ty)) return { x: tx, y: ty };
        }
      }
      return { x: cx, y: cy };
    }

    /** Move a squad during pre-battle setup */
    moveSquadSetup(uid, nx, ny) {
      if (this.phase !== 'setup') return;
      const C = M.const;
      const sq = this.squads.find(s => s.uid === uid);
      if (!sq) return;
      const minX = sq.side === 0 ? C.DEPLOY_MARGIN_X : C.WORLD_W - C.DEPLOY_MARGIN_X - C.DEPLOY_ZONE_W;
      const maxX = sq.side === 0 ? C.DEPLOY_MARGIN_X + C.DEPLOY_ZONE_W : C.WORLD_W - C.DEPLOY_MARGIN_X;
      sq.anchorX = clamp(nx, minX, maxX);
      sq.anchorY = clamp(ny, C.DEPLOY_MARGIN_Y, C.WORLD_H - C.DEPLOY_MARGIN_Y);
      const def = M.data.UNITS[sq.unitId];
      const slots = this.computeFormationOffsets(def, sq.targetCount, sq.formation, sq.side);
      const isFly = !!(def && def.traits && def.traits.indexOf('flying') !== -1);
      let k = 0;
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (u.squadUid === uid && u.alive && k < slots.length) {
          u.slotOffX = slots[k].x;
          u.slotOffY = slots[k].y;
          const rawX = sq.anchorX + slots[k].x;
          const rawY = sq.anchorY + slots[k].y;
          const pos = isFly ? { x: rawX, y: rawY } : this._findOpenPos(rawX, rawY, 160);
          u.x = pos.x;
          u.y = pos.y;
          k++;
        }
      }
      sq.centerX = sq.anchorX;
      sq.centerY = sq.anchorY;
    }

    startBattle(bannerTitle, bannerSub) {
      if (this.phase === 'running') return;
      this.phase = 'running';
      this.events.push({ type: 'horn' });
      this._recomputeStats();
      this.cinematicBanner = bannerTitle ? {
        title: bannerTitle,
        sub: bannerSub || 'CLASH OF REALMS',
        color: '#bfe9ff',
        life: 2.2,
        maxLife: 2.2
      } : null;
      if (bannerTitle) {
        this.flashColor = '#ffe6a3';
        this.flashAlpha = 0.16;
        this.legendaryBanner = {
          title: bannerTitle,
          sub: bannerSub || 'SOUND THE HORN!',
          color: '#ffe38e',
          life: 1.9,
          maxLife: 1.9
        };
      }
    }

    step(dt) {
      this.frameCounter++;
      // Always decay brief visual effects
      this._updateVisuals(dt);

      if (this.phase !== 'running') {
        // Gentle idle breathing animation during setup / post-battle
        for (let i = 0; i < this.units.length; i++) {
          if (this.units[i].alive) this.units[i].animTime += dt;
        }
        return;
      }

      this.time += dt;
      if (this.encounterMod === 'endless_reinforcements' && this.reinfWavesSpawned < 3) {
        this.reinfTimer -= dt;
        if (this.reinfTimer <= 0) {
          this.reinfTimer = 22;
          this.reinfWavesSpawned++;
          const fac = M.data.FACTIONS[this.rightFaction];
          const pool = fac ? fac.unitIds.map(id => M.data.UNITS[id]).filter(d => d && !d.unique && d.role !== 'unique' && d.role !== 'legendary' && d.role !== 'mage').sort((a, b) => a.cost - b.cost) : [];
          const reinfDef = pool[0];
          if (reinfDef && this.units.length < M.const.MAX_UNITS - 8) {
            const baseSq = this.squads.find(s => s.side === 1);
            const sqUid = baseSq ? baseSq.uid : '1_reinf';
            const ryCenter = M.const.WORLD_H * (0.28 + this.rng() * 0.44);
            for (let k = 0; k < 4; k++) {
              const isRFly = !!(reinfDef.traits && reinfDef.traits.indexOf('flying') !== -1);
              const rawX = M.const.WORLD_W - 88 - this.rng() * 44;
              const rawY = clamp(ryCenter + (k - 1.5) * 34, 60, M.const.WORLD_H - 60);
              const pos = isRFly ? { x: rawX, y: rawY } : this._findOpenPos(rawX, rawY, 140);
              const ru = this._createUnit(reinfDef, 1, sqUid, pos.x, pos.y, k, 0);
              ru.summoned = true;
              this.units.push(ru);
            }
            this.shockwaves.push({ x: M.const.WORLD_W - 104, y: ryCenter, r: 10, maxR: 84, color: '#ff9652', life: 0.65, maxLife: 0.65 });
            this.legendaryBanner = { title: 'REINFORCEMENTS!', sub: 'WAVE ' + this.reinfWavesSpawned + '/3 · ×4 ' + reinfDef.name.toUpperCase(), color: '#ff9652', life: 2.2, maxLife: 2.2 };
          }
        }
      }
      this.timelineTimer -= dt;
      if (this.timelineTimer <= 0) {
        this.timelineTimer = 5;
        if (this.battleTimeline.length < 24) {
          this.battleTimeline.push({
            time: Math.floor(this.time),
            left: this.stats.sides[0].alive,
            right: this.stats.sides[1].alive,
            damage0: Math.round(this.stats.sides[0].dmgDealt),
            damage1: Math.round(this.stats.sides[1].dmgDealt)
          });
        }
      }

      // Dynamic mid-battle weather evolution (once per longer battle!)
      if (!this.weatherShifted && this.time >= (this.weatherShiftTime || 42)) {
        this.weatherShifted = true;
        if (this.rng() < 0.65 && M.const.WEATHER_EFFECTS) {
          const curId = this.weatherFx && this.weatherFx.id;
          const shiftMap = {
            pollen: 'neon_rain',
            fireflies: 'snow',
            petals: 'gunpowder',
            heat_motes: 'embers',
            embers: 'sand',
            stars: 'aurora'
          };
          const nextId = shiftMap[curId];
          if (nextId && M.const.WEATHER_EFFECTS[nextId]) {
            this.weatherFx = Object.assign({}, M.const.WEATHER_EFFECTS[nextId]);
            if (this.encounterMod === 'fog_of_war') {
              this.weatherFx.rangeMult = (this.weatherFx.rangeMult || 1) * 0.78;
            }
            this.legendaryBanner = {
              title: this.weatherFx.icon + ' WEATHER SHIFT!',
              sub: this.weatherFx.label.toUpperCase() + ' — ' + this.weatherFx.summary.toUpperCase(),
              color: '#88d8ff',
              life: 2.3,
              maxLife: 2.3
            };
          }
        }
      }

      // Biome-specific Boss Hazards (telegraphed & fair to both sides on Gauntlet boss waves!)
      if (this.isGauntlet && this.squads.some(s => s.bossMechanic)) {
        if (this._pendingBossHazard) {
          this._pendingBossHazard.timer -= dt;
          if (this._pendingBossHazard.timer <= 0) {
            const hz = this._pendingBossHazard;
            this._pendingBossHazard = null;
            this.shockwaves.push({ x: hz.x, y: hz.y, r: 10, maxR: hz.r, color: hz.color, life: 0.65, maxLife: 0.65 });
            this._spawnFloatText(hz.x, hz.y - 34, hz.label, hz.color, 1.15);
            this.events.push({ type: 'boom', shake: 8 });
            for (let p = 0; p < 16; p++) {
              const a = this.rng() * Math.PI * 2;
              const spd = 40 + this.rng() * 110;
              this._spawnParticle(hz.x, hz.y - 4, Math.cos(a) * spd, Math.sin(a) * spd - 30, hz.color, 3.8, 0.55, false);
            }
            this.grid.queryRadius(hz.x, hz.y, hz.r, (idx) => {
              const fu = this.units[idx];
              if (!fu || !fu.alive) return;
              const dd = Math.hypot(fu.x - hz.x, fu.y - hz.y);
              if (dd <= hz.r) {
                const fall = 1 - (dd / hz.r) * 0.45;
                this._applyRawDamage(fu, hz.dmg * fall, hz.dmgType, null, 'spell');
                if (hz.slow && fu.alive) this._applyStatusEffect(fu, 'slow', 2.8, 0.58);
                if (hz.burn && fu.alive) this._applyStatusEffect(fu, 'burn', 2.4, 1, null);
              }
            });
          }
        } else {
          this._bossHazardTimer = (this._bossHazardTimer === undefined ? 12 : this._bossHazardTimer) - dt;
          if (this._bossHazardTimer <= 0 && this.time > 8) {
            this._bossHazardTimer = 15;
            const hx = (this.hotspot && this.hotspot.x > 200 && this.hotspot.x < M.const.WORLD_W - 200) ? this.hotspot.x : M.const.WORLD_W * 0.5;
            const hy = (this.hotspot && this.hotspot.y > 150 && this.hotspot.y < M.const.WORLD_H - 150) ? this.hotspot.y : M.const.WORLD_H * 0.5;
            const bid = this.biomeId;
            const spec = (bid === 'caldera' || bid === 'dragonspire' || bid === 'hell')
              ? { label: 'LAVA GEYSER!', color: '#ff6e24', dmg: 52, dmgType: 'fire', burn: true, r: 118 }
              : (bid === 'tundra' || bid === 'frost')
                ? { label: 'BLIZZARD PULSE!', color: '#8ae2ff', dmg: 38, dmgType: 'cold', slow: true, r: 132 }
                : (bid === 'astral' || bid === 'neo_district' || bid === 'orbital')
                  ? { label: 'ARCANE SURGE!', color: '#c48bff', dmg: 44, dmgType: 'lightning', slow: false, r: 120 }
                  : { label: 'TREMOR SQUALL!', color: '#e6c27a', dmg: 34, dmgType: 'blunt', slow: true, r: 125 };
            this._pendingBossHazard = Object.assign({ x: hx, y: hy, timer: 1.8 }, spec);
            this.shockwaves.push({ x: hx, y: hy, r: spec.r * 0.92, maxR: spec.r, color: spec.color, life: 1.8, maxLife: 1.8 });
            this._spawnFloatText(hx, hy - 28, '⚠ ' + spec.label.replace('!', ''), spec.color, 0.9);
          }
        }
      }

      // Lightweight 1s Replay Scrubber snapshots (capped at 180 frames = 3 min)
      this.replayTimer -= dt;
      if (this.replayTimer <= 0) {
        this.replayTimer = 1.0;
        this._recordReplayFrame();
      }
      const C = M.const;
      const units = this.units;
      const n = units.length;

      // 1. Rebuild spatial grid
      this.grid.ensureCapacity(n);
      this.grid.clear();
      for (let i = 0; i < n; i++) {
        if (units[i].alive) {
          this.grid.insert(i, units[i].x, units[i].y);
        }
      }

      // 1b. Refresh coarse terrain flow-field (48px cells) & bridge congestion counts (zero GC!)
      this._navRefreshTimer -= dt;
      if (this._navDirty || this._navRefreshTimer <= 0) {
        if (this._navDirty) {
          this._rebuildNavCost();
          this._navVersion++;
        }
        this._rebuildNavFields();
        this._navDirty = false;
        this._navRefreshTimer = n > 800 ? 1.5 : 1.0;
      }
      this._fordLoadTimer -= dt;
      if (this._fordLoadTimer <= 0) {
        this._fordLoadTimer = 0.35;
        this._refreshFordLoad();
      }

      // 2. Refresh squad centroids reusing pooled Map (zero GC churn!)
      const sqMap = this._sqMap;
      sqMap.clear();
      for (let i = 0; i < this.squads.length; i++) {
        const sq = this.squads[i];
        if (sq.underFireTimer > 0) sq.underFireTimer -= dt;
        sq.sumX = 0; sq.sumY = 0; sq.aliveCount = 0;
        sqMap.set(sq.uid, sq);
      }
      for (let i = 0; i < n; i++) {
        const u = units[i];
        if (!u.alive || u.routing) continue;
        const sq = sqMap.get(u.squadUid);
        if (sq) {
          sq.sumX += u.x; sq.sumY += u.y; sq.aliveCount++;
        }
      }
      for (let i = 0; i < this.squads.length; i++) {
        const sq = this.squads[i];
        if (sq.aliveCount > 0) {
          sq.centerX = sq.sumX / sq.aliveCount;
          sq.centerY = sq.sumY / sq.aliveCount;
        }
        this._refreshSquadTactics(sq, units, dt);
      }

      // 3. Map live units by id reusing pooled Map & reset tactical awareness counters
      const idMap = this._idMap;
      idMap.clear();
      const aliveCountBySide = [0, 0];
      for (let i = 0; i < n; i++) {
        const u = units[i];
        if (u.alive) {
          u.meleeLoad = 0;
          u.incomingDmg = 0;
          u.threatScore = 0;
          idMap.set(u.id, u);
          aliveCountBySide[u.side]++;
        }
      }
      // Keep each squad's standard flag anchored to a living non-routing unit inside its main clump
      let needBearer = false;
      for (let i = 0; i < this.squads.length; i++) {
        const sq = this.squads[i];
        if (sq.aliveCount <= 0) { sq.bearerId = -1; continue; }
        if (sq.bearerCheckTimer > 0) sq.bearerCheckTimer -= dt;
        const cur = sq.bearerId >= 0 ? idMap.get(sq.bearerId) : null;
        const valid = cur && cur.alive && !cur.routing && cur.squadUid === sq.uid;
        if (!valid || (sq.bearerCheckTimer <= 0 && Math.hypot(cur.x - sq.centerX, cur.y - sq.centerY) > 170)) {
          sq._needsBearer = true;
          needBearer = true;
        } else {
          sq._needsBearer = false;
          if (sq.bearerCheckTimer <= 0) sq.bearerCheckTimer = 0.65;
        }
      }
      if (needBearer) {
        for (let i = 0; i < this.squads.length; i++) {
          const sq = this.squads[i];
          if (!sq._needsBearer) continue;
          let bestId = -1;
          let bestScore = -Infinity;
          for (let j = 0; j < n; j++) {
            const u = units[j];
            if (!u.alive || u.routing || u.squadUid !== sq.uid) continue;
            let mates = 0;
            if (sq.aliveCount > 2) {
              this.grid.queryRadius(u.x, u.y, 95, (idx) => {
                const o = units[idx];
                if (o.alive && !o.routing && o.squadUid === sq.uid) mates++;
              });
            }
            const dCent = Math.hypot(u.x - sq.centerX, u.y - sq.centerY);
            const score = mates * 10000 - dCent;
            if (score > bestScore) { bestScore = score; bestId = u.id; }
          }
          sq.bearerId = bestId;
          sq.bearerCheckTimer = 0.65;
          sq._needsBearer = false;
        }
      }
      // Track active melee dogpile load so soldiers spread across targets instead of orbiting 1 enemy
      for (let i = 0; i < n; i++) {
        const u = units[i];
        if (!u.alive || u.routing || u.targetId < 0) continue;
        const t = idMap.get(u.targetId);
        if (t && t.alive && t.side !== u.side) {
          t.threatScore++;
          if (u.def.range <= 80) t.meleeLoad++;
        }
      }
      // Track incoming ranged damage in flight so archers avoid massive overkill volleys
      for (let i = 0; i < this.projectiles.length; i++) {
        const p = this.projectiles[i];
        if (p.targetId > 0) {
          const t = idMap.get(p.targetId);
          if (t && t.alive) t.incomingDmg += p.damage;
        }
      }

      // 4. Reset hotspot heat accumulator periodically
      let hotX = 0, hotY = 0, hotWeight = 0;

      // 5. Update every living unit
      const terrain = this.terrain;
      for (let i = 0; i < n; i++) {
        const u = units[i];
        if (!u.alive) continue;
        const def = u.def;
        u.animTime += dt;
        if (u.attackPoseTimer > 0) u.attackPoseTimer -= dt;
        if (u.hitFlash > 0) u.hitFlash -= dt;
        if (u.shieldHitFlash > 0) u.shieldHitFlash -= dt;
        if (u.shieldDelay > 0) u.shieldDelay -= dt;
        if (u.maxEnergyShield > 0 && u.shieldDelay <= 0 && u.energyShield < u.maxEnergyShield) {
          u.energyShield = Math.min(u.maxEnergyShield, u.energyShield + u.maxEnergyShield * 0.08 * dt);
        }
        if (u.slowTimer > 0) u.slowTimer -= dt;
        if (u.rootTimer > 0) u.rootTimer -= dt;
        if (u.blindTimer > 0) u.blindTimer -= dt;
        if (u.shieldTimer > 0) u.shieldTimer -= dt;
        if (u.armorTimer > 0) u.armorTimer -= dt;
        if (u.attackTimer > 0) u.attackTimer -= dt;
        if (u.spellTimer > 0) u.spellTimer -= dt;
        if (u.retargetTimer > 0) u.retargetTimer -= dt;
        if (u.detourTimer > 0) u.detourTimer -= dt;
        if (u.retreatTimer > 0) u.retreatTimer -= dt;
        if (u.facingLockTimer > 0) u.facingLockTimer -= dt;
        if (u.chargeCooldown > 0) u.chargeCooldown -= dt;
        if (u.transformCooldown > 0) u.transformCooldown -= dt;
        if (u.transformFlash > 0) u.transformFlash -= dt;

        // Airborne launch & physical knockback tumble (thrown by heavy charges & titan slams!)
        if (u.airZ > 0 || u.airVz > 0) {
          u.airVz -= 540 * dt;
          u.airZ += u.airVz * dt;
          u.airTilt += (u.kbVx >= 0 ? 1 : -1) * 6.5 * dt;
          if (u.airZ <= 0) {
            u.airZ = 0;
            u.airVz = 0;
            u.airTilt = 0;
            this._spawnParticle(u.x, u.y + 2, (this.rng() - 0.5) * 35, -18, '#b8a888', 3.4, 0.35, true);
          }
        } else {
          u.airTilt = 0;
        }
        if (Math.abs(u.kbVx) > 2 || Math.abs(u.kbVy) > 2) {
          const kx = clamp(u.x + u.kbVx * dt, 24, C.WORLD_W - 24);
          const ky = clamp(u.y + u.kbVy * dt, 28, C.WORLD_H - 28);
          if (u.flying || !terrain || !terrain.isBlocked(kx, ky)) {
            u.x = kx;
            u.y = ky;
          } else {
            // Bounce off water banks, lava ledges, barricades & pillars instead of hurling units into water!
            if (!terrain.isBlocked(kx, u.y)) u.x = kx;
            else u.kbVx *= -0.25;
            if (!terrain.isBlocked(u.x, ky)) u.y = ky;
            else u.kbVy *= -0.25;
          }
          const drag = Math.pow(u.airZ > 0 ? 0.38 : 0.035, dt);
          u.kbVx *= drag;
          u.kbVy *= drag;
          if (u.airZ > 0 && this.rng() < 0.35) {
            this._spawnParticle(u.x, u.y - u.airZ, -u.kbVx * 0.1, -6, '#c7b899', 2.4, 0.25, true);
          }
          // While knocked off their feet mid-air, pause normal steering & attacks
          if (u.airZ > 4) {
            u.chargeMeter = 0;
            continue;
          }
        }

        // Mana regeneration (boosted by ambient arcane/starlight/aurora weather!)
        if (u.maxMana > 0) {
          const wMana = (this.weatherFx && this.weatherFx.manaMult) || 1.0;
          u.mana = Math.min(u.maxMana, u.mana + (def.manaRegen || 8) * (u.manaRegenMult || 1) * wMana * dt);
        }

        // Gauntlet Boss Phase II shift (<50% HP once): dramatic weather shift, heal/shield surge, shockwave & banner!
        if (u.bossPhase2Ready && !u.bossPhase2Done && u.hp > 0 && (u.hp / Math.max(1, u.maxHp)) <= 0.50) {
          u.bossPhase2Done = true;
          u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.10);
          u.maxEnergyShield = Math.max(u.maxEnergyShield || 0, u.maxHp * 0.20);
          u.energyShield = Math.min(u.maxEnergyShield, (u.energyShield || 0) + u.maxHp * 0.20);
          u.atkVal = (u.atkVal || def.attack) * 1.12;
          u.spdVal = (u.spdVal || def.speed) * 1.10;
          if (!this.lightingOverride) this.lightingOverride = 'blood_moon';
          this.shockwaves.push({ x: u.x, y: u.y, r: 12, maxR: 130, color: '#ff4f5e', life: 0.72, maxLife: 0.72 });
          this.events.push({ type: 'spell', sound: 'meteor', shake: 0.7 });
          this.events.push({ type: 'boss_phase2', x: u.x, y: u.y });
          this.legendaryBanner = { title: 'PHASE II: ' + def.name.toUpperCase() + '!', sub: 'ENRAGE · +10% HP · +20% SHIELD · +12% ATK', color: '#ff4f5e', life: 2.8, maxLife: 2.8 };
        }

        // Gauntlet boss mechanics: deliberately sparse, bounded effects.
        if (u.gauntletBossMechanic) {
          u.bossMechanicTimer = (u.bossMechanicTimer || 0) - dt;
          if (u.bossMechanicTimer <= 0) {
            u.bossMechanicTimer = u.gauntletBossMechanic === 'summon' ? 8.0 : 5.0;
            if (u.gauntletBossMechanic === 'regeneration') {
              u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.035);
            } else if (u.gauntletBossMechanic === 'shield') {
              u.energyShield = Math.min(u.maxEnergyShield || u.maxHp * 0.18, (u.energyShield || 0) + u.maxHp * 0.08);
            } else if (u.gauntletBossMechanic === 'summon' && (u.bossSummonCount || 0) < 3) {
              if (this.units.length < M.const.MAX_UNITS - 20) {
                const fac = M.data.FACTIONS[u.def.faction];
                const facTroops = fac ? fac.unitIds.map(id => M.data.UNITS[id]).filter(d => d && d.role !== 'mage' && d.role !== 'legendary' && d.role !== 'unique' && !d.unique).sort((a, b) => a.cost - b.cost) : [];
                const minionDef = facTroops[0] || M.data.UNITS.und_skeleton;
                if (minionDef) {
                  const sx = u.x - u.facing * 64;
                  for (let k = 0; k < 2; k++) {
                    const isMFly = !!(minionDef.traits && minionDef.traits.indexOf('flying') !== -1);
                    const rawX = clamp(sx + (this.rng() - 0.5) * 44, 48, C.WORLD_W - 48);
                    const rawY = clamp(u.y + (k === 0 ? -24 : 24), 48, C.WORLD_H - 48);
                    const spPos = isMFly ? { x: rawX, y: rawY } : this._findOpenPos(rawX, rawY, 120);
                    const m = this._createUnit(minionDef, u.side, u.squadUid, spPos.x, spPos.y, 0, 0);
                    m.summoned = true;
                    this.units.push(m);
                  }
                  this.shockwaves.push({ x: sx, y: u.y, r: 8, maxR: 52, color: (u.def.visual && u.def.visual.glow) || '#ffd966', life: 0.45, maxLife: 0.45 });
                  u.bossSummonCount = (u.bossSummonCount || 0) + 1;
                }
              }
            }
          }
        }

        // Regeneration trait (disabled while burning)
        if (def.traits && def.traits.indexOf('regen') !== -1 && u.burnTimer <= 0 && u.hp < u.maxHp) {
          u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.018 * dt);
        }

        // Burn & Poison DoT (wet weather & shallow water extinguish fire faster!)
        if (u.burnTimer > 0) {
          const wIdNow = this.weatherFx && this.weatherFx.id;
          const wetDecay = (!u.flying && u.terrainType === C.TERRAIN.SHALLOW)
            ? 2.25
            : (wIdNow === 'neon_rain' || wIdNow === 'snow' || wIdNow === 'steam')
              ? 1.35
              : 1.0;
          u.burnTimer -= dt * wetDecay;
          u.burnTickTimer -= dt;
          if (u.burnTickTimer <= 0) {
            u.burnTickTimer = 0.25;
            const burnStacks = clamp(u.burnStacks || 1, 1, 4);
            this._applyRawDamage(u, 4.5 * burnStacks, 'fire', u.lastBurnAttacker || null);
            if (!u.alive) continue;
            this._spawnParticle(u.x + (this.rng() - 0.5) * 10, u.y - 6, (this.rng() - 0.5) * 14, -36, '#ff7722', 3.5, 0.4);
          }
        }
        if (u.poisonTimer > 0) {
          u.poisonTimer -= dt;
          u.poisonTickTimer -= dt;
          if (u.poisonTickTimer <= 0) {
            u.poisonTickTimer = 0.30;
            const poisonStacks = clamp(u.poisonStacks || 1, 1, 5);
            this._applyRawDamage(u, 3.2 * poisonStacks, 'poison', u.lastPoisonAttacker || null);
            if (!u.alive) continue;
          }
        }

        // Terrain & Weather effects (O(1) 24px grid lookup):
        // - Water/Lava/Blocked are impassable for non-flying units (bridges & shallow fords cross cleanly)
        // - Road (+14%), Ice (+24%, slick grip), Forest (cover + slowdown), Mud (-24% / -38% cav),
        //   Shallow Ford (-18% / -30% cav), Rubble (-12% + 12% cover)
        // - Elevation slope: uphill drags (-12%), downhill accelerates (+10%) & boosts charge!
        const wSpeed = (this.weatherFx && this.weatherFx.speedMult) || 1.0;
        let terrainSpeed = wSpeed * (u.fatigued ? 0.86 : 1.0);
        let moveBlend = 0.24;
        let inHazardNow = false;
        let elevNow = u.flying ? 2 : 0;
        if (terrain) {
          const terr = terrain.getTerrainAt(u.x, u.y);
          u.terrainType = terr;
          if (u.flying) {
            u.elevation = 2;
            u.coverPct = 0;
          } else {
            elevNow = terrain.getElevLevelAt ? terrain.getElevLevelAt(u.x, u.y) : 0;
            u.elevation = elevNow;
            u.coverPct = terrain.getCoverAt ? terrain.getCoverAt(u.x, u.y) : (terr === C.TERRAIN.FOREST ? 18 : 0);
            const isCav = def.role === 'cavalry' || def.role === 'chariot';
            const isHeavyConstruct = (u.weight || def.mass || 1) >= 10 && def.traits && def.traits.indexOf('construct') !== -1;
            if (terr === C.TERRAIN.ROAD) {
              terrainSpeed *= 1.14;
            } else if (terr === C.TERRAIN.ICE) {
              terrainSpeed *= isCav ? 1.18 : 1.24;
              moveBlend = 0.08;
            } else if (terr === C.TERRAIN.FOREST) {
              terrainSpeed *= isCav ? 0.68 : 0.86;
            } else if (terr === C.TERRAIN.MUD) {
              terrainSpeed *= isHeavyConstruct ? 0.58 : (isCav ? 0.62 : 0.76);
            } else if (terr === C.TERRAIN.SHALLOW) {
              terrainSpeed *= isHeavyConstruct ? 0.68 : (isCav ? 0.70 : 0.82);
            } else if (terr === C.TERRAIN.RUBBLE) {
              terrainSpeed *= isCav ? 0.75 : 0.88;
            } else if (terr === C.TERRAIN.LAVA) {
              // Strictly eject non-flying units back to the nearest dry bank — never let them wade across lava!
              const safe = this._findOpenPos(u.x, u.y, 144);
              u.x = safe.x; u.y = safe.y;
              terrainSpeed *= 0.72;
              if ((this.frameCounter + i) % 18 === 0) {
                this._applyRawDamage(u, 9, 'fire', null);
                if (!u.alive) continue;
                this._spawnParticle(u.x, u.y, 0, -40, '#ff8e24', 4, 0.35);
              }
            } else if (terr === C.TERRAIN.WATER || terr === C.TERRAIN.BLOCKED) {
              // Strictly rescue non-flying units back onto dry ground — zero swimming through deep rivers!
              const safe = this._findOpenPos(u.x, u.y, 144);
              u.x = safe.x; u.y = safe.y;
              terrainSpeed *= 0.80;
            }
          }
        }

        // Ambient battle smoke/sparks on heavily damaged constructs & large monsters
        const uIsLarge = this._isLarge(u);
        if (u.hp < u.maxHp * 0.55 && ((def.traits && def.traits.indexOf('construct') !== -1) || uIsLarge)) {
          if (this.rng() < (uIsLarge ? 0.16 : 0.04)) {
            const isC = def.traits && def.traits.indexOf('construct') !== -1;
            const uR = u.radius || def.radius;
            this._spawnParticle(
              u.x + (this.rng() - 0.5) * uR,
              u.y - uR * 0.5,
              (this.rng() - 0.5) * 18, -28 - this.rng() * 18,
              isC && this.rng() < 0.35 ? '#66e8ff' : '#2b282b',
              isC && this.rng() < 0.35 ? 2.4 : 4.6,
              0.55,
              !(isC)
            );
          }
        }
        // Subtle burning ember wisps on burning units
        if (u.burnTimer > 0 && this.rng() < 0.25) {
          this._spawnParticle(u.x + (this.rng() - 0.5) * 8, u.y - 6, (this.rng() - 0.5) * 18, -42, this.rng() < 0.5 ? '#ff7722' : '#ffe066', 2.8, 0.35);
        }

        // Routing check
        const moraleSq = sqMap.get(u.squadUid);
        const squadBreaking = moraleSq && moraleSq.casualtyRatio >= 0.72 && u.morale < u.maxMorale * 0.35;
        if (!u.fearless && (u.morale <= 0 || squadBreaking) && !u.routing) {
          u.routing = true;
          this.events.push({ type: 'rout', side: u.side });
        }
        // Slow morale recovery when far from threats
        if (!u.routing && !u.fearless && u.morale < u.maxMorale) {
          u.morale = Math.min(u.maxMorale, u.morale + 1.8 * dt);
        }

        // Ongoing spell chant
        if (u.casting) {
          u.casting.timer -= dt;
          u.vx *= 0.8;
          u.vy *= 0.8;
          if (u.casting.timer <= 0) {
            this._executeSpell(u, u.casting.spell, u.casting.tx, u.casting.ty, idMap);
            u.casting = null;
          }
          continue;
        }

        // Routing flee behavior
        if (u.routing) {
          const exit = this._findNearestEdgeExit(u);
          const dx = exit.x - u.x;
          const dy = exit.y - u.y;
          const fleeD = Math.hypot(dx, dy) || 1;
          const slowStrength = u.slowTimer > 0 ? (u.slowStrength || 0.56) : 1.0;
          const fleeSpeed = (u.spdVal || def.speed) * 1.18 * slowStrength * terrainSpeed;
          u.vx = (dx / fleeD) * fleeSpeed;
          u.vy = (dy / fleeD) * fleeSpeed;
          if (!u.flying && terrain) {
            const rx = u.x + u.vx * dt;
            const ry = u.y + u.vy * dt;
            if (!terrain.isBlocked(rx, ry)) {
              u.x = rx; u.y = ry;
            } else {
              const steerA = this._steerAroundTerrain(u, Math.atan2(dy, dx), 44);
              const sx = u.x + Math.cos(steerA) * fleeSpeed * dt;
              const sy = u.y + Math.sin(steerA) * fleeSpeed * dt;
              if (!terrain.isBlocked(sx, sy)) { u.x = sx; u.y = sy; }
              else if (!terrain.isBlocked(rx, u.y)) u.x = rx;
              else if (!terrain.isBlocked(u.x, ry)) u.y = ry;
            }
          } else {
            u.x += u.vx * dt;
            u.y += u.vy * dt;
          }
          u.facing = dx >= 0 ? 1 : -1;
          if (u.x < 10 || u.x > C.WORLD_W - 10 || u.y < 10 || u.y > C.WORLD_H - 10) {
            u.alive = false;
            this.stats.sides[u.side].routed++;
          }
          continue;
        }

        // Sacred aura slight heal + morale boost to allies every ~40 frames
        if (def.traits && def.traits.indexOf('sacredAura') !== -1 && (this.frameCounter + i) % 45 === 0) {
          this.grid.queryRadius(u.x, u.y, 120, (idx) => {
            const ally = units[idx];
            if (ally.alive && ally.side === u.side && !ally.routing) {
              ally.morale = Math.min(ally.maxMorale, ally.morale + 5);
              if (ally.hp < ally.maxHp) ally.hp = Math.min(ally.maxHp, ally.hp + 2.5);
            }
          });
        }

        // Fear/Terror aura eroding nearby enemy morale (also active after Dread Form transformation!)
        const hasFear = (def.traits && def.traits.indexOf('fear') !== -1) || (u.extraTraits && u.extraTraits.indexOf('fear') !== -1);
        const hasTerror = (def.traits && def.traits.indexOf('terror') !== -1) || (u.extraTraits && u.extraTraits.indexOf('terror') !== -1);
        if ((hasFear || hasTerror) && (this.frameCounter + i) % 45 === 0) {
          const isTerror = hasTerror;
          const auraR = isTerror ? 125 : 78;
          const drain = isTerror ? 3.8 : 1.8;
          this.grid.queryRadius(u.x, u.y, auraR, (idx) => {
            const foe = units[idx];
            if (foe.alive && foe.side !== u.side && !foe.fearless && !foe.routing) {
              foe.morale -= drain;
            }
          });
        }

        // Acquire / refresh target using tactical friend-and-foe awareness
        const sqNow = sqMap.get(u.squadUid);
        const enemyAlive = aliveCountBySide[1 - u.side];
        let target = idMap.get(u.targetId);
        if (!target || !target.alive || target.routing || u.retargetTimer <= 0) {
          const prevTarget = (target && target.alive && !target.routing) ? target : null;
          target = this._findBestTarget(u, sqNow, prevTarget, enemyAlive);
          if (prevTarget && prevTarget !== target && prevTarget.meleeLoad > 0 && def.range <= 80) {
            prevTarget.meleeLoad--;
          }
          if (target && target !== prevTarget && def.range <= 80) {
            target.meleeLoad++;
          }
          if (target !== prevTarget) u.inRangeLocked = false;
          u.targetId = target ? target.id : -1;
          u.retargetTimer = (def.range > 80 ? 0.55 : 0.48) + this.rng() * 0.42;
        }

        // Dynamic Unit Transformation logic (e.g., Vampires <-> Bat / Dread Bat-Horror Form!)
        if (def.transform && u.transformCooldown <= 0) {
          const tf = def.transform;
          if (tf.mode === 'low_hp' && !u.transformed && u.hp / u.maxHp <= (tf.hpThreshold || 0.55)) {
            this._setTransformed(u, true, tf);
          } else if (tf.mode === 'bat_swoop' && target) {
            const distToT = Math.hypot(target.x - u.x, target.y - u.y);
            if (!u.transformed && distToT > (tf.triggerDist || 175)) {
              this._setTransformed(u, true, tf);
            } else if (u.transformed && distToT <= (tf.exitDist || 72)) {
              this._setTransformed(u, false, tf);
            }
          }
        }

        // Try casting a signature spell!
        if (def.spells && def.spells.length > 0 && u.spellTimer <= 0 && target) {
          const cast = this._pickSpell(u, target);
          if (cast) {
            u.casting = cast;
            u.mana -= cast.spell.cost;
            u.spellTimer = cast.spell.cooldown * (0.9 + this.rng() * 0.25);
            this.stats.sides[u.side].spellsCast++;
            if (Math.abs(cast.tx - u.x) > 6) u.facing = cast.tx >= u.x ? 1 : -1;
            continue;
          }
        }

        // Steering & separation
        let desiredX = 0;
        let desiredY = 0;
        const slowStrength = u.slowTimer > 0 ? (u.slowStrength || 0.56) : 1.0;
        const speedMult = slowStrength * terrainSpeed;
        const maxSpd = (u.spdVal || def.speed) * speedMult;
        let inRange = false;

        if (target) {
          const dx = target.x - u.x;
          const dy = target.y - u.y;
          const d = Math.hypot(dx, dy) || 0.001;
          const myRangeBase = u.rangeVal || def.range;
          const isRanged = def.range > 80;
          const targetElev = target.elevation !== undefined ? target.elevation : (target.flying ? 2 : 0);
          const elevDiff = elevNow - targetElev;
          const wRange = isRanged ? ((this.weatherFx && this.weatherFx.rangeMult) || 1.0) : 1.0;
          const highGroundRangeMult = isRanged && elevDiff > 0 ? Math.min(1.20, 1 + elevDiff * 0.10) : 1.0;
          const myRange = myRangeBase * wRange * highGroundRangeMult;
          const targetHitRadius = target.hitRadius || target.radius || target.def.radius;
          const attackerHitRadius = u.hitRadius || u.radius || def.radius;
          const baseRange = myRange + targetHitRadius + (myRangeBase <= 60 ? attackerHitRadius * 0.45 : 0);
          // Range hysteresis stops units from stuttering on the edge of weapon reach
          const effectiveRange = u.inRangeLocked ? baseRange + 16 : baseRange;
          const sq = sqNow;
          const slotX = sq ? sq.anchorX + (u.slotOffX || 0) : u.x;
          const slotY = sq ? sq.anchorY + (u.slotOffY || 0) : u.y;
          const distFromSlot = Math.hypot(u.x - slotX, u.y - slotY);
          const forwardFacing = u.side === 0 ? 1 : -1;
          const holdingSteady = !!(sq && sq.order === 'hold' && !sq.holdBroken && enemyAlive > 6 && d > 220);
          const hpRatio = u.maxHp > 0 ? u.hp / u.maxHp : 1;
          const fragileSupport = def.role === 'ranged' || def.role === 'mage' || u.flying;
          const survivalRetreat = fragileSupport && hpRatio < (def.role === 'mage' ? 0.38 : 0.30);
          u.aiState = sq && sq.order === 'skirmish' ? 'skirmish' : 'advance';

          // Stuck detector: clear terrain corners decisively AND peel jammed advancing units around crowds!
          if (u.recentBlockedTimer > 0) u.recentBlockedTimer -= dt;
          u.stuckCheckTimer -= dt;
          if (u.stuckCheckTimer <= 0) {
            const moved = Math.hypot(u.x - u.lastCheckX, u.y - u.lastCheckY);
            const wantsAdvance = u.aiState === 'advance' || u.aiState === 'flank' || u.aiState === 'skirmish';
            if (u.lastDesiredSpeed > 20 && moved < 11 && !u.inRangeLocked && !holdingSteady && u.rootTimer <= 0 && !u.casting) {
              u.stallCount = (u.stallCount || 0) + 1;
              const terrainStall = u.lastTerrainBlocked || u.recentBlockedTimer > 0;
              if (terrainStall && !u.flying && this.terrain) {
                const nf = this._sampleNavFlow(u.side, u.x, u.y);
                if (nf.dist > 1 && nf.dist < 1e8 && (nf.dx !== 0 || nf.dy !== 0)) {
                  u.detourTimer = 0.62;
                  u.detourAngle = Math.atan2(nf.dy, nf.dx);
                } else {
                  u.avoidDir = -u.avoidDir;
                  u.detourTimer = 0.78;
                  u.detourAngle = Math.atan2(dy, dx) + u.avoidDir * 1.25;
                }
                u.retargetTimer = 0;
              } else if (wantsAdvance && (!sq || sq.order !== 'hold' || sq.holdBroken) && u.stallCount >= 2) {
                u.avoidDir = -u.avoidDir;
                u.detourTimer = 0.66;
                u.detourAngle = Math.atan2(dy, dx) + u.avoidDir * 1.05;
                u.retargetTimer = 0;
                u.stallCount = 0;
              }
            } else if (moved >= 14) {
              u.stallCount = 0;
            }
            u.lastCheckX = u.x;
            u.lastCheckY = u.y;
            u.stuckCheckTimer = 0.55 + this.rng() * 0.22;
          }
          u.lastTerrainBlocked = false;

          if (d <= effectiveRange) {
            inRange = true;
            u.inRangeLocked = true;
            if (Math.abs(dx) > 6) {
              u.facing = dx >= 0 ? 1 : -1;
              u.facingLockTimer = 0.18;
            }
            u.angle = Math.atan2(dy, dx);
            hotX += u.x; hotY += u.y; hotWeight += ((def.role === 'legendary' || def.role === 'unique' || this._isLarge(u)) ? 6 : 1);
            u.aiState = sq && sq.order === 'hold' ? 'hold' : 'engage';

            const hpRatio = u.maxHp > 0 ? u.hp / u.maxHp : 1;
            const fragileSupport = isRanged && (def.role === 'ranged' || def.role === 'mage' || u.flying);
            const survivalRetreat = fragileSupport && hpRatio < (def.role === 'mage' ? 0.38 : 0.30);
            if (survivalRetreat) {
              u.retreatTimer = 1.2;
              u.aiState = 'retreat';
              const bx = -dx / d;
              const by = -dy / d;
              const testX = u.x + bx * 36;
              const testY = u.y + by * 36;
              const backBlocked = testX < 46 || testX > C.WORLD_W - 46 || testY < 46 || testY > C.WORLD_H - 46 ||
                (!u.flying && terrain && terrain.isBlocked(testX, testY));
              if (!backBlocked) {
                desiredX = bx * maxSpd * 0.82;
                desiredY = by * maxSpd * 0.82;
              } else {
                const sx = -by * u.avoidDir;
                const sy = bx * u.avoidDir;
                desiredX = sx * maxSpd * 0.68;
                desiredY = sy * maxSpd * 0.68;
              }
            } else if (isRanged && d < 115 && def.role === 'ranged' && sq && sq.order === 'skirmish') {
              u.aiState = 'kite';
              // Wall-safe kiting: backpedal aiming at the enemy (never spin backward!)
              const bx = -dx / d;
              const by = -dy / d;
              const testX = u.x + bx * 32;
              const testY = u.y + by * 32;
              const backBlocked = testX < 46 || testX > C.WORLD_W - 46 || testY < 46 || testY > C.WORLD_H - 46 ||
                (!u.flying && terrain && terrain.isBlocked(testX, testY));
              if (!backBlocked) {
                desiredX = bx * maxSpd * 0.60;
                desiredY = by * maxSpd * 0.60;
              } else {
                const sx = -by * u.avoidDir;
                const sy = bx * u.avoidDir;
                const stX = clamp(u.x + sx * 28, 32, C.WORLD_W - 32);
                const stY = clamp(u.y + sy * 28, 32, C.WORLD_H - 32);
                if (u.flying || !terrain || !terrain.isBlocked(stX, stY)) {
                  desiredX = sx * maxSpd * 0.52;
                  desiredY = sy * maxSpd * 0.52;
                } else {
                  u.avoidDir = -u.avoidDir;
                }
              }
            }
          } else {
            u.inRangeLocked = false;
            // Tactical squad waypoint logic (per-unit slot anchors keep phalanxes razor-straight!)
            let goalX = target.x;
            let goalY = target.y;
            let holdAtSlot = false;
            let returnToSlot = false;
            const hasActiveRiver = !u.flying && terrain && terrain.biome && terrain.biome.hasRiver && terrain.biome.riverType !== 'ice' && terrain.getRiverXAt && terrain.fords && terrain.fords.length > 0;
            if (survivalRetreat || (sq && sq.tactic === 'retreat' && !u.fearless)) {
              if (survivalRetreat) u.retreatTimer = 1.2;
              u.aiState = 'retreat';
              // Tactical/survival retreat falls back toward own rear flank instead of pinning onto invisible world borders!
              const ownBackX = u.side === 0 ? 115 : C.WORLD_W - 115;
              const safeY = clamp(u.y + (u.y < C.WORLD_H * 0.5 ? 40 : -40), 110, C.WORLD_H - 110);
              goalX = ownBackX;
              goalY = safeY;
              if (Math.hypot(u.x - goalX, u.y - goalY) <= 46) {
                holdAtSlot = true;
              }
            } else if (u.detourTimer > 0 && !holdingSteady) {
              // Brief committed perpendicular step to clear a real terrain obstacle corner
              goalX = clamp(u.x + Math.cos(u.detourAngle) * 140, 40, C.WORLD_W - 40);
              goalY = clamp(u.y + Math.sin(u.detourAngle) * 140, 40, C.WORLD_H - 40);
            } else if (sq && (sq.order === 'flankN' || sq.order === 'flankS') && sq.flankPhase === 0 && enemyAlive > 6) {
              u.aiState = 'flank';
              const isNorth = sq.order === 'flankN';
              const bridge = hasActiveRiver ? (isNorth ? terrain.fords[0] : terrain.fords[terrain.fords.length - 1]) : null;
              const fx = bridge ? bridge.x : C.WORLD_W * 0.5;
              const fy = bridge ? bridge.y : (isNorth ? 145 : C.WORLD_H - 145);
              if (Math.hypot(u.x - fx, u.y - fy) < 175 || Math.abs(u.x - target.x) < 250 || d < 240) {
                sq.flankPhase = 1;
              } else {
                goalX = fx;
                goalY = fy;
              }
            } else if (sq && sq.order === 'hold' && !sq.holdBroken && enemyAlive > 6) {
              u.aiState = 'hold';
              // Hold rock-solid individual formation slot! Engage threats inside 220px, leash beyond 165px from slot
              const foeInReach = d <= 220 && Math.hypot(target.x - slotX, target.y - slotY) <= 270;
              if (!foeInReach || distFromSlot > 165) {
                returnToSlot = true;
                goalX = slotX;
                goalY = slotY;
                if (distFromSlot <= 28) holdAtSlot = true;
              }
            } else if (sq && sq.order === 'guard' && d > 210 && enemyAlive > 6) {
              u.aiState = 'guard';
              // Protect closest friendly mage or ranged unit in a neat spread formation (never stack on 1 dot!)
              let vip = null, bestVipD = Infinity;
              const vStep = Math.max(1, (n / 120) | 0);
              for (let j = (u.id % vStep); j < n; j += vStep) {
                const ally = units[j];
                if (!ally.alive || ally.side !== u.side || ally.id === u.id) continue;
                if (ally.def.role !== 'mage' && ally.def.role !== 'ranged') continue;
                const ds = distSq(u.x, u.y, ally.x, ally.y);
                if (ds < bestVipD) { bestVipD = ds; vip = ally; }
              }
              if (vip) {
                goalX = vip.x + (u.side === 0 ? 54 : -54) + (u.slotOffX || 0) * 0.35;
                goalY = vip.y + (u.slotOffY || 0) * 0.65;
              } else {
                goalX = slotX;
                goalY = slotY;
              }
              if (Math.hypot(u.x - goalX, u.y - goalY) <= 18) {
                returnToSlot = true;
                holdAtSlot = true;
              }
            } else if (sq && sq.order === 'cast' && d > 370) {
              u.aiState = 'cast';
              goalX = u.x + (target.x - u.x) * 0.45;
              goalY = u.y + (target.y - u.y) * 0.25;
            }

            if (sq && d > 260 && (sq.tactic === 'engage' || sq.tactic === 'flank')) {
              goalX += (sq.tacticObjectiveX - goalX) * 0.18;
              goalY += (sq.tacticObjectiveY - goalY) * 0.18;
            }

            if (holdAtSlot) {
              // Plant feet cleanly facing the enemy line — ZERO spinning or drifting!
              desiredX = 0;
              desiredY = 0;
              u.facing = (d < 460 && Math.abs(dx) > 12) ? (dx >= 0 ? 1 : -1) : forwardFacing;
              u.angle = u.facing >= 0 ? 0 : Math.PI;
            } else {
              // Load-balanced multi-bridge crossing state machine + smooth global flow-field fallback!
              let useFlowDir = false;
              if (hasActiveRiver) {
                const rXHere = terrain.getRiverXAt(u.y);
                const rXGoal = terrain.getRiverXAt(goalY);
                const crossing = rXHere !== null && rXGoal !== null &&
                  Math.abs(u.x - rXHere) > 10 &&
                  (u.x - rXHere) * (goalX - rXGoal) < 0;
                const ford = crossing ? this._pickBestFord(u, goalX, goalY) : terrain.getNearestFord(u.x, u.y);
                if (ford) {
                  const safeHalfH = Math.max(18, ford.halfH - (ford.shallow ? 9 : 16));
                  const laneOff = (((u.id % 7) - 3) / 3.2) * safeHalfH * 0.84;
                  const laneY = ford.y + laneOff;
                  const onBridgeSpanX = Math.abs(u.x - ford.x) < ford.halfW + 38;
                  if (crossing) {
                    if (onBridgeSpanX && Math.abs(u.y - ford.y) <= safeHalfH) {
                      goalX = ford.x + (goalX > ford.x ? ford.halfW + 72 : -(ford.halfW + 72));
                      goalY = clamp(laneY, ford.y - safeHalfH, ford.y + safeHalfH);
                    } else if (Math.abs(u.y - ford.y) > safeHalfH) {
                      const bankSign = u.x < ford.x ? -1 : 1;
                      goalX = ford.x + bankSign * (ford.halfW + 32 + ((u.id % 4) * 16));
                      goalY = laneY;
                    } else {
                      goalX = ford.x + (goalX > ford.x ? ford.halfW + 64 : -(ford.halfW + 64));
                      goalY = laneY;
                    }
                  } else if (onBridgeSpanX && Math.abs(u.y - ford.y) > safeHalfH && Math.abs(u.y - ford.y) < ford.halfH + 16) {
                    goalY = laneY;
                  }
                } else if (crossing) {
                  useFlowDir = true;
                }
              }

              // Global Flow-Field + Obstacle-Feeler steering (routes cleanly around walls, oases, mud & collapsed bridges!)
              const gdx = goalX - u.x;
              const gdy = goalY - u.y;
              const gd = Math.hypot(gdx, gdy) || 0.001;
              if (gd > 10) {
                let rawA = Math.atan2(gdy, gdx);
                let steerA = rawA;
                if (!u.flying && terrain && !inHazardNow) {
                  let lineBlocked = false;
                  if (gd > 260 && !returnToSlot) {
                    if (((u.id + this.frameCounter) & 7) === 0 || u._blockedLineCache === undefined) {
                      u._blockedLineCache = this._hasBlockedBetween(u.x, u.y, goalX, goalY);
                    }
                    lineBlocked = u._blockedLineCache;
                  }
                  const wantFlow = useFlowDir || u.lastTerrainBlocked || u.recentBlockedTimer > 0 || (u.stallCount || 0) >= 2 || lineBlocked;
                  if (wantFlow) {
                    const nf = this._sampleNavFlow(u.side, u.x, u.y);
                    if (nf.dist > 1 && nf.dist < 1e8 && (nf.dx !== 0 || nf.dy !== 0)) {
                      rawA = Math.atan2(nf.dy, nf.dx);
                    }
                  }
                  steerA = this._steerAroundTerrain(u, rawA, Math.min(48, gd));
                  if (Math.abs(angleDiff(steerA, rawA)) > 0.08) {
                    u.lastTerrainBlocked = true;
                    u.recentBlockedTimer = 0.55;
                  }
                }
                const moveScale = returnToSlot ? Math.min(1, gd / 48) : 1.0;
                desiredX = Math.cos(steerA) * maxSpd * moveScale;
                desiredY = Math.sin(steerA) * maxSpd * moveScale;
                if (returnToSlot && distFromSlot < 56) {
                  u.facing = forwardFacing;
                  u.angle = forwardFacing >= 0 ? 0 : Math.PI;
                } else if (Math.abs(desiredX) > 10 && u.facingLockTimer <= 0) {
                  u.facing = desiredX >= 0 ? 1 : -1;
                  u.facingLockTimer = 0.16;
                  u.angle = steerA;
                } else {
                  u.angle = steerA;
                }
              } else {
                u.facing = forwardFacing;
                u.angle = forwardFacing >= 0 ? 0 : Math.PI;
              }
            }
          }
        }
        u.lastDesiredSpeed = Math.hypot(desiredX, desiredY);

        // Fast local separation using spatial grid + forward-slip around engaged friendly spines!
        let sepX = 0;
        let sepY = 0;
        const myR = u.hitRadius || u.radius || def.radius;
        const dSpd = u.lastDesiredSpeed;
        const fwdX = dSpd > 8 ? (desiredX / dSpd) : 0;
        const fwdY = dSpd > 8 ? (desiredY / dSpd) : 0;
        const allowSlip = dSpd > 18 && (!sqNow || sqNow.order !== 'hold' || sqNow.holdBroken);
        let neighbors = 0;
        const maxNeighbors = n > 1000 ? 5 : 7;
        this.grid.queryRadius(u.x, u.y, myR * 2.5 + 10, (idx) => {
          if (idx === i || neighbors >= maxNeighbors) return;
          const o = units[idx];
          if (!o.alive || o.flying !== u.flying) return;
          const ox = u.x - o.x;
          const oy = u.y - o.y;
          const minD = myR + (o.radius || o.def.radius);
          const ds = ox * ox + oy * oy;
          if (ds > 0.01 && ds < minD * minD) {
            const d = Math.sqrt(ds);
            const invD = 1 / d;
            const nx = ox * invD;
            const ny = oy * invD;
            const pen = (minD - d) / minD;
            if (pen > 0.04) {
              const isAlly = o.side === u.side;
              const sameSide = isAlly ? 0.72 : 1.0;
              const push = pen * (o.def.mass / (def.mass + o.def.mass)) * 1.9 * sameSide;
              sepX += nx * push * 42;
              sepY += ny * push * 42;
              if (allowSlip && isAlly && o.inRangeLocked) {
                const ahead = -(nx * fwdX + ny * fwdY);
                if (ahead > 0.58) {
                  const sideSign = u.avoidDir || ((u.id & 1) ? 1 : -1);
                  sepX += -fwdY * sideSign * maxSpd * 0.52;
                  sepY += fwdX * sideSign * maxSpd * 0.52;
                }
              }
            }
            neighbors++;
          }
        });
        if (u.lastDesiredSpeed < 4) {
          sepX *= inRange ? 0.28 : 0.18;
          sepY *= inRange ? 0.28 : 0.18;
        }

        // Apply motion unless rooted (non-flying units slide around water/lava/pillars!)
        if (u.rootTimer > 0) {
          u.vx = 0;
          u.vy = 0;
        } else {
          u.vx += ((desiredX + sepX) - u.vx) * moveBlend;
          u.vy += ((desiredY + sepY) - u.vy) * moveBlend;
          if (u.lastDesiredSpeed < 4 && Math.hypot(u.vx, u.vy) < 4.5) {
            u.vx = 0;
            u.vy = 0;
          }
          const nx = clamp(u.x + u.vx * dt, 24, C.WORLD_W - 24);
          const ny = clamp(u.y + u.vy * dt, 28, C.WORLD_H - 28);
          if (u.flying || !terrain || !terrain.isBlocked(nx, ny)) {
            u.x = nx;
            u.y = ny;
          } else if (!terrain.isBlocked(nx, u.y)) {
            u.lastTerrainBlocked = true;
            u.recentBlockedTimer = 0.65;
            u.x = nx;
            u.vy *= 0.2;
          } else if (!terrain.isBlocked(u.x, ny)) {
            u.lastTerrainBlocked = true;
            u.recentBlockedTimer = 0.65;
            u.y = ny;
            u.vx *= 0.2;
          } else {
            u.lastTerrainBlocked = true;
            u.recentBlockedTimer = 0.55;
            const nf = this._sampleNavFlow(u.side, u.x, u.y);
            let movedEsc = false;
            if (nf.dist < 1e8 && (nf.dx !== 0 || nf.dy !== 0)) {
              const ex = clamp(u.x + nf.dx * maxSpd * 0.85 * dt, 24, C.WORLD_W - 24);
              const ey = clamp(u.y + nf.dy * maxSpd * 0.85 * dt, 28, C.WORLD_H - 28);
              if (!terrain.isBlocked(ex, ey)) {
                u.x = ex; u.y = ey;
                u.vx = nf.dx * maxSpd * 0.65;
                u.vy = nf.dy * maxSpd * 0.65;
                movedEsc = true;
              }
            }
            if (!movedEsc) {
              const ford = terrain.getNearestFord ? terrain.getNearestFord(u.x, u.y) : null;
              if (ford) {
                const dirY = Math.sign(ford.y - u.y) || u.avoidDir || 1;
                const slipY = clamp(u.y + dirY * maxSpd * 0.78 * dt, 28, C.WORLD_H - 28);
                if (!terrain.isBlocked(u.x, slipY)) u.y = slipY;
              } else {
                const perpA = Math.atan2(u.vy || 0, u.vx || (u.side === 0 ? 1 : -1)) + (u.avoidDir || 1) * Math.PI * 0.5;
                const sx = clamp(u.x + Math.cos(perpA) * maxSpd * 0.78 * dt, 24, C.WORLD_W - 24);
                const sy = clamp(u.y + Math.sin(perpA) * maxSpd * 0.78 * dt, 28, C.WORLD_H - 28);
                if (!terrain.isBlocked(sx, sy)) { u.x = sx; u.y = sy; }
                else u.avoidDir = -(u.avoidDir || 1);
              }
              u.vx *= 0.40;
              u.vy *= 0.40;
            }
          }
          // Subtle slope modifier + charge buildup & terrain step particles!
          const curSpd = Math.hypot(u.vx, u.vy);
          const topSpd = u.spdVal || def.speed;
          let slopeChargeMult = 1.0;
          if (!u.flying && terrain && terrain.getElevationAt && curSpd > 14) {
            const lookX = u.x + (u.vx / curSpd) * 28;
            const lookY = u.y + (u.vy / curSpd) * 28;
            const dElev = terrain.getElevationAt(lookX, lookY) - terrain.getElevationAt(u.x, u.y);
            if (dElev > 0.04) {
              slopeChargeMult = 0.72;
              const bx = u.x - u.vx * dt * 0.12;
              const by = u.y - u.vy * dt * 0.12;
              if (!terrain.isBlocked(bx, by)) { u.x = bx; u.y = by; }
            } else if (dElev < -0.04) {
              slopeChargeMult = 1.32;
            }
          }
          // Stamina / Fatigue system (living organic units tire from sprinting, mud, or uphill pushes; constructs/undead stay tireless!)
          const tireless = def.traits && (def.traits.indexOf('construct') !== -1 || def.traits.indexOf('undead') !== -1);
          if (!tireless) {
            let drain = -8.0;
            if (!u.flying && u.terrainType === C.TERRAIN.ROAD) drain = -11.5;
            if (curSpd > (u.spdVal || def.speed) * 0.72) drain += 15.0;
            if (u.flying && curSpd > (u.spdVal || def.speed) * 0.62) drain += 3.2;
            if (!u.flying && (u.terrainType === C.TERRAIN.MUD || u.terrainType === C.TERRAIN.SHALLOW)) drain += 7.5;
            if (slopeChargeMult < 0.85) drain += 5.5;
            u.stamina = clamp((u.stamina === undefined ? 100 : u.stamina) - drain * dt, 0, 100);
          } else {
            u.stamina = 100;
          }
          u.fatigued = (u.stamina !== undefined && u.stamina < 35);

          if (u.chargeCooldown <= 0 && !inRange && curSpd >= Math.max(30, topSpd * 0.52)) {
            u.chargeMeter = Math.min(1, u.chargeMeter + dt * 1.15 * slopeChargeMult);
          } else {
            u.chargeMeter = Math.max(0, u.chargeMeter - dt * 1.65);
          }
          if (!u.flying && curSpd > 22) {
            if (u.terrainType === C.TERRAIN.SHALLOW && this.rng() < 0.18) {
              this._spawnParticle(u.x + (this.rng() - 0.5) * 8, u.y + 3, -u.vx * 0.14 + (this.rng() - 0.5) * 22, -16 - this.rng() * 14, '#c8f5ff', 2.6, 0.30, true);
              if (this.rng() < 0.18) this.shockwaves.push({ x: u.x, y: u.y + 2, r: 2, maxR: 13, color: '#9ee8ff', life: 0.30, maxLife: 0.30 });
            } else if (u.terrainType === C.TERRAIN.MUD && this.rng() < 0.16) {
              this._spawnParticle(u.x - u.facing * 5, u.y + 3, -u.vx * 0.1 + (this.rng() - 0.5) * 14, -10 - this.rng() * 10, '#694f35', 2.8, 0.32, true);
            } else if (u.terrainType === C.TERRAIN.ICE && this.rng() < 0.14) {
              this._spawnParticle(u.x - u.facing * 5, u.y + 2, -u.vx * 0.15, -8, '#e6f8ff', 2.4, 0.28, true);
            } else if (curSpd > topSpd * 0.72 && (def.role === 'cavalry' || def.role === 'chariot' || this._isLarge(u) || u.weight >= 3.0) && this.rng() < 0.20) {
              this._spawnParticle(u.x - u.facing * (u.radius || def.radius) * 0.7, u.y + 2, -u.vx * 0.12 + (this.rng() - 0.5) * 14, -10 - this.rng() * 12, '#b09e7d', this._isLarge(u) ? 4.8 : 2.8, 0.36, true);
            }
          }
        }

        // Hard, bounded collision pass: prevents units from fully stacking while
        // keeping the work local (no O(n^2) pair scan).
        if (!u.rootTimer) {
          const hitR = u.hitRadius || u.radius || def.radius;
          let collisions = 0;
          this.grid.queryRadius(u.x, u.y, hitR * 2.2 + 8, (idx) => {
            if (collisions >= 6 || idx === i) return;
            const o = units[idx];
            if (!o.alive || o.flying !== u.flying) return;
            const ox = u.x - o.x;
            const oy = u.y - o.y;
            const minD = hitR + (o.hitRadius || o.radius || o.def.radius);
            const ds = ox * ox + oy * oy;
            if (ds > 0.001 && ds < minD * minD) {
              const d = Math.sqrt(ds);
              const isBracedWall = o.side === u.side && def.traits && def.traits.indexOf('brace') !== -1 && (u.vx * u.vx + u.vy * u.vy) < 625;
              const overlap = (minD - d) * (isBracedWall ? 0.22 : 0.38);
              const nx = clamp(u.x + (ox / d) * overlap, 24, C.WORLD_W - 24);
              const ny = clamp(u.y + (oy / d) * overlap, 28, C.WORLD_H - 28);
              if (u.flying || !terrain || !terrain.isBlocked(nx, ny)) {
                u.x = nx;
                u.y = ny;
              }
              collisions++;
            }
          });
        }

        // Perform attack when in range & cooldown ready
        if (inRange && target && u.attackTimer <= 0) {
          const frenzyMult = (def.traits && def.traits.indexOf('frenzy') !== -1 && u.hp < u.maxHp * 0.65) ? 0.78 : 1.0;
          u.attackTimer = (u.cdVal || def.cooldown) * frenzyMult * (u.slowTimer > 0 ? 1.38 : 1.0) * (u.fatigued ? 1.12 : 1.0) * (0.9 + this.rng() * 0.2);
          u.attackPoseTimer = 0.26;
          if (def.range > 80) {
            this._fireProjectile(u, target);
          } else {
            this._performMelee(u, target);
          }
        }
      }

      // Smooth hotspot camera tracking center
      if (hotWeight > 0) {
        const tx = hotX / hotWeight;
        const ty = hotY / hotWeight;
        this.hotspot.x += (tx - this.hotspot.x) * 0.06;
        this.hotspot.y += (ty - this.hotspot.y) * 0.06;
        this.hotspot.intensity = Math.min(1, hotWeight / 120);
      }

      // 6. Update projectiles, zones, meteors & passive shrines
      this._updateProjectiles(dt);
      this._updateMeteors(dt);
      this._updateZones(dt);
      this._updateShrines(dt);

      // 7. Recompute army stats & check victory every 12 ticks
      if (this.frameCounter % 12 === 0) {
        this._recomputeStats();
        const a0 = this.stats.sides[0].alive;
        const a1 = this.stats.sides[1].alive;
        if (a0 === 0 || a1 === 0) {
          this.phase = 'ended';
          this.winner = a0 > 0 ? 0 : a1 > 0 ? 1 : 2;
          const endSec = Math.floor(this.time);
          const lastPt = this.battleTimeline.length ? this.battleTimeline[this.battleTimeline.length - 1] : null;
          if (!lastPt || lastPt.time !== endSec || lastPt.left !== a0 || lastPt.right !== a1) {
            this.battleTimeline.push({
              time: endSec,
              left: a0,
              right: a1,
              damage0: Math.round(this.stats.sides[0].dmgDealt),
              damage1: Math.round(this.stats.sides[1].dmgDealt)
            });
          }
          this._recordReplayFrame();
          this.events.push({ type: 'victory', winner: this.winner, factionId: this.winner === 0 ? this.leftFaction : this.winner === 1 ? this.rightFaction : null });
        }
      }
    }

    _rebuildNavCost() {
      const t = this.terrain;
      const C = M.const;
      const cols = this._navCols;
      const rows = this._navRows;
      const costArr = this._navCost;
      if (!t || !t.terrainGrid) {
        costArr.fill(1.0);
        return;
      }
      for (let ny = 0; ny < rows; ny++) {
        const gy0 = Math.min(t.tRows - 1, ny * 2);
        const gy1 = Math.min(t.tRows - 1, gy0 + 1);
        for (let nx = 0; nx < cols; nx++) {
          const gx0 = Math.min(t.tCols - 1, nx * 2);
          const gx1 = Math.min(t.tCols - 1, gx0 + 1);
          let blocked = 0;
          let roadCount = 0;
          let sumCost = 0;
          let hasShallow = false;
          let count = 0;
          for (let gy = gy0; gy <= gy1; gy++) {
            for (let gx = gx0; gx <= gx1; gx++) {
              const tt = t.terrainGrid[gy * t.tCols + gx];
              count++;
              if (tt === C.TERRAIN.WATER || tt === C.TERRAIN.LAVA || tt === C.TERRAIN.BLOCKED) {
                blocked++;
              } else if (tt === C.TERRAIN.ROAD) {
                roadCount++;
                sumCost += 0.78;
              } else if (tt === C.TERRAIN.SHALLOW) {
                hasShallow = true;
                sumCost += 1.38;
              } else if (tt === C.TERRAIN.MUD) {
                sumCost += 1.65;
              } else if (tt === C.TERRAIN.ICE) {
                sumCost += 0.92;
              } else if (tt === C.TERRAIN.FOREST) {
                sumCost += 1.18;
              } else if (tt === C.TERRAIN.RUBBLE) {
                sumCost += 1.24;
              } else {
                sumCost += 1.0;
              }
            }
          }
          const idx = ny * cols + nx;
          if (roadCount >= 2 || (roadCount > 0 && blocked === 0)) costArr[idx] = 0.80;
          else if (hasShallow && blocked < count) costArr[idx] = 1.35 + (blocked > 0 ? 0.45 : 0);
          else if (blocked >= 2) costArr[idx] = 1e9;
          else costArr[idx] = (sumCost / Math.max(1, count - blocked)) + (blocked === 1 ? 0.85 : 0);
        }
      }
    }

    _computeFlowField(targetSide, distArr, dxArr, dyArr) {
      const cols = this._navCols;
      const rows = this._navRows;
      const costArr = this._navCost;
      distArr.fill(1e9);
      dxArr.fill(0);
      dyArr.fill(0);
      let seeded = 0;
      const units = this.units;
      const nc = this._navCell;
      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        if (!u.alive || u.side !== targetSide || u.routing) continue;
        const cx = clamp((u.x / nc) | 0, 0, cols - 1);
        const cy = clamp((u.y / nc) | 0, 0, rows - 1);
        const idx = cy * cols + cx;
        if (costArr[idx] < 1e8 && distArr[idx] > 0) {
          distArr[idx] = 0;
          seeded++;
        }
      }
      if (!seeded) return;

      const diag = 1.4142135;
      for (let pass = 0; pass < 36; pass++) {
        let changed = false;
        const yStart = (pass & 1) === 0 ? 0 : rows - 1;
        const yEnd = (pass & 1) === 0 ? rows : -1;
        const yStep = (pass & 1) === 0 ? 1 : -1;
        const xStart = (pass & 1) === 0 ? 0 : cols - 1;
        const xEnd = (pass & 1) === 0 ? cols : -1;
        const xStep = (pass & 1) === 0 ? 1 : -1;
        for (let y = yStart; y !== yEnd; y += yStep) {
          const rowOff = y * cols;
          for (let x = xStart; x !== xEnd; x += xStep) {
            const idx = rowOff + x;
            const c = costArr[idx];
            if (c >= 1e8) continue;
            let best = distArr[idx];
            if (x > 0) { const d = distArr[idx - 1] + c; if (d < best) best = d; }
            if (x < cols - 1) { const d = distArr[idx + 1] + c; if (d < best) best = d; }
            if (y > 0) { const d = distArr[idx - cols] + c; if (d < best) best = d; }
            if (y < rows - 1) { const d = distArr[idx + cols] + c; if (d < best) best = d; }
            const dc = c * diag;
            if (x > 0 && y > 0 && costArr[idx - 1] < 1e8 && costArr[idx - cols] < 1e8) {
              const d = distArr[idx - cols - 1] + dc; if (d < best) best = d;
            }
            if (x < cols - 1 && y > 0 && costArr[idx + 1] < 1e8 && costArr[idx - cols] < 1e8) {
              const d = distArr[idx - cols + 1] + dc; if (d < best) best = d;
            }
            if (x > 0 && y < rows - 1 && costArr[idx - 1] < 1e8 && costArr[idx + cols] < 1e8) {
              const d = distArr[idx + cols - 1] + dc; if (d < best) best = d;
            }
            if (x < cols - 1 && y < rows - 1 && costArr[idx + 1] < 1e8 && costArr[idx + cols] < 1e8) {
              const d = distArr[idx + cols + 1] + dc; if (d < best) best = d;
            }
            if (best + 0.001 < distArr[idx]) {
              distArr[idx] = best;
              changed = true;
            }
          }
        }
        if (!changed) break;
      }

      for (let y = 0; y < rows; y++) {
        const rowOff = y * cols;
        for (let x = 0; x < cols; x++) {
          const idx = rowOff + x;
          if (costArr[idx] >= 1e8 || distArr[idx] >= 1e8) continue;
          let bestD = distArr[idx], bdx = 0, bdy = 0;
          for (let oy = -1; oy <= 1; oy++) {
            const ny = y + oy;
            if (ny < 0 || ny >= rows) continue;
            for (let ox = -1; ox <= 1; ox++) {
              if (ox === 0 && oy === 0) continue;
              const nx = x + ox;
              if (nx < 0 || nx >= cols) continue;
              if (ox !== 0 && oy !== 0 && (costArr[rowOff + nx] >= 1e8 || costArr[ny * cols + x] >= 1e8)) continue;
              const nd = distArr[ny * cols + nx];
              if (nd < bestD) { bestD = nd; bdx = ox; bdy = oy; }
            }
          }
          const len = Math.hypot(bdx, bdy);
          if (len > 0) {
            dxArr[idx] = bdx / len;
            dyArr[idx] = bdy / len;
          }
        }
      }
    }

    _rebuildNavFields() {
      this._computeFlowField(1, this._navDist0, this._navDx0, this._navDy0);
      this._computeFlowField(0, this._navDist1, this._navDx1, this._navDy1);
    }

    _sampleNavFlow(side, x, y) {
      const nc = this._navCell;
      const cols = this._navCols;
      const rows = this._navRows;
      const cx = clamp((x / nc) | 0, 0, cols - 1);
      const cy = clamp((y / nc) | 0, 0, rows - 1);
      const idx = cy * cols + cx;
      const distArr = side === 0 ? this._navDist0 : this._navDist1;
      const out = this._navTmp;
      if (side === 0) {
        out.dx = this._navDx0[idx];
        out.dy = this._navDy0[idx];
        out.dist = distArr[idx];
      } else {
        out.dx = this._navDx1[idx];
        out.dy = this._navDy1[idx];
        out.dist = distArr[idx];
      }
      if (out.dist >= 1e8) {
        // Recover from blocked edge/border subcell toward lowest reachable adjacent cell
        let bestD = 1e8, bdx = 0, bdy = 0;
        for (let oy = -1; oy <= 1; oy++) {
          const ny = cy + oy;
          if (ny < 0 || ny >= rows) continue;
          for (let ox = -1; ox <= 1; ox++) {
            if (ox === 0 && oy === 0) continue;
            const nx = cx + ox;
            if (nx < 0 || nx >= cols) continue;
            const nd = distArr[ny * cols + nx];
            if (nd < bestD) { bestD = nd; bdx = ox; bdy = oy; }
          }
        }
        if (bestD < 1e8) {
          const len = Math.hypot(bdx, bdy) || 1;
          out.dx = bdx / len;
          out.dy = bdy / len;
          out.dist = bestD;
        }
      }
      return out;
    }

    _hasBlockedBetween(x0, y0, x1, y1) {
      const t = this.terrain;
      if (!t || !t.isBlocked) return false;
      const steps = 6;
      const dx = (x1 - x0) / steps;
      const dy = (y1 - y0) / steps;
      for (let i = 1; i < steps; i++) {
        if (t.isBlocked(x0 + dx * i, y0 + dy * i)) return true;
      }
      return false;
    }

    _refreshFordLoad() {
      const t = this.terrain;
      this._fordLoad.fill(0);
      if (!t || !t.fords || t.fords.length === 0) return;
      const fords = t.fords;
      const fn = Math.min(fords.length, this._fordLoad.length);
      const units = this.units;
      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        if (!u.alive || u.flying) continue;
        for (let fi = 0; fi < fn; fi++) {
          const f = fords[fi];
          const dx = u.x - f.x;
          const dy = u.y - f.y;
          if (dx * dx + dy * dy < 165 * 165) {
            this._fordLoad[fi]++;
            break;
          }
        }
      }
    }

    _pickBestFord(u, goalX, goalY) {
      const t = this.terrain;
      if (!t || !t.fords || t.fords.length === 0) return null;
      const fords = t.fords;
      if (fords.length === 1) return fords[0];
      const nv = this._navVersion || 0;
      const prevIdx = u._fordNavVer === nv ? u._assignedFordIdx : -1;
      if (prevIdx >= 0 && prevIdx < fords.length) {
        const pf = fords[prevIdx];
        const distPrev = Math.hypot(u.x - pf.x, u.y - pf.y);
        // Commit to assigned bridge once close, or while hysteresis timer is active (no riverbank flip-flopping!)
        if (distPrev < (pf.halfW + 135) || this.time < (u._fordLockUntil || 0)) {
          return pf;
        }
      }
      let bestIdx = 0;
      let bestScore = Infinity;
      for (let i = 0; i < fords.length; i++) {
        const f = fords[i];
        const dHere = Math.hypot(u.x - f.x, u.y - f.y);
        const dGoal = Math.hypot(f.x - goalX, f.y - goalY);
        const load = i < this._fordLoad.length ? this._fordLoad[i] : 0;
        const shallowPen = f.shallow ? 52 : 0;
        const sc = dHere + dGoal * 0.62 + load * 34 + shallowPen;
        if (sc < bestScore) { bestScore = sc; bestIdx = i; }
      }
      u._assignedFordIdx = bestIdx;
      u._fordNavVer = nv;
      u._fordLockUntil = this.time + 1.8 + (u.id % 5) * 0.14;
      return fords[bestIdx];
    }

    _steerAroundTerrain(u, baseAngle, lookDist) {
      const terrain = this.terrain;
      const C = M.const;
      const checkClear = (ang, dist) => {
        const px = clamp(u.x + Math.cos(ang) * dist, 24, C.WORLD_W - 24);
        const py = clamp(u.y + Math.sin(ang) * dist, 28, C.WORLD_H - 28);
        return !terrain.isBlocked(px, py);
      };
      const near = Math.min(26, lookDist);
      if (checkClear(baseAngle, near) && checkClear(baseAngle, lookDist)) return baseAngle;

      const s = u.avoidDir || 1;
      const offsets = [0.55 * s, -0.55 * s, 1.05 * s, -1.05 * s, 1.57 * s, -1.57 * s, 2.2 * s, -2.2 * s];
      for (let k = 0; k < offsets.length; k++) {
        const a = baseAngle + offsets[k];
        if (checkClear(a, near) && checkClear(a, Math.min(40, lookDist))) {
          return a;
        }
      }
      return baseAngle + 1.57 * s;
    }

    _refreshSquadTactics(sq, units, dt) {
      if (!sq) return;
      sq.tacticTimer = (sq.tacticTimer || 0) - dt;
      if (sq.tacticTimer > 0) return;
      sq.tacticTimer = 0.45;

      const targetCount = Math.max(1, sq.targetCount || sq.aliveCount || 1);
      sq.casualtyRatio = clamp(1 - (sq.aliveCount || 0) / targetCount, 0, 1);

      let sumDist = 0, cohesionCount = 0;
      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        if (!u.alive || u.routing || u.squadUid !== sq.uid) continue;
        sumDist += Math.hypot(u.x - sq.centerX, u.y - sq.centerY);
        cohesionCount++;
      }
      const avgDist = cohesionCount > 0 ? sumDist / cohesionCount : 0;
      sq.cohesion = clamp(1 - avgDist / 180, 0.15, 1);

      let enemyCount = 0, enemyHp = 0, enemyMaxHp = 0, enemyX = 0, enemyY = 0;
      this.grid.queryRadius(sq.centerX, sq.centerY, 340, (idx) => {
        const foe = units[idx];
        if (!foe.alive || foe.routing || foe.side === sq.side) return;
        enemyCount++;
        enemyHp += foe.hp;
        enemyMaxHp += foe.maxHp;
        enemyX += foe.x;
        enemyY += foe.y;
      });
      sq.threatLevel = enemyCount > 0
        ? clamp((enemyCount / Math.max(4, (sq.aliveCount || 1))) * (0.55 + (enemyMaxHp > 0 ? enemyHp / enemyMaxHp : 0.5) * 0.45), 0, 2)
        : 0;
      sq.tacticObjectiveX = enemyCount > 0 ? enemyX / enemyCount : sq.anchorX;
      sq.tacticObjectiveY = enemyCount > 0 ? enemyY / enemyCount : sq.anchorY;

      if (sq.casualtyRatio >= 0.62 && sq.threatLevel > 0.55) {
        sq.tactic = 'retreat';
      } else if ((sq.order === 'hold' || sq.order === 'guard') && sq.underFireTimer <= 0 && sq.casualtyRatio < 0.30) {
        sq.tactic = 'hold';
      } else if (sq.order === 'flankN' || sq.order === 'flankS') {
        sq.tactic = sq.flankPhase === 0 ? 'flank' : 'engage';
      } else if (sq.order === 'cast') {
        sq.tactic = 'position';
      } else if (sq.order === 'skirmish') {
        sq.tactic = 'skirmish';
      } else {
        sq.tactic = 'engage';
      }
    }

    _findNearestEdgeExit(u) {
      const C = M.const;
      const exits = [
        { x: -40, y: clamp(u.y, 28, C.WORLD_H - 28), d: u.x + 40 },
        { x: C.WORLD_W + 40, y: clamp(u.y, 28, C.WORLD_H - 28), d: C.WORLD_W - u.x + 40 },
        { x: clamp(u.x, 24, C.WORLD_W - 24), y: -40, d: u.y + 40 },
        { x: clamp(u.x, 24, C.WORLD_W - 24), y: C.WORLD_H + 40, d: C.WORLD_H - u.y + 40 }
      ];
      let best = exits[0];
      for (let i = 1; i < exits.length; i++) {
        if (exits[i].d < best.d) best = exits[i];
      }
      return best;
    }

    _segmentCircleHit(ax, ay, bx, by, cx, cy, radius) {
      const abx = bx - ax;
      const aby = by - ay;
      const lenSq = abx * abx + aby * aby;
      if (lenSq <= 0.0001) return distSq(ax, ay, cx, cy) <= radius * radius;
      let t = ((cx - ax) * abx + (cy - ay) * aby) / lenSq;
      t = clamp(t, 0, 1);
      const px = ax + abx * t;
      const py = ay + aby * t;
      return distSq(px, py, cx, cy) <= radius * radius;
    }

    _scoreTarget(u, foe, prevTarget, isRanged, isAP, isAntiLarge, huntBackline, peelMap, forwardSign) {
      const units = this.units;
      const dRaw = Math.hypot(u.x - foe.x, u.y - foe.y);
      let score = dRaw + 10;
      const foeTraits = foe.def.traits || [];
      const foeRole = foe.def.role;
      const foeArmor = (foe.armorVal !== undefined ? foe.armorVal : (foe.def.armor || 0)) + (foe.armorTimer > 0 ? 10 : 0);
      const threatScore = foe.threatScore || 0;

      // 1. Target stickiness prevents 180° spinning between tied enemies
      if (prevTarget && foe.id === prevTarget.id) score *= 0.76;

      // 2. Role & Counter intelligence
      const foeIsLarge = this._isLarge(foe);
      if (isRanged) {
        // Ranged units answer immediate attackers and avoid spending volleys on heavily focused targets.
        if (foe.targetId === u.id) score *= 0.52;
        if (threatScore >= 4 && (foeRole === 'mage' || foeRole === 'ranged')) score *= 0.72;
        if (threatScore >= 5 && (foeIsLarge || foeRole === 'legendary' || foeRole === 'unique')) score *= 0.82;
        let nearbyEnemies = 0;
        this.grid.queryRadius(foe.x, foe.y, 85, (idx) => {
          if (nearbyEnemies >= 8) return;
          const allyTarget = units[idx];
          if (allyTarget.alive && allyTarget.side !== u.side && !allyTarget.routing) nearbyEnemies++;
        });
        if (nearbyEnemies >= 3) score *= 0.80;
        if (isAntiLarge && (foeIsLarge || foe.flying || foeRole === 'cavalry' || foeRole === 'chariot')) {
          score *= 0.38; // Ballistas & anti-large shooters hunt Giants, Dragons & Cavalry
        }
        if (isAP) {
          // Rifles, plasma & culverins punish heavy armor & large monsters!
          if (foeArmor >= 18 || foeIsLarge) score *= 0.60;
        } else {
          // Classic archers prioritize soft high-value casters/ranged over shielded front-line tanks!
          if (foeRole === 'mage') score *= 0.46;
          else if (foeRole === 'ranged') score *= 0.66;
          else if (foeArmor < 12 && (foe.def.shield || 0) < 0.2) score *= 0.76;
          if ((foe.def.shield || 0) >= 0.35 || foeArmor >= 24) score *= 1.55;
        }
        // Finish wounded foes, but avoid wasting volleys on targets already doomed by arrows in flight!
        if (foe.incomingDmg >= foe.hp * 1.15) score *= 2.85;
        else if (foe.hp < foe.maxHp * 0.55) score *= 0.78;

        // Smart Anti-Air & Counter-Artillery prioritization!
        const uDef = u.def;
        if (foe.flying && (uDef.id === 'ax_mgteam' || uDef.id === 'cyb_smartgun' || uDef.id === 'hel_archer' || uDef.id === 'ax_stuka' || uDef.range >= 340)) {
          score *= 0.76;
        }
        if (foeRole === 'ranged' && (foe.def.id === 'nap_battery' || foe.def.id === 'ter_culverin' || foe.def.id === 'hop_ballista')) {
          score *= 0.74;
        }
        // Threat awareness: if an enemy rushes close to us, react immediately!
        if (dRaw < 180 && foeRole !== 'ranged' && foeRole !== 'mage') score *= 0.62;
        // Soft cover & elevation awareness for ranged focus
        if (!foe.flying && (foe.coverPct || 0) >= 12) score *= 1.18;
        if ((u.elevation || 0) > (foe.elevation || 0)) score *= 0.90;
      } else if (huntBackline) {
        // Cavalry, chariots & flyers sweep around frontlines onto exposed mages/archers & artillery!
        if (foeRole === 'mage') score *= 0.30;
        else if (foe.def.id === 'nap_battery' || foe.def.id === 'ter_culverin' || foe.def.id === 'hop_ballista') score *= 0.28;
        else if (foeRole === 'ranged') score *= 0.36;
        // Avoid suiciding into braced anti-large spear walls when softer prey exists!
        const foeBraced = foeTraits.indexOf('antiLarge') !== -1 && foeTraits.indexOf('brace') !== -1 && Math.hypot(foe.vx, foe.vy) < (foe.spdVal || foe.def.speed) * 0.45;
        if (foeBraced) score *= 1.95;
      } else {
        // Ground melee / infantry intelligence
        if (foe.targetId === u.id) score *= 0.68;
        if (isAntiLarge && (foeRole === 'cavalry' || foeRole === 'chariot' || foeIsLarge || foe.flying)) {
          score *= 0.40;
        }
        if (isAP && foeArmor >= 18) score *= 0.68;
        // Avoid 15 soldiers orbiting 1 lone enemy — outer soldiers smoothly peel onto free enemies!
        const cap = foeIsLarge ? 6 : (foeRole === 'cavalry' || foeRole === 'chariot' || foeRole === 'legendary' || foeRole === 'unique' ? 3 : 2);
        if (foe.meleeLoad > cap) {
          score *= 1 + Math.min(2.6, (foe.meleeLoad - cap) * 0.42);
        }
        // Cavalry mildly favors firmer ground over mud bogs when targets are close
        if ((u.def.role === 'cavalry' || u.def.role === 'chariot') && foe.terrainType === M.const.TERRAIN.MUD) {
          score *= 1.15;
        }
        // Subtle front-line awareness: prefer foes ahead rather than chasing stray scouts backward
        const dx = (foe.x - u.x) * forwardSign;
        if (dx < -40 && score > 140) score *= 1.25;
      }

      // 3. Friend-awareness: protect nearby threatened friendly mages/archers!
      if (peelMap && peelMap.has(foe.id)) {
        score *= 0.50;
      }
      return score;
    }

    _findBestTarget(u, sq, prevTarget, enemyAlive) {
      const units = this.units;
      const def = u.def;
      const traits = def.traits || [];
      const isRanged = def.range > 80;
      const isAP = traits.indexOf('armorPierce') !== -1;
      const isAntiLarge = traits.indexOf('antiLarge') !== -1;
      const isFlyer = u.flying;
      const isCav = def.role === 'cavalry' || def.role === 'chariot';
      const huntBackline = (isFlyer || isCav) && sq && (sq.order === 'charge' || sq.order === 'flankN' || sq.order === 'flankS');
      const forwardSign = u.side === 0 ? 1 : -1;

      // Identify immediate threats attacking nearby friendly casters/archers (pooled Set, zero GC!)
      let peelSet = null;
      const nTotal = units.length;
      if (!huntBackline && !isRanged && nTotal < 950 && (enemyAlive === undefined || enemyAlive > 2)) {
        const ps = this._peelSet;
        ps.clear();
        let allySamples = 0;
        this.grid.queryRadius(u.x, u.y, 190, (idx) => {
          if (allySamples >= 5 || ps.size >= 4) return;
          const ally = units[idx];
          if (!ally.alive || ally.side !== u.side || ally.id === u.id) return;
          if (ally.def.role !== 'mage' && ally.def.role !== 'ranged') return;
          allySamples++;
          this.grid.queryRadius(ally.x, ally.y, 95, (eIdx) => {
            if (ps.size >= 4) return;
            const foe = units[eIdx];
            if (!foe.alive || foe.side === u.side || foe.routing) return;
            ps.add(foe.id);
          });
        });
        if (ps.size > 0) peelSet = ps;
      }

      let best = null;
      let bestScore = Infinity;

      // Wide local tactical search (so archers see mages/ranged/soft targets across their full firing arc!)
      const checkRadius = isRanged ? def.range + 220 : 280;
      if (!huntBackline) {
        this.grid.queryRadius(u.x, u.y, checkRadius, (idx) => {
          const foe = units[idx];
          if (!foe.alive || foe.side === u.side || foe.routing) return;
          if (foe.flying && foe.def.range > 90 && def.range <= 60 && !u.flying) return;
          const sc = this._scoreTarget(u, foe, prevTarget, isRanged, isAP, isAntiLarge, false, peelSet, forwardSign);
          if (sc < bestScore) {
            bestScore = sc;
            best = foe;
          }
        });
        if (best) return best;
      }

      // Global sample scan (adaptive stride keeps 2,000+ units blazingly fast)
      const step = Math.max(1, (units.length / 220) | 0);
      for (let i = (u.id % step); i < units.length; i += step) {
        const foe = units[i];
        if (!foe.alive || foe.side === u.side || foe.routing) continue;
        if (foe.flying && foe.def.range > 90 && def.range <= 60 && !u.flying) continue;
        const sc = this._scoreTarget(u, foe, prevTarget, isRanged, isAP, isAntiLarge, huntBackline, peelSet, forwardSign);
        if (sc < bestScore) {
          bestScore = sc;
          best = foe;
        }
      }
      // Fallback: finish routing enemies or unreachable flyers if nothing else remains
      if (!best) {
        for (let i = 0; i < units.length; i++) {
          const foe = units[i];
          if (!foe.alive || foe.side === u.side) continue;
          const ds = distSq(u.x, u.y, foe.x, foe.y);
          if (ds < bestScore) {
            bestScore = ds;
            best = foe;
          }
        }
      }
      return best;
    }

    _performMelee(attacker, target) {
      const def = attacker.def;
      const traits = def.traits || [];
      const isCleave = traits.indexOf('cleave') !== -1 || (attacker.extraTraits && attacker.extraTraits.indexOf('cleave') !== -1);
      const isCharge = traits.indexOf('charge') !== -1;
      const speed = Math.hypot(attacker.vx, attacker.vy);

      // Visual swing arc!
      this.slashes.push({
        x: attacker.x + Math.cos(attacker.angle) * (def.radius * 0.9),
        y: attacker.y - 6 + Math.sin(attacker.angle) * (def.radius * 0.6),
        angle: attacker.angle,
        radius: isCleave ? def.range * 1.1 : Math.max(18, def.range * 0.85),
        color: (def.visual && def.visual.glow) || (def.damageType === 'sacred' ? '#ffe57f' : '#e8eef5'),
        life: 0.16,
        maxLife: 0.16
      });

      // Titan ground stomp shockwave
      if (traits.indexOf('stomp') !== -1) {
        this.shockwaves.push({ x: target.x, y: target.y, r: 8, maxR: 62, color: (def.visual && def.visual.glow) || '#e6d3a5', life: 0.38, maxLife: 0.38 });
        this.events.push({ type: 'stomp', intensity: 0.8 });
      }

      // Real momentum-based charge physics: p = weight × speed!
      const atkWt = attacker.weight || def.mass || 1.0;
      const topSpd = attacker.spdVal || def.speed || 60;
      const effChargeSpd = Math.max(speed, (attacker.chargeMeter || 0) * topSpd * 0.9);
      const attackerMom = atkWt * effChargeSpd * (0.45 + 0.55 * (attacker.chargeMeter || 0));
      const didCharge = attacker.chargeCooldown <= 0 && (attacker.chargeMeter || 0) >= 0.42 && effChargeSpd > Math.max(30, topSpd * 0.48) && (isCharge || attackerMom >= 170);
      let chargeConsumed = false;

      const strike = (foe) => {
        const foeTraits = foe.def.traits || [];
        const foeWt = foe.weight || foe.def.mass || 1.0;
        // Blind miss chance
        if (attacker.blindTimer > 0 && this.rng() < 0.42) return;
        // Agile evasion against non-splash strikes
        if (!isCleave && foeTraits.indexOf('agile') !== -1 && this.rng() < 0.10) {
          this._spawnFloatText(foe.x, foe.y - 20, 'DODGE', '#aef2ff', 0.55);
          return;
        }

        // Brace negates charge impact when standing ground & halts heavy chargers cold!
        const foeBraced = foeTraits.indexOf('brace') !== -1 && Math.hypot(foe.vx, foe.vy) < (foe.spdVal || foe.def.speed) * 0.45;
        let chargeMult = 1.0;
        if (didCharge) {
          chargeConsumed = true;
          if (!foeBraced) {
            const momFactor = clamp(attackerMom / 260, 0.25, 2.2);
            const wtAdv = clamp(Math.sqrt(atkWt / Math.max(0.6, foeWt)), 0.72, 1.48);
            const traitBonus = isCharge ? 0.34 : 0.08;
            chargeMult = clamp(1.0 + momFactor * 0.36 * wtAdv + traitBonus, 1.18, 2.25);
            this.shockwaves.push({ x: foe.x, y: foe.y, r: 4, maxR: Math.min(62, 24 + atkWt * 2.2), color: '#ffe59c', life: 0.30, maxLife: 0.30 });
            if (atkWt >= 8.0 && this.rng() < 0.35) this.events.push({ type: 'heavy_slam', x: foe.x, y: foe.y });
            if (this.rng() < (atkWt >= 2.2 ? 0.55 : 0.28)) {
              this._spawnFloatText(foe.x, foe.y - 24, atkWt >= 10 ? 'SLAM!' : 'CHARGE!', '#ffd966', 0.78);
            }
          } else {
            // Braced spears stop momentum!
            attacker.vx *= 0.28;
            attacker.vy *= 0.28;
            if (this.rng() < 0.35) this._spawnFloatText(foe.x, foe.y - 24, 'BRACED!', '#c8e8ff', 0.62);
          }
        }
        let dmg = (attacker.atkVal || def.attack) * chargeMult;

        // Anti-large / braced pike bonus (only vs truly large beasts/cavalry/chariots/flyers!)
        if (traits.indexOf('antiLarge') !== -1 && (foe.def.role === 'cavalry' || foe.def.role === 'chariot' || foe.flying || this._isLarge(foe))) {
          dmg *= 1.85;
          if (this.rng() < 0.45) this._spawnFloatText(foe.x, foe.y - 26, 'SKEWER!', '#ffb566', 0.78);
        }
        // Directional shield block (only frontal 130° arc!) + realistic flanking / rear strikes!
        const hitAngle = Math.atan2(attacker.y - foe.y, attacker.x - foe.x);
        const angDelta = Math.abs(angleDiff(hitAngle, foe.angle));
        const isFront = angDelta < 1.15;
        const isRear = angDelta >= 2.15;
        const isSideFlank = !isFront && !isRear;
        let shieldChance = isFront ? foe.def.shield : 0;
        if (foe.shieldTimer > 0) shieldChance += 0.32;
        if (this.rng() < shieldChance) {
          for (let sp = 0; sp < 4; sp++) {
            const sa = hitAngle + (this.rng() - 0.5) * 1.4;
            this._spawnParticle(foe.x, foe.y - 8, Math.cos(sa) * (55 + this.rng() * 55), Math.sin(sa) * 45 - 35, sp === 0 ? '#ffffff' : '#ffe899', 2.4, 0.24);
          }
          if (this.rng() < 0.14) this._spawnFloatText(foe.x, foe.y - 20, 'BLOCK', '#e8edf7', 0.5);
          if (this.rng() < 0.25) this.events.push({ type: 'clang' });
          return;
        }

        // Flanking & Rear damage + morale shock (disciplined troops hold morale steadier)
        if (isRear) {
          dmg *= 1.22;
          if (!foe.fearless) foe.morale -= foeTraits.indexOf('disciplined') !== -1 ? 4.2 : 6.5;
          if (this.rng() < 0.28) this._spawnFloatText(foe.x, foe.y - 26, 'REAR!', '#ff9d5c', 0.65);
        } else if (isSideFlank) {
          dmg *= 1.12;
          if (!foe.fearless) foe.morale -= foeTraits.indexOf('disciplined') !== -1 ? 2.9 : 4.5;
          if (this.rng() < 0.18) this._spawnFloatText(foe.x, foe.y - 24, 'FLANK!', '#ffd966', 0.56);
        }

        this._applyAttackDamage(attacker, foe, dmg, def.damageType, false, isRear ? { flankRear: true, cause: 'flank' } : didCharge ? { cause: 'charge' } : isSideFlank ? { cause: 'flank' } : null);

        // Real momentum knockback & airborne THROW physics (m₁v₁ / m₂)!
        const baseImpactMom = didCharge ? attackerMom : (atkWt >= 4.0 ? atkWt * 52 : 0);
        if (foe.alive && baseImpactMom > 0) {
          const throwRatio = baseImpactMom / Math.max(0.65, foeWt);
          const braceScale = foeBraced ? 0.20 : 1.0;
          const foeIsLarge = this._isLarge(foe);
          const iceSlip = (!foe.flying && foe.terrainType === M.const.TERRAIN.ICE) ? 1.25 : 1.0;
          const kbSpeed = clamp(throwRatio * 0.62 * braceScale * iceSlip, 0, foeIsLarge ? 95 : 340);
          if (kbSpeed > 18) {
            const pushA = Math.atan2(foe.y - attacker.y, foe.x - attacker.x);
            foe.kbVx = (foe.kbVx || 0) + Math.cos(pushA) * kbSpeed;
            foe.kbVy = (foe.kbVy || 0) + Math.sin(pushA) * kbSpeed;
            // Throw lighter enemies cleanly through the air on heavy fast impacts!
            if (!foeBraced && !foeIsLarge && throwRatio >= 210) {
              const launchV = clamp((throwRatio - 140) * 0.44, 70, 195);
              foe.airVz = Math.max(foe.airVz || 0, launchV);
              foe.airZ = Math.max(foe.airZ || 0, 1);
            }
            if (!foe.fearless && throwRatio >= 240 && !foeBraced) {
              foe.morale -= 4.5; // getting hurled through the air shakes morale!
            }
          }
        }

        if (foe.alive && traits.indexOf('chill') !== -1) this._applyStatusEffect(foe, 'slow', 2.2, 0.56);
        if (foe.alive && traits.indexOf('poisonHit') !== -1) this._applyStatusEffect(foe, 'poison', 3.6, 1, attacker);
      };

      if (isCleave) {
        let hitCount = 0;
        const atkIsLarge = this._isLarge(attacker);
        const maxHits = atkIsLarge ? 9 : 5;
        this.grid.queryRadius(target.x, target.y, (attacker.rangeVal || def.range) + 22, (idx) => {
          if (hitCount >= maxHits) return;
          const foe = this.units[idx];
          if (!foe.alive || foe.side === attacker.side) return;
          if (foe.flying && !attacker.flying && !atkIsLarge) return;
          strike(foe);
          hitCount++;
        });
      } else {
        strike(target);
        // Heavy momentum trample: slamming into a light crowd scatters adjacent light enemies!
        if (didCharge && attackerMom >= 320 && !isCleave) {
          let trampled = 0;
          this.grid.queryRadius(target.x, target.y, def.radius + 26, (idx) => {
            if (trampled >= 3) return;
            const o = this.units[idx];
            if (!o.alive || o.side === attacker.side || o.id === target.id || o.flying) return;
            const oWt = o.weight || o.def.mass || 1.0;
            if (oWt >= atkWt * 0.55) return;
            const trBraced = o.def.traits && o.def.traits.indexOf('brace') !== -1 && Math.hypot(o.vx, o.vy) < (o.spdVal || o.def.speed) * 0.45;
            if (trBraced) return;
            const pa = Math.atan2(o.y - attacker.y, o.x - attacker.x);
            const sp = clamp((attackerMom / Math.max(0.7, oWt)) * 0.36, 40, 210);
            o.kbVx = (o.kbVx || 0) + Math.cos(pa) * sp;
            o.kbVy = (o.kbVy || 0) + Math.sin(pa) * sp;
            if (sp > 125) {
              o.airVz = Math.max(o.airVz || 0, 85);
              o.airZ = Math.max(o.airZ || 0, 1);
            }
            this._applyAttackDamage(attacker, o, (attacker.atkVal || def.attack) * 0.45, 'blunt');
            trampled++;
          });
        }
      }

      if (chargeConsumed) {
        attacker.chargeMeter *= 0.16;
        attacker.chargeCooldown = 1.65;
        // Heavy targets slow the charger down; light targets let it bowl partway through!
        const tWt = target.weight || target.def.mass || 1.0;
        const slowKeep = tWt >= atkWt * 0.7 ? 0.38 : 0.72;
        attacker.vx *= slowKeep;
        attacker.vy *= slowKeep;
      }

      // Superman's signature heat vision: a short, high-energy vision burst
      // is fired from each melee exchange and damages enemies along the beam.
      if (attacker.def.id === 'tmp_superman') {
        const beamAngle = attacker.angle;
        const ex = attacker.x + Math.cos(beamAngle) * 420;
        const ey = attacker.y + Math.sin(beamAngle) * 420;
        this.beams.push({ sx: attacker.x, sy: attacker.y - 14, ex, ey, width: 22, color: '#ff5c7a', secondary: '#66dfff', life: 0.42, maxLife: 0.42 });
        const dx = ex - attacker.x;
        const dy = ey - attacker.y;
        const lenSq = dx * dx + dy * dy;
        let beamHits = 0;
        for (let i = 0; i < this.units.length && beamHits < 8; i++) {
          const foeAlongBeam = this.units[i];
          if (!foeAlongBeam.alive || foeAlongBeam.side === attacker.side) continue;
          const t = clamp(((foeAlongBeam.x - attacker.x) * dx + (foeAlongBeam.y - attacker.y) * dy) / lenSq, 0, 1);
          const px = attacker.x + t * dx;
          const py = attacker.y + t * dy;
          if (Math.hypot(foeAlongBeam.x - px, foeAlongBeam.y - py) <= 22 + (foeAlongBeam.hitRadius || foeAlongBeam.def.radius)) {
            this._applyAttackDamage(attacker, foeAlongBeam, (attacker.atkVal || def.attack) * 0.72, 'fire');
            beamHits++;
          }
        }
      }

      if (def.faction === 'jedi') {
        if (this.rng() < 0.35) this.events.push({ type: 'saber' });
      } else if (this._isLarge(attacker) && (def.id === 'liz_rex' || def.id === 'drg_elder' || def.id === 'sam_oni')) {
        if (this.rng() < 0.35) this.events.push({ type: 'roar' });
      } else if (this.rng() < 0.22) {
        this.events.push({ type: 'clash' });
      }
    }

    _fireProjectile(attacker, target) {
      const def = attacker.def;
      const dx = target.x - attacker.x;
      const dy = target.y - attacker.y;
      const d = Math.hypot(dx, dy) || 1;
      // Predictive lead
      const spd = def.projSpeed || 460;
      const tFlight = d / spd;
      let tx = target.x + target.vx * tFlight * 0.45;
      let ty = target.y + target.vy * tFlight * 0.45;
      // Slight volley scatter for epic arrow clouds!
      const scatter = def.role === 'ranged' ? 22 : 12;
      tx += (this.rng() - 0.5) * scatter;
      ty += (this.rng() - 0.5) * scatter;
      if (attacker.blindTimer > 0) {
        tx += (this.rng() - 0.5) * 90;
        ty += (this.rng() - 0.5) * 90;
      }

      const projectileType = def.projType || 'arrow_green';
      const isStraightFire =
        projectileType === 'bolt_round' ||
        projectileType === 'laser_orb' ||
        projectileType === 'plasma_bolt' ||
        projectileType === 'arc_bolt';
      const isBallistic =
        projectileType === 'firebomb' ||
        projectileType === 'boulder_lava' ||
        projectileType.indexOf('arrow') !== -1 ||
        projectileType === 'javelin' ||
        projectileType === 'ballista_bolt';
      const isMagicOrb =
        projectileType.indexOf('orb') !== -1 ||
        projectileType === 'bolt';
      const arcH = isStraightFire ? 0 :
                   projectileType === 'missile' ? Math.min(10, d * 0.012) :
                   projectileType === 'firebomb' || projectileType === 'boulder_lava' ? Math.min(130, d * 0.34) :
                   isBallistic ? Math.min(82, d * 0.20) :
                   isMagicOrb ? Math.min(42, d * 0.10) :
                   Math.min(82, d * 0.20);

      this.projectiles.push({
        x: attacker.x,
        y: attacker.y - 10,
        sx: attacker.x,
        sy: attacker.y - 10,
        tx,
        ty,
        t: 0,
        duration: Math.max(0.18, d / spd),
        arcH,
        type: def.projType || 'arrow_green',
        side: attacker.side,
        targetId: target.id,
        attackerId: attacker.id,
        attackerDef: def,
        attackerRef: attacker,
        damage: attacker.atkVal || def.attack,
        damageType: def.damageType,
        splash: def.splash || 0
      });

      if (def.projType === 'firebomb' && (def.id === 'ter_culverin' || def.id === 'dwf_gyro' || def.id === 'nap_battery' || def.id === 'ax_tiger' || def.id === 'ax_stuka')) {
        if (def.id === 'ax_stuka' && this.rng() < 0.35) this.events.push({ type: 'dive_whistle' });
        else if (this.rng() < 0.65) this.events.push({ type: 'cannon' });
      } else if (def.projType === 'bolt_round') {
        if (def.id === 'ax_mgteam' && this.rng() < 0.35) this.events.push({ type: 'mg_burst' });
        else if ((def.id === 'nap_fusilier' || def.id === 'ter_arquebus') && this.rng() < 0.24) this.events.push({ type: 'volley' });
        else if (this.rng() < 0.28) this.events.push({ type: 'gunshot' });
      } else if (this.rng() < 0.2) {
        this.events.push({ type: def.projType === 'arc_bolt' ? 'zap' : 'bow' });
      }

      // Crisp muzzle flashes & launch smoke puffs (+ drifting gunsmoke banks in gunpowder weather!)
      const mx = attacker.x + Math.cos(attacker.angle) * (def.radius + 5);
      const my = attacker.y - 10 + Math.sin(attacker.angle) * 4;
      if (def.projType === 'bolt_round') {
        this._spawnParticle(mx, my, Math.cos(attacker.angle) * 40, Math.sin(attacker.angle) * 20, '#ffe388', 4.6, 0.14);
        this._spawnParticle(mx, my, Math.cos(attacker.angle) * 18, -14, '#cfc9be', 3.4, 0.32, true);
        if (this.weatherFx && this.weatherFx.id === 'gunpowder' && this.rng() < 0.45) {
          this._spawnParticle(mx, my - 4, (this.rng() - 0.5) * 12 + 8, -10, '#c8c3b8', 6.5, 1.35, true);
        }
      } else if (def.projType === 'firebomb') {
        this._spawnParticle(mx, my, Math.cos(attacker.angle) * 55, Math.sin(attacker.angle) * 30, '#ff8e24', 7.2, 0.22);
        this._spawnParticle(mx, my, (this.rng() - 0.5) * 20, -24, '#3a3532', 6.0, 0.52, true);
        if (def.id === 'nap_battery' || def.id === 'ter_culverin' || def.id === 'ax_tiger') {
          this._spawnParticle(mx, my - 3, Math.cos(attacker.angle) * 28, -18, '#d4cec2', 6.8, 0.72, true);
        }
      } else if (def.projType === 'plasma_bolt' || def.projType === 'laser_orb') {
        this._spawnParticle(mx, my, Math.cos(attacker.angle) * 35, 0, '#66f5ff', 4.5, 0.16);
      } else if (def.projType === 'missile') {
        this._spawnParticle(mx, my, -Math.cos(attacker.angle) * 30, -10, '#ffaa44', 5.2, 0.22);
        this._spawnParticle(mx, my, -Math.cos(attacker.angle) * 18, -18, '#dcdcdc', 4.4, 0.44, true);
      }
    }

    _pickSpell(u, target) {
      const SPELLS = M.data.SPELLS;
      const avail = u.def.spells.map(id => SPELLS[id]).filter(s => s && u.mana >= s.cost);
      if (avail.length === 0) return null;

      let bestHeal = null;
      let bestHealScore = -1;
      for (const s of avail) {
        if (s.type !== 'heal') continue;
        if (Math.hypot(target.x - u.x, target.y - u.y) > s.range) continue;
        const r = s.radius || 160;
        let wounded = 0, critical = 0, sx = 0, sy = 0, clusterHp = 0;
        this.grid.queryRadius(u.x, u.y, s.range, (idx) => {
          const ally = this.units[idx];
          if (!ally.alive || ally.side !== u.side || ally.hp >= ally.maxHp * 0.82) return;
          let cnt = 0, cx = 0, cy = 0;
          this.grid.queryRadius(ally.x, ally.y, r, (jIdx) => {
            const b = this.units[jIdx];
            if (b.alive && b.side === u.side && b.hp < b.maxHp * 0.82) {
              cnt++;
              cx += b.x;
              cy += b.y;
              clusterHp += b.maxHp - b.hp;
            }
          });
          if (cnt > 0) {
            const ratio = ally.hp / ally.maxHp;
            if (ratio < 0.45) critical++;
            wounded += cnt;
            sx += cx;
            sy += cy;
          }
        });
        const score = clusterHp / 40 + critical * 18 + wounded * 4;
        if (score > bestHealScore) {
          bestHealScore = score;
          bestHeal = { spell: s, tx: wounded > 0 ? sx / wounded : u.x, ty: wounded > 0 ? sy / wounded : u.y };
        }
      }
      if (bestHeal && (bestHealScore >= 22 || (u.hp / u.maxHp < 0.45 && bestHealScore >= 12))) {
        return { spell: bestHeal.spell, timer: bestHeal.spell.castTime, tx: bestHeal.tx, ty: bestHeal.ty, targetId: target.id };
      }

      // Defensive buffs are reserved for threatened allies and large/high-value clusters.
      for (const s of avail) {
        if (s.type !== 'buff') continue;
        if (Math.hypot(target.x - u.x, target.y - u.y) > s.range) continue;
        const r = s.radius || 125;
        let bx = u.x, by = u.y, bestC = 0, threatened = 0;
        this.grid.queryRadius(u.x, u.y, s.range, (idx) => {
          const ally = this.units[idx];
          if (!ally.alive || ally.side !== u.side) return;
          let cnt = 0, sx = 0, sy = 0, score = 0;
          this.grid.queryRadius(ally.x, ally.y, r, (jIdx) => {
            const b = this.units[jIdx];
            if (!b.alive || b.side !== u.side) return;
            if (s.buff === 'shield' && b.shieldTimer > 0) return;
            if (s.buff === 'armor' && b.armorTimer > 0) return;
            cnt++;
            sx += b.x;
            sy += b.y;
            if (b.threatScore >= 2 || b.hp < b.maxHp * 0.55) score++;
          });
          if (cnt > bestC || (cnt === bestC && score > threatened)) {
            bestC = cnt;
            threatened = score;
            bx = sx / Math.max(1, cnt);
            by = sy / Math.max(1, cnt);
          }
        });
        if (bestC >= 3 || threatened >= 2 || u.hp / u.maxHp < 0.35) {
          return { spell: s, timer: s.castTime, tx: bx, ty: by, targetId: target.id };
        }
      }

      // Summons are kept for low-ally pressure or when the caster is holding the backline.
      for (const s of avail) {
        if (s.type !== 'summon') continue;
        if (this.units.length >= M.const.MAX_UNITS - 40) continue;
        const d = Math.hypot(target.x - u.x, target.y - u.y);
        if (d > s.range) continue;
        let allyCount = 0;
        this.grid.queryRadius(u.x, u.y, 260, (idx) => {
          const ally = this.units[idx];
          if (ally.alive && ally.side === u.side) allyCount++;
        });
        if (allyCount <= 8 || d < s.range * 0.75) {
          const tx = clamp(u.x + (target.x - u.x) * 0.45, 50, M.const.WORLD_W - 50);
          const ty = clamp(u.y + (target.y - u.y) * 0.45, 50, M.const.WORLD_H - 50);
          return { spell: s, timer: s.castTime, tx, ty, targetId: target.id };
        }
      }

      // Score offensive spells by cluster size, damage, and utility instead of random selection.
      const offensive = avail.filter(s => s.type !== 'heal' && s.type !== 'buff' && s.type !== 'summon');
      let bestSpell = null;
      let bestScore = -Infinity;
      let bestTx = target.x;
      let bestTy = target.y;
      for (const s of offensive) {
        const d = Math.hypot(target.x - u.x, target.y - u.y);
        if (d > s.range) continue;
        let tx = target.x, ty = target.y, cluster = 0, weighted = 0;
        if (s.type === 'beam' || s.type === 'chain') {
          let nearest = null, nearestD = Infinity;
          this.grid.queryRadius(target.x, target.y, s.range, (idx) => {
            const foe = this.units[idx];
            if (!foe.alive || foe.side === u.side || foe.routing) return;
            const fd = distSq(u.x, u.y, foe.x, foe.y);
            if (fd < nearestD) { nearestD = fd; nearest = foe; }
          });
          if (nearest) { tx = nearest.x; ty = nearest.y; }
          cluster = 1;
        } else {
          const ar = Math.max(70, s.radius || s.length || 100);
          let samples = 0;
          this.grid.queryRadius(target.x, target.y, 190, (idx) => {
            if (samples++ > 10) return;
            const foe = this.units[idx];
            if (!foe.alive || foe.side === u.side || foe.routing) return;
            if (Math.hypot(foe.x - u.x, foe.y - u.y) > s.range) return;
            let cnt = 0, sx = 0, sy = 0;
            this.grid.queryRadius(foe.x, foe.y, ar, (jIdx) => {
              const f = this.units[jIdx];
              if (f.alive && f.side !== u.side && !f.routing) {
                cnt++;
                sx += f.x;
                sy += f.y;
              }
            });
            if (cnt > cluster) {
              cluster = cnt;
              weighted = cnt * (s.damage || 20);
              tx = sx / Math.max(1, cnt);
              ty = sy / Math.max(1, cnt);
            }
          });
          if (cluster === 0) { tx = target.x; ty = target.y; }
        }

        const utility =
          (s.slowDuration ? 10 : 0) +
          (s.rootDuration ? 16 : 0) +
          (s.blindDuration ? 12 : 0) +
          (s.burnDuration ? 8 : 0);
        const score = (s.damage || 20) + weighted * 0.34 + cluster * 18 + utility - s.cost * 0.06;
        if (score > bestScore) {
          bestScore = score;
          bestSpell = s;
          bestTx = tx;
          bestTy = ty;
        }
      }
      if (!bestSpell) return null;

      bestTx = clamp(bestTx, 40, M.const.WORLD_W - 40);
      bestTy = clamp(bestTy, 40, M.const.WORLD_H - 40);
      return { spell: bestSpell, timer: bestSpell.castTime, tx: bestTx, ty: bestTy, targetId: target.id };
    }

    _executeSpell(caster, spell, tx, ty, idMap) {
      if (spell.sound) this.events.push({ type: 'spell', sound: spell.sound, shake: spell.shake || 0 });
      if (['meteor', 'orbital_strike', 'starfall', 'solar_beam', 'rail_beam', 'missile_barrage'].indexOf(spell.id) !== -1 ||
          spell.type === 'meteor' || spell.type === 'beam') {
        this.cinematicBanner = {
          title: spell.name.toUpperCase(),
          sub: caster.def.name + ' unleashes a signature technique',
          color: spell.color || '#dff5ff',
          life: 1.25,
          maxLife: 1.25
        };
        this.slowMoTimer = Math.max(this.slowMoTimer, spell.shake && spell.shake >= 10 ? 0.28 : 0.12);
      }
      if (spell.id === 'meteor_strike' || spell.id === 'orbital_strike' || spell.id === 'starfall') {
        this._pushFeed('✦ ' + caster.def.name + ' calls ' + spell.name + '!', spell.color, 'spell');
      }
      const glow = spell.color || '#ffd966';

      if (spell.type === 'aoe') {
        this.shockwaves.push({ x: tx, y: ty, r: 10, maxR: spell.radius, color: glow, life: 0.55, maxLife: 0.55 });
        if (spell.decal) this.decalQueue.push({ type: spell.decal, x: tx, y: ty, r: spell.radius * 0.78 });
        for (let k = 0; k < 22; k++) {
          const a = this.rng() * Math.PI * 2;
          const spd = 40 + this.rng() * 140;
          this._spawnParticle(tx, ty, Math.cos(a) * spd, Math.sin(a) * spd - 35, k % 2 ? glow : (spell.secondary || glow), 4 + this.rng() * 4, 0.5 + this.rng() * 0.4);
        }
        this.grid.queryRadius(tx, ty, spell.radius, (idx) => {
          const foe = this.units[idx];
          if (!foe.alive || foe.side === caster.side) return;
          if (Math.hypot(foe.x - tx, foe.y - ty) <= spell.radius) {
            this._applyAttackDamage(caster, foe, spell.damage, spell.damageType, false, { cause: 'spell' });
            if (spell.slowDuration) this._applyStatusEffect(foe, 'slow', spell.slowDuration, spell.slowStrength || 0.56);
            if (spell.burnDuration) this._applyStatusEffect(foe, 'burn', spell.burnDuration, 1, caster);
            if (spell.rootDuration) this._applyStatusEffect(foe, 'root', spell.rootDuration);
            if (spell.blindDuration) this._applyStatusEffect(foe, 'blind', spell.blindDuration);
            if (spell.id === 'emp_pulse' && foe.energyShield > 0) {
              foe.energyShield *= 0.45;
              foe.shieldDelay = 5.0;
              foe.shieldHitFlash = 0.35;
            }
          }
        });
      } else if (spell.type === 'meteor') {
        this.meteors.push({
          x: tx, y: ty,
          startX: tx + (caster.side === 0 ? -240 : 240),
          startY: ty - 480,
          t: 0, delay: spell.delay || 1.0,
          spell, caster
        });
      } else if (spell.type === 'beam') {
        const angle = Math.atan2(ty - caster.y, tx - caster.x);
        const ex = caster.x + Math.cos(angle) * spell.range;
        const ey = caster.y + Math.sin(angle) * spell.range;
        this.beams.push({ sx: caster.x, sy: caster.y - 14, ex, ey, width: spell.width, color: glow, secondary: spell.secondary || '#fff', life: 0.48, maxLife: 0.48 });

        // Damage enemies along segment
        const dx = ex - caster.x;
        const dy = ey - caster.y;
        const lenSq = dx * dx + dy * dy;
        for (let i = 0; i < this.units.length; i++) {
          const foe = this.units[i];
          if (!foe.alive || foe.side === caster.side) continue;
          const t = clamp(((foe.x - caster.x) * dx + (foe.y - caster.y) * dy) / lenSq, 0, 1);
          const px = caster.x + t * dx;
          const py = caster.y + t * dy;
          if (Math.hypot(foe.x - px, foe.y - py) <= spell.width * 0.8 + (foe.hitRadius || foe.def.radius)) {
            this._applyAttackDamage(caster, foe, spell.damage, spell.damageType, false, { cause: 'spell' });
          }
        }
        if (spell.healCaster) caster.hp = Math.min(caster.maxHp, caster.hp + spell.healCaster);
      } else if (spell.type === 'chain') {
        const visited = new Set();
        const pts = [{ x: caster.x, y: caster.y - 14 }];
        let curX = tx, curY = ty;
        for (let b = 0; b < spell.bounces; b++) {
          let next = null, bestD = spell.bounceRange * spell.bounceRange;
          this.grid.queryRadius(curX, curY, spell.bounceRange, (idx) => {
            const foe = this.units[idx];
            if (!foe.alive || foe.side === caster.side || visited.has(foe.id)) return;
            const ds = distSq(curX, curY, foe.x, foe.y);
            if (ds < bestD) { bestD = ds; next = foe; }
          });
          if (!next) break;
          visited.add(next.id);
          pts.push({ x: next.x, y: next.y - 8 });
          this._applyAttackDamage(caster, next, spell.damage * Math.pow(0.88, b), spell.damageType, false, { cause: 'spell' });
          this._spawnParticle(next.x, next.y - 8, 0, -30, '#b5f3ff', 5, 0.25);
          curX = next.x; curY = next.y;
        }
        if (pts.length > 1) {
          this.chains.push({ pts, color: glow, secondary: spell.secondary || '#a87bff', life: 0.34, maxLife: 0.34 });
        }
      } else if (spell.type === 'cone') {
        const baseA = Math.atan2(ty - caster.y, tx - caster.x);
        this.decalQueue.push({ type: spell.decal || 'scorch', x: caster.x + Math.cos(baseA) * 110, y: caster.y + Math.sin(baseA) * 110, r: 62 });
        for (let k = 0; k < 28; k++) {
          const a = baseA + (this.rng() - 0.5) * spell.angle * 1.4;
          const spd = 160 + this.rng() * 190;
          this._spawnParticle(caster.x + Math.cos(baseA) * 20, caster.y - 12, Math.cos(a) * spd, Math.sin(a) * spd, k % 2 ? glow : (spell.secondary || glow), 6 + this.rng() * 7, 0.45 + this.rng() * 0.28);
        }
        this.grid.queryRadius(caster.x + Math.cos(baseA) * 100, caster.y + Math.sin(baseA) * 100, spell.length, (idx) => {
          const foe = this.units[idx];
          if (!foe.alive || foe.side === caster.side) return;
          const d = Math.hypot(foe.x - caster.x, foe.y - caster.y);
          if (d <= spell.length && Math.abs(angleDiff(Math.atan2(foe.y - caster.y, foe.x - caster.x), baseA)) <= spell.angle) {
            this._applyAttackDamage(caster, foe, spell.damage, spell.damageType, false, { cause: 'spell' });
            if (spell.slowDuration) this._applyStatusEffect(foe, 'slow', spell.slowDuration, spell.slowStrength || 0.56);
            if (spell.burnDuration) this._applyStatusEffect(foe, 'burn', spell.burnDuration, 1, caster);
          }
        });
      } else if (spell.type === 'storm' || spell.type === 'gravity') {
        this.zones.push({
          x: tx, y: ty, radius: spell.radius,
          life: spell.duration, maxLife: spell.duration,
          tickTimer: 0.2,
          tickInterval: spell.duration / (spell.ticks || 4),
          spell, caster
        });
        if (spell.decal) this.decalQueue.push({ type: spell.decal, x: tx, y: ty, r: spell.radius * 0.72 });
      } else if (spell.type === 'heal') {
        this.shockwaves.push({ x: tx, y: ty, r: 10, maxR: spell.radius, color: glow, life: 0.6, maxLife: 0.6 });
        this.grid.queryRadius(tx, ty, spell.radius, (idx) => {
          const ally = this.units[idx];
          if (!ally.alive || ally.side !== caster.side) return;
          ally.hp = Math.min(ally.maxHp, ally.hp + spell.heal);
          if (ally.maxEnergyShield > 0) ally.energyShield = Math.min(ally.maxEnergyShield, ally.energyShield + ally.maxEnergyShield * 0.30);
          ally.morale = Math.min(ally.maxMorale, ally.morale + 14);
          this._spawnParticle(ally.x, ally.y - 6, 0, -28, glow, 3.2, 0.55);
        });
      } else if (spell.type === 'buff') {
        this.shockwaves.push({ x: tx, y: ty, r: 10, maxR: spell.radius, color: glow, life: 0.55, maxLife: 0.55 });
        this.grid.queryRadius(tx, ty, spell.radius, (idx) => {
          const ally = this.units[idx];
          if (!ally.alive || ally.side !== caster.side) return;
          if (spell.buff === 'shield') this._applyStatusEffect(ally, 'shield', spell.duration);
          if (spell.buff === 'armor') this._applyStatusEffect(ally, 'armor', spell.duration);
          ally.morale = Math.min(ally.maxMorale, ally.morale + 10);
        });
      } else if (spell.type === 'summon') {
        const sDef = M.data.UNITS[spell.summonUnitId];
        if (!sDef || this.units.length >= M.const.MAX_UNITS - 20) return;
        this.shockwaves.push({ x: tx, y: ty, r: 8, maxR: spell.radius, color: glow, life: 0.65, maxLife: 0.65 });
        for (let k = 0; k < spell.count; k++) {
          const a = (k / spell.count) * Math.PI * 2;
          const r = 18 + this.rng() * (spell.radius * 0.65);
          const sx = clamp(tx + Math.cos(a) * r, 40, M.const.WORLD_W - 40);
          const sy = clamp(ty + Math.sin(a) * r, 40, M.const.WORLD_H - 40);
          const skel = this._createUnit(sDef, caster.side, 'summon_' + caster.id, sx, sy, k);
          skel.summoned = true;
          this.units.push(skel);
          this.stats.sides[caster.side].summoned++;
          for (let p = 0; p < 5; p++) this._spawnParticle(sx, sy, (this.rng() - 0.5) * 35, -35 - this.rng() * 25, glow, 3.8, 0.55);
        }
      }
    }

    _updateProjectiles(dt) {
      const units = this.units;
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        const previousX = p.x;
        const previousY = p.y;
        p.t += dt / p.duration;
        if (p.t >= 1) {
          // Impact!
          if (p.splash > 0) {
            this.shockwaves.push({ x: p.tx, y: p.ty, r: 6, maxR: p.splash, color: p.damageType === 'arcane' ? '#c27aff' : '#ff7b24', life: 0.4, maxLife: 0.4 });
            this.decalQueue.push({ type: p.damageType === 'arcane' ? 'scorch_arcane' : 'scorch', x: p.tx, y: p.ty, r: p.splash * 0.72 });
            for (let k = 0; k < 12; k++) {
              const a = this.rng() * Math.PI * 2;
              this._spawnParticle(p.tx, p.ty, Math.cos(a) * (40 + this.rng() * 90), Math.sin(a) * (40 + this.rng() * 90) - 30, p.damageType === 'arcane' ? '#b08aff' : '#ff8c2b', 4 + this.rng() * 3, 0.45);
            }
            this.events.push({ type: 'boom', shake: p.splash > 55 ? 5 : 2 });
            if (p.splash >= 42 || p.type === 'boulder_lava' || p.type === 'firebomb') {
              this._damageStructuresAt(p.tx, p.ty, p.splash + 26, Math.max(22, p.damage * 1.15));
            }
            this.grid.queryRadius(p.tx, p.ty, p.splash, (idx) => {
              const foe = units[idx];
              if (!foe.alive || foe.side === p.side) return;
              const dist = Math.hypot(foe.x - p.tx, foe.y - p.ty);
              if (dist <= p.splash) {
                const falloff = 1.0 - (dist / Math.max(1, p.splash)) * 0.48;
                this._applyAttackDamage(p.attackerRef || { id: p.attackerId, side: p.side, def: p.attackerDef, kills: 0 }, foe, p.damage * falloff, p.damageType, true);
                if (p.damageType === 'fire') this._applyStatusEffect(foe, 'burn', 2.2, 1, p.attackerRef || null);
              }
            });
          } else {
            let hit = false;
            this.grid.queryRadius(p.tx, p.ty, 26, (idx) => {
              if (hit) return;
              const foe = units[idx];
              if (!foe.alive || foe.side === p.side) return;
              const foeHitRadius = foe.hitRadius || foe.def.radius;
              if (Math.hypot(foe.x - p.tx, foe.y - p.ty) <= foeHitRadius + 14) {
                hit = true;
                // Agile dodge vs non-splash projectiles
                if (foe.def.traits && foe.def.traits.indexOf('agile') !== -1 && this.rng() < 0.10) return;
                // Directional shield block against arrows/bolts (frontal arc only!)
                const hitA = Math.atan2(p.sy - foe.y, p.sx - foe.x);
                const isProjFront = Math.abs(angleDiff(hitA, foe.angle)) < 1.22;
                const shieldChance = (isProjFront ? foe.def.shield * 0.75 : 0) + (foe.shieldTimer > 0 ? 0.25 : 0);
                if (this.rng() < shieldChance) {
                  this._spawnParticle(foe.x, foe.y - 8, (this.rng() - 0.5) * 40, -25, '#e8e8e8', 2.0, 0.2);
                  return;
                }
                this._applyAttackDamage(p.attackerRef || { id: p.attackerId, side: p.side, def: p.attackerDef, kills: 0 }, foe, p.damage, p.damageType, true);
                if (p.attackerDef && p.attackerDef.traits) {
                  if (p.attackerDef.traits.indexOf('chill') !== -1) this._applyStatusEffect(foe, 'slow', 2.0, 0.56);
                  if (p.attackerDef.traits.indexOf('poisonHit') !== -1) this._applyStatusEffect(foe, 'poison', 3.0, 1, p.attackerRef || null);
                }
              }
            });
            if (!hit) {
              if (this.terrain && this.terrain.getTerrainAt(p.tx, p.ty) === M.const.TERRAIN.WATER) {
                this.shockwaves.push({ x: p.tx, y: p.ty, r: 2, maxR: 15, color: '#9ee8ff', life: 0.32, maxLife: 0.32 });
                this._spawnParticle(p.tx, p.ty, (this.rng() - 0.5) * 24, -26, '#c8f5ff', 2.2, 0.28, true);
              } else if (p.type.indexOf('arrow') !== -1 && this.rng() < 0.32) {
                this.decalQueue.push({ type: 'arrow', x: p.tx, y: p.ty, angle: Math.atan2(p.ty - p.sy, p.tx - p.sx) });
              }
            }
          }
          this.projectiles.splice(i, 1);
          continue;
        }
        p.x = p.sx + (p.tx - p.sx) * p.t;
        p.y = p.sy + (p.ty - p.sy) * p.t;
        // Barricade line-of-sight occlusion for low flat-trajectory gunfire/bolts (high arcing shots lob cleanly over cover!)
        const isFlatShot = p.type === 'bolt_round' || p.type === 'plasma_bolt' || p.type === 'laser_orb';
        if (isFlatShot && this.barricadeStates && this.barricadeStates.length > 0 && p.t > 0.08 && p.t < 0.96) {
          let blockedWall = null;
          for (let bi = 0; bi < this.barricadeStates.length; bi++) {
            const st = this.barricadeStates[bi];
            if (st.state >= 2) continue;
            if (this._segmentCircleHit(previousX, previousY, p.x, p.y, st.x, st.y, Math.max(14, st.len * 0.30))) {
              blockedWall = st;
              break;
            }
          }
          if (blockedWall) {
            this._damageStructuresAt(p.x, p.y, 18, Math.max(4, p.damage * 0.35));
            this._spawnParticle(p.x, p.y - 8, (this.rng() - 0.5) * 48, -28, '#bfb5a2', 2.8, 0.28, true);
            this.projectiles.splice(i, 1);
            continue;
          }
        }
        if (!p.splash && p.t < 1) {
          const target = this._idMap.get(p.targetId);
          if (target && target.alive && target.side !== p.side) {
            const hitRadius = (target.hitRadius || target.radius || target.def.radius) + 4;
            if (this._segmentCircleHit(previousX, previousY, p.x, p.y, target.x, target.y, hitRadius)) {
              let hit = true;
              if (target.def.traits && target.def.traits.indexOf('agile') !== -1 && this.rng() < 0.10) hit = false;
              if (hit) {
                const hitA = Math.atan2(p.sy - target.y, p.sx - target.x);
                const isProjFront = Math.abs(angleDiff(hitA, target.angle)) < 1.22;
                const shieldChance = (isProjFront ? target.def.shield * 0.75 : 0) + (target.shieldTimer > 0 ? 0.25 : 0);
                if (this.rng() < shieldChance) {
                  this._spawnParticle(target.x, target.y - 8, (this.rng() - 0.5) * 40, -25, '#e8e8e8', 2.0, 0.2);
                  hit = false;
                }
              }
              if (hit) {
                this._applyAttackDamage(p.attackerRef || { id: p.attackerId, side: p.side, def: p.attackerDef, kills: 0 }, target, p.damage, p.damageType, true);
                if (p.attackerDef && p.attackerDef.traits) {
                  if (p.attackerDef.traits.indexOf('chill') !== -1) this._applyStatusEffect(target, 'slow', 2.0, 0.56);
                  if (p.attackerDef.traits.indexOf('poisonHit') !== -1) this._applyStatusEffect(target, 'poison', 3.0, 1, p.attackerRef || null);
                }
              }
              this.projectiles.splice(i, 1);
              continue;
            }
          }
        }
        // Trail ember/arcane/missile smoke particle
        if ((p.type === 'boulder_lava' || p.type === 'firebomb' || p.type === 'orb_arcane' || p.type === 'arc_bolt' || p.type === 'missile' || p.type === 'plasma_bolt') && this.rng() < 0.55) {
          const z = Math.sin(p.t * Math.PI) * p.arcH;
          const tc = p.type === 'missile' ? '#dce4ed' :
                     p.type === 'plasma_bolt' ? '#5ce6ff' :
                     p.type === 'orb_arcane' ? '#b08aff' :
                     p.type === 'arc_bolt' ? '#7ce8ff' : '#ff8c2b';
          this._spawnParticle(p.x, p.y - z, (this.rng() - 0.5) * 14, (this.rng() - 0.5) * 14, tc, p.type === 'missile' ? 3.2 : 2.8, 0.28);
        }
      }
    }

    _updateMeteors(dt) {
      for (let i = this.meteors.length - 1; i >= 0; i--) {
        const m = this.meteors[i];
        m.t += dt / m.delay;
        const cx = m.startX + (m.x - m.startX) * Math.min(1, m.t);
        const cy = m.startY + (m.y - m.startY) * Math.min(1, m.t);
        this._spawnParticle(cx, cy, (this.rng() - 0.5) * 35, -20 + (this.rng() - 0.5) * 20, m.spell.color, 6 + this.rng() * 5, 0.45);
        if (m.t >= 1) {
          const sp = m.spell;
          this.shockwaves.push({ x: m.x, y: m.y, r: 12, maxR: sp.radius * 1.25, color: sp.secondary || sp.color, life: 0.72, maxLife: 0.72, pillar: true });
          this.shockwaves.push({ x: m.x, y: m.y, r: 6, maxR: sp.radius * 0.85, color: sp.color, life: 0.48, maxLife: 0.48 });
          this.decalQueue.push({ type: sp.decal || 'crater', x: m.x, y: m.y, r: sp.radius * 0.85 });
          this.flashColor = sp.color || '#ff9933';
          this.flashAlpha = Math.max(this.flashAlpha, 0.26);
          if (this.smoulders.length < 16) {
            this.smoulders.push({ x: m.x, y: m.y, color: sp.color || '#ff7722', life: 13, maxLife: 13, r: sp.radius * 0.45 });
          }
          for (let k = 0; k < 38; k++) {
            const a = this.rng() * Math.PI * 2;
            const s = 60 + this.rng() * 240;
            this._spawnParticle(m.x, m.y, Math.cos(a) * s, Math.sin(a) * s - 65, k % 2 ? sp.color : (sp.secondary || '#fff'), 5 + this.rng() * 7, 0.65 + this.rng() * 0.45);
          }
          this.events.push({ type: 'meteor', shake: sp.shake || 14 });
          this._damageStructuresAt(m.x, m.y, sp.radius + 34, Math.max(120, sp.damage * 1.8));
          this.grid.queryRadius(m.x, m.y, sp.radius, (idx) => {
            const foe = this.units[idx];
            if (!foe.alive || foe.side === m.caster.side) return;
            const d = Math.hypot(foe.x - m.x, foe.y - m.y);
            if (d <= sp.radius) {
              const falloff = 1 - (d / sp.radius) * 0.4;
              this._applyAttackDamage(m.caster, foe, sp.damage * falloff, sp.damageType, false, { cause: 'spell' });
              if (sp.burnDuration) this._applyStatusEffect(foe, 'burn', sp.burnDuration, 1, m.caster);
              if (!foe.fearless) foe.morale -= 18;
            }
          });
          this.meteors.splice(i, 1);
        }
      }
    }

    _updateZones(dt) {
      for (let i = this.zones.length - 1; i >= 0; i--) {
        const z = this.zones[i];
        z.life -= dt;
        if (z.life <= 0) {
          this.zones.splice(i, 1);
          continue;
        }
        const sp = z.spell;
        // Gravity pull every tick
        if (sp.type === 'gravity') {
          this.grid.queryRadius(z.x, z.y, z.radius * 1.15, (idx) => {
            const foe = this.units[idx];
            if (!foe.alive || foe.side === z.caster.side || this._isLarge(foe)) return;
            const dx = z.x - foe.x;
            const dy = z.y - foe.y;
            const d = Math.hypot(dx, dy) || 1;
            const pull = (sp.pullForce || 80) * dt / Math.max(1, foe.def.mass * 0.65);
            const gx = clamp(foe.x + (dx / d) * pull, 24, M.const.WORLD_W - 24);
            const gy = clamp(foe.y + (dy / d) * pull, 28, M.const.WORLD_H - 28);
            if (foe.flying || !this.terrain || !this.terrain.isBlocked(gx, gy)) {
              foe.x = gx;
              foe.y = gy;
            }
          });
        }
        // Periodic damage tick
        z.tickTimer -= dt;
        if (z.tickTimer <= 0) {
          z.tickTimer = z.tickInterval;
          this.grid.queryRadius(z.x, z.y, z.radius, (idx) => {
            const foe = this.units[idx];
            if (!foe.alive || foe.side === z.caster.side) return;
            if (Math.hypot(foe.x - z.x, foe.y - z.y) <= z.radius) {
              this._applyAttackDamage(z.caster, foe, sp.damage, sp.damageType, false, { cause: 'spell' });
              if (sp.slowDuration) this._applyStatusEffect(foe, 'slow', sp.slowDuration, sp.slowStrength || 0.56);
            }
          });
        }
        // Ambient swirl particle
        if (this.rng() < 0.6) {
          const a = this.rng() * Math.PI * 2;
          const r = this.rng() * z.radius;
          this._spawnParticle(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r, -Math.sin(a) * 45, Math.cos(a) * 45 - 12, sp.color, 3.6, 0.55);
        }
      }
    }

    _applyStatusEffect(target, type, duration, strength, attacker) {
      if (!target || !target.alive || !duration || duration <= 0) return;
      if (type === 'burn') {
        const wasActive = (target.burnTimer || 0) > 0;
        target.burnTimer = Math.max(target.burnTimer || 0, duration);
        target.burnStacks = clamp(wasActive ? (target.burnStacks || 0) + (strength || 1) : (strength || 1), 1, 4);
        if (attacker) target.lastBurnAttacker = attacker;
        if (!wasActive) target.burnTickTimer = 0;
      } else if (type === 'poison') {
        const wasActive = (target.poisonTimer || 0) > 0;
        target.poisonTimer = Math.max(target.poisonTimer || 0, duration);
        target.poisonStacks = clamp(wasActive ? (target.poisonStacks || 0) + (strength || 1) : (strength || 1), 1, 5);
        if (attacker) target.lastPoisonAttacker = attacker;
        if (!wasActive) target.poisonTickTimer = 0;
      } else if (type === 'slow') {
        const wasActive = (target.slowTimer || 0) > 0;
        target.slowTimer = Math.max(target.slowTimer || 0, duration);
        target.slowStrength = wasActive
          ? Math.min(target.slowStrength || 1.0, clamp(strength || 0.56, 0.25, 0.95))
          : clamp(strength || 0.56, 0.25, 0.95);
      } else if (type === 'root') {
        target.rootTimer = Math.max(target.rootTimer || 0, duration);
      } else if (type === 'blind') {
        target.blindTimer = Math.max(target.blindTimer || 0, duration);
      } else if (type === 'shield') {
        target.shieldTimer = Math.max(target.shieldTimer || 0, duration);
      } else if (type === 'armor') {
        target.armorTimer = Math.max(target.armorTimer || 0, duration);
      }
    }

    _applyAttackDamage(attacker, foe, rawDmg, dmgType, isProjectile, opts) {
      if (!foe.alive) return;
      const resist = clamp((foe.def.resists && foe.def.resists[dmgType] !== undefined) ? foe.def.resists[dmgType] : 1.0, 0.15, 1.75);
      const armorVal = (foe.armorVal !== undefined ? foe.armorVal : (foe.def.armor || 0)) + (foe.armorTimer > 0 ? 10 : 0);
      const isAP = attacker && attacker.def && attacker.def.traits && attacker.def.traits.indexOf('armorPierce') !== -1;
      let effArmor = Math.max(0, isAP ? armorVal * 0.42 : armorVal);
      if (opts && opts.flankRear) effArmor *= 0.70;
      const armorTypeScale =
        dmgType === 'pierce' ? 0.72 :
        dmgType === 'slash' ? 0.86 :
        dmgType === 'blunt' ? 1.12 :
        dmgType === 'poison' || dmgType === 'arcane' ? 0.45 :
        dmgType === 'lightning' ? 0.80 :
        1.0;
      const effectiveArmor = effArmor * armorTypeScale;
      const armorMit = 28 / (28 + effectiveArmor);
      // Cover mitigation (forests 18%, rubble 12%, beside barricades/walls 16–20%)
      const coverPct = (isProjectile && !foe.flying)
        ? (foe.coverPct !== undefined ? foe.coverPct : (this.terrain && this.terrain.getCoverAt ? this.terrain.getCoverAt(foe.x, foe.y) : 0))
        : 0;
      const coverMult = coverPct > 0 ? (1 - coverPct / 100) : 1.0;

      // Elevation combat advantage (downhill bonus / uphill penalty)
      let elevMult = 1.0;
      if (attacker && attacker.x !== undefined && foe.x !== undefined) {
        const aElev = attacker.elevation !== undefined ? attacker.elevation : (attacker.flying ? 2 : 0);
        const fElev = foe.elevation !== undefined ? foe.elevation : (foe.flying ? 2 : 0);
        if (aElev > fElev) elevMult = isProjectile ? 1.10 : 1.08;
        else if (aElev < fElev) elevMult = isProjectile ? 0.92 : 0.94;
      }

      // Weather, aerial anti-air & shallow-water elemental multipliers
      const wDmgMult = (this.weatherFx && this.weatherFx.dmg && this.weatherFx.dmg[dmgType]) ? this.weatherFx.dmg[dmgType] : 1.0;
      let wetDmgMult = 1.0;
      if (!foe.flying && foe.terrainType === M.const.TERRAIN.SHALLOW) {
        if (dmgType === 'fire') wetDmgMult = 0.80;
        else if (dmgType === 'lightning') wetDmgMult = 1.18;
      }
      let antiAirMult = 1.0;
      if (foe.flying && isProjectile && attacker && attacker.def) {
        const ad = attacker.def;
        if (ad.range >= 320 || ad.id === 'ax_mgteam' || ad.id === 'cyb_smartgun' || ad.id === 'hel_archer') {
          antiAirMult = 1.20;
        }
      }

      let finalDmg = Math.max(1, rawDmg * resist * armorMit * 0.72 * coverMult * elevMult * wDmgMult * wetDmgMult * antiAirMult);
      const cause = (opts && opts.cause) ? opts.cause : (opts && opts.flankRear ? 'flank' : isProjectile ? 'ranged' : 'melee');
      if (coverPct >= 12 && this.rng() < 0.08) {
        this._spawnFloatText(foe.x, foe.y - 22, 'COVER!', '#7ef0a2', 0.56);
      } else if (elevMult > 1.05 && this.rng() < 0.05) {
        this._spawnFloatText(foe.x, foe.y - 24, 'HIGH!', '#ffe58f', 0.52);
      }

      // Regenerating Energy Shields absorb bullets/arrows well, but overload vs Magic/EMP/Sacred!
      if (foe.energyShield > 0) {
        const shieldMult =
          (dmgType === 'lightning' || dmgType === 'arcane' || dmgType === 'sacred') ? 1.55 :
          (dmgType === 'pierce' || dmgType === 'slash' || dmgType === 'blunt') ? 0.68 : 1.15;
        const absorbed = Math.min(foe.energyShield, finalDmg * shieldMult);
        foe.energyShield -= absorbed;
        foe.shieldDelay = 4.0;
        foe.shieldHitFlash = 0.22;
        if (attacker && attacker.side !== undefined) {
        const ss = this.stats.sides[attacker.side];
        ss.dmgDealt += absorbed;
        const rKey = (attacker.def && attacker.def.role) || 'infantry';
        if (ss.roleDmg) ss.roleDmg[rKey] = (ss.roleDmg[rKey] || 0) + absorbed;
        if (ss.causeDmg) ss.causeDmg[cause] = (ss.causeDmg[cause] || 0) + absorbed;
      }
        if (attacker && attacker.dmgDealt !== undefined) attacker.dmgDealt += absorbed;
        if (foe.energyShield <= 0) {
          this._spawnParticle(foe.x, foe.y - 8, 0, -25, '#5ce6ff', 7, 0.3);
        }
        finalDmg = Math.max(0, finalDmg - absorbed / shieldMult);
        if (finalDmg <= 0.5) return;
      }

      foe.hp -= finalDmg;
      foe.hitFlash = 0.14;
      if (attacker && attacker.x !== undefined) {
        foe.hitAngle = Math.atan2(foe.y - attacker.y, foe.x - attacker.x);
      }
      // Track blood / ichor / battle wear level on live unit!
      foe.bloodLevel = Math.min(1, foe.bloodLevel + (finalDmg / foe.maxHp) * 1.25);

      if (attacker && attacker.side !== undefined) {
        const ss = this.stats.sides[attacker.side];
        ss.dmgDealt += finalDmg;
        const rKey = (attacker.def && attacker.def.role) || 'infantry';
        if (ss.roleDmg) ss.roleDmg[rKey] = (ss.roleDmg[rKey] || 0) + finalDmg;
        if (ss.causeDmg) ss.causeDmg[cause] = (ss.causeDmg[cause] || 0) + finalDmg;
      }
      if (attacker && attacker.dmgDealt !== undefined) {
        attacker.dmgDealt += finalDmg;
      }

      // Vampiric Life Drain (heals attacker on hit — stronger vs living organics!)
      if (attacker && attacker.alive && attacker.hp !== undefined && attacker.def && attacker.def.traits && attacker.def.traits.indexOf('lifeDrain') !== -1) {
        const isFoeConstruct = foe.def.traits && foe.def.traits.indexOf('construct') !== -1;
        const isFoeUndead = foe.def.traits && foe.def.traits.indexOf('undead') !== -1;
        const drainRate = isFoeConstruct ? 0.06 : isFoeUndead ? 0.12 : 0.24;
        const wDrain = (this.weatherFx && this.weatherFx.drainMult) || 1.0;
        const heal = finalDmg * drainRate * wDrain;
        if (heal >= 0.8 && attacker.hp < attacker.maxHp) {
          attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
          if (this.rng() < 0.26) {
            this._spawnParticle(attacker.x + (this.rng() - 0.5) * 10, attacker.y - 6, 0, -28, '#ff3355', 2.4, 0.34);
          }
        }
      }

      if (!foe.fearless) {
        const discMult = (foe.def.traits && foe.def.traits.indexOf('disciplined') !== -1) ? 0.65 : 1.0;
        foe.morale -= (finalDmg / foe.maxHp) * 32 * discMult;
      }

      // Mark `hold` squads as under fire so they smartly advance instead of standing passively getting shot!
      if (isProjectile) {
        const sqHit = this._sqMap.get(foe.squadUid);
        if (sqHit && sqHit.order === 'hold') {
          sqHit.underFireTimer = 5.0;
          if (!sqHit.holdBroken && (foe.hp / foe.maxHp < 0.85 || sqHit.aliveCount <= 10)) {
            sqHit.holdBroken = true;
          }
        }
      }
      const foeIsLarge = this._isLarge(foe);
      if (finalDmg >= 65 || (foe.def.role === 'legendary' || foe.def.role === 'unique' || foeIsLarge) && finalDmg >= 28) {
        if (this.rng() < ((foe.def.role === 'legendary' || foe.def.role === 'unique' || foeIsLarge) ? 0.55 : 0.32)) {
          this._spawnFloatText(foe.x + (this.rng() - 0.5) * 14, foe.y - (foe.radius || foe.def.radius) - 10, String(Math.round(finalDmg)), finalDmg >= 110 ? '#ffcf48' : '#fff0c4', 0.65);
        }
      }
      if (foe.hp <= 0) {
        this._killUnit(foe, attacker, cause);
      } else if (this.rng() < 0.48) {
        const isUndead = foe.def.traits && foe.def.traits.indexOf('undead') !== -1;
        const isConstruct = foe.def.traits && foe.def.traits.indexOf('construct') !== -1;
        const bloodCol = isUndead ? '#cfc6a8' : isConstruct ? '#87e0ff' : (foe.bloodColor || '#b5171f');
        const solid = !isConstruct;
        const sprayA = foe.hitAngle + (this.rng() - 0.5) * 1.1;
        const spd = 35 + this.rng() * 65;
        this._spawnParticle(foe.x, foe.y - 7, Math.cos(sprayA) * spd, Math.sin(sprayA) * spd - 24, bloodCol, isConstruct ? 2.6 : 3.2, 0.40, solid);
      }
    }

    _applyRawDamage(foe, dmg, dmgType, attacker, cause) {
      if (!foe.alive) return;
      const resist = (foe.def.resists && foe.def.resists[dmgType] !== undefined) ? foe.def.resists[dmgType] : 1.0;
      const finalDmg = dmg * resist;
      const cKey = cause || 'dot';
      foe.hp -= finalDmg;
      if (attacker && attacker.side !== undefined) {
        const ss = this.stats.sides[attacker.side];
        ss.dmgDealt += finalDmg;
        const rKey = (attacker.def && attacker.def.role) || 'infantry';
        if (ss.roleDmg) ss.roleDmg[rKey] = (ss.roleDmg[rKey] || 0) + finalDmg;
        if (ss.causeDmg) ss.causeDmg[cKey] = (ss.causeDmg[cKey] || 0) + finalDmg;
        if (attacker.dmgDealt !== undefined) attacker.dmgDealt += finalDmg;
      }
      if (foe.hp <= 0) this._killUnit(foe, attacker || null, cKey);
    }

    _killUnit(foe, killer, cause) {
      if (!foe.alive) return;
      foe.alive = false;
      this.stats.totalKills++;
      this.stats.sides[foe.side].lost++;
      const winSide = this.stats.sides[1 - foe.side];
      winSide.killed++;
      if (winSide.causeKills) {
        const ck = cause || 'melee';
        winSide.causeKills[ck] = (winSide.causeKills[ck] || 0) + 1;
      }

      // Nearby allies feel concentrated losses; disciplined troops and Legendaries resist the shock.
      const shockRadius = this._isLarge(foe) || foe.def.role === 'legendary' || foe.def.role === 'unique' ? 210 : 150;
      let shockCount = 0;
      this.grid.queryRadius(foe.x, foe.y, shockRadius, (idx) => {
        if (shockCount >= 10) return;
        const ally = this.units[idx];
        if (!ally || !ally.alive || ally.side !== foe.side || ally.fearless || ally.routing) return;
        const shock = this._isLarge(foe) || foe.def.role === 'legendary' || foe.def.role === 'unique' ? 7.5 : 3.2;
        const disc = ally.def.traits && ally.def.traits.indexOf('disciplined') !== -1 ? 0.55 : 1.0;
        ally.morale = Math.max(0, ally.morale - shock * disc);
        shockCount++;
      });

      if (killer && killer.kills !== undefined) {
        // Track kills cleanly even for ranged/projectiles via id lookup on main unit list occasionally
        if (killer.def && killer.id) {
          this.stats.byTypeKills[killer.def.id] = (this.stats.byTypeKills[killer.def.id] || 0) + 1;
          if (killer.hp !== undefined) killer.kills++;
        }
      }

      // Drop persistent corpse / acid / bone / rubble decal onto ground canvas!
      const traits = foe.def.traits || [];
      const isUndead = traits.indexOf('undead') !== -1;
      const isConstruct = traits.indexOf('construct') !== -1;
      const corpseKind = isUndead ? 'bones' : isConstruct ? 'rubble' : 'corpse';

      this.decalQueue.push({
        type: corpseKind,
        x: foe.x,
        y: foe.y,
        r: foe.def.radius * 1.15,
        color: M.data.FACTIONS[foe.def.faction].colors.primary,
        bloodCol: foe.bloodColor || '#7d0f15',
        angle: foe.hitAngle !== undefined ? foe.hitAngle : this.rng() * Math.PI * 2
      });

      // Melee killer gets splattered with the victim's blood/ichor!
      if (killer && killer.bloodLevel !== undefined && killer.def && killer.def.range <= 80 && foe.bloodColor) {
        killer.bloodLevel = Math.min(1, killer.bloodLevel + 0.16);
        if (killer.bloodColor !== null || foe.bloodColor) {
          killer.stainColor = foe.bloodColor;
        }
      }

      // Veteran & Hero kill-rank promotions!
      if (killer && killer.alive && killer.hp !== undefined && killer.def) {
        if (killer.kills === 5 && (killer.vetRank || 0) < 1) {
          killer.vetRank = 1;
          killer.maxHp = Math.round(killer.maxHp * 1.18);
          killer.hp = Math.min(killer.maxHp, killer.hp + killer.maxHp * 0.22);
          killer.atkVal = (killer.atkVal || killer.def.attack) * 1.16;
          this.shockwaves.push({ x: killer.x, y: killer.y, r: 6, maxR: 48, color: '#ffe38e', life: 0.48, maxLife: 0.48 });
          this.events.push({ type: 'veteran' });
          this._pushFeed('★ ' + killer.def.name + ' promoted to Veteran (5 kills)!', '#ffe38e', 'vet');
        } else if (killer.kills === 15 && (killer.vetRank || 0) < 2) {
          killer.vetRank = 2;
          killer.maxHp = Math.round(killer.maxHp * 1.14);
          killer.hp = Math.min(killer.maxHp, killer.hp + killer.maxHp * 0.25);
          killer.atkVal = (killer.atkVal || killer.def.attack) * 1.14;
          this.shockwaves.push({ x: killer.x, y: killer.y, r: 8, maxR: 72, color: '#ffcf48', life: 0.62, maxLife: 0.62 });
          this.events.push({ type: 'veteran' });
          this._pushFeed('★★ ' + killer.def.name + ' became a HERO (15 kills)!', '#ffd966', 'hero');
        }
      }

      // Persistent fallen battlefield clutter (broken spears, shields, torn faction pennants!)
      if (!isConstruct && this.rng() < 0.42) {
        const cKind = this.rng() < 0.42 ? 'spear' : this.rng() < 0.78 ? 'shield' : 'banner';
        this.decalQueue.push({
          type: 'clutter',
          kind: cKind,
          x: foe.x + (this.rng() - 0.5) * 12,
          y: foe.y + (this.rng() - 0.5) * 8,
          color: M.data.FACTIONS[foe.def.faction].colors.primary,
          trim: M.data.FACTIONS[foe.def.faction].colors.secondary,
          angle: this.rng() * Math.PI * 2
        });
      }

      // Dramatic directional death spray (blood droplets, acid splashes, bone chips, or construct sparks!)
      const deadIsLarge = this._isLarge(foe);
      const sprayCount = deadIsLarge ? 18 : 7;
      const sprayBase = foe.hitAngle !== undefined ? foe.hitAngle : 0;
      for (let s = 0; s < sprayCount; s++) {
        const a = sprayBase + (this.rng() - 0.5) * (deadIsLarge ? Math.PI * 2 : 1.5);
        const spd = 45 + this.rng() * (deadIsLarge ? 140 : 80);
        const pCol = isUndead ? '#e6dec8' : isConstruct ? (s % 2 ? '#66e8ff' : '#ffaa33') : (foe.bloodColor || '#b5171f');
        this._spawnParticle(
          foe.x, foe.y - 8,
          Math.cos(a) * spd, Math.sin(a) * spd - 32,
          pCol, deadIsLarge ? 4.4 : 3.0,
          0.42 + this.rng() * 0.25,
          !isConstruct
        );
      }

      // Fiery death explosion (Ash Imps!)
      if (traits.indexOf('fireDeath') !== -1) {
        this.shockwaves.push({ x: foe.x, y: foe.y, r: 4, maxR: 38, color: '#ff7024', life: 0.35, maxLife: 0.35 });
        for (let k = 0; k < 8; k++) {
          const a = this.rng() * Math.PI * 2;
          this._spawnParticle(foe.x, foe.y, Math.cos(a) * 60, Math.sin(a) * 60 - 20, '#ff8e24', 3.5, 0.38);
        }
        this.grid.queryRadius(foe.x, foe.y, 40, (idx) => {
          const o = this.units[idx];
          if (o.alive && o.side !== foe.side) this._applyRawDamage(o, 15, 'fire', foe);
        });
      }

      // Nearby ally morale shock & dramatic slow-mo banner when Legendaries fall!
      if (foe.def.role === 'legendary' || foe.def.role === 'unique') {
        this.slowMoTimer = 0.34;
        const fCol = M.data.FACTIONS[foe.def.faction].colors.glow;
        this.legendaryBanner = {
          title: foe.def.name.toUpperCase() + (foe.def.role === 'unique' ? ' · UNIQUE FALLEN!' : ' SLAIN!'),
          sub: killer && killer.def ? ('Felled by ' + killer.def.name) : 'Claimed by the battlefield',
          color: fCol,
          life: 3.0,
          maxLife: 3.0
        };
        this._pushFeed('♛ ' + foe.def.name + ' slain' + (killer && killer.def ? ' by ' + killer.def.name : '') + '!', fCol, 'legendary');
        this.events.push({ type: 'titan_fall', shake: 14 });
        this.flashColor = fCol;
        this.flashAlpha = Math.max(this.flashAlpha, 0.30);
        if (this.smoulders.length < 16) {
          this.smoulders.push({ x: foe.x, y: foe.y, color: fCol, life: 15, maxLife: 15, r: 28 });
        }
        this.shockwaves.push({ x: foe.x, y: foe.y, r: 10, maxR: 150, color: fCol, life: 0.9, maxLife: 0.9, pillar: true });
      }
      if (!foe.fearless && this.rng() < 0.45) {
        const shock = foe.def.role === 'legendary' || foe.def.role === 'unique' ? 28 : 2.5;
        this.grid.queryRadius(foe.x, foe.y, (foe.def.role === 'legendary' || foe.def.role === 'unique') ? 260 : 65, (idx) => {
          const a = this.units[idx];
          if (a.alive && a.side === foe.side && !a.fearless) {
            const discMult = (a.def.traits && a.def.traits.indexOf('disciplined') !== -1) ? 0.65 : 1.0;
            a.morale -= shock * discMult;
          }
        });
      }
    }

    _isLarge(u) {
      if (!u || !u.def) return false;
      const t = u.def.traits;
      const et = u.extraTraits;
      return Boolean((t && t.indexOf('large') !== -1) || (et && et.indexOf('large') !== -1));
    }

    _isUnique(u) {
      return Boolean(u && u.def && (u.def.unique || u.def.role === 'unique' || (u.def.traits && u.def.traits.indexOf('unique') !== -1)));
    }

    _setTransformed(u, on, tf) {
      if (u.transformed === on) return;
      u.transformed = on;
      u.transformFlash = 0.38;
      u.transformCooldown = tf.mode === 'bat_swoop' ? 1.15 : 999;
      u.attackPoseTimer = 0.28;
      if (on) {
        u.flying = tf.flying !== undefined ? tf.flying : u.baseFlying;
        u.spdVal = u.baseSpdVal * (tf.speedMult || 1.0);
        u.atkVal = u.baseAtkVal * (tf.atkMult || 1.0);
        if (tf.massMult) u.weight = u.baseWeight * tf.massMult;
        if (tf.radiusAdd) u.radius = u.baseRadius + tf.radiusAdd;
        const transformedIsLarge =
          (u.extraTraits && u.extraTraits.indexOf('large') !== -1) ||
          (u.def.traits && u.def.traits.indexOf('large') !== -1) ||
          u.def.role === 'legendary' ||
          u.def.role === 'unique';
        u.hitRadius = u.radius * (transformedIsLarge ? 1.12 : u.def.role === 'chariot' ? 1.08 : 1.0);
        if (tf.rangeAdd) u.rangeVal = u.baseRange + tf.rangeAdd;
        if (tf.armorAdd) u.armorVal = Math.max(0, (u.baseArmorVal !== undefined ? u.baseArmorVal : (u.def.armor || 0)) + tf.armorAdd);
        if (tf.addTraits) u.extraTraits = tf.addTraits.slice();
        if (tf.healPct) u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * tf.healPct));
        if (tf.mode === 'low_hp') {
          const tfCol = tf.color || '#ff2b55';
          const tfIcon = tf.icon || '☾';
          this.shockwaves.push({ x: u.x, y: u.y, r: 8, maxR: 104, color: tfCol, life: 0.70, maxLife: 0.70, pillar: true });
          this.shockwaves.push({ x: u.x, y: u.y, r: 4, maxR: 58, color: '#fff6c7', life: 0.42, maxLife: 0.42 });
          this.flashColor = tfCol;
          this.flashAlpha = Math.max(this.flashAlpha, 0.22);
          this.events.push({ type: tf.color === '#4ff5b4' ? 'gong' : 'roar' });
          this.events.push({ type: 'transform', x: u.x, y: u.y });
          this._pushFeed(tfIcon + ' ' + u.def.name + ' unleashed ' + (tf.label || 'Dread Form') + '!', tfCol, 'legendary');
          this._spawnFloatText(u.x, u.y - (u.radius || u.def.radius) - 14, tf.callout || 'AWAKEN!', tfCol, 1.05);
        } else {
          this.shockwaves.push({ x: u.x, y: u.y, r: 4, maxR: 38, color: tf.color || '#b83254', life: 0.36, maxLife: 0.36 });
          if (this.rng() < 0.45) this._spawnFloatText(u.x, u.y - 22, tf.callout || 'BATS!', tf.color || '#ff6b8a', 0.65);
        }
      } else {
        u.flying = u.baseFlying;
        u.spdVal = u.baseSpdVal;
        u.atkVal = u.baseAtkVal;
        u.weight = u.baseWeight;
        u.radius = u.baseRadius;
        u.hitRadius = u.baseHitRadius;
        u.rangeVal = u.baseRange;
        u.armorVal = u.baseArmorVal !== undefined ? u.baseArmorVal : (u.def.armor || 0);
        u.extraTraits = [];
        this.shockwaves.push({ x: u.x, y: u.y, r: 4, maxR: 30, color: '#7a1936', life: 0.28, maxLife: 0.28 });
      }
      // Swirling transformation particle burst tinted by actual form palette!
      const tfBase = tf.color || '#ff335c';
      const tfAccent = tf.color === '#4ff5b4' ? '#f0be4a'
        : (tf.color === '#ffe64f' || tf.color === '#ff942e') ? '#ffffff'
        : '#b84cf5';
      const tfSmoke = tf.color === '#4ff5b4' ? '#124a34'
        : tf.color === '#ffe64f' ? '#ffae24'
        : tf.color === '#ff942e' ? '#5c2c12'
        : '#361428';
      const pCount = tf.mode === 'low_hp' ? 30 : 12;
      for (let k = 0; k < pCount; k++) {
        const a = (k / pCount) * Math.PI * 2 + this.rng() * 0.4;
        const spd = 40 + this.rng() * (tf.mode === 'low_hp' ? 130 : 62);
        this._spawnParticle(
          u.x, u.y - 10,
          Math.cos(a) * spd, Math.sin(a) * spd - 24,
          k % 3 === 0 ? tfBase : (k % 3 === 1 ? tfSmoke : tfAccent),
          tf.mode === 'low_hp' ? 4.8 : 3.2,
          0.48 + this.rng() * 0.30,
          k % 3 === 1
        );
      }
    }

    _spawnParticle(x, y, vx, vy, color, size, life, solid) {
      if (this.particles.length > 1400) return;
      this.particles.push({ x, y, vx, vy, color, size, life, maxLife: life, solid: !!solid });
    }

    _initInteractiveTerrain() {
      const t = this.terrain;
      const C = M.const;
      this.barricadeStates = [];
      this.bridgeStates = [];
      this.shrines = [];
      if (!t) return;

      for (const b of t.barricades || []) {
        this.barricadeStates.push({ id: b.id, x: b.x, y: b.y, len: b.len, ang: b.ang, hp: 240, maxHp: 240, state: 0 });
      }
      for (const br of t.bridges || []) {
        this.bridgeStates.push({ id: br.id, x: br.x, y: br.y, halfW: br.halfW, halfH: br.halfH, startX: br.startX, endX: br.endX, hp: 460, maxHp: 460, state: 0 });
      }

      const hasRiver = t.riverPts && t.riverPts.length > 0;
      const isNearWaterOrBridge = (px, py) => {
        if (t.isBlocked && t.isBlocked(px, py)) return true;
        for (const br of t.bridges || []) {
          if (Math.hypot(px - br.x, py - br.y) < br.halfW + 125) return true;
        }
        if (hasRiver && t.getRiverXAt) {
          const rx = t.getRiverXAt(py);
          if (rx !== null && Math.abs(px - rx) < 165) return true;
        }
        return false;
      };
      const spots = [
        { id: 'shrine_n', type: 'healing_well', x: C.WORLD_W * 0.5, y: C.WORLD_H * (hasRiver ? 0.14 : 0.24), radius: 88, color: '#6effb0', label: 'Healing Well' },
        { id: 'shrine_s', type: 'mana_nexus', x: C.WORLD_W * 0.5, y: C.WORLD_H * (hasRiver ? 0.86 : 0.76), radius: 88, color: '#68e2ff', label: 'Mana Nexus' }
      ];
      for (const s of spots) {
        let sx = s.x, sy = s.y;
        if (isNearWaterOrBridge(sx, sy)) {
          const rx = (hasRiver && t.getRiverXAt) ? t.getRiverXAt(sy) : C.WORLD_W * 0.5;
          const base = rx !== null ? rx : C.WORLD_W * 0.5;
          // Place Healing Well slightly West, Mana Nexus slightly East on clear dry ground when river splits center!
          const sideOff = s.id === 'shrine_n' ? -220 : 220;
          let found = false;
          for (const dx of [sideOff, -sideOff, sideOff * 1.35, -sideOff * 1.35]) {
            const cx = clamp(base + dx, 180, C.WORLD_W - 180);
            if (!isNearWaterOrBridge(cx, sy)) { sx = cx; found = true; break; }
          }
          if (!found) continue;
        }
        this.shrines.push({ id: s.id, type: s.type, x: sx, y: sy, radius: s.radius, color: s.color, label: s.label, owner: -1, timer: 2.2, pulse: 0 });
      }
    }

    _damageStructuresAt(x, y, radius, dmg) {
      const t = this.terrain;
      if (!t || dmg <= 0) return;
      const C = M.const;
      const tCell = t.tCell || 24;
      const tCols = t.tCols, tRows = t.tRows;

      for (let i = 0; i < this.barricadeStates.length; i++) {
        const st = this.barricadeStates[i];
        if (st.state >= 2) continue;
        if (Math.hypot(st.x - x, st.y - y) > radius + st.len * 0.45) continue;
        st.hp = Math.max(0, st.hp - dmg);
        if (st.hp <= 0) {
          st.state = 2;
          const bCos = Math.cos(-(st.ang + Math.PI * 0.5));
          const bSin = Math.sin(-(st.ang + Math.PI * 0.5));
          const gcx = Math.max(0, Math.min(tCols - 1, (st.x / tCell) | 0));
          const gcy = Math.max(0, Math.min(tRows - 1, (st.y / tCell) | 0));
          for (let gy = Math.max(0, gcy - 3); gy <= Math.min(tRows - 1, gcy + 3); gy++) {
            for (let gx = Math.max(0, gcx - 3); gx <= Math.min(tCols - 1, gcx + 3); gx++) {
              const wx = gx * tCell + tCell * 0.5, wy = gy * tCell + tCell * 0.5;
              const dx = wx - st.x, dy = wy - st.y;
              const lx = dx * bCos - dy * bSin, ly = dx * bSin + dy * bCos;
              const gi = gy * tCols + gx;
              if (Math.abs(lx) < st.len * 0.52 && Math.abs(ly) < 16 && t.terrainGrid[gi] === C.TERRAIN.BLOCKED) {
                t.terrainGrid[gi] = C.TERRAIN.RUBBLE;
                t.coverGrid[gi] = Math.max(t.coverGrid[gi], 12);
              }
            }
          }
          this.decalQueue.push({ type: 'rubble', x: st.x, y: st.y, r: st.len * 0.55 });
          this._navDirty = true;
          this._spawnFloatText(st.x, st.y - 26, 'BREACHED!', '#ffb366', 1.0);
          for (let k = 0; k < 14; k++) {
            const a = this.rng() * Math.PI * 2;
            this._spawnParticle(st.x, st.y, Math.cos(a) * 90, Math.sin(a) * 90 - 40, '#9c9282', 4.5, 0.55, true);
          }
        } else if (st.state === 0 && st.hp <= st.maxHp * 0.55) {
          st.state = 1;
          this._spawnParticle(st.x, st.y, 0, -35, '#888078', 5, 0.5);
        }
      }

      if (this.bridgeStates.length > 0 && t.biome && t.biome.riverType !== 'ice') {
        const intactCount = this.bridgeStates.filter(b => b.state < 2).length;
        const hasShallow = (t.fords || []).some(f => f.shallow);
        for (let i = 0; i < this.bridgeStates.length; i++) {
          const st = this.bridgeStates[i];
          if (st.state >= 2) continue;
          if (Math.hypot(st.x - x, st.y - y) > radius + st.halfW * 0.7) continue;
          st.hp = Math.max(0, st.hp - dmg * 0.85);
          if (st.hp <= 0 && (intactCount >= 2 || hasShallow)) {
            st.state = 2;
            const hazType = t.biome.riverType === 'lava' ? C.TERRAIN.LAVA : C.TERRAIN.WATER;
            const gy0 = Math.max(0, Math.floor((st.y - st.halfH) / tCell));
            const gy1 = Math.min(tRows - 1, Math.ceil((st.y + st.halfH) / tCell));
            const gx0 = Math.max(0, Math.floor((st.x - st.halfW * 0.75) / tCell));
            const gx1 = Math.min(tCols - 1, Math.ceil((st.x + st.halfW * 0.75) / tCell));
            for (let gy = gy0; gy <= gy1; gy++) {
              for (let gx = gx0; gx <= gx1; gx++) {
                const gi = gy * tCols + gx;
                if (t.terrainGrid[gi] === C.TERRAIN.ROAD) t.terrainGrid[gi] = hazType;
              }
            }
            if (t.bridges) {
              const bi = t.bridges.findIndex(b => b.id === st.id);
              if (bi >= 0) t.bridges.splice(bi, 1);
            }
            if (t.fords) {
              const fi = t.fords.findIndex(f => !f.shallow && Math.abs(f.y - st.y) < 16);
              if (fi >= 0) t.fords.splice(fi, 1);
            }
            for (let ui = 0; ui < this.units.length; ui++) {
              const u = this.units[ui];
              if (!u.alive || u.flying) continue;
              if (Math.abs(u.y - st.y) <= st.halfH + 8 && Math.abs(u.x - st.x) <= st.halfW * 0.85) {
                const bankX = u.x < st.x ? st.startX - 34 : st.endX + 34;
                const safe = this._findOpenPos(bankX, u.y, 160);
                u.x = safe.x; u.y = safe.y;
              }
            }
            this._spawnFloatText(st.x, st.y - 34, 'SPAN RUINED!', '#ff8040', 1.25);
            this.events.push({ type: 'boom', shake: 12 });
            this.events.push({ type: 'bridge_collapse', x: st.x, y: st.y });
            this._navDirty = true;
            this.shockwaves.push({ x: st.x, y: st.y, r: 10, maxR: st.halfW * 1.4, color: '#a89a84', life: 0.7, maxLife: 0.7 });
            for (let k = 0; k < 20; k++) {
              const a = this.rng() * Math.PI * 2;
              this._spawnParticle(st.x, st.y, Math.cos(a) * 140, Math.sin(a) * 110 - 50, k % 2 ? '#8d8470' : '#ff9944', 5.5, 0.65, true);
            }
          } else if (st.state === 0 && st.hp <= st.maxHp * 0.55) {
            st.state = 1;
            this._spawnFloatText(st.x, st.y - 28, 'CRACKED!', '#ffd27a', 0.9);
          }
        }
      }
    }

    _updateShrines(dt) {
      if (!this.shrines || this.shrines.length === 0) return;
      for (let i = 0; i < this.shrines.length; i++) {
        const s = this.shrines[i];
        s.pulse = Math.max(0, s.pulse - dt * 1.8);
        let c0 = 0, c1 = 0;
        const nearby = [];
        this.grid.queryRadius(s.x, s.y, s.radius, (idx) => {
          const u = this.units[idx];
          if (!u || !u.alive) return;
          if (u.side === 0) c0++; else c1++;
          nearby.push(u);
        });
        if (c0 > c1 + 1) s.owner = 0;
        else if (c1 > c0 + 1) s.owner = 1;
        else if (c0 === 0 && c1 === 0) s.owner = -1;

        s.timer -= dt;
        if (s.timer <= 0 && s.owner >= 0) {
          s.timer = 2.6;
          s.pulse = 1.0;
          let triggered = false;
          for (let k = 0; k < nearby.length; k++) {
            const u = nearby[k];
            if (u.side !== s.owner) continue;
            if (s.type === 'healing_well' && u.hp < u.maxHp) {
              u.hp = Math.min(u.maxHp, u.hp + 12);
              triggered = true;
            } else if (s.type === 'mana_nexus' && u.def.mana > 0 && u.mana < u.maxMana) {
              u.mana = Math.min(u.maxMana, u.mana + 14);
              triggered = true;
            }
          }
          if (triggered) {
            this.shockwaves.push({ x: s.x, y: s.y, r: 8, maxR: s.radius, color: s.color, life: 0.55, maxLife: 0.55 });
          }
        }
      }
    }

    _recordReplayFrame() {
      if (this.replayFrames.length >= 180) return;
      const snap = [];
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        snap.push([
          u.id,
          Math.round(u.x),
          Math.round(u.y),
          Math.round(Math.max(0, u.hp)),
          u.alive ? 1 : 0,
          u.facing >= 0 ? 1 : -1,
          u.transformed ? 1 : 0,
          u.routing ? 1 : 0
        ]);
      }
      this.replayFrames.push({
        time: Math.floor(this.time),
        alive0: this.stats.sides[0].alive,
        alive1: this.stats.sides[1].alive,
        units: snap
      });
    }

    applyReplayFrame(frameIdx) {
      if (!this.replayFrames || !this.replayFrames.length) return null;
      const idx = clamp(frameIdx | 0, 0, this.replayFrames.length - 1);
      const fr = this.replayFrames[idx];
      const byId = new Map();
      for (let i = 0; i < this.units.length; i++) byId.set(this.units[i].id, this.units[i]);
      let deadCount = 0;
      for (let k = 0; k < fr.units.length; k++) {
        const row = fr.units[k];
        const u = byId.get(row[0]);
        if (!u) continue;
        u.x = row[1];
        u.y = row[2];
        u.hp = row[3];
        u.alive = row[4] === 1;
        if (!u.alive) deadCount++;
        u.facing = row[5];
        u.angle = u.facing >= 0 ? 0 : Math.PI;
        u.transformed = row[6] === 1;
        u.routing = row[7] === 1;
        u.vx = 0;
        u.vy = 0;
        if (u.alive) u.hitFlash = 0;
      }
      this.time = fr.time;
      this.stats.totalKills = deadCount;
      this._recomputeStats();
      return fr;
    }

    _spawnFloatText(x, y, text, color, life) {
      if (this.floatingTexts.length >= 42) return;
      const isCallout = text === 'COVER!' || text === 'HIGH!' || text === 'BLOCK!' || text === 'CHARGE!' || text === 'FLANK!' || text === 'REAR!';
      if (isCallout && this._calloutCooldowns) {
        const bx = Math.floor(x / 140);
        const by = Math.floor(y / 140);
        const key = text + '|' + bx + '|' + by;
        const last = this._calloutCooldowns.get(key) || -10;
        if (this.time - last < 0.55) return;
        this._calloutCooldowns.set(key, this.time);
        let sameCount = 0;
        for (let i = 0; i < this.floatingTexts.length; i++) {
          if (this.floatingTexts[i].text === text) sameCount++;
        }
        if (sameCount >= 3) return;
      }
      this.floatingTexts.push({ x, y, vy: -34, text, color: color || '#ffe38e', life: life || 0.72, maxLife: life || 0.72 });
    }

    _updateVisuals(dt) {
      if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 0.95);
      if (this.cinematicBanner) {
        this.cinematicBanner.life -= dt;
        if (this.cinematicBanner.life <= 0) this.cinematicBanner = null;
      }
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.life -= dt;
        if (ft.life <= 0) { this.floatingTexts.splice(i, 1); continue; }
        ft.y += ft.vy * dt;
        ft.vy *= 0.94;
      }
      for (let i = this.smoulders.length - 1; i >= 0; i--) {
        const sm = this.smoulders[i];
        sm.life -= dt;
        if (sm.life <= 0) { this.smoulders.splice(i, 1); continue; }
        if (this.rng() < 0.25) {
          this._spawnParticle(
            sm.x + (this.rng() - 0.5) * sm.r * 1.4,
            sm.y + (this.rng() - 0.5) * sm.r * 0.8,
            (this.rng() - 0.5) * 14 + 8,
            -24 - this.rng() * 20,
            this.rng() < 0.28 ? sm.color : '#292529',
            this.rng() < 0.28 ? 2.6 : 5.2,
            0.95 + this.rng() * 0.5,
            true
          );
        }
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) { this.particles.splice(i, 1); continue; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
      }
      for (let i = this.beams.length - 1; i >= 0; i--) {
        this.beams[i].life -= dt;
        if (this.beams[i].life <= 0) this.beams.splice(i, 1);
      }
      for (let i = this.chains.length - 1; i >= 0; i--) {
        this.chains[i].life -= dt;
        if (this.chains[i].life <= 0) this.chains.splice(i, 1);
      }
      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const s = this.shockwaves[i];
        s.life -= dt;
        if (s.life <= 0) { this.shockwaves.splice(i, 1); continue; }
        const prog = 1 - s.life / s.maxLife;
        s.r = s.maxR * (1 - (1 - prog) * (1 - prog));
      }
      for (let i = this.slashes.length - 1; i >= 0; i--) {
        this.slashes[i].life -= dt;
        if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
      }
      for (let i = this.killFeed.length - 1; i >= 0; i--) {
        this.killFeed[i].life -= dt;
        if (this.killFeed[i].life <= 0) this.killFeed.splice(i, 1);
      }
      if (this.legendaryBanner) {
        this.legendaryBanner.life -= dt;
        if (this.legendaryBanner.life <= 0) this.legendaryBanner = null;
      }
    }

    _recomputeStats() {
      const s0 = this.stats.sides[0];
      const s1 = this.stats.sides[1];
      s0.alive = 0; s0.alivePower = 0;
      s1.alive = 0; s1.alivePower = 0;
      if (this.time < 0.05) {
        s0.startCount = 0; s0.startPower = 0;
        s1.startCount = 0; s1.startPower = 0;
      }
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        const s = this.stats.sides[u.side];
        if (this.time < 0.05) {
          s.startCount++;
          s.startPower += u.def.cost;
        }
        if (u.alive) {
          s.alive++;
          s.alivePower += u.def.cost * (0.35 + 0.65 * (u.hp / u.maxHp));
        }
      }
    }

    getTopUnits(limit) {
      return this.units
        .filter(u => u.kills > 0 || u.dmgDealt > 100)
        .sort((a, b) => (b.kills * 100 + b.dmgDealt * 0.25) - (a.kills * 100 + a.dmgDealt * 0.25))
        .slice(0, limit || 6);
    }

    pickUnitAt(wx, wy, maxWorldRadius) {
      let best = null;
      const rLimit = maxWorldRadius || 32;
      let bestD = rLimit * rLimit;
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.alive) continue;
        const uR = u.hitRadius || u.radius || u.def.radius;
        const r = Math.max(rLimit * 0.72, uR + 14);
        const cy = u.y - Math.max(8, uR * 0.95) - (u.flying ? 14 : 0);
        const ds = distSq(wx, wy, u.x, cy);
        if (ds <= r * r && ds < bestD) {
          bestD = ds;
          best = u;
        }
      }
      return best;
    }

    pickSquadAt(wx, wy) {
      let best = null;
      let bestD = 88 * 88;
      for (let i = 0; i < this.squads.length; i++) {
        const sq = this.squads[i];
        const ds = distSq(wx, wy, sq.anchorX, sq.anchorY);
        if (ds < bestD) {
          bestD = ds;
          best = sq;
        }
      }
      return best;
    }
  }

  M.BattleSimulation = BattleSimulation;
})(window.StratRealm = window.StratRealm || {});
