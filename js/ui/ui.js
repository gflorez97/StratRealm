/* ============================================================
   StratRealm — UI Controller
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
    torii: '⛩',
    cross: '✠',
    saber: '⟐',
    dino: '◈',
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

  const DMG_COLORS = {
    fire: '#ff9652',
    frost: '#7ee8ff',
    sacred: '#ffe27a',
    poison: '#98ef6e',
    arcane: '#cf98ff',
    pierce: '#eee6d4',
    slash: '#f3ebd8',
    blunt: '#dcd0be'
  };

  const ROLE_ICONS = {
    pike: '▲',
    infantry: '⚔',
    ranged: '◎',
    cavalry: '»',
    chariot: '◆',
    flying: '✧',
    titan: '♛',
    mage: '✦'
  };

  const SHORT_TRAITS = {
    antiLarge: 'VS BIG',
    disciplined: 'STEADY',
    brace: 'BRACE',
    armorPierce: 'AP',
    charge: 'CHARGE',
    mounted: 'MOUNT',
    flying: 'FLY',
    fearless: 'BRAVE',
    sacredAura: 'AURA',
    cleave: 'CLEAVE',
    fear: 'FEAR',
    terror: 'TERROR',
    construct: 'MECH',
    large: 'GIANT',
    stomp: 'STOMP',
    caster: 'CAST',
    frenzy: 'FRENZY',
    chill: 'CHILL',
    undead: 'UNDEAD',
    poisonHit: 'VENOM',
    agile: 'AGILE',
    regen: 'REGEN',
    fireDeath: 'BLAST',
    demon: 'DEMON',
    aoeShot: 'SPLASH'
  };

  const TIER_RANK = { common: 0, uncommon: 1, rare: 2, mythic: 3 };
  const ROLE_RANK = { pike: 0, infantry: 1, ranged: 2, cavalry: 3, chariot: 4, flying: 5, mage: 6, titan: 7 };
  const TIER_TINTS = {
    common: '#6d727c',
    uncommon: '#22a360',
    rare: '#2e6ef0',
    mythic: '#eba014'
  };

  function getUnitTier(def) {
    if (def.role === 'titan' || def.cost >= 140) return { key: 'mythic', label: 'LEGENDARY', pips: '★' };
    if (def.cost >= 65 || def.role === 'mage') return { key: 'rare', label: 'RARE', pips: '◆◆◆' };
    if (def.cost >= 22) return { key: 'uncommon', label: 'UNCOMMON', pips: '◆◆' };
    return { key: 'common', label: 'COMMON', pips: '◆' };
  }

  function compareUnitsLogically(ua, ub) {
    const ta = TIER_RANK[getUnitTier(ua).key];
    const tb = TIER_RANK[getUnitTier(ub).key];
    if (ta !== tb) return ta - tb;
    if (ua.cost !== ub.cost) return ua.cost - ub.cost;
    const ra = ROLE_RANK[ua.role] !== undefined ? ROLE_RANK[ua.role] : 9;
    const rb = ROLE_RANK[ub.role] !== undefined ? ROLE_RANK[ub.role] : 9;
    if (ra !== rb) return ra - rb;
    return ua.name.localeCompare(ub.name);
  }

  function sortUnitIdsLogically(unitIds) {
    const U = M.data.UNITS;
    return unitIds.slice().sort((a, b) => compareUnitsLogically(U[a], U[b]));
  }

  function sortSquadsLogically(squads) {
    const U = M.data.UNITS;
    return squads.slice().sort((a, b) => {
      const cmp = compareUnitsLogically(U[a.unitId], U[b.unitId]);
      if (cmp !== 0) return cmp;
      return String(a.uid).localeCompare(String(b.uid));
    });
  }

  function mixHex(hexA, hexB, t) {
    const a = M.utils.hexToRgb(hexA);
    const b = M.utils.hexToRgb(hexB);
    const ch = (x, y) => Math.round(x + (y - x) * t).toString(16).padStart(2, '0');
    return '#' + ch(a.r, b.r) + ch(a.g, b.g) + ch(a.b, b.b);
  }

  function hashSeed(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  /* Paint a crisp retro 16-bit dithered card backdrop + integer-scaled pixel sprite */
  function paintCardArt(canvas, unitId, fac, def, pose, facing, isWide) {
    if (!canvas || !def || !fac) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, w, h);

    const px = isWide ? 2 : 2;
    const gw = Math.ceil(w / px);
    const gh = Math.ceil(h / px);
    const horizon = Math.round(gh * (isWide ? 0.72 : 0.74));
    const seed = hashSeed(unitId);

    const tier = getUnitTier(def);
    const tierTint = TIER_TINTS[tier.key] || '#3a342a';
    const skyTop = mixHex(mixHex(fac.colors.banner || fac.colors.primary, '#090b12', 0.58), tierTint, 0.22);
    const skyMid = mixHex(mixHex(fac.colors.primary, '#11131e', 0.42), tierTint, 0.20);
    const skyLow = mixHex(mixHex(fac.colors.secondary || fac.colors.glow, '#1b1d2b', 0.52), tierTint, 0.16);
    const groundCol = mixHex(mixHex(fac.colors.banner || fac.colors.primary, '#141216', 0.72), tierTint, 0.20);
    const groundHi = mixHex(fac.colors.secondary || '#d4aa4a', '#242024', 0.5);
    const mtnCol = mixHex(skyTop, '#07080d', 0.42);
    const glowCol = fac.colors.glow || fac.colors.secondary || '#ffe074';
    const isMythic = tier.key === 'mythic';

    // Sky color bands
    for (let y = 0; y < horizon; y++) {
      const f = y / Math.max(1, horizon);
      let col = skyTop;
      if (f > 0.74) col = skyLow;
      else if (f > 0.40) col = skyMid;
      // Bayer-style checkerboard dither transitions
      if (f >= 0.34 && f <= 0.42) {
        for (let x = 0; x < gw; x++) {
          ctx.fillStyle = ((x + y) & 1) === 0 ? skyTop : skyMid;
          ctx.fillRect(x * px, y * px, px, px);
        }
      } else if (f >= 0.68 && f <= 0.76) {
        for (let x = 0; x < gw; x++) {
          ctx.fillStyle = ((x + y) & 1) === 0 ? skyMid : skyLow;
          ctx.fillRect(x * px, y * px, px, px);
        }
      } else {
        ctx.fillStyle = col;
        ctx.fillRect(0, y * px, w, px);
      }
    }

    // Subtle pixel aura halo behind titans & mages
    if (isMythic || def.role === 'mage' || def.role === 'flying') {
      const cx = gw * 0.5;
      const cy = horizon * 0.62;
      const maxR = isWide ? 19 : 11;
      for (let y = 0; y < horizon; y++) {
        for (let x = 0; x < gw; x++) {
          const d = Math.hypot((x - cx) * (isWide ? 0.78 : 1), y - cy);
          if (d < maxR && ((x + y) & 1) === 0) {
            ctx.globalAlpha = (1 - d / maxR) * (isMythic ? 0.32 : 0.2);
            ctx.fillStyle = glowCol;
            ctx.fillRect(x * px, y * px, px, px);
          }
        }
      }
      ctx.globalAlpha = 1;
    }

    // Distant jagged pixel horizon ridge
    ctx.fillStyle = mtnCol;
    for (let x = 0; x < gw; x++) {
      const wave = Math.sin(x * (isWide ? 0.14 : 0.26) + (seed % 11)) * 2.5
        + Math.cos(x * 0.37 + (seed % 7)) * 1.4;
      const topY = horizon - 3 - Math.max(0, Math.round(wave + 2));
      ctx.fillRect(x * px, topY * px, px, (horizon - topY) * px);
    }

    // Twinkling stars / embers / frost specks
    const speckCount = isWide ? 18 : 7;
    const speckCol = def.damageType === 'fire' ? '#ffaa58'
      : def.damageType === 'frost' ? '#a5f5ff'
      : def.damageType === 'poison' ? '#a8ff78'
      : def.damageType === 'arcane' ? '#e1a8ff'
      : (def.energyShield > 0 ? '#8ef8ff' : '#fff0be');
    for (let i = 0; i < speckCount; i++) {
      const sx = ((seed + i * 73) % (gw - 2)) + 1;
      const sy = ((seed + i * 41) % Math.max(2, horizon - 6)) + 1;
      ctx.globalAlpha = (i % 3 === 0) ? 0.85 : 0.45;
      ctx.fillStyle = (i % 4 === 0) ? '#ffffff' : speckCol;
      ctx.fillRect(sx * px, sy * px, px, px);
    }
    ctx.globalAlpha = 1;

    // Ground stage band + highlight edge
    ctx.fillStyle = groundCol;
    ctx.fillRect(0, horizon * px, w, (gh - horizon) * px);
    ctx.fillStyle = groundHi;
    ctx.fillRect(0, horizon * px, w, px);
    // Scattered ground stone pebbles
    for (let i = 0; i < (isWide ? 16 : 6); i++) {
      const gx = (seed + i * 31) % gw;
      const gy = horizon + 2 + ((seed + i * 17) % Math.max(1, gh - horizon - 2));
      ctx.fillStyle = (i % 2 === 0) ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.28)';
      ctx.fillRect(gx * px, gy * px, px, px);
    }

    // Contact shadow beneath sprite
    ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
    const shW = Math.round(w * (def.role === 'titan' ? 0.56 : 0.42));
    const shH = isWide ? 6 : 4;
    ctx.fillRect(Math.round((w - shW) * 0.5), horizon * px + (isWide ? 5 : 2), shW, shH);

    // Composite crisp integer-scaled sprite!
    const sp = M.sprites.getSprite(unitId, pose, facing);
    const padX = isWide ? 8 : 3;
    const padTop = isWide ? 6 : 3;
    const padBot = isWide ? 6 : 3;
    const availW = w - padX * 2;
    const availH = h - padTop - padBot;
    let sc = Math.floor(Math.min(availW / sp.canvas.width, availH / sp.canvas.height));
    if (sc < 1) sc = Math.min(availW / sp.canvas.width, availH / sp.canvas.height);
    // Cap tiny humanoids on wide cards so they look heroic without overwhelming the horizon
    if (isWide && sc > 3) sc = 3;
    const dw = Math.round(sp.canvas.width * sc);
    const dh = Math.round(sp.canvas.height * sc);
    const dx = Math.round((w - dw) * 0.5);
    const floorY = horizon * px + (isWide ? 10 : 7);
    const dy = Math.max(padTop, Math.min(h - dh - 2, floorY - dh));
    ctx.drawImage(sp.canvas, dx, dy, dw, dh);
  }

  function formatTrait(t) {
    return TRAIT_LABELS[t] || t.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase());
  }

  function el(id) { return document.getElementById(id); }

  class UIController {
    constructor(app) {
      this.app = app;
      this.drawersHidden = false;
      this.mobileTab = '0'; // '0' (West) | '1' (East) | 'map'
      this.deckSide = null;
      this.deckSpotlight = null;
      this.deckHoverUnit = null;
      this.deckHoverPose = 0;
      this._deckAnimTimer = null;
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
      window.addEventListener('keydown', (e) => {
        if (e.code === 'Escape' && this.deckSide !== null) {
          this.closeCardDeck();
        }
      });

      const mobTabs = el('mobile-drawer-tabs');
      if (mobTabs) {
        mobTabs.querySelectorAll('[data-mob-tab]').forEach(btn => {
          btn.addEventListener('click', () => {
            this.mobileTab = btn.dataset.mobTab;
            this.syncMobileTabs();
          });
        });
      }
    }

    syncMobileTabs() {
      const mobTabs = el('mobile-drawer-tabs');
      const d0 = el('army-drawer-0');
      const d1 = el('army-drawer-1');
      if (!mobTabs || !d0 || !d1) return;
      const isMobile = window.innerWidth <= 768;
      if (!isMobile) {
        d0.classList.remove('mob-hidden');
        d1.classList.remove('mob-hidden');
        return;
      }
      const f0 = M.data.FACTIONS[this.app.config.leftFaction];
      const f1 = M.data.FACTIONS[this.app.config.rightFaction];
      const t0 = el('mob-tab-0');
      const t1 = el('mob-tab-1');
      if (t0) t0.textContent = '◀ ' + (f0 ? f0.shortName : 'WEST');
      if (t1) t1.textContent = (f1 ? f1.shortName : 'EAST') + ' ▶';
      mobTabs.querySelectorAll('[data-mob-tab]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mobTab === this.mobileTab);
      });
      d0.classList.toggle('mob-hidden', this.mobileTab !== '0');
      d1.classList.toggle('mob-hidden', this.mobileTab !== '1');
    }

    syncSetupDrawerOffset() {
      const topbar = el('setup-topbar');
      if (!topbar || topbar.classList.contains('hidden')) return;
      if (window.innerWidth <= 768) {
        el('army-drawer-0').style.top = '';
        el('army-drawer-1').style.top = '';
        const mobTabs = el('mobile-drawer-tabs');
        if (mobTabs) mobTabs.style.top = Math.ceil(topbar.getBoundingClientRect().bottom + 6) + 'px';
        this.syncMobileTabs();
        return;
      }
      const topPx = Math.ceil(topbar.getBoundingClientRect().bottom + 10);
      el('army-drawer-0').style.top = topPx + 'px';
      el('army-drawer-1').style.top = topPx + 'px';
      this.syncMobileTabs();
    }

    setMode(mode) {
      el('title-overlay').classList.toggle('hidden', mode !== 'title');
      el('setup-topbar').classList.toggle('hidden', mode !== 'setup');
      el('mobile-drawer-tabs').classList.toggle('hidden', mode !== 'setup');
      el('army-drawer-0').classList.toggle('hidden', mode !== 'setup');
      el('army-drawer-1').classList.toggle('hidden', mode !== 'setup');
      el('battle-topbar').classList.toggle('hidden', mode !== 'battle');
      el('battle-controls').classList.toggle('hidden', mode !== 'battle');
      el('victory-overlay').classList.toggle('hidden', mode !== 'victory');

      if (mode !== 'battle') {
        el('unit-inspector').classList.add('hidden');
      }
      if (mode !== 'setup') {
        this.closeCardDeck();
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
      const prevList = container.querySelector('.squad-list');
      const prevScroll = prevList ? prevList.scrollTop : 0;
      const app = this.app;
      const D = M.data;
      const C = M.const;
      const factionId = side === 0 ? app.config.leftFaction : app.config.rightFaction;
      const fac = D.FACTIONS[factionId];
      const squads = sortSquadsLogically(app.config.squads.filter(s => s.side === side));

      let totalUnits = 0;
      let totalCost = 0;
      for (const s of squads) {
        totalUnits += s.count;
        totalCost += s.count * D.UNITS[s.unitId].cost;
      }

      const nationOpts = D.FACTION_ORDER.map(fid =>
        '<option value="' + fid + '"' + (fid === factionId ? ' selected' : '') + '>' + D.FACTIONS[fid].name + '</option>'
      ).join('');

      const rowsHtml = squads.map(s => {
        const u = D.UNITS[s.unitId];
        const tier = getUnitTier(u);
        const isSel = s.uid === app.selectedSquadUid;
        const dmgCol = DMG_COLORS[u.damageType] || '#eee6d4';
        const roleIcon = ROLE_ICONS[u.role] || '⚔';
        const formOpts = Object.keys(C.FORMATIONS).map(k =>
          '<option value="' + k + '"' + (s.formation === k ? ' selected' : '') + '>' + C.FORMATIONS[k].label + '</option>'
        ).join('');
        const ordOpts = Object.keys(C.ORDERS).map(k =>
          '<option value="' + k + '"' + (s.order === k ? ' selected' : '') + '>' + C.ORDERS[k].label + '</option>'
        ).join('');

        // Dynamic 4th stat slot tailored to the unit archetype
        let s4k = 'SPD', s4v = u.speed, s4c = '#c9e0f5';
        if (u.energyShield > 0) { s4k = 'SHD'; s4v = u.energyShield; s4c = '#6ef5ff'; }
        else if (u.mana > 0) { s4k = 'MP'; s4v = u.mana; s4c = '#cf9eff'; }
        else if (u.range >= 100) { s4k = 'RNG'; s4v = u.range; s4c = '#ffe082'; }

        // Up to 2 crisp micro-badges highlighting signature traits/spells
        const badges = [];
        if (u.spells && u.spells.length > 0) badges.push('<span class="px-badge spell">✦ ' + u.spells.length + ' SPL</span>');
        if (u.energyShield > 0) badges.push('<span class="px-badge shield">E-SHD</span>');
        for (const t of (u.traits || [])) {
          if (badges.length >= 2) break;
          if (t === 'caster') continue;
          const lbl = SHORT_TRAITS[t];
          if (lbl) badges.push('<span class="px-badge">' + lbl + '</span>');
        }

        return (
          '<div class="squad-card tier-' + tier.key + (isSel ? ' selected' : '') + '" data-uid="' + s.uid + '">' +
            '<div class="sc-head">' +
              '<div class="sc-title-wrap">' +
                '<span class="rarity-pip" title="' + tier.label + '">' + tier.pips[0] + '</span>' +
                '<span class="sc-name" title="' + u.name + '">' + u.name + '</span>' +
              '</div>' +
              '<div class="sc-head-right">' +
                '<span class="cost-gem">' + u.cost + 'g</span>' +
                '<button class="sc-icon-btn" data-inspect-card="' + u.id + '" title="Inspect Unit Card">?</button>' +
                '<button class="sc-icon-btn del" data-del="' + s.uid + '" title="Remove Squad">✕</button>' +
              '</div>' +
            '</div>' +
            '<div class="sc-body">' +
              '<div class="sc-art-frame">' +
                '<canvas class="squad-thumb" width="72" height="72" data-thumb="' + u.id + '"></canvas>' +
              '</div>' +
              '<div class="sc-info">' +
                '<div class="sc-type-row">' +
                  '<span class="sc-role">' + roleIcon + ' ' + u.role + '</span>' +
                  '<span class="sc-total">' + M.utils.formatNum(s.count * u.cost) + ' PTS</span>' +
                '</div>' +
                '<div class="sc-stat-grid">' +
                  '<div class="sc-stat"><span class="sc-stat-k">HP</span><span class="sc-stat-v">' + u.hp + '</span></div>' +
                  '<div class="sc-stat"><span class="sc-stat-k">ATK</span><span class="sc-stat-v" style="color:' + dmgCol + '">' + u.attack + '</span></div>' +
                  '<div class="sc-stat"><span class="sc-stat-k">ARM</span><span class="sc-stat-v">' + u.armor + '</span></div>' +
                  '<div class="sc-stat"><span class="sc-stat-k">' + s4k + '</span><span class="sc-stat-v" style="color:' + s4c + '">' + s4v + '</span></div>' +
                '</div>' +
                '<div class="sc-traits">' + badges.join('') + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="sc-controls">' +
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
            '<span class="drawer-side-tag">' + (side === 0 ? 'WEST REALM' : 'EAST REALM') + '</span>' +
            '<span class="drawer-realm-sub" style="color:' + fac.colors.glow + '">' + fac.title + '</span>' +
          '</div>' +
          '<div class="drawer-nation-row">' +
            '<span class="side-emblem" style="background:' + fac.colors.primary + ';border-color:' + fac.colors.secondary + '">' + (EMBLEM_GLYPHS[fac.emblem] || '⚔') + '</span>' +
            '<select id="sel-fac-' + side + '">' + nationOpts + '</select>' +
          '</div>' +
          '<div class="drawer-summary">' +
            '<span><strong>' + M.utils.formatNum(totalUnits) + '</strong> units</span>' +
            '<span>' + squads.length + ' squads</span>' +
            '<span><strong>' + M.utils.formatNum(totalCost) + '</strong> pts</span>' +
          '</div>' +
          '<div class="trait-chips">' +
            '<div class="chip-str">+ ' + fac.strengths[0] + '</div>' +
            '<div class="chip-wk">− ' + fac.weaknesses[0] + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="squad-list">' +
          (squads.length > 0
            ? rowsHtml
            : '<div class="empty-army-msg">' +
                '<div class="empty-army-title">NO UNITS DEPLOYED</div>' +
                '<div class="empty-army-sub">Tap <strong>DRAFT</strong> below to add squads or single units one by one.</div>' +
              '</div>') +
        '</div>' +
        '<div class="drawer-footer">' +
          '<button type="button" class="btn-pixel-draft" id="btn-open-deck-' + side + '">🃏 DRAFT (' + fac.unitIds.length + ')</button>' +
          '<button type="button" class="btn-pixel-clear" id="btn-clear-side-' + side + '"' + (squads.length === 0 ? ' disabled' : '') + ' title="Remove all squads from this army">✕ CLEAR</button>' +
        '</div>';

      // Bind drawer interactions
      container.querySelector('#sel-fac-' + side).addEventListener('change', (e) => {
        if (side === 0) app.config.leftFaction = e.target.value;
        else app.config.rightFaction = e.target.value;
        el('sel-preset').value = '';
        app.rebuildSideArmy(side);
      });
      container.querySelector('#btn-open-deck-' + side).addEventListener('click', () => {
        this.openCardDeck(side, null);
      });
      container.querySelector('#btn-clear-side-' + side).addEventListener('click', () => {
        if (squads.length === 0) return;
        app.clearSideArmy(side);
      });

      container.querySelectorAll('.squad-card').forEach(row => {
        row.addEventListener('click', (e) => {
          if (e.target.closest('select, button')) return;
          app.selectedSquadUid = row.dataset.uid;
          this.renderArmyDrawer(0);
          this.renderArmyDrawer(1);
        });
      });
      container.querySelectorAll('[data-inspect-card]').forEach(b => b.addEventListener('click', () => {
        this.openCardDeck(side, b.dataset.inspectCard);
      }));
      container.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => app.removeSquad(b.dataset.del)));
      container.querySelectorAll('[data-dec]').forEach(b => b.addEventListener('click', () => app.adjustSquadCount(b.dataset.dec, -1)));
      container.querySelectorAll('[data-inc]').forEach(b => b.addEventListener('click', () => app.adjustSquadCount(b.dataset.inc, 1)));
      container.querySelectorAll('[data-form]').forEach(s => s.addEventListener('change', (e) => app.updateSquadProp(s.dataset.form, 'formation', e.target.value)));
      container.querySelectorAll('[data-ord]').forEach(s => s.addEventListener('change', (e) => app.updateSquadProp(s.dataset.ord, 'order', e.target.value)));

      // Paint retro dithered backdrops + integer-scaled pixel sprites inside every squad card
      container.querySelectorAll('canvas[data-thumb]').forEach(cv => {
        const uid = cv.dataset.thumb;
        paintCardArt(cv, uid, fac, D.UNITS[uid], 0, side === 0 ? 1 : -1, false);
      });

      const newList = container.querySelector('.squad-list');
      if (newList && prevScroll > 0) newList.scrollTop = prevScroll;

      this.syncBalanceBadge();
      this.syncMobileTabs();
    }

    openCardDeck(side, spotlightUnitId) {
      this.deckSide = side;
      this.deckSpotlight = spotlightUnitId || null;
      this.deckHoverUnit = null;
      this.deckHoverPose = 0;
      const overlay = el('card-deck-overlay');
      if (!overlay) return;
      overlay.classList.remove('hidden');
      this.renderCardDeck();
      this._startDeckAnim();
    }

    closeCardDeck() {
      this._stopDeckAnim();
      this.deckSide = null;
      this.deckSpotlight = null;
      this.deckHoverUnit = null;
      const overlay = el('card-deck-overlay');
      if (overlay) {
        overlay.classList.add('hidden');
        overlay.innerHTML = '';
      }
    }

    _startDeckAnim() {
      this._stopDeckAnim();
      this._deckAnimTimer = setInterval(() => {
        if (this.deckSide === null || !this.deckHoverUnit) return;
        this.deckHoverPose = this.deckHoverPose ? 0 : 1;
        const overlay = el('card-deck-overlay');
        if (!overlay) return;
        const cv = overlay.querySelector('canvas[data-deck-art="' + this.deckHoverUnit + '"]');
        if (!cv) return;
        const fid = this.deckSide === 0 ? this.app.config.leftFaction : this.app.config.rightFaction;
        const fac = M.data.FACTIONS[fid];
        const def = M.data.UNITS[this.deckHoverUnit];
        paintCardArt(cv, def.id, fac, def, this.deckHoverPose, this.deckSide === 0 ? 1 : -1, true);
      }, 300);
    }

    _stopDeckAnim() {
      if (this._deckAnimTimer) {
        clearInterval(this._deckAnimTimer);
        this._deckAnimTimer = null;
      }
    }

    renderCardDeck() {
      const overlay = el('card-deck-overlay');
      if (!overlay || this.deckSide === null) return;
      const app = this.app;
      const D = M.data;
      const C = M.const;
      const side = this.deckSide;
      const fid = side === 0 ? app.config.leftFaction : app.config.rightFaction;
      const fac = D.FACTIONS[fid];
      const scale = C.BATTLE_SCALES[app.config.scale] || C.BATTLE_SCALES.standard;
      const budget = scale.budget || 5000;
      const sideSquads = app.config.squads.filter(s => s.side === side);
      const spent = sideSquads.reduce((sum, s) => sum + s.count * D.UNITS[s.unitId].cost, 0);

      const squadCountsByUnit = {};
      for (const s of sideSquads) {
        squadCountsByUnit[s.unitId] = (squadCountsByUnit[s.unitId] || 0) + 1;
      }

      const orderedUnitIds = sortUnitIdsLogically(fac.unitIds);
      const cardsHtml = orderedUnitIds.map(uid => {
        const u = D.UNITS[uid];
        const tier = getUnitTier(u);
        const draftQty = Math.max(1, Math.round((budget * 0.10) / u.cost));
        const inArmy = squadCountsByUnit[uid] || 0;
        const dmgCol = DMG_COLORS[u.damageType] || '#eee6d4';
        const roleIcon = ROLE_ICONS[u.role] || '⚔';
        const isSpot = this.deckSpotlight === uid;

        // Collect trait, resist, weakness & spell badges
        const tags = [];
        for (const t of (u.traits || [])) {
          if (tags.length >= 3) break;
          tags.push('<span class="px-badge">' + (SHORT_TRAITS[t] || formatTrait(t)) + '</span>');
        }
        const resEntries = Object.entries(u.resists || {});
        for (const [k, v] of resEntries) {
          if (v < 0.85) { tags.push('<span class="px-badge resist">+' + k + ' ' + Math.round((1 - v) * 100) + '%</span>'); break; }
        }
        for (const [k, v] of resEntries) {
          if (v > 1.15) { tags.push('<span class="px-badge weak">-' + k + ' ' + Math.round((v - 1) * 100) + '%</span>'); break; }
        }
        if (u.spells && u.spells.length > 0) {
          const sp = D.SPELLS[u.spells[0]];
          if (sp) tags.push('<span class="px-badge spell">✦ ' + sp.name + (u.spells.length > 1 ? ' +' + (u.spells.length - 1) : '') + '</span>');
        }

        let specialKey = 'QTY', specialVal = '×' + draftQty, specialCol = '#ffe38e';
        if (u.energyShield > 0) { specialKey = 'E-SHD'; specialVal = u.energyShield; specialCol = '#6ef5ff'; }
        else if (u.mana > 0) { specialKey = 'MANA'; specialVal = u.mana; specialCol = '#cf9eff'; }
        else if (u.shield > 0) { specialKey = 'BLK'; specialVal = Math.round(u.shield * 100) + '%'; specialCol = '#cfe0f5'; }

        return (
          '<article class="tcg-card tier-' + tier.key + (isSpot ? ' spotlight' : '') + '" data-draft-uid="' + u.id + '">' +
            '<div class="tcg-head">' +
              '<span class="tcg-name" title="' + u.name + '">' + u.name + '</span>' +
              '<span class="cost-gem tcg-cost">' + u.cost + 'g</span>' +
            '</div>' +
            '<div class="tcg-art-box">' +
              '<canvas class="tcg-art-canvas" width="192" height="108" data-deck-art="' + u.id + '"></canvas>' +
              (inArmy > 0 ? '<span class="tcg-in-army">IN ARMY ×' + inArmy + '</span>' : '') +
              '<span class="tcg-rarity-stamp">' + tier.label + '</span>' +
            '</div>' +
            '<div class="tcg-type-bar">' +
              '<span>' + roleIcon + ' ' + u.role + ' · ' + u.damageType + '</span>' +
              '<span class="tcg-type-pips">' + tier.pips + '</span>' +
            '</div>' +
            '<div class="tcg-lore-box">' +
              '<div class="tcg-desc">' + u.desc + '</div>' +
              '<div class="tcg-tags">' + tags.join('') + '</div>' +
            '</div>' +
            '<div class="tcg-stats">' +
              '<div class="tcg-stat"><span class="tcg-stat-k">HP</span><span class="tcg-stat-v">' + u.hp + '</span></div>' +
              '<div class="tcg-stat"><span class="tcg-stat-k">ATK</span><span class="tcg-stat-v" style="color:' + dmgCol + '">' + u.attack + '</span></div>' +
              '<div class="tcg-stat"><span class="tcg-stat-k">ARM</span><span class="tcg-stat-v">' + u.armor + '</span></div>' +
              '<div class="tcg-stat"><span class="tcg-stat-k">SPD</span><span class="tcg-stat-v">' + u.speed + '</span></div>' +
              '<div class="tcg-stat"><span class="tcg-stat-k">RNG</span><span class="tcg-stat-v">' + u.range + '</span></div>' +
              '<div class="tcg-stat"><span class="tcg-stat-k">' + specialKey + '</span><span class="tcg-stat-v" style="color:' + specialCol + '">' + specialVal + '</span></div>' +
            '</div>' +
            '<div class="tcg-action-row">' +
              '<button type="button" class="tcg-add-btn" data-draft-btn="' + u.id + '">+ ADD ×' + draftQty + ' (' + M.utils.formatNum(draftQty * u.cost) + ')</button>' +
              (draftQty > 1 ? '<button type="button" class="tcg-add-one-btn" data-draft-one="' + u.id + '" title="Add just 1 unit">+1</button>' : '') +
            '</div>' +
          '</article>'
        );
      }).join('');

      overlay.innerHTML =
        '<div class="card-deck-shell" role="dialog" aria-label="' + fac.name + ' Unit Deck">' +
          '<div class="deck-header">' +
            '<div class="deck-title-group">' +
              '<span class="deck-emblem" style="background:' + fac.colors.primary + ';border-color:' + fac.colors.secondary + '">' + (EMBLEM_GLYPHS[fac.emblem] || '⚔') + '</span>' +
              '<div>' +
                '<div class="deck-kicker">' + (side === 0 ? 'WEST REALM' : 'EAST REALM') + ' · DRAFT A CARD</div>' +
                '<h2 class="deck-title">' + fac.name.toUpperCase() + '</h2>' +
                '<div class="deck-sub">' + fac.doctrine + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="deck-header-right">' +
              '<span class="deck-budget">' + M.utils.formatNum(spent) + ' / ' + M.utils.formatNum(budget) + ' PTS</span>' +
              '<button class="btn-pixel-close" id="btn-deck-close">DONE [ESC]</button>' +
            '</div>' +
          '</div>' +
          '<div class="tcg-grid">' + cardsHtml + '</div>' +
        '</div>';

      // Render crisp pixel-art illustrations for every card
      overlay.querySelectorAll('canvas[data-deck-art]').forEach(cv => {
        const uid = cv.dataset.deckArt;
        paintCardArt(cv, uid, fac, D.UNITS[uid], 0, side === 0 ? 1 : -1, true);
      });

      // Click backdrop to close
      overlay.onclick = (e) => {
        if (e.target === overlay) this.closeCardDeck();
      };
      overlay.querySelector('#btn-deck-close').addEventListener('click', () => this.closeCardDeck());

      overlay.querySelectorAll('.tcg-card').forEach(card => {
        const uid = card.dataset.draftUid;
        card.addEventListener('mouseenter', () => {
          this.deckHoverUnit = uid;
          this.deckHoverPose = 1;
          const cv = card.querySelector('canvas[data-deck-art]');
          if (cv) paintCardArt(cv, uid, fac, D.UNITS[uid], 1, side === 0 ? 1 : -1, true);
        });
        card.addEventListener('mouseleave', () => {
          if (this.deckHoverUnit === uid) {
            this.deckHoverUnit = null;
            this.deckHoverPose = 0;
          }
          const cv = card.querySelector('canvas[data-deck-art]');
          if (cv) paintCardArt(cv, uid, fac, D.UNITS[uid], 0, side === 0 ? 1 : -1, true);
        });
        const addOneBtn = card.querySelector('[data-draft-one]');
        if (addOneBtn) {
          addOneBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            app.sound.unlock();
            app.addSquad(side, uid, 1);
            this.deckSpotlight = uid;
            this.renderCardDeck();
          });
        }
        card.addEventListener('click', () => {
          app.sound.unlock();
          app.addSquad(side, uid);
          this.deckSpotlight = uid;
          this.renderCardDeck();
        });
      });

      if (this.deckSpotlight) {
        const spotEl = overlay.querySelector('.tcg-card.spotlight');
        if (spotEl && spotEl.scrollIntoView) {
          spotEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
      }
    }

    syncBalanceBadge() {
      const badge = el('setup-balance-badge');
      const launchBtn = el('btn-launch-battle');
      if (!badge) return;
      const D = M.data;
      let p0 = 0, p1 = 0;
      for (const s of this.app.config.squads) {
        const c = s.count * (D.UNITS[s.unitId] ? D.UNITS[s.unitId].cost : 0);
        if (s.side === 0) p0 += c;
        else p1 += c;
      }
      if (p0 === 0 || p1 === 0) {
        badge.className = 'balance-badge skewed';
        badge.textContent = '⚠ Add units to both sides';
        if (launchBtn) {
          launchBtn.disabled = true;
          launchBtn.title = 'Add at least one unit to each realm before starting';
        }
        return;
      }
      if (launchBtn) {
        launchBtn.disabled = false;
        launchBtn.title = '';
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
      const tier = getUnitTier(def);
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
      box.className = 'hud-panel inspector-card tier-' + tier.key;
      box.innerHTML =
        '<div class="ins-head">' +
          '<div class="ins-head-left">' +
            '<canvas id="ins-portrait-cv" class="ins-portrait" width="96" height="96"></canvas>' +
            '<div>' +
              '<div class="ins-name"><span class="rarity-pip">' + tier.pips[0] + '</span> ' + def.name + (u.alive ? '' : ' (Fallen)') + '</div>' +
              '<div class="ins-sub">' + fac.shortName + ' · ' + tier.label + ' · ' + def.role.toUpperCase() + (u.routing ? ' · ROUTING!' : '') + '</div>' +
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

      // Draw crisp dithered retro pixel card portrait in inspector
      const pcv = box.querySelector('#ins-portrait-cv');
      if (pcv) {
        paintCardArt(pcv, u.unitId, fac, def, 0, u.side === 0 ? 1 : -1, false);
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

      const boxHtml = (f, s) => {
        const lost = s.lost !== undefined ? s.lost : Math.max(0, s.startCount - s.alive - s.routed);
        const raisedNote = s.summoned > 0 ? ' (+' + M.utils.formatNum(s.summoned) + ' summoned)' : '';
        return (
          '<div class="vic-box" style="border-top:3px solid ' + f.colors.secondary + '">' +
            '<strong style="color:' + f.colors.glow + ';font-family:var(--font-pixel);font-size:10.5px">' + f.name + '</strong><br/>' +
            'Survivors: <strong>' + M.utils.formatNum(s.alive) + '</strong> / ' + M.utils.formatNum(s.startCount) + raisedNote + '<br/>' +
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
})(window.StratRealm = window.StratRealm || {});
