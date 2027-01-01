/* ============================================================
   StratRealm — Application Loop & Input Wiring
   ============================================================ */
(function (M) {
  'use strict';

  class GameApp {
    constructor() {
      this.canvas = document.getElementById('battle-canvas');
      this.hudCanvas = document.getElementById('battle-hud-canvas');
      this.cam = new M.Camera();
      this.is3D = false;
      this.renderer = this._createRenderer();
      this.sim = new M.BattleSimulation();
      this.sound = new M.SoundEngine();

      this.mode = 'title'; // 'title' | 'setup' | 'battle' | 'victory' | 'gauntlet_setup' | 'gauntlet_reward' | 'gauntlet_encounter' | 'duel_setup'
      this.gameMode = 'custom'; // 'custom' | 'gauntlet' | 'duel' | 'tournament'
      this.gauntlet = new M.gauntlet.GauntletRun();
      this.tournament = M.tournament ? new M.tournament.TournamentCup() : null;
      this.duelConfig = {
        leftUnitId: 'jed_grandmaster',
        rightUnitId: 'drg_elder',
        leftCount: 1,
        rightCount: 1,
        biomeId: 'astral'
      };
      this.paused = false;
      this.speed = 1;
      this.showTerrainOverlay = false;
      this.replayActive = false;
      this.replayPlaying = false;
      this.replaySpeed = 1;
      this.replayIdx = 0;
      this._replayAccum = 0;
      this.replayBookmarks = [];
      this._firstBloodMarked = false;
      this._hitstopTimer = 0;
      this._lastHitstopMs = 0;
      this._tfHitstopCount = 0;
      this._lowFpsTimer = 0;
      this._lowFpsShown = false;
      this.selectedUnitId = -1;
      this.selectedSquadUid = null;
      this.draggingSquadUid = null;
      this.panning = false;
      this.minimapDragging = false;
      this.lastPointer = { x: 0, y: 0 };
      this.dragDist = 0;
      this._pinchDist = 0;
      this._pinchMid = null;
      this._touchActive = false;
      this.keys = {};

      this.config = {
        biomeId: 'caldera',
        lighting: '',
        scale: 'standard',
        leftFaction: 'marines',
        rightFaction: 'dragons',
        squads: [],
        seed: 2026
      };

      this.prefs = this._loadPrefs();
      this._applyPrefs();

      // Eagerly warm all 2D canvases only in 2D safe mode; 3D preloads PNGs asynchronously for unit cards & packs per-battle atlases!
      if (!this.is3D) {
        M.sprites.warmAllSprites();
      } else {
        M.sprites.getShadowSprite();
        if (M.sprites.preloadExternalManifest) M.sprites.preloadExternalManifest();
      }

      this.ui = new M.UIController(this);
      this._bindInput();
      if (!this._bootFromUrlParams()) {
        this._loadAttractBattle();
      }

      this._lastTime = performance.now();
      this._accumulator = 0;
      this._fpsSmooth = 60;
      this._hudTimer = 0;
      requestAnimationFrame((t) => this._loop(t));
    }

    _createRenderer() {
      const params = new URLSearchParams(window.location.search || '');
      const force2D = params.get('renderer') === '2d' || window.location.protocol === 'file:';
      if (!force2D && typeof M.BattleRenderer3D === 'function') {
        try {
          const r3 = new M.BattleRenderer3D(this.canvas, this.hudCanvas, {
            onContextLost: () => this._fallbackTo2D()
          });
          this.is3D = true;
          this.cam.groundProjector = (sx, sy, vw, vh) => r3.screenToWorld(sx, sy, vw, vh);
          return r3;
        } catch (err) {
          console.warn('[StratRealm] WebGL2 3D renderer unavailable — falling back to 2D Canvas:', err);
        }
      }
      this.is3D = false;
      this.cam.groundProjector = null;
      const fb = document.getElementById('renderer-fallback-banner');
      if (fb && params.get('renderer') !== '2d') fb.classList.remove('hidden');
      return new M.BattleRenderer(this.canvas);
    }

    _loadPrefs() {
      try {
        const raw = localStorage.getItem('stratrealm_prefs_v1');
        return raw ? Object.assign({ perfMode: false, reducedMotion: false, largeHud: false, cbGrid: false }, JSON.parse(raw)) : { perfMode: false, reducedMotion: false, largeHud: false, cbGrid: false };
      } catch (_) {
        return { perfMode: false, reducedMotion: false, largeHud: false, cbGrid: false };
      }
    }

    _savePrefs() {
      try { localStorage.setItem('stratrealm_prefs_v1', JSON.stringify(this.prefs)); } catch (_) {}
    }

    _applyPrefs() {
      this.cam.reducedMotion = !!this.prefs.reducedMotion;
      if (this.renderer && typeof this.renderer.setPerformanceMode === 'function') {
        this.renderer.setPerformanceMode(!!this.prefs.perfMode);
      }
      document.body.classList.toggle('large-hud', !!this.prefs.largeHud);
    }

    togglePref(key) {
      if (!this.prefs) return;
      this.prefs[key] = !this.prefs[key];
      this._savePrefs();
      this._applyPrefs();
      if (this.ui && this.ui.syncPrefButtons) this.ui.syncPrefButtons();
    }

    toggleRendererMode() {
      const url = new URL(window.location.href);
      if (this.is3D) url.searchParams.set('renderer', '2d');
      else url.searchParams.delete('renderer');
      window.location.href = url.toString();
    }

    _bootFromUrlParams() {
      const hash = window.location.hash || '';
      if (hash.startsWith('#sc=')) {
        try {
          this.importScenarioCode(decodeURIComponent(hash.slice(4)));
          return true;
        } catch (err) {
          console.warn('[StratRealm] Invalid #sc= scenario code:', err);
        }
      }
      const params = new URLSearchParams(window.location.search || '');
      const l = params.get('l'), r = params.get('r'), biome = params.get('biome'), seed = parseInt(params.get('seed') || '', 10);
      if (!l || !r || !M.data.FACTIONS[l] || !M.data.FACTIONS[r]) return false;
      this.config.leftFaction = l;
      this.config.rightFaction = r;
      this.config.biomeId = M.data.BIOMES[biome] ? biome : 'steppe';
      const sc = params.get('scale');
      this.config.scale = M.const.BATTLE_SCALES[sc] ? sc : 'standard';
      const lt = params.get('light');
      this.config.lighting = (lt === 'night' || lt === 'blood_moon' || lt === 'eclipse') ? lt : '';
      this.config.seed = Number.isFinite(seed) && seed > 0 ? seed : 2026;
      const sqParam = params.get('sq');
      let parsedSquads = null;
      if (sqParam) {
        const C = M.const;
        const U = M.data.UNITS;
        const arr = [];
        const tokens = sqParam.split(',').slice(0, 24);
        const sideTotals = [0, 0];
        for (let i = 0; i < tokens.length; i++) {
          const p0 = tokens[i].split('.')[0];
          sideTotals[p0 === '1' ? 1 : 0]++;
        }
        const bySide = [0, 0];
        for (let i = 0; i < tokens.length; i++) {
          const parts = tokens[i].split('.');
          if (parts.length < 3) continue;
          const side = parts[0] === '1' ? 1 : 0;
          const unitId = parts[1];
          const count = Math.max(1, Math.min(240, parseInt(parts[2], 10) || 1));
          const def = U[unitId];
          if (!def) continue;
          const form = C.FORMATIONS[parts[3]] ? parts[3] : (def.role === 'cavalry' || def.role === 'flying' ? 'wedge' : def.role === 'ranged' ? 'loose' : 'line');
          const ord = C.ORDERS[parts[4]] ? parts[4] : (def.role === 'mage' ? 'cast' : def.role === 'ranged' ? 'skirmish' : 'advance');
          const idx = bySide[side]++;
          const denom = Math.min(5, Math.max(1, sideTotals[side]));
          const fx = def.role === 'mage' || def.role === 'ranged' ? 0.36 : 0.72;
          const fy = ((idx % 5) + 0.5) / denom;
          const xLeft = C.DEPLOY_MARGIN_X + fx * C.DEPLOY_ZONE_W;
          const y = C.DEPLOY_MARGIN_Y + 80 + Math.min(0.95, Math.max(0.05, fy)) * (C.WORLD_H - C.DEPLOY_MARGIN_Y * 2 - 160);
          arr.push({
            uid: side + '_url_' + i,
            side,
            factionId: def.faction,
            unitId,
            count: (def.unique || def.role === 'unique') ? 1 : count,
            x: side === 0 ? xLeft : C.WORLD_W - xLeft,
            y,
            formation: form,
            order: ord
          });
        }
        if (arr.some(s => s.side === 0) && arr.some(s => s.side === 1)) parsedSquads = arr;
      }
      this.config.squads = parsedSquads || [
        ...M.data.buildDefaultArmy(l, 0, this.config.scale),
        ...M.data.buildDefaultArmy(r, 1, this.config.scale)
      ];
      this.startConfiguredBattle();
      return true;
    }

    getShareUrl() {
      const url = new URL(window.location.href);
      url.searchParams.set('seed', String(this.config.seed || 2026));
      url.searchParams.set('biome', this.config.biomeId || 'steppe');
      url.searchParams.set('l', this.config.leftFaction || 'hoplites');
      url.searchParams.set('r', this.config.rightFaction || 'dragons');
      url.searchParams.set('scale', this.config.scale || 'standard');
      if (this.config.lighting) url.searchParams.set('light', this.config.lighting);
      else url.searchParams.delete('light');
      if (this.config.squads && this.config.squads.length > 0 && this.config.squads.length <= 24) {
        const encoded = this.config.squads
          .map(s => (s.side ? 1 : 0) + '.' + s.unitId + '.' + (s.count | 0) + '.' + (s.formation || 'line') + '.' + (s.order || 'advance'))
          .join(',');
        url.searchParams.set('sq', encoded);
      } else {
        url.searchParams.delete('sq');
      }
      return url.toString();
    }

    stepOneFrame() {
      if (this.mode !== 'battle') return;
      this.paused = true;
      this.sim.step(M.const.SIM_DT);
      this._processSimEvents();
      this.ui.syncControls();
      this.ui.updateBattleHUD(this._fpsSmooth);
    }

    _fallbackTo2D() {
      if (!this.is3D) return;
      try { if (this.renderer && this.renderer.dispose) this.renderer.dispose(); } catch (_) {}
      if (this.hudCanvas) {
        const hctx = this.hudCanvas.getContext('2d');
        if (hctx) hctx.clearRect(0, 0, this.hudCanvas.width, this.hudCanvas.height);
      }
      this.is3D = false;
      this.cam.groundProjector = null;
      M.sprites.warmAllSprites();
      this.renderer = new M.BattleRenderer(this.canvas);
      this.renderer.resize();
      const fb = document.getElementById('renderer-fallback-banner');
      if (fb) fb.classList.remove('hidden');
      console.warn('[StratRealm] Degraded cleanly to 2D safe-mode renderer.');
    }

    _pickBattleUnit(sx, sy, touchMode) {
      if (this.is3D && this.renderer && typeof this.renderer.pickUnitAt === 'function') {
        return this.renderer.pickUnitAt(sx, sy, this.sim);
      }
      const w = this.cam.screenToWorld(sx, sy, this.renderer.viewW, this.renderer.viewH);
      const pickR = touchMode ? Math.max(28, 30 / this.cam.zoom) : Math.max(22, 22 / this.cam.zoom);
      return this.sim.pickUnitAt(w.x, w.y, pickR);
    }

    _loadAttractBattle() {
      this.mode = 'title';
      this.gameMode = 'custom';
      this.paused = false;
      this.speed = 1;
      this.showTerrainOverlay = false;
      this.replayActive = false;
      this.replayPlaying = false;
      this.replaySpeed = 1;
      this.replayIdx = 0;
      this._replayAccum = 0;
      this.replayBookmarks = [];
      this._firstBloodMarked = false;
      this._hitstopTimer = 0;
      this._lastHitstopMs = 0;
      this._tfHitstopCount = 0;
      this._lowFpsTimer = 0;
      this._lowFpsShown = false;
      this.selectedUnitId = -1;
      this.cam.followUnitId = -1;
      this.config.leftFaction = 'marines';
      this.config.rightFaction = 'dragons';
      this.config.biomeId = 'caldera';
      this.config.scale = 'standard';
      this.config.seed = Math.floor(Math.random() * 99999);
      this.config.squads = [
        ...M.data.buildDefaultArmy('marines', 0, 'standard'),
        ...M.data.buildDefaultArmy('dragons', 1, 'standard')
      ];
      this.sim.loadSetup(this.config);
      this.renderer.clearDecals();
      this.sim.startBattle();
      this.cam.fitWorld(this.renderer.viewW, this.renderer.viewH);
      this.cam.cinematic = true;
      this.ui.setMode('title');
    }

    openTitle() {
      if (this.sound && this.sound.stopAmbient) this.sound.stopAmbient();
      this._loadAttractBattle();
    }

    openSetup() {
      if (this.sound && this.sound.stopAmbient) this.sound.stopAmbient();
      this.gameMode = 'custom';
      this.mode = 'setup';
      this.replayActive = false;
      this.paused = false;
      this.selectedUnitId = -1;
      this.cam.followUnitId = -1;
      this.cam.cinematic = false;
      this.rebuildSetupPreview();
      this.cam.fitWorld(this.renderer.viewW, this.renderer.viewH);
      this.ui.setMode('setup');
    }

    openGauntletSetup() {
      this.gameMode = 'gauntlet';
      this.mode = 'gauntlet_setup';
      this.ui.setMode('gauntlet_setup');
    }

    startGauntlet(factionId, pathId) {
      this.gameMode = 'gauntlet';
      this.gauntlet.startNew(factionId, pathId);
      this.launchGauntletWave();
    }

    startDailyGauntlet(factionId, pathId) {
      this.gameMode = 'gauntlet';
      this.gauntlet.startDaily(factionId, pathId);
      this.launchGauntletWave();
    }

    launchGauntletWave() {
      this.mode = 'battle';
      this.gameMode = 'gauntlet';
      this.paused = false;
      this.speed = 1;
      this.showTerrainOverlay = false;
      this.replayActive = false;
      this.replayPlaying = false;
      this.replaySpeed = 1;
      this.replayIdx = 0;
      this._replayAccum = 0;
      this.replayBookmarks = [];
      this._firstBloodMarked = false;
      this._hitstopTimer = 0;
      this._lastHitstopMs = 0;
      this._tfHitstopCount = 0;
      this._lowFpsTimer = 0;
      this._lowFpsShown = false;
      this.selectedUnitId = -1;
      this.selectedSquadUid = null;
      this.cam.followUnitId = -1;
      const cfg = this.gauntlet.buildWaveConfig();
      this.config = Object.assign({}, cfg);
      this.sim.loadSetup(cfg);
      this.renderer.clearDecals();
      const modObj = cfg.encounterMod && M.gauntlet.ENCOUNTER_MODS ? M.gauntlet.ENCOUNTER_MODS[cfg.encounterMod] : null;
      this.sim.startBattle(
        (this.gauntlet.dailyMode ? 'DAILY ' : '') + 'WAVE ' + this.gauntlet.wave + (this.gauntlet.wave % 3 === 0 ? ' · BOSS!' : ''),
        M.data.FACTIONS[this.gauntlet.factionId].shortName.toUpperCase() + ' VS ' + M.data.FACTIONS[this.gauntlet.enemyFaction].shortName.toUpperCase() +
          (modObj ? ' · ' + modObj.label.toUpperCase() : '') +
          (cfg.lighting ? ' · ' + cfg.lighting.replace('_', ' ').toUpperCase() : '')
      );
      if (this.sound && this.sound.setAmbient) this.sound.setAmbient(cfg.biomeId, cfg.lighting);
      this.cam.fitWorld(this.renderer.viewW, this.renderer.viewH);
      this.cam.cinematic = false;
      this.ui.setMode('battle');
    }

    pickGauntletReward(reward) {
      if (!reward) return;
      if (this.mode !== 'gauntlet_reward') return;
      this.gauntlet.applyReward(reward);
      if (this.gauntlet.encounterChoices && this.gauntlet.encounterChoices.length > 0) {
        this.mode = 'gauntlet_encounter';
        this.ui.setMode('gauntlet_encounter');
      } else {
        this.launchGauntletWave();
      }
    }

    skipGauntletReward() {
      if (this.mode !== 'gauntlet_reward') return;
      this.gauntlet.skipReward();
      if (this.gauntlet.encounterChoices && this.gauntlet.encounterChoices.length > 0) {
        this.mode = 'gauntlet_encounter';
        this.ui.setMode('gauntlet_encounter');
      } else {
        this.launchGauntletWave();
      }
    }

    openDuelSetup() {
      this.gameMode = 'duel';
      this.mode = 'duel_setup';
      this.ui.setMode('duel_setup');
    }

    openTournamentSetup() {
      this.gameMode = 'tournament';
      if (this.tournament && this.tournament.rounds.length === 0) {
        this.tournament.start(8, 'skirmish');
      }
      this.mode = 'tournament_setup';
      this.ui.setMode('tournament_setup');
    }

    startTournamentMatch(roundIdx, matchIdx, isRewatch) {
      if (!this.tournament) return;
      const cfg = this.tournament.buildMatchConfig(roundIdx, matchIdx);
      if (!cfg) return;
      this.tournament.lastRef = { roundIdx, matchIdx };
      this.tournament.activeRef = isRewatch ? null : { roundIdx, matchIdx };
      this.gameMode = 'tournament';
      this.mode = 'battle';
      this.paused = false;
      this.speed = 1;
      this.showTerrainOverlay = false;
      this.replayActive = false;
      this.replayPlaying = false;
      this.replaySpeed = 1;
      this.replayIdx = 0;
      this._replayAccum = 0;
      this.replayBookmarks = [];
      this._firstBloodMarked = false;
      this._hitstopTimer = 0;
      this._lastHitstopMs = 0;
      this._tfHitstopCount = 0;
      this._lowFpsTimer = 0;
      this._lowFpsShown = false;
      this.selectedUnitId = -1;
      this.selectedSquadUid = null;
      this.cam.followUnitId = -1;
      this.config = Object.assign({}, cfg);
      this.sim.loadSetup(cfg);
      this.renderer.clearDecals();
      const lbl = this.tournament.getRoundLabel(roundIdx);
      this.sim.startBattle(
        '🏆 ' + lbl,
        M.data.FACTIONS[cfg.leftFaction].shortName.toUpperCase() + ' VS ' + M.data.FACTIONS[cfg.rightFaction].shortName.toUpperCase()
      );
      if (this.sound && this.sound.setAmbient) this.sound.setAmbient(cfg.biomeId, cfg.lighting);
      this.cam.fitWorld(this.renderer.viewW, this.renderer.viewH);
      this.cam.cinematic = false;
      this.ui.setMode('battle');
    }

    encodeScenarioCode() {
      const compact = {
        v: 1,
        b: this.config.biomeId || 'steppe',
        l: this.config.lighting || '',
        s: this.config.scale || 'standard',
        d: this.config.seed || 2026,
        f0: this.config.leftFaction,
        f1: this.config.rightFaction,
        m: this.config.encounterMod || '',
        q: (this.config.squads || []).slice(0, 48).map(s => [
          s.side ? 1 : 0,
          s.unitId,
          s.count | 0,
          Math.round(s.x),
          Math.round(s.y),
          s.formation || 'line',
          s.order || 'advance'
        ])
      };
      const json = JSON.stringify(compact);
      const b64 = btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      return 'SR1:' + b64;
    }

    importScenarioCode(rawCode) {
      let clean = String(rawCode || '').trim();
      const idx = clean.indexOf('#sc=');
      if (idx !== -1) clean = clean.slice(idx + 4);
      if (clean.startsWith('SR1:')) clean = clean.slice(4);
      clean = clean.replace(/-/g, '+').replace(/_/g, '/');
      while (clean.length % 4) clean += '=';
      const json = decodeURIComponent(escape(atob(clean)));
      const raw = JSON.parse(json);
      if (!raw || typeof raw !== 'object' || !Array.isArray(raw.q)) {
        throw new Error('Invalid scenario code.');
      }
      return this.importScenarioJson({
        biomeId: raw.b,
        lighting: raw.l,
        scale: raw.s,
        seed: raw.d,
        leftFaction: raw.f0,
        rightFaction: raw.f1,
        encounterMod: raw.m || null,
        squads: raw.q.map(a => ({
          side: a[0] ? 1 : 0,
          unitId: a[1],
          count: a[2],
          x: a[3],
          y: a[4],
          formation: a[5],
          order: a[6]
        }))
      });
    }

    copyScenarioCode() {
      const code = this.encodeScenarioCode();
      const shareStr = (window.location.protocol !== 'file:')
        ? (window.location.origin + window.location.pathname + '#sc=' + code)
        : code;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(shareStr).catch(() => {});
      }
      return shareStr;
    }

    exportScenarioJson() {
      const payload = {
        version: 1,
        name: (M.data.FACTIONS[this.config.leftFaction]?.shortName || 'West') + ' vs ' + (M.data.FACTIONS[this.config.rightFaction]?.shortName || 'East'),
        biomeId: this.config.biomeId || 'steppe',
        lighting: this.config.lighting || '',
        scale: this.config.scale || 'standard',
        seed: this.config.seed || 2026,
        leftFaction: this.config.leftFaction,
        rightFaction: this.config.rightFaction,
        encounterMod: this.config.encounterMod || null,
        squads: (this.config.squads || []).map(s => ({
          side: s.side ? 1 : 0,
          factionId: s.factionId,
          unitId: s.unitId,
          count: s.count | 0,
          x: Math.round(s.x),
          y: Math.round(s.y),
          formation: s.formation || 'line',
          order: s.order || 'advance'
        }))
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'stratrealm-' + payload.leftFaction + '-vs-' + payload.rightFaction + '-' + payload.seed + '.json';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 250);
      return payload;
    }

    importScenarioJson(jsonText) {
      const raw = typeof jsonText === 'string' ? JSON.parse(jsonText) : jsonText;
      if (!raw || typeof raw !== 'object' || !Array.isArray(raw.squads)) {
        throw new Error('Invalid scenario JSON format.');
      }
      const D = M.data, C = M.const;
      const lf = D.FACTIONS[raw.leftFaction] ? raw.leftFaction : 'hoplites';
      const rf = D.FACTIONS[raw.rightFaction] ? raw.rightFaction : 'dragons';
      const uniqueSeen = [new Set(), new Set()];
      const squads = [];
      for (let i = 0; i < raw.squads.length && squads.length < 48; i++) {
        const s = raw.squads[i];
        if (!s || !D.UNITS[s.unitId]) continue;
        const side = s.side === 1 ? 1 : 0;
        const def = D.UNITS[s.unitId];
        if (def.unique || def.role === 'unique') {
          if (uniqueSeen[side].has(def.id)) continue;
          uniqueSeen[side].add(def.id);
        }
        const count = (def.unique || def.role === 'unique') ? 1 : Math.max(1, Math.min(240, parseInt(s.count, 10) || 1));
        const x = Number.isFinite(Number(s.x)) ? Math.max(40, Math.min(C.WORLD_W - 40, Number(s.x))) : (side === 0 ? 520 : C.WORLD_W - 520);
        const y = Number.isFinite(Number(s.y)) ? Math.max(60, Math.min(C.WORLD_H - 60, Number(s.y))) : C.WORLD_H * 0.5;
        squads.push({
          uid: side + '_imp_' + i + '_' + Math.floor(Math.random() * 999),
          side,
          factionId: D.FACTIONS[s.factionId] ? s.factionId : def.faction,
          unitId: def.id,
          count,
          x,
          y,
          formation: C.FORMATIONS[s.formation] ? s.formation : 'line',
          order: C.ORDERS[s.order] ? s.order : 'advance'
        });
      }
      if (!squads.some(s => s.side === 0) || !squads.some(s => s.side === 1)) {
        throw new Error('Scenario needs valid units on both West and East sides.');
      }
      this.config.leftFaction = lf;
      this.config.rightFaction = rf;
      this.config.biomeId = D.BIOMES[raw.biomeId] ? raw.biomeId : 'steppe';
      this.config.lighting = (raw.lighting === 'night' || raw.lighting === 'blood_moon' || raw.lighting === 'eclipse') ? raw.lighting : '';
      this.config.scale = C.BATTLE_SCALES[raw.scale] ? raw.scale : 'standard';
      this.config.seed = Number.isFinite(Number(raw.seed)) && Number(raw.seed) > 0 ? (Number(raw.seed) | 0) : 2026;
      this.config.encounterMod = (raw.encounterMod && M.gauntlet && M.gauntlet.ENCOUNTER_MODS && M.gauntlet.ENCOUNTER_MODS[raw.encounterMod]) ? raw.encounterMod : null;
      this.config.squads = squads;
      this.gameMode = 'custom';
      this.mode = 'setup';
      this.selectedSquadUid = null;
      this.rebuildSetupPreview();
      this.cam.fitWorld(this.renderer.viewW, this.renderer.viewH);
      this.ui.setMode('setup');
      return squads.length;
    }

    startDuel(duelCfg) {
      if (duelCfg) this.duelConfig = Object.assign({}, this.duelConfig, duelCfg);
      const dc = this.duelConfig;
      const U = M.data.UNITS;
      const lu = U[dc.leftUnitId] || U.jed_grandmaster;
      const ru = U[dc.rightUnitId] || U.drg_elder;
      const biomeId = (dc.biomeId === 'steppe' || dc.biomeId === 'caldera' || dc.biomeId === 'tundra' || dc.biomeId === 'deepwood' || dc.biomeId === 'orbital')
        ? 'astral' : (dc.biomeId || 'astral');
      this.gameMode = 'duel';
      this.mode = 'battle';
      this.paused = false;
      this.speed = 1;
      this.showTerrainOverlay = false;
      this.replayActive = false;
      this.replayPlaying = false;
      this.replaySpeed = 1;
      this.replayIdx = 0;
      this._replayAccum = 0;
      this.replayBookmarks = [];
      this._firstBloodMarked = false;
      this._hitstopTimer = 0;
      this._lastHitstopMs = 0;
      this._tfHitstopCount = 0;
      this._lowFpsTimer = 0;
      this._lowFpsShown = false;
      this.selectedUnitId = -1;
      this.selectedSquadUid = null;
      this.cam.followUnitId = -1;
      const cfg = {
        biomeId,
        scale: 'skirmish',
        leftFaction: lu.faction,
        rightFaction: ru.faction,
        seed: Math.floor(Math.random() * 99999),
        squads: [
          {
            uid: '0_duel_a', side: 0, factionId: lu.faction, unitId: lu.id, count: dc.leftCount || 1,
            x: M.const.WORLD_W * 0.5 - 230, y: M.const.WORLD_H * 0.5, formation: 'line', order: 'charge'
          },
          {
            uid: '1_duel_b', side: 1, factionId: ru.faction, unitId: ru.id, count: dc.rightCount || 1,
            x: M.const.WORLD_W * 0.5 + 230, y: M.const.WORLD_H * 0.5, formation: 'line', order: 'charge'
          }
        ]
      };
      this.config = cfg;
      this.sim.loadSetup(cfg);
      this.renderer.clearDecals();
      this.sim.startBattle(
        'DUEL ARENA',
        lu.name.toUpperCase() + ' VS ' + ru.name.toUpperCase()
      );
      // Frame tightly right on the Duel Arena clash!
      this.cam.targetX = M.const.WORLD_W * 0.5;
      this.cam.targetY = M.const.WORLD_H * 0.5;
      this.cam.x = this.cam.targetX;
      this.cam.y = this.cam.targetY;
      const duelZoom = Math.min(1.45, Math.max(0.75, Math.min(this.renderer.viewW, this.renderer.viewH) / 680));
      this.cam.targetZoom = duelZoom;
      this.cam.zoom = duelZoom;
      this.cam.cinematic = false;
      this.ui.setMode('battle');
    }

    loadSavedArmyToSide(entry, side) {
      if (!entry) return;
      const newSquads = M.storage.instantiateOnSide(entry, side);
      if (newSquads.length === 0) return;
      const kept = this.config.squads.filter(s => s.side !== side);
      this.config.squads = [...kept, ...newSquads];
      if (side === 0) this.config.leftFaction = entry.factionId;
      else this.config.rightFaction = entry.factionId;
      this.selectedSquadUid = null;
      this.gameMode = 'custom';
      this.mode = 'setup';
      this.rebuildSetupPreview();
      this.ui.setMode('setup');
    }

    launchPreset(presetId, startNow) {
      const p = M.data.PRESETS.find(x => x.id === presetId);
      if (!p) return;
      this.config.leftFaction = p.leftFaction;
      this.config.rightFaction = p.rightFaction;
      this.config.biomeId = p.biome;
      this.config.scale = p.scale;
      this.config.seed = Math.floor(Math.random() * 99999);
      this.config.squads = [
        ...M.data.buildDefaultArmy(p.leftFaction, 0, p.scale),
        ...M.data.buildDefaultArmy(p.rightFaction, 1, p.scale)
      ];
      document.getElementById('sel-preset').value = presetId;
      if (startNow) this.startConfiguredBattle();
      else {
        this.mode = 'setup';
        this.rebuildSetupPreview();
        this.ui.setMode('setup');
      }
    }

    randomizeSetup() {
      const fList = M.data.FACTION_ORDER;
      const f0 = fList[Math.floor(Math.random() * fList.length)];
      let f1 = fList[Math.floor(Math.random() * fList.length)];
      if (f1 === f0) f1 = fList[(fList.indexOf(f0) + 1) % fList.length];
      const bList = M.data.BIOME_ORDER;
      this.config.leftFaction = f0;
      this.config.rightFaction = f1;
      this.config.biomeId = bList[Math.floor(Math.random() * bList.length)];
      this.config.seed = Math.floor(Math.random() * 99999);
      document.getElementById('sel-preset').value = '';
      this.rebuildDefaultArmies();
      this.ui.setMode('setup');
    }

    launchRandomBattle() {
      this.gameMode = 'custom';
      this.config.scale = Math.random() < 0.4 ? 'epic' : 'standard';
      this.randomizeSetup();
      this.startConfiguredBattle();
    }

    rebuildDefaultArmies() {
      this.config.squads = [
        ...M.data.buildDefaultArmy(this.config.leftFaction, 0, this.config.scale),
        ...M.data.buildDefaultArmy(this.config.rightFaction, 1, this.config.scale)
      ];
      this.rebuildSetupPreview();
      if (this.mode === 'setup') {
        this.ui.renderArmyDrawer(0);
        this.ui.renderArmyDrawer(1);
      }
    }

    rebuildSideArmy(side) {
      const fid = side === 0 ? this.config.leftFaction : this.config.rightFaction;
      const kept = this.config.squads.filter(s => s.side !== side);
      this.config.squads = [...kept, ...M.data.buildDefaultArmy(fid, side, this.config.scale)];
      this.rebuildSetupPreview();
      this.ui.renderArmyDrawer(side);
    }

    rebuildSetupPreview() {
      this.sim.loadSetup(this.config);
      this.renderer.clearDecals();
    }

    addSquad(side, unitId, customCount) {
      const C = M.const;
      const def = M.data.UNITS[unitId];
      if (!def) return false;
      const isUnique = !!def.unique || def.role === 'unique';
      if (isUnique) {
        const alreadyDeployed = this.config.squads.some(s => s.side === side && s.unitId === unitId);
        if (alreadyDeployed) return false;
      }
      const scale = C.BATTLE_SCALES[this.config.scale] || C.BATTLE_SCALES.standard;
      const alloc = (scale.budget || 5000) * 0.10;
      const count = isUnique ? 1 : (customCount !== undefined
        ? Math.max(1, Math.min(240, customCount | 0))
        : Math.max(1, Math.round(alloc / def.cost)));
      const x = side === 0 ? C.DEPLOY_MARGIN_X + C.DEPLOY_ZONE_W * (0.4 + Math.random() * 0.45)
                           : C.WORLD_W - C.DEPLOY_MARGIN_X - C.DEPLOY_ZONE_W * (0.4 + Math.random() * 0.45);
      const y = C.DEPLOY_MARGIN_Y + 90 + Math.random() * (C.WORLD_H - C.DEPLOY_MARGIN_Y * 2 - 180);
      const fid = side === 0 ? this.config.leftFaction : this.config.rightFaction;
      const sq = {
        uid: side + '_c_' + Date.now() + '_' + Math.floor(Math.random() * 99999),
        side, factionId: fid, unitId, count, x, y,
        formation: def.role === 'cavalry' || def.role === 'flying' ? 'wedge' : def.role === 'ranged' ? 'loose' : 'line',
        order: def.role === 'mage' ? 'cast' : def.role === 'ranged' ? 'skirmish' : 'advance'
      };
      this.config.squads.push(sq);
      this.selectedSquadUid = sq.uid;
      this.rebuildSetupPreview();
      this.ui.renderArmyDrawer(side);
      return true;
    }

    clearSideArmy(side) {
      const selSq = this.config.squads.find(s => s.uid === this.selectedSquadUid);
      if (selSq && selSq.side === side) this.selectedSquadUid = null;
      this.config.squads = this.config.squads.filter(s => s.side !== side);
      this.rebuildSetupPreview();
      this.ui.renderArmyDrawer(side);
    }

    removeSquad(uid) {
      this.config.squads = this.config.squads.filter(s => s.uid !== uid);
      if (this.selectedSquadUid === uid) this.selectedSquadUid = null;
      this.rebuildSetupPreview();
      this.ui.renderArmyDrawer(0);
      this.ui.renderArmyDrawer(1);
    }

    adjustSquadCount(uid, dir) {
      const sq = this.config.squads.find(s => s.uid === uid);
      if (!sq) return;
      const def = M.data.UNITS[sq.unitId];
      const isUnique = !!def.unique || def.role === 'unique';
      if (isUnique) {
        sq.count = 1;
        this.rebuildSetupPreview();
        this.ui.renderArmyDrawer(sq.side);
        return;
      }
      const step = def.role === 'legendary' || def.role === 'mage' ? 1 : 4;
      sq.count = Math.max(1, Math.min(240, sq.count + dir * step));
      this.rebuildSetupPreview();
      this.ui.renderArmyDrawer(sq.side);
    }

    updateSquadProp(uid, prop, val) {
      const sq = this.config.squads.find(s => s.uid === uid);
      if (!sq) return;
      sq[prop] = val;
      this.rebuildSetupPreview();
      this.ui.renderArmyDrawer(sq.side);
    }

    startConfiguredBattle() {
      const hasLeft = this.config.squads.some(s => s.side === 0 && s.count > 0);
      const hasRight = this.config.squads.some(s => s.side === 1 && s.count > 0);
      if (!hasLeft || !hasRight) return;
      this.gameMode = 'custom';
      this.mode = 'battle';
      this.replayActive = false;
      this.paused = false;
      this.speed = 1;
      this.showTerrainOverlay = false;
      this.replayActive = false;
      this.replayPlaying = false;
      this.replaySpeed = 1;
      this.replayIdx = 0;
      this._replayAccum = 0;
      this.replayBookmarks = [];
      this._firstBloodMarked = false;
      this._hitstopTimer = 0;
      this._lastHitstopMs = 0;
      this._tfHitstopCount = 0;
      this._lowFpsTimer = 0;
      this._lowFpsShown = false;
      this.selectedUnitId = -1;
      this.selectedSquadUid = null;
      this.config.seed = this.config.seed || Math.floor(Math.random() * 99999);
      this.sim.loadSetup(this.config);
      this.renderer.clearDecals();
      this.sim.startBattle(
        M.data.FACTIONS[this.config.leftFaction].shortName.toUpperCase() + ' VS ' + M.data.FACTIONS[this.config.rightFaction].shortName.toUpperCase(),
        M.data.BIOMES[this.config.biomeId].name.toUpperCase() + (this.config.lighting ? ' · ' + this.config.lighting.replace('_', ' ').toUpperCase() : '')
      );
      if (this.sound && this.sound.setAmbient) this.sound.setAmbient(this.config.biomeId, this.config.lighting);
      this.cam.fitWorld(this.renderer.viewW, this.renderer.viewH);
      this.cam.cinematic = false;
      this.ui.setMode('battle');
    }

    rematch() {
      if (this.gameMode === 'duel') {
        this.startDuel();
        return;
      }
      if (this.gameMode === 'gauntlet') {
        this.launchGauntletWave();
        return;
      }
      if (this.gameMode === 'tournament' && this.tournament && this.tournament.lastRef) {
        const ref = this.tournament.lastRef;
        const m = this.tournament.rounds[ref.roundIdx] && this.tournament.rounds[ref.roundIdx][ref.matchIdx];
        this.startTournamentMatch(ref.roundIdx, ref.matchIdx, !!(m && m.winner !== null));
        return;
      }
      // Preserve the seed so Rematch is a reproducible replay of the same setup.
      this.config.seed = this.config.seed || Math.floor(Math.random() * 99999);
      this.startConfiguredBattle();
    }

    togglePause() {
      if (this.mode !== 'battle') return;
      this.paused = !this.paused;
      this.ui.syncControls();
    }

    setSpeed(s) {
      this.speed = s;
      if (this.paused && s > 0) this.paused = false;
      this.ui.syncControls();
    }

    _bindInput() {
      window.addEventListener('resize', () => {
        this.renderer.resize();
        this.ui.syncSetupDrawerOffset();
      });
      window.addEventListener('orientationchange', () => {
        setTimeout(() => {
          this.renderer.resize();
          this.cam.fitWorld(this.renderer.viewW, this.renderer.viewH);
          this.ui.syncSetupDrawerOffset();
        }, 120);
      });

      const c = this.canvas;
      c.addEventListener('mousedown', (e) => {
        this.sound.unlock();
        const rect = c.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        this.lastPointer = { x: sx, y: sy };
        this.dragDist = 0;

        // Check minimap click/drag first
        if (this.mode === 'battle' || this.mode === 'setup') {
          const mr = this.renderer.getMinimapRect(this.renderer.viewW, this.renderer.viewH);
          if (sx >= mr.x && sx <= mr.x + mr.w && sy >= mr.y && sy <= mr.y + mr.h) {
            this.minimapDragging = true;
            this._jumpCameraMinimap(sx, sy, mr);
            return;
          }
        }

        // Setup mode: allow dragging squads directly on the battlefield!
        if (this.mode === 'setup' && e.button === 0) {
          const w = this.cam.screenToWorld(sx, sy, this.renderer.viewW, this.renderer.viewH);
          const hitSq = this.sim.pickSquadAt(w.x, w.y);
          if (hitSq) {
            this.draggingSquadUid = hitSq.uid;
            this.selectedSquadUid = hitSq.uid;
            this.ui.renderArmyDrawer(0);
            this.ui.renderArmyDrawer(1);
            return;
          }
        }
        this.panning = true;
      });

      window.addEventListener('mousemove', (e) => {
        const rect = c.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const dx = sx - this.lastPointer.x;
        const dy = sy - this.lastPointer.y;
        this.dragDist += Math.hypot(dx, dy);
        this.lastPointer = { x: sx, y: sy };

        if (this.minimapDragging) {
          const mr = this.renderer.getMinimapRect(this.renderer.viewW, this.renderer.viewH);
          this._jumpCameraMinimap(sx, sy, mr);
        } else if (this.draggingSquadUid) {
          const w = this.cam.screenToWorld(sx, sy, this.renderer.viewW, this.renderer.viewH);
          this.sim.moveSquadSetup(this.draggingSquadUid, w.x, w.y);
          const cfgSq = this.config.squads.find(s => s.uid === this.draggingSquadUid);
          const simSq = this.sim.squads.find(s => s.uid === this.draggingSquadUid);
          if (cfgSq && simSq) { cfgSq.x = simSq.anchorX; cfgSq.y = simSq.anchorY; }
        } else if (this.panning) {
          this.cam.panBy(dx, dy, this.renderer.viewW, this.renderer.viewH);
          this.ui.syncControls();
        }
      });

      window.addEventListener('mouseup', (e) => {
        if (this.panning && this.dragDist < 6 && this.mode === 'battle') {
          const rect = c.getBoundingClientRect();
          const u = this._pickBattleUnit(e.clientX - rect.left, e.clientY - rect.top, false);
          this.selectedUnitId = u ? u.id : -1;
          if (u) this.selectedSquadUid = u.squadUid;
          if (!u) this.cam.followUnitId = -1;
          this.ui.renderInspector();
        }
        this.panning = false;
        this.minimapDragging = false;
        this.draggingSquadUid = null;
      });

      c.addEventListener('wheel', (e) => {
        e.preventDefault();
        const rect = c.getBoundingClientRect();
        const factor = e.deltaY < 0 ? 1.14 : 0.87;
        this.cam.zoomAt(factor, e.clientX - rect.left, e.clientY - rect.top, this.renderer.viewW, this.renderer.viewH);
      }, { passive: false });

      // Full touch support (1-finger pan / drag squad / tap unit / minimap, 2-finger pinch-zoom)
      c.addEventListener('touchstart', (e) => {
        this.sound.unlock();
        e.preventDefault();
        const rect = c.getBoundingClientRect();
        this._touchActive = true;
        if (e.touches.length === 1) {
          const sx = e.touches[0].clientX - rect.left;
          const sy = e.touches[0].clientY - rect.top;
          this.lastPointer = { x: sx, y: sy };
          this.dragDist = 0;
          this._pinchDist = 0;
          this._pinchMid = null;

          if (this.mode === 'battle' || this.mode === 'setup') {
            const mr = this.renderer.getMinimapRect(this.renderer.viewW, this.renderer.viewH);
            if (sx >= mr.x && sx <= mr.x + mr.w && sy >= mr.y && sy <= mr.y + mr.h) {
              this.minimapDragging = true;
              this._jumpCameraMinimap(sx, sy, mr);
              return;
            }
          }
          if (this.mode === 'setup') {
            const w = this.cam.screenToWorld(sx, sy, this.renderer.viewW, this.renderer.viewH);
            const hitSq = this.sim.pickSquadAt(w.x, w.y);
            if (hitSq) {
              this.draggingSquadUid = hitSq.uid;
              this.selectedSquadUid = hitSq.uid;
              this.ui.renderArmyDrawer(0);
              this.ui.renderArmyDrawer(1);
              return;
            }
          }
          this.panning = true;
        } else if (e.touches.length >= 2) {
          this.panning = false;
          this.draggingSquadUid = null;
          this.minimapDragging = false;
          const ax = e.touches[0].clientX - rect.left, ay = e.touches[0].clientY - rect.top;
          const bx = e.touches[1].clientX - rect.left, by = e.touches[1].clientY - rect.top;
          this._pinchDist = Math.hypot(bx - ax, by - ay) || 1;
          this._pinchMid = { x: (ax + bx) * 0.5, y: (ay + by) * 0.5 };
        }
      }, { passive: false });

      c.addEventListener('touchmove', (e) => {
        e.preventDefault();
        const rect = c.getBoundingClientRect();
        if (e.touches.length >= 2) {
          const ax = e.touches[0].clientX - rect.left, ay = e.touches[0].clientY - rect.top;
          const bx = e.touches[1].clientX - rect.left, by = e.touches[1].clientY - rect.top;
          const dist = Math.hypot(bx - ax, by - ay) || 1;
          const mid = { x: (ax + bx) * 0.5, y: (ay + by) * 0.5 };
          if (this._pinchDist > 0 && this._pinchMid) {
            const ratio = dist / this._pinchDist;
            this.cam.panBy(mid.x - this._pinchMid.x, mid.y - this._pinchMid.y, this.renderer.viewW, this.renderer.viewH);
            this.cam.zoomAt(ratio, mid.x, mid.y, this.renderer.viewW, this.renderer.viewH);
            this.ui.syncControls();
          }
          this._pinchDist = dist;
          this._pinchMid = mid;
          return;
        }
        if (e.touches.length === 1) {
          const sx = e.touches[0].clientX - rect.left;
          const sy = e.touches[0].clientY - rect.top;
          const dx = sx - this.lastPointer.x;
          const dy = sy - this.lastPointer.y;
          this.dragDist += Math.hypot(dx, dy);
          this.lastPointer = { x: sx, y: sy };
          if (this.minimapDragging) {
            const mr = this.renderer.getMinimapRect(this.renderer.viewW, this.renderer.viewH);
            this._jumpCameraMinimap(sx, sy, mr);
          } else if (this.draggingSquadUid) {
            const w = this.cam.screenToWorld(sx, sy, this.renderer.viewW, this.renderer.viewH);
            this.sim.moveSquadSetup(this.draggingSquadUid, w.x, w.y);
            const cfgSq = this.config.squads.find(s => s.uid === this.draggingSquadUid);
            const simSq = this.sim.squads.find(s => s.uid === this.draggingSquadUid);
            if (cfgSq && simSq) { cfgSq.x = simSq.anchorX; cfgSq.y = simSq.anchorY; }
          } else if (this.panning) {
            this.cam.panBy(dx, dy, this.renderer.viewW, this.renderer.viewH);
            this.ui.syncControls();
          }
        }
      }, { passive: false });

      const endTouch = (e) => {
        if (this.panning && this.dragDist < 10 && this.mode === 'battle' && e.changedTouches.length > 0 && e.touches.length === 0) {
          const rect = c.getBoundingClientRect();
          const t = e.changedTouches[0];
          const u = this._pickBattleUnit(t.clientX - rect.left, t.clientY - rect.top, true);
          this.selectedUnitId = u ? u.id : -1;
          if (u) this.selectedSquadUid = u.squadUid;
          if (!u) this.cam.followUnitId = -1;
          this.ui.renderInspector();
        }
        if (e.touches.length === 0) {
          this.panning = false;
          this.minimapDragging = false;
          this.draggingSquadUid = null;
          this._pinchDist = 0;
          this._pinchMid = null;
          this._touchActive = false;
        }
      };
      c.addEventListener('touchend', endTouch, { passive: false });
      c.addEventListener('touchcancel', endTouch, { passive: false });

      window.addEventListener('keydown', (e) => {
        this.keys[e.code] = true;
        if (e.code === 'Space' && this.mode === 'battle') {
          e.preventDefault();
          this.togglePause();
        } else if (e.code === 'Period' && this.mode === 'battle') {
          e.preventDefault();
          this.stepOneFrame();
        } else if (e.code === 'KeyC' && this.mode === 'battle') {
          this.cam.setCinematic(!this.cam.cinematic);
          this.ui.syncControls();
        } else if (e.code === 'KeyF') {
          this.cam.cinematic = false;
          if (this.selectedUnitId !== -1 && this.cam.followUnitId !== this.selectedUnitId) {
            const selAlive = this.sim.units.find(u => u.id === this.selectedUnitId && u.alive);
            if (selAlive) this.cam.followUnitId = selAlive.id;
            else { this.cam.followUnitId = -1; this.cam.fitWorld(this.renderer.viewW, this.renderer.viewH); }
          } else {
            this.cam.followUnitId = -1;
            this.cam.fitWorld(this.renderer.viewW, this.renderer.viewH);
          }
          this.ui.syncControls();
        } else if (e.code === 'KeyM') {
          this.sound.toggleMute();
          this.ui.syncControls();
        } else if (e.code === 'KeyT' && (this.mode === 'battle' || this.mode === 'setup')) {
          this.showTerrainOverlay = !this.showTerrainOverlay;
          this.ui.syncControls();
        } else if (e.code === 'F1' && (this.mode === 'battle' || this.mode === 'setup')) {
          e.preventDefault();
          this.cam.setAnglePreset(0);
          this.ui.syncControls();
        } else if (e.code === 'F2' && (this.mode === 'battle' || this.mode === 'setup')) {
          e.preventDefault();
          this.cam.setAnglePreset(1);
          this.ui.syncControls();
        } else if (e.code === 'F3' && (this.mode === 'battle' || this.mode === 'setup')) {
          e.preventDefault();
          this.cam.setAnglePreset(2);
          this.ui.syncControls();
        } else if (e.code === 'Digit1' && this.mode === 'battle') {
          this.setSpeed(0.25);
        } else if (e.code === 'Digit2' && this.mode === 'battle') {
          this.setSpeed(0.5);
        } else if (e.code === 'Digit3' && this.mode === 'battle') {
          this.setSpeed(1);
        } else if (e.code === 'Digit4' && this.mode === 'battle') {
          this.setSpeed(2);
        } else if (e.code === 'Digit5' && this.mode === 'battle') {
          this.setSpeed(4);
        }
      });
      window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    }

    _jumpCameraMinimap(sx, sy, mr) {
      this.cam.setCinematic(false);
      this.cam.followUnitId = -1;
      const fx = M.utils.clamp((sx - mr.x) / mr.w, 0, 1);
      const fy = M.utils.clamp((sy - mr.y) / mr.h, 0, 1);
      this.cam.targetX = fx * M.const.WORLD_W;
      this.cam.targetY = fy * M.const.WORLD_H;
      this.cam._clampTargets(this.renderer.viewW, this.renderer.viewH);
      this.ui.syncControls();
    }

    _handleKeyboardPan(dt) {
      if (this.mode !== 'battle' && this.mode !== 'setup') return;
      const panSpeed = 580 * dt;
      let dx = 0, dy = 0;
      if (this.keys.KeyW || this.keys.ArrowUp) dy += panSpeed;
      if (this.keys.KeyS || this.keys.ArrowDown) dy -= panSpeed;
      if (this.keys.KeyA || this.keys.ArrowLeft) dx += panSpeed;
      if (this.keys.KeyD || this.keys.ArrowRight) dx -= panSpeed;
      if (dx !== 0 || dy !== 0) {
        this.cam.panBy(dx, dy, this.renderer.viewW, this.renderer.viewH);
      }
    }

    openReplayScrubber() {
      if (!this.sim.replayFrames || this.sim.replayFrames.length < 2) return;
      // Preserve exact end-of-battle stats & unit states so closing Replay never corrupts Victory Summary!
      this._replayRestore = {
        time: this.sim.time,
        stats: JSON.parse(JSON.stringify(this.sim.stats)),
        units: this.sim.units.map(u => [u.x, u.y, u.hp, u.alive, u.facing, u.angle, u.transformed, u.routing, u.hitFlash])
      };
      this.replayActive = true;
      this.replayPlaying = false;
      this._replayAccum = 0;
      this.replayIdx = 0;
      this.paused = true;
      this.mode = 'replay';
      this.ui.setMode('replay');
      if (this.ui && this.ui.renderReplayBookmarks) this.ui.renderReplayBookmarks(this.replayBookmarks || [], this.sim.replayFrames.length);
      this.scrubReplay(0);
    }

    scrubReplay(idx) {
      if (!this.replayActive) return;
      const maxIdx = Math.max(0, (this.sim.replayFrames ? this.sim.replayFrames.length : 1) - 1);
      this.replayIdx = Math.max(0, Math.min(maxIdx, idx | 0));
      const fr = this.sim.applyReplayFrame(this.replayIdx);
      if (fr && this.ui && this.ui.syncReplayLabel) this.ui.syncReplayLabel(this.replayIdx, fr);
      if (this.ui && this.ui.updateBattleHUD) this.ui.updateBattleHUD(this._fpsSmooth);
    }

    toggleReplayPlay() {
      if (!this.replayActive || !this.sim.replayFrames) return;
      if (!this.replayPlaying && this.replayIdx >= this.sim.replayFrames.length - 1) {
        this.scrubReplay(0);
      }
      this.replayPlaying = !this.replayPlaying;
      this._replayAccum = 0;
      if (this.ui && this.ui.syncReplayControls) this.ui.syncReplayControls();
    }

    cycleReplaySpeed() {
      this.replaySpeed = this.replaySpeed === 1 ? 2 : this.replaySpeed === 2 ? 4 : 1;
      if (this.ui && this.ui.syncReplayControls) this.ui.syncReplayControls();
    }

    closeReplayScrubber() {
      this.replayActive = false;
      this.replayPlaying = false;
      if (this._replayRestore) {
        const snap = this._replayRestore;
        this._replayRestore = null;
        this.sim.time = snap.time;
        for (let i = 0; i < snap.units.length && i < this.sim.units.length; i++) {
          const u = this.sim.units[i];
          const r = snap.units[i];
          u.x = r[0]; u.y = r[1]; u.hp = r[2]; u.alive = r[3];
          u.facing = r[4]; u.angle = r[5]; u.transformed = r[6]; u.routing = r[7]; u.hitFlash = r[8];
        }
        this.sim.stats = snap.stats;
      }
      this.mode = 'victory';
      this.ui.setMode('victory');
    }

    _addReplayBookmark(icon, label, color) {
      if (!this.replayBookmarks || !this.sim.replayFrames || this.replayBookmarks.length >= 16) return;
      const idx = Math.max(0, this.sim.replayFrames.length - 1);
      this.replayBookmarks.push({ idx, time: Math.floor(this.sim.time || 0), icon, label, color });
    }

    _processSimEvents() {
      const evs = this.sim.events;
      const nowMs = performance.now();
      if (this.mode === 'battle' && this.sim.time < 0.25 && this.replayBookmarks && this.replayBookmarks.length) {
        this.replayBookmarks = [];
        this._firstBloodMarked = false;
        this._tfHitstopCount = 0;
      }
      if (this.mode === 'battle' && !this._firstBloodMarked && this.sim.stats && this.sim.stats.totalKills > 0) {
        this._firstBloodMarked = true;
        this._addReplayBookmark('⚔', 'First Blood', '#ff6b57');
      }
      for (let i = 0; i < evs.length; i++) {
        const ev = evs[i];
        if (ev.shake) this.cam.addShake(ev.shake);
        if (this.cam.notifyEvent) this.cam.notifyEvent(ev);
        if (this.mode === 'battle') {
          if (ev.type === 'bridge_collapse') this._addReplayBookmark('🌉', 'Bridge Collapse', '#ff9e42');
          else if (ev.type === 'boss_phase2') this._addReplayBookmark('☠', 'Boss Phase II', '#ff3b5c');
          else if (ev.type === 'transform' && this._tfHitstopCount < 3) this._addReplayBookmark('⚡', 'Transform', '#ffe64f');
          else if (ev.type === 'titan_fall') this._addReplayBookmark('♛', 'Champion Fallen', '#ffd05c');
          // Calm visual-only hitstop on rare marquee beats (cooldown 2.5s, skipped in reducedMotion!)
          const canHs = !(this.prefs && this.prefs.reducedMotion) && (nowMs - (this._lastHitstopMs || 0) >= 2500);
          if (canHs && (ev.type === 'titan_fall' || ev.type === 'boss_phase2' || (ev.type === 'transform' && this._tfHitstopCount < 2))) {
            this._hitstopTimer = ev.type === 'titan_fall' ? 0.042 : 0.032;
            this._lastHitstopMs = nowMs;
            if (ev.type === 'transform') this._tfHitstopCount++;
          }
        }
        if (this.mode !== 'title') {
          const ex = ev.x !== undefined ? ev.x : ev.sx;
          const pan = ex !== undefined ? ((ex - M.const.WORLD_W * 0.5) / (M.const.WORLD_W * 0.5)) * 0.85 : 0;
          this.sound.playEvent(ev, pan);
        }
      }
      evs.length = 0;
    }

    _loop(now) {
      const realDt = Math.min(0.05, (now - this._lastTime) * 0.001);
      this._lastTime = now;
      if (realDt > 0) this._fpsSmooth += ((1 / realDt) - this._fpsSmooth) * 0.08;

      this._handleKeyboardPan(realDt);

      // Playable Replay Theater auto-advance
      if (this.replayActive && this.replayPlaying && this.sim.replayFrames) {
        this._replayAccum += realDt * this.replaySpeed * 1.4;
        while (this._replayAccum >= 1) {
          this._replayAccum -= 1;
          if (this.replayIdx < this.sim.replayFrames.length - 1) {
            this.scrubReplay(this.replayIdx + 1);
          } else {
            this.replayPlaying = false;
            if (this.ui && this.ui.syncReplayControls) this.ui.syncReplayControls();
            break;
          }
        }
      }

      // Reactive battle-intensity music/drone layer
      if (this.mode === 'battle' && this.sound && this.sound.setBattleIntensity) {
        const kills = (this.sim.stats && this.sim.stats.totalKills) || 0;
        const startTot = Math.max(1, ((this.sim.stats && this.sim.stats.sides[0].startCount) || 0) + ((this.sim.stats && this.sim.stats.sides[1].startCount) || 0));
        const lvl = this.paused ? 0.15 : Math.min(1, 0.20 + (kills / Math.max(20, startTot * 0.55)) * 0.8);
        this.sound.setBattleIntensity(lvl, realDt);
      }

      // Fixed-timestep simulation scaled by battle speed (+ brief visual-only Hitstop / Titan slow-mo!)
      const simDt = M.const.SIM_DT;
      if (this._hitstopTimer > 0) {
        this._hitstopTimer = Math.max(0, this._hitstopTimer - realDt);
      } else if (!this.paused) {
        let mult = this.mode === 'title' ? 1.0 : this.speed;
        if (this.mode === 'battle' && this.sim.slowMoTimer > 0) {
          this.sim.slowMoTimer = Math.max(0, this.sim.slowMoTimer - realDt);
          mult = Math.min(mult, 0.22);
        }
        this._accumulator += realDt * mult;
        let subSteps = 0;
        const maxSteps = mult >= 4 ? 10 : 6;
        while (this._accumulator >= simDt && subSteps < maxSteps) {
          this.sim.step(simDt);
          this._accumulator -= simDt;
          subSteps++;
        }
        if (subSteps >= maxSteps) this._accumulator = 0;
      }

      this._processSimEvents();

      // Auto-restart attract battle on title screen if one army wins
      if (this.mode === 'title' && this.sim.phase === 'ended') {
        this._loadAttractBattle();
      } else if (this.mode === 'battle' && this.sim.phase === 'ended') {
        if (this.gameMode === 'gauntlet' && this.sim.winner === 0) {
          if (this.gauntlet.wave === this.gauntlet.maxMilestone && this.gauntlet.recordRunHistory) {
            this.gauntlet.recordRunHistory('champion');
          }
          this.gauntlet.processVictory(this.sim);
          this.mode = 'gauntlet_reward';
          this.ui.setMode('gauntlet_reward');
        } else if (this.gameMode === 'tournament' && this.tournament && this.tournament.activeRef) {
          const ref = this.tournament.activeRef;
          const s0 = this.sim.stats.sides[0], s1 = this.sim.stats.sides[1];
          const wSide = (this.sim.winner === 0 || this.sim.winner === 1) ? this.sim.winner : (s1.alivePower > s0.alivePower ? 1 : 0);
          this.tournament.recordWinner(ref.roundIdx, ref.matchIdx, wSide, s0.alive + '–' + s1.alive);
          this.mode = 'victory';
          this.ui.setMode('victory');
        } else {
          if (this.gameMode === 'gauntlet' && this.gauntlet.recordRunHistory) {
            this.gauntlet.recordRunHistory('defeat');
          }
          this.mode = 'victory';
          this.ui.setMode('victory');
        }
      }

      this.cam.update(realDt, this.sim, this.renderer.viewW, this.renderer.viewH);

      this.renderer.render(this.sim, this.cam, {
        showSetupOverlay: this.mode === 'setup',
        showMinimap: this.mode === 'battle' || this.mode === 'replay',
        showTerrainOverlay: !!this.showTerrainOverlay,
        cbGrid: !!(this.prefs && this.prefs.cbGrid),
        selectedSquadUid: this.selectedSquadUid,
        selectedUnitId: this.selectedUnitId
      });

      this._hudTimer += realDt;
      if (this.mode === 'battle' && this._hudTimer >= 0.14) {
        this._hudTimer = 0;
        this.ui.updateBattleHUD(this._fpsSmooth);
        // Gentle one-time low-FPS mobile Perf Mode prompt
        if (!this._lowFpsShown && !(this.prefs && this.prefs.perfMode) && window.innerWidth <= 900 && this._fpsSmooth < 22) {
          this._lowFpsTimer += 0.14;
          if (this._lowFpsTimer >= 4.0) {
            this._lowFpsShown = true;
            const toast = document.getElementById('low-fps-toast');
            if (toast) toast.classList.remove('hidden');
          }
        } else {
          this._lowFpsTimer = 0;
        }
      }

      requestAnimationFrame((t) => this._loop(t));
    }
  }

  function bootApp() {
    if (window.stratRealmApp) return;
    window.stratRealmApp = new GameApp();
  }

  window.addEventListener('DOMContentLoaded', () => {
    const params = new URLSearchParams(window.location.search || '');
    const expect3D = params.get('renderer') !== '2d' && window.location.protocol !== 'file:';
    if (!expect3D || typeof M.BattleRenderer3D === 'function') {
      bootApp();
    } else {
      // Wait briefly for deferred ES module renderer3d.js on slower cold loads
      const t = setTimeout(bootApp, 1500);
      window.addEventListener('stratrealm:renderer3d-ready', () => {
        clearTimeout(t);
        bootApp();
      }, { once: true });
    }
  });
})(window.StratRealm = window.StratRealm || {});
