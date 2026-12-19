/* ============================================================
   PANTHEON: Clash of Realms — UI Controller
   Title screen, Army Builder Drawers, Live Battle HUD,
   Unit Inspector Card, and Post-Battle Champions Modal.
   ============================================================ */
(function (M) {
  'use strict';

  const EMBLEM_GLYPHS = {
    shield: '🛡',
    leaf: '❧',
    wings: '✧',
    dragon: '🐉',
    snowflake: '❄',
    skull: '☠',
    star: '★',
    mech: '⛨',
    bio: '☣',
    gear: '⚙',
    eye: '◉',
    sun: '☀',
    ankh: '☥',
    flame: '🔥',
    bolt: '⚡'
  };

  const TRAIT_LABELS = {
    antiLarge: 'Anti-Large',
    disciplined: 'Disciplined',
    brace: 'Brace vs Charge',
    armorPierce: 'Armor Pierce',
    charge: 'Shock Charge',
    mounted: 'Mounted',
    flying: 'Flying',
    fearless: 'Fearless',
    sacredAura: 'Sacred Aura',
    cleave: 'Cleave',
    fear: 'Fear Aura',
    terror: 'Terror Aura',
    construct: 'Construct',
    large: 'Large',
    stomp: 'Ground Stomp',
    caster: 'Spellcaster',
    frenzy: 'Frenzy',
    chill: 'Chilling',
    undead: 'Undead',
    poisonHit: 'Poison',
    agile: 'Agile',
    regen: 'Regenerates',
    fireDeath: 'Explodes on Death',
    demon: 'Demonic',
    aoeShot: 'Splash Shot'
  };

  function formatTrait(t) {
    return TRAIT_LABELS[t] || t.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase());
  }

  function el(id) { return document.getElementById(id); }

  class UIController {
    constructor(app) {
      this.app = app;
      this.drawersHidden = false;
      this._initStaticSelects();
      this._bindEvents();
    }

    _initStaticSelects() {
      const D = M.data;
      const C = M.const;

      // Title Preset Cards
      const strip = el('title-presets');
      strip.innerHTML = '';
      for (const p of D.PRESETS) {
        const btn = document.createElement('button');
        btn.className = 'preset-card';
        btn.innerHTML =
          '<div class="preset-card-title">' + p.name + '</div>' +
          '<div class="preset-card-desc">' + p.desc + '</div>';
        btn.addEventListener('click', () => {
          this.app.sound.unlock();
          this.app.launchPreset(p.id, true);
        });
        strip.appendChild(btn);
      }

      // Setup Biome Select
      const selBiome = el('sel-biome');
      selBiome.innerHTML = D.BIOME_ORDER.map(id =>
        '<option value="' + id + '">' + D.BIOMES[id].name + '</option>'
      ).join('');

      // Setup Scale Select
      const selScale = el('sel-scale');
      selScale.innerHTML = Object.keys(C.BATTLE_SCALES).map(k =>
        '<option value="' + k + '">' + C.BATTLE_SCALES[k].label + '</option>'
      ).join('');

      // Setup Preset Select
      const selPreset = el('sel-preset');
      selPreset.innerHTML = '<option value="">— Custom —</option>' + D.PRESETS.map(p =>
        '<option value="' + p.id + '">' + p.name + '</option>'
      ).join('');
    }

    _bindEvents() {
      const app = this.app;

      el('btn-title-setup').addEventListener('click', () => { app.sound.unlock(); app.openSetup(); });
      el('btn-title-quick').addEventListener('click', () => { app.sound.unlock(); app.launchRandomBattle(); });

      el('btn-setup-home').addEventListener('click', () => app.openTitle());
      el('btn-setup-random').addEventListener('click', () => app.randomizeSetup());
      el('btn-launch-battle').addEventListener('click', () => { app.sound.unlock(); app.startConfiguredBattle(); });
      el('btn-toggle-drawers').addEventListener('click', () => {
        this.drawersHidden = !this.drawersHidden;
        el('army-drawer-0').classList.toggle('collapsed', this.drawersHidden);
        el('army-drawer-1').classList.toggle('collapsed', this.drawersHidden);
        el('btn-toggle-drawers').textContent = this.drawersHidden ? '⇄ Show Panels' : '⇄ Hide Panels';
      });

      el('sel-biome').addEventListener('change', (e) => {
        app.config.biomeId = e.target.value;
        el('sel-preset').value = '';
        app.rebuildSetupPreview();
      });
      el('sel-scale').addEventListener('change', (e) => {
        app.config.scale = e.target.value;
        el('sel-preset').value = '';
        app.rebuildDefaultArmies();
      });
      el('sel-preset').addEventListener('change', (e) => {
        if (e.target.value) app.launchPreset(e.target.value, false);
      });

      // Live Battle Controls
      el('btn-pause').addEventListener('click', () => app.togglePause());
      el('speed-buttons').querySelectorAll('button').forEach(btn => {
        btn.addEventListener('click', () => {
          app.setSpeed(parseFloat(btn.dataset.speed));
          this.syncControls();
        });
      });
      el('btn-cam-cinematic').addEventListener('click', () => {
        app.cam.cinematic = !app.cam.cinematic;
        app.cam.followUnitId = -1;
        this.syncControls();
      });
      el('btn-cam-fit').addEventListener('click', () => {
        app.cam.cinematic = false;
        app.cam.followUnitId = -1;
        app.cam.fitWorld(app.renderer.viewW, app.renderer.viewH);
        this.syncControls();
      });
      el('btn-audio').addEventListener('click', () => {
        app.sound.unlock();
        app.sound.toggleMute();
        this.syncControls();
      });
      el('btn-battle-rematch').addEventListener('click', () => { app.sound.unlock(); app.rematch(); });
      el('btn-battle-setup').addEventListener('click', () => app.openSetup());

      // Victory Buttons
      el('btn-vic-rematch').addEventListener('click', () => { app.sound.unlock(); app.rematch(); });
      el('btn-vic-random').addEventListener('click', () => { app.sound.unlock(); app.launchRandomBattle(); });
      el('btn-vic-setup').addEventListener('click', () => app.openSetup());

      window.addEventListener('resize', () => this.syncSetupDrawerOffset());
    }

    syncSetupDrawerOffset() {
      const topbar = el('setup-topbar');
      if (!topbar || topbar.classList.contains('hidden')) return;
      const topPx = Math.ceil(topbar.getBoundingClientRect().bottom + 10);
      el('army-drawer-0').style.top = topPx + 'px';
      el('army-drawer-1').style.top = topPx + 'px';
    }

    setMode(mode) {
      el('title-overlay').classList.toggle('hidden', mode !== 'title');
      el('setup-topbar').classList.toggle('hidden', mode !== 'setup');
      el('army-drawer-0').classList.toggle('hidden', mode !== 'setup');
      el('army-drawer-1').classList.toggle('hidden', mode !== 'setup');
      el('battle-topbar').classList.toggle('hidden', mode !== 'battle');
      el('battle-controls').classList.toggle('hidden', mode !== 'battle');
      el('victory-overlay').classList.toggle('hidden', mode !== 'victory');

      if (mode !== 'battle') {
        el('unit-inspector').classList.add('hidden');
      }
      if (mode === 'setup') {
        el('sel-biome').value = this.app.config.biomeId;
        el('sel-scale').value = this.app.config.scale;
        this.renderArmyDrawer(0);
        this.renderArmyDrawer(1);
        requestAnimationFrame(() => this.syncSetupDrawerOffset());
      }
      if (mode === 'battle') {
        this.syncBattleHeaderColors();
        this.syncControls();
      }
      if (mode === 'victory') {
        this.renderVictory();
      }
    }

    syncBattleHeaderColors() {
      const f0 = M.data.FACTIONS[this.app.sim.leftFaction];
      const f1 = M.data.FACTIONS[this.app.sim.rightFaction];
      const biome = M.data.BIOMES[this.app.sim.biomeId];
      el('hud-name-0').textContent = f0.shortName;
      el('hud-name-1').textContent = f1.shortName;
      el('hud-biome').textContent = biome.name;

      const e0 = el('hud-emblem-0');
      e0.textContent = EMBLEM_GLYPHS[f0.emblem] || '⚔';
      e0.style.background = f0.colors.primary;
      e0.style.borderColor = f0.colors.secondary;

      const e1 = el('hud-emblem-1');
      e1.textContent = EMBLEM_GLYPHS[f1.emblem] || '⚔';
      e1.style.background = f1.colors.primary;
      e1.style.borderColor = f1.colors.secondary;

      el('power-fill-0').style.background = 'linear-gradient(90deg,' + f0.colors.primary + ',' + f0.colors.secondary + ')';
      el('power-fill-1').style.background = 'linear-gradient(90deg,' + f1.colors.secondary + ',' + f1.colors.primary + ')';
    }

    syncControls() {
      el('btn-pause').textContent = this.app.paused ? '▶' : '⏸';
      el('btn-pause').classList.toggle('active', this.app.paused);
      el('btn-cam-cinematic').classList.toggle('active', this.app.cam.cinematic);
      el('btn-audio').textContent = this.app.sound.muted ? '🔇' : '🔊';
      el('speed-buttons').querySelectorAll('button').forEach(btn => {
        btn.classList.toggle('active', parseFloat(btn.dataset.speed) === this.app.speed);
      });
    }

    renderArmyDrawer(side) {
      const container = el('army-drawer-' + side);
      const app = this.app;
      const D = M.data;
      const C = M.const;
      const factionId = side === 0 ? app.config.leftFaction : app.config.rightFaction;
      const fac = D.FACTIONS[factionId];
      const squads = app.config.squads.filter(s => s.side === side);

      let totalUnits = 0;
      let totalCost = 0;
      for (const s of squads) {
        totalUnits += s.count;
        totalCost += s.count * D.UNITS[s.unitId].cost;
      }

      const nationOpts = D.FACTION_ORDER.map(fid =>
        '<option value="' + fid + '"' + (fid === factionId ? ' selected' : '') + '>' + D.FACTIONS[fid].name + '</option>'
      ).join('');

      const addOpts = fac.unitIds.map(uid => {
        const u = D.UNITS[uid];
        return '<option value="' + uid + '">' + u.name + ' (' + u.role + ', ' + u.cost + 'g)</option>';
      }).join('');

      const rowsHtml = squads.map(s => {
        const u = D.UNITS[s.unitId];
        const isSel = s.uid === app.selectedSquadUid;
        const formOpts = Object.keys(C.FORMATIONS).map(k =>
          '<option value="' + k + '"' + (s.formation === k ? ' selected' : '') + '>' + C.FORMATIONS[k].label + '</option>'
        ).join('');
        const ordOpts = Object.keys(C.ORDERS).map(k =>
          '<option value="' + k + '"' + (s.order === k ? ' selected' : '') + '>' + C.ORDERS[k].label + '</option>'
        ).join('');

        return (
          '<div class="squad-row' + (isSel ? ' selected' : '') + '" data-uid="' + s.uid + '">' +
            '<div class="squad-row-top">' +
              '<div class="squad-head-left">' +
                '<canvas class="squad-thumb" width="60" height="60" data-thumb="' + u.id + '"></canvas>' +
                '<div>' +
                  '<div><span class="squad-name">' + u.name + '</span><span class="squad-cost">' + u.cost + 'g</span></div>' +
                  '<div class="squad-role">' + u.role + ' · ' + M.utils.formatNum(s.count * u.cost) + ' pts</div>' +
                '</div>' +
              '</div>' +
              '<button class="btn-danger-icon" data-del="' + s.uid + '" title="Remove Squad">✕</button>' +
            '</div>' +
            '<div class="squad-controls">' +
              '<select data-form="' + s.uid + '">' + formOpts + '</select>' +
              '<select data-ord="' + s.uid + '">' + ordOpts + '</select>' +
              '<div class="squad-count-box">' +
                '<button class="cnt-btn" data-dec="' + s.uid + '">−</button>' +
                '<span>' + s.count + '</span>' +
                '<button class="cnt-btn" data-inc="' + s.uid + '">+</button>' +
              '</div>' +
            '</div>' +
          '</div>'
        );
      }).join('');

      container.innerHTML =
        '<div class="drawer-head" style="border-top: 3px solid ' + fac.colors.secondary + '">' +
          '<div class="drawer-title-row">' +
            '<span class="drawer-side-tag">' + (side === 0 ? 'WEST ARMY' : 'EAST ARMY') + '</span>' +
            '<span style="font-size:11px;color:' + fac.colors.glow + '">' + fac.title + '</span>' +
          '</div>' +
          '<div class="drawer-nation-row">' +
            '<span class="side-emblem" style="background:' + fac.colors.primary + ';border-color:' + fac.colors.secondary + '">' + (EMBLEM_GLYPHS[fac.emblem] || '⚔') + '</span>' +
            '<select id="sel-fac-' + side + '">' + nationOpts + '</select>' +
          '</div>' +
          '<div class="drawer-summary">' +
            '<span><strong>' + M.utils.formatNum(totalUnits) + '</strong> warriors</span>' +
            '<span>' + squads.length + ' squads</span>' +
            '<span>' + M.utils.formatNum(totalCost) + ' pts</span>' +
          '</div>' +
          '<div class="trait-chips">' +
            '<div class="chip-str">+ ' + fac.strengths[0] + '</div>' +
            '<div class="chip-wk">− ' + fac.weaknesses[1] + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="squad-list">' + rowsHtml + '</div>' +
        '<div class="drawer-footer">' +
          '<select id="sel-add-' + side + '">' + addOpts + '</select>' +
          '<button class="btn btn-gold" id="btn-add-' + side + '">+ Add</button>' +
        '</div>';

      // Bind drawer interactions
      container.querySelector('#sel-fac-' + side).addEventListener('change', (e) => {
        if (side === 0) app.config.leftFaction = e.target.value;
        else app.config.rightFaction = e.target.value;
        el('sel-preset').value = '';
        app.rebuildSideArmy(side);
      });
      container.querySelector('#btn-add-' + side).addEventListener('click', () => {
        const uid = container.querySelector('#sel-add-' + side).value;
        app.addSquad(side, uid);
      });

      container.querySelectorAll('.squad-row').forEach(row => {
        row.addEventListener('click', (e) => {
          if (e.target.tagName === 'SELECT' || e.target.tagName === 'BUTTON') return;
          app.selectedSquadUid = row.dataset.uid;
          this.renderArmyDrawer(0);
          this.renderArmyDrawer(1);
        });
      });
      container.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => app.removeSquad(b.dataset.del)));
      container.querySelectorAll('[data-dec]').forEach(b => b.addEventListener('click', () => app.adjustSquadCount(b.dataset.dec, -1)));
      container.querySelectorAll('[data-inc]').forEach(b => b.addEventListener('click', () => app.adjustSquadCount(b.dataset.inc, 1)));
      container.querySelectorAll('[data-form]').forEach(s => s.addEventListener('change', (e) => app.updateSquadProp(s.dataset.form, 'formation', e.target.value)));
      container.querySelectorAll('[data-ord]').forEach(s => s.addEventListener('change', (e) => app.updateSquadProp(s.dataset.ord, 'order', e.target.value)));

      // Paint miniature sprite thumbnails inside every squad card
      container.querySelectorAll('canvas[data-thumb]').forEach(cv => {
        const sp = M.sprites.getSprite(cv.dataset.thumb, 0, side === 0 ? 1 : -1);
        const pctx = cv.getContext('2d');
        pctx.imageSmoothingEnabled = false;
        pctx.clearRect(0, 0, 60, 60);
        const pad = 4;
        const sc = Math.min((60 - pad * 2) / sp.canvas.width, (60 - pad * 2) / sp.canvas.height);
        const dw = Math.round(sp.canvas.width * sc);
        const dh = Math.round(sp.canvas.height * sc);
        pctx.drawImage(sp.canvas, Math.round((60 - dw) * 0.5), Math.round((60 - dh) * 0.5), dw, dh);
      });

      this.syncBalanceBadge();
    }

    syncBalanceBadge() {
      const badge = el('setup-balance-badge');
      if (!badge) return;
      const D = M.data;
      let p0 = 0, p1 = 0;
      for (const s of this.app.config.squads) {
        const c = s.count * (D.UNITS[s.unitId] ? D.UNITS[s.unitId].cost : 0);
        if (s.side === 0) p0 += c;
        else p1 += c;
      }
      const hi = Math.max(1, p0, p1);
      const diffPct = Math.abs(p0 - p1) / hi;
      if (diffPct <= 0.08) {
        badge.className = 'balance-badge';
        badge.textContent = '⚖ Balanced · ' + M.utils.formatNum(p0) + ' vs ' + M.utils.formatNum(p1);
      } else {
        badge.className = 'balance-badge skewed';
        badge.textContent = '⚠ ' + M.utils.formatNum(p0) + ' vs ' + M.utils.formatNum(p1) + ' pts';
      }
    }

    updateBattleHUD(fps) {
      const sim = this.app.sim;
      const s0 = sim.stats.sides[0];
      const s1 = sim.stats.sides[1];
      const totalP = Math.max(1, s0.alivePower + s1.alivePower);
      const pct0 = (s0.alivePower / totalP) * 100;

      el('hud-alive-0').textContent = M.utils.formatNum(s0.alive);
      el('hud-start-0').textContent = M.utils.formatNum(s0.startCount);
      el('hud-alive-1').textContent = M.utils.formatNum(s1.alive);
      el('hud-start-1').textContent = M.utils.formatNum(s1.startCount);
      el('power-fill-0').style.width = pct0.toFixed(1) + '%';
      el('power-fill-1').style.width = (100 - pct0).toFixed(1) + '%';

      const secs = Math.floor(sim.time);
      const mm = String(Math.floor(secs / 60)).padStart(2, '0');
      const ss = String(secs % 60).padStart(2, '0');
      el('hud-timer').textContent = mm + ':' + ss;
      el('hud-kills').textContent = M.utils.formatNum(sim.stats.totalKills) + ' slain';
      el('hud-fps').textContent = Math.round(fps) + ' fps';

      // Refresh selected unit inspector live
      this.renderInspector();
    }

    renderInspector() {
      const box = el('unit-inspector');
      const id = this.app.selectedUnitId;
      if (!id || this.app.mode !== 'battle') {
        box.classList.add('hidden');
        return;
      }
      const u = this.app.sim.units.find(x => x.id === id);
      if (!u) {
        box.classList.add('hidden');
        return;
      }
      const def = u.def;
      const fac = M.data.FACTIONS[def.faction];
      const hpPct = Math.max(0, Math.min(100, (u.hp / u.maxHp) * 100));
      const morPct = Math.max(0, Math.min(100, (u.morale / u.maxMorale) * 100));
      const resChips = [];
      for (const [k, v] of Object.entries(def.resists || {})) {
        if (v < 0.85) resChips.push('<span class="tag-pill tag-resist">' + k + ' ' + (v === 0 ? 'immune' : Math.round((1 - v) * 100) + '% res') + '</span>');
        else if (v > 1.15) resChips.push('<span class="tag-pill tag-weak">' + k + ' +' + Math.round((v - 1) * 100) + '% dmg</span>');
      }
      const spellChips = (def.spells || []).map(sid => {
        const sp = M.data.SPELLS[sid];
        return sp ? '<span class="tag-pill tag-spell">✦ ' + sp.name + '</span>' : '';
      }).join('');
      const traitChips = (def.traits || []).map(t => '<span class="tag-pill">' + formatTrait(t) + '</span>').join('');

      const following = this.app.cam.followUnitId === u.id;
      box.classList.remove('hidden');
      box.innerHTML =
        '<div class="ins-head">' +
          '<div class="ins-head-left">' +
            '<canvas id="ins-portrait-cv" class="ins-portrait" width="96" height="96"></canvas>' +
            '<div>' +
              '<div class="ins-name">' + def.name + (u.alive ? '' : ' (Fallen)') + '</div>' +
              '<div class="ins-sub" style="color:' + fac.colors.glow + '">' + fac.shortName + ' · ' + def.role.toUpperCase() + (u.routing ? ' · ROUTING!' : '') + '</div>' +
            '</div>' +
          '</div>' +
          '<button class="btn-danger-icon" id="ins-close">✕</button>' +
        '</div>' +
        '<div class="bar-row">' +
          '<div class="bar-label"><span>Health</span><span>' + Math.max(0, Math.round(u.hp)) + ' / ' + u.maxHp + '</span></div>' +
          '<div class="bar-bg"><div class="bar-fill" style="width:' + hpPct + '%;background:' + (u.side === 0 ? '#e8be5a' : '#ff6b57') + '"></div></div>' +
        '</div>' +
        (u.maxEnergyShield > 0 ?
          '<div class="bar-row">' +
            '<div class="bar-label"><span>Energy Shield</span><span>' + Math.round(u.energyShield) + ' / ' + u.maxEnergyShield + '</span></div>' +
            '<div class="bar-bg"><div class="bar-fill" style="width:' + (u.energyShield / u.maxEnergyShield * 100) + '%;background:#4ff2ff"></div></div>' +
          '</div>' : '') +
        '<div class="bar-row">' +
          '<div class="bar-label"><span>Morale</span><span>' + (u.fearless ? 'Fearless' : Math.max(0, Math.round(u.morale))) + '</span></div>' +
          '<div class="bar-bg"><div class="bar-fill" style="width:' + (u.fearless ? 100 : morPct) + '%;background:#63d6ff"></div></div>' +
        '</div>' +
        (u.maxMana > 0 ?
          '<div class="bar-row">' +
            '<div class="bar-label"><span>Mana</span><span>' + Math.round(u.mana) + ' / ' + u.maxMana + '</span></div>' +
            '<div class="bar-bg"><div class="bar-fill" style="width:' + (u.mana / u.maxMana * 100) + '%;background:#b08aff"></div></div>' +
          '</div>' : '') +
        '<div class="ins-stats">' +
          '<div><div class="ins-stat-val">' + def.attack + '</div><div class="ins-stat-lbl">' + def.damageType + '</div></div>' +
          '<div><div class="ins-stat-val">' + def.armor + '</div><div class="ins-stat-lbl">Armor</div></div>' +
          '<div><div class="ins-stat-val">' + u.kills + '</div><div class="ins-stat-lbl">Kills</div></div>' +
        '</div>' +
        '<div class="ins-tags">' + traitChips + resChips.join('') + spellChips + '</div>' +
        '<div style="display:flex;gap:6px;margin-top:8px">' +
          '<button class="btn btn-xs ' + (following ? 'btn-gold' : 'btn-dark') + '" id="ins-follow" style="flex:1">' + (following ? 'Following Cam' : '🎥 Follow Unit') + '</button>' +
        '</div>';

      // Draw crisp miniature sprite portrait into inspector canvas
      const pcv = box.querySelector('#ins-portrait-cv');
      if (pcv) {
        const pctx = pcv.getContext('2d');
        pctx.imageSmoothingEnabled = false;
        pctx.clearRect(0, 0, 96, 96);
        const sp = M.sprites.getSprite(u.unitId, 0, 1);
        const pad = 6;
        const scale = Math.min((96 - pad * 2) / sp.canvas.width, (96 - pad * 2) / sp.canvas.height);
        const dw = Math.round(sp.canvas.width * scale);
        const dh = Math.round(sp.canvas.height * scale);
        pctx.drawImage(sp.canvas, Math.round((96 - dw) * 0.5), Math.round((96 - dh) * 0.5), dw, dh);
      }

      box.querySelector('#ins-close').addEventListener('click', () => {
        this.app.selectedUnitId = -1;
        this.app.cam.followUnitId = -1;
        box.classList.add('hidden');
      });
      box.querySelector('#ins-follow').addEventListener('click', () => {
        this.app.cam.cinematic = false;
        this.app.cam.followUnitId = following ? -1 : u.id;
        this.syncControls();
      });
    }

    renderVictory() {
      const sim = this.app.sim;
      const f0 = M.data.FACTIONS[sim.leftFaction];
      const f1 = M.data.FACTIONS[sim.rightFaction];
      const s0 = sim.stats.sides[0];
      const s1 = sim.stats.sides[1];

      const secs = Math.floor(sim.time);
      const dur = String(Math.floor(secs / 60)).padStart(2, '0') + ':' + String(secs % 60).padStart(2, '0');
      const verbFor = (fac) => (fac.id === 'mechs' || fac.id === 'xenos') ? ' Triumphs!' : (fac.name.endsWith('s') || fac.id === 'undead') ? ' Triumph!' : ' Triumphs!';

      if (sim.winner === 0) {
        el('vic-subtitle').textContent = 'WEST VICTORY · ' + dur;
        el('vic-title').textContent = f0.name + verbFor(f0);
      } else if (sim.winner === 1) {
        el('vic-subtitle').textContent = 'EAST VICTORY · ' + dur;
        el('vic-title').textContent = f1.name + verbFor(f1);
      } else {
        el('vic-subtitle').textContent = 'MUTUAL ANNIHILATION · ' + dur;
        el('vic-title').textContent = 'A Bloody Stalemate';
      }

      const boxHtml = (f, s, foeS) => {
        const lost = Math.max(0, s.startCount - s.alive - s.routed);
        return (
          '<div class="vic-box" style="border-top:3px solid ' + f.colors.secondary + '">' +
            '<strong style="color:' + f.colors.glow + ';font-size:14px">' + f.name + '</strong><br/>' +
            'Survivors: <strong>' + M.utils.formatNum(s.alive) + '</strong> / ' + M.utils.formatNum(s.startCount) + '<br/>' +
            'Own Fallen: ' + M.utils.formatNum(lost) + '<br/>' +
            'Own Fled / Routed: ' + M.utils.formatNum(s.routed) + '<br/>' +
            'Kills Scored: <strong>' + M.utils.formatNum(s.killed) + '</strong><br/>' +
            'Damage Dealt: ' + M.utils.formatNum(s.dmgDealt) + ' · Spells: ' + M.utils.formatNum(s.spellsCast) +
          '</div>'
        );
      };
      el('vic-stats').innerHTML = boxHtml(f0, s0, s1) + boxHtml(f1, s1, s0);

      const mvps = sim.getTopUnits(6);
      el('vic-mvps').innerHTML = mvps.length
        ? mvps.map(u => {
            const fc = M.data.FACTIONS[u.def.faction].colors.glow;
            return '<div class="mvp-item"><span style="color:' + fc + '">' + u.def.name + '</span><span>' + u.kills + ' kills · ' + M.utils.formatNum(u.dmgDealt) + ' dmg</span></div>';
          }).join('')
        : '<div class="muted" style="grid-column:1/-1">No heroes recorded.</div>';
    }
  }

  M.UIController = UIController;
})(window.Mythos = window.Mythos || {});
