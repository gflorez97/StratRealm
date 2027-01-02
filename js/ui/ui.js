/* ============================================================
   StratRealm — UI Controller
   Title screen, Army Builder Drawers, Live Battle HUD,
   Unit Inspector Card, and Post-Battle Champions Modal.
   ============================================================ */
(function (M) {
  'use strict';

  function renderFactionCrestSvg(emblem, colors, size) {
    const s = size || 20;
    const c1 = (colors && colors.secondary) || '#f0c44d';
    const c2 = (colors && colors.trim) || '#f4eee0';
    const cg = (colors && colors.glow) || c1;
    const ink = '#090a0e';
    const shapes = {
      shield: `<path d="M12 2L4 5v6c0 5 3.4 9.1 8 11 4.6-1.9 8-6 8-11V5l-8-3z" fill="${c1}" stroke="${ink}" stroke-width="1.5"/><path d="M12 5L7 7v4c0 3.3 2.1 6.1 5 7.5 2.9-1.4 5-4.2 5-7.5V7l-5-2z" fill="${c2}" opacity="0.28"/><path d="M11 6h2v11h-2zM7.5 10h9v2h-9z" fill="${c2}"/>`,
      leaf: `<path d="M19 3C11 3 5 8 5 16c0 1.4.3 2.6.8 3.6C13.8 19.6 19 14.5 19 6.5V3z" fill="${c1}" stroke="${ink}" stroke-width="1.4"/><path d="M5 20L17 7" stroke="${c2}" stroke-width="1.6" stroke-linecap="square"/><path d="M9 13h4M11 10h3M11 16h3" stroke="${ink}" stroke-width="1.1"/>`,
      wings: `<path d="M12 6l-9-3 1.5 6 3 1-1.5 3.5L12 12l6 1.5L16.5 10l3-1L21 3l-9 3z" fill="${c1}" stroke="${ink}" stroke-width="1.3"/><path d="M12 7l-4 7 4 7 4-7-4-7z" fill="${c2}" stroke="${ink}" stroke-width="1.2"/><circle cx="12" cy="14" r="1.8" fill="${cg}"/>`,
      dragon: `<path d="M4 17l3-9 5-4 6 2-3 4 4 2-3 6-4-2-2 4-3-2-3-1z" fill="${c1}" stroke="${ink}" stroke-width="1.3"/><path d="M9 9l4-1-1 3-3 1z" fill="${c2}"/><path d="M14 14l5-1-2 4z" fill="${cg}"/>`,
      snowflake: `<path d="M12 2v20M3 7l18 10M21 7L3 17" stroke="${c1}" stroke-width="2.4" stroke-linecap="square"/><path d="M12 2l-2.5 3M12 2l2.5 3M12 22l-2.5-3M12 22l2.5-3" stroke="${c2}" stroke-width="1.3"/><polygon points="12,8 15.5,12 12,16 8.5,12" fill="${cg}" stroke="${ink}" stroke-width="1.2"/>`,
      skull: `<path d="M6 10a6 6 0 1112 0c0 2.7-1.5 4.3-2 5v4H8v-4c-.5-.7-2-2.3-2-5z" fill="${c2}" stroke="${ink}" stroke-width="1.4"/><rect x="8.2" y="9.2" width="2.8" height="2.8" fill="${ink}"/><rect x="13" y="9.2" width="2.8" height="2.8" fill="${ink}"/><rect x="10.2" y="15.5" width="1.2" height="2.8" fill="${ink}"/><rect x="12.6" y="15.5" width="1.2" height="2.8" fill="${ink}"/><path d="M8 5.2h8v1.6H8z" fill="${c1}"/>`,
      star: `<path d="M12 2l2.9 6.2L22 9l-5.2 4.6L18.2 21 12 17.3 5.8 21l1.4-7.4L2 9l7.1-.8L12 2z" fill="${c1}" stroke="${ink}" stroke-width="1.4"/><polygon points="12,6.5 13.7,10.3 17.6,10.7 14.6,13.4 15.4,17.2 12,15.2 8.6,17.2 9.4,13.4 6.4,10.7 10.3,10.3" fill="${c2}"/>`,
      mech: `<polygon points="6,4 18,4 21,9 19,19 15,21 9,21 5,19 3,9" fill="${c1}" stroke="${ink}" stroke-width="1.4"/><rect x="6" y="9" width="12" height="4" fill="${ink}"/><rect x="7" y="10" width="10" height="2" fill="${cg}"/><path d="M9 16h6v2H9z" fill="${c2}"/>`,
      bio: `<circle cx="12" cy="12" r="2.6" fill="${ink}" stroke="${c2}" stroke-width="1.1"/><path d="M12 3a5.5 5.5 0 015 3.2L14.3 9A3 3 0 0012 7.5 3 3 0 009.7 9L7 6.2A5.5 5.5 0 0112 3z" fill="${c1}" stroke="${ink}" stroke-width="1"/><path d="M4.2 16.5a5.5 5.5 0 010-6.2l3.8.9a3 3 0 000 3.7l-3.8 1.6zM19.8 16.5l-3.8-1.6a3 3 0 000-3.7l3.8-.9a5.5 5.5 0 010 6.2z" fill="${cg}" stroke="${ink}" stroke-width="1"/><path d="M8.4 20.5a5.5 5.5 0 017.2 0l-2-3.4a3 3 0 01-3.2 0l-2 3.4z" fill="${c1}" stroke="${ink}" stroke-width="1"/>`,
      gear: `<path d="M10 2h4l.8 2.8 2.5 1.4 2.8-.9 2 3.4-2.1 1.9v2.8l2.1 1.9-2 3.4-2.8-.9-2.5 1.4L14 22h-4l-.8-2.8-2.5-1.4-2.8.9-2-3.4 2.1-1.9v-2.8L1.9 8.7l2-3.4 2.8.9 2.5-1.4L10 2z" fill="${c1}" stroke="${ink}" stroke-width="1.3"/><circle cx="12" cy="12" r="4.2" fill="${ink}" stroke="${c2}" stroke-width="1.2"/><circle cx="12" cy="12" r="1.8" fill="${cg}"/>`,
      boiler: `<rect x="6" y="7" width="12" height="13" rx="1" fill="${c1}" stroke="${ink}" stroke-width="1.4"/><path d="M8 7V4h3v3M13 7V3h3v4" stroke="${c2}" stroke-width="1.8" fill="none"/><circle cx="12" cy="13.5" r="3.8" fill="${ink}" stroke="${c2}" stroke-width="1.2"/><path d="M12 13.5l2.2-2.2" stroke="${cg}" stroke-width="1.6"/><rect x="8" y="18.2" width="8" height="1.5" fill="${cg}"/>`,
      eye: `<path d="M2 12c2.8-5 6.3-7.2 10-7.2S19.2 7 22 12c-2.8 5-6.3 7.2-10 7.2S4.8 17 2 12z" fill="${c2}" stroke="${ink}" stroke-width="1.4"/><circle cx="12" cy="12" r="4.5" fill="${c1}" stroke="${ink}" stroke-width="1.1"/><rect x="10.9" y="8.2" width="2.2" height="7.6" fill="${ink}"/><circle cx="10.5" cy="10.2" r="1" fill="${cg}"/>`,
      torii: `<path d="M2 5h20v2.6H2zM4.5 9.5h15v2.2h-15z" fill="${c1}" stroke="${ink}" stroke-width="1.2"/><path d="M6.5 7.6h2.6V21H6.5zM14.9 7.6h2.6V21h-2.6z" fill="${c1}" stroke="${ink}" stroke-width="1.2"/><rect x="10.6" y="7.6" width="2.8" height="3.2" fill="${c2}" stroke="${ink}" stroke-width="0.9"/>`,
      cross: `<path d="M9.5 3h5l-1 6 6-1v5l-6-1 1 9h-5l1-9-6 1V8l6 1-1-6z" fill="${c1}" stroke="${ink}" stroke-width="1.3"/><rect x="10.8" y="10.8" width="2.4" height="2.4" fill="${c2}"/>`,
      saber: `<path d="M11 2h2l.8 11.5h-3.6L11 2z" fill="${cg}" stroke="${c2}" stroke-width="0.9"/><rect x="8.2" y="13.5" width="7.6" height="2.2" fill="${c2}" stroke="${ink}" stroke-width="1"/><rect x="10.2" y="15.7" width="3.6" height="6.2" fill="${c1}" stroke="${ink}" stroke-width="1.1"/><path d="M12 4.5v7.5" stroke="#fff" stroke-width="1.1" opacity="0.9"/>`,
      dino: `<path d="M4 17l2-7 5-5h7l2 3-5 1 2 2-3 1-1 3H9l-1 4-4-2z" fill="${c1}" stroke="${ink}" stroke-width="1.3"/><polygon points="11,7 14,7 13,9.5 11,9.5" fill="${ink}"/><path d="M15 11l1.2 1.8L17.4 11l1.1 1.6" stroke="${c2}" stroke-width="1.1" fill="none"/>`,
      chalice: `<path d="M6 4h12v4c0 3.3-2.2 5.6-5 6.2V18h3.5v2.6h-9V18H11v-3.8C8.2 13.6 6 11.3 6 8V4z" fill="${c1}" stroke="${ink}" stroke-width="1.3"/><path d="M8.5 6.5h7v1.8h-7z" fill="${c2}"/><path d="M12 1.8l1.2 2h-2.4z" fill="${cg}"/>`,
      bat: `<path d="M12 7l2-3 1.5 3.5L22 6l-2.5 5.5 2.5 1.8-5.5.8L14 19l-2-3.5-2 3.5-2.5-4.9-5.5-.8L4.5 11.5 2 6l6.5 1.5L10 4l2 3z" fill="${c1}" stroke="${ink}" stroke-width="1.2"/><circle cx="10.8" cy="10.2" r="0.9" fill="${cg}"/><circle cx="13.2" cy="10.2" r="0.9" fill="${cg}"/>`,
      temporal: `<path d="M6 3h12v3l-4.2 6L18 18v3H6v-3l4.2-6L6 6V3z" fill="${c1}" stroke="${ink}" stroke-width="1.3"/><polygon points="8.5,5.5 15.5,5.5 12,10.5" fill="${c2}"/><polygon points="12,13.5 15.5,18.5 8.5,18.5" fill="${cg}"/>`,
      eagle: `<path d="M12 4l2 3h8l-5.5 3.5 3 2.5-4.5.2L16 19l-4-2.5L8 19l1-5.8-4.5-.2 3-2.5L2 7h8l2-3z" fill="${c1}" stroke="${ink}" stroke-width="1.2"/><polygon points="12,8 13.8,12 12,14.5 10.2,12" fill="${c2}"/>`,
      chip: `<rect x="6" y="6" width="12" height="12" fill="${c1}" stroke="${ink}" stroke-width="1.4"/><rect x="9" y="9" width="6" height="6" fill="${ink}" stroke="${cg}" stroke-width="1.2"/><path d="M9 2v4M12 2v4M15 2v4M9 18v4M12 18v4M15 18v4M2 9h4M2 12h4M2 15h4M18 9h4M18 12h4M18 15h4" stroke="${c2}" stroke-width="1.5"/>`,
      chevron: `<path d="M4 7l8 5 8-5v4l-8 5-8-5V7z" fill="${c1}" stroke="${ink}" stroke-width="1.3"/><path d="M4 13l8 5 8-5v4l-8 5-8-5v-4z" fill="${c2}" stroke="${ink}" stroke-width="1.2"/><rect x="10.8" y="3" width="2.4" height="5" fill="${cg}"/>`,
      lung: `<path d="M4 16c1-4 3-7 7-7h4c2 0 4-2 4-4v3c0 3-2 5-5 5H9l-1 4h6l-1.5 3H6l-2-4z" fill="${c1}" stroke="${ink}" stroke-width="1.2"/><path d="M16 5l4-1-1 3M7 8l-2-3 4 1" stroke="${c2}" stroke-width="1.2" fill="none"/><circle cx="16.5" cy="8.3" r="1.1" fill="${cg}"/>`,
      phoenix: `<path d="M12 3l3 4 7-2-4 6 3 4-6-1-3 7-3-7-6 1 3-4-4-6 7 2 3-4z" fill="${c1}" stroke="${ink}" stroke-width="1.2"/><path d="M12 6.5l1.6 3.5-1.6 7-1.6-7 1.6-3.5z" fill="${c2}"/><circle cx="12" cy="10" r="1.2" fill="${cg}"/>`,
      wolf: `<path d="M5 3l4.2 3.5h5.6L19 3l1 7-2.5 5.5L12 21l-5.5-5.5L4 10l1-7z" fill="${c1}" stroke="${ink}" stroke-width="1.3"/><polygon points="8.5,11 11,12.2 8.5,13" fill="${cg}"/><polygon points="15.5,11 13,12.2 15.5,13" fill="${cg}"/><path d="M10 16h4l-2 2.5L10 16z" fill="${ink}"/>`,
      ape: `<circle cx="4.5" cy="12" r="2.8" fill="${c1}" stroke="${ink}" stroke-width="1.2"/><circle cx="19.5" cy="12" r="2.8" fill="${c1}" stroke="${ink}" stroke-width="1.2"/><path d="M6.5 7.5a5.5 5 0 0111 0v8L14 20h-4l-3.5-4.5v-8z" fill="${c1}" stroke="${ink}" stroke-width="1.3"/><rect x="8.2" y="9.5" width="7.6" height="3.2" fill="${c2}"/><rect x="9.3" y="10.4" width="1.8" height="1.5" fill="${ink}"/><rect x="12.9" y="10.4" width="1.8" height="1.5" fill="${ink}"/><path d="M9.5 16h5" stroke="${ink}" stroke-width="1.4"/>`,
      ki: `<path d="M12 2l2.2 5.4L19 4l-2 5.6L22 12l-5 2.4L19 20l-4.8-3.4L12 22l-2.2-5.4L5 20l2-5.6L2 12l5-2.4L5 4l4.8 3.4L12 2z" fill="${c1}" stroke="${ink}" stroke-width="1.2"/><polygon points="12,7 14.5,12 12,17 9.5,12" fill="${c2}"/><circle cx="12" cy="12" r="2" fill="${cg}"/>`
    };
    const body = shapes[emblem] || shapes.shield;
    return '<svg class="fac-crest-svg" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" aria-hidden="true">' + body + '</svg>';
  }

  function facFrameAttrs(fac) {
    const c = (fac && fac.colors) || {};
    return ' data-frame="' + ((fac && fac.frameStyle) || 'ancient') + '" style="--fac-p:' + (c.primary || '#334') + ';--fac-s:' + (c.secondary || '#d6ae58') + ';--fac-t:' + (c.trim || '#f4eee0') + ';--fac-g:' + (c.glow || c.secondary || '#ffe082') + '"';
  }

  function getTransformHint(def) {
    const tf = def && def.transform;
    if (!tf) return 'Shapeshifts mid-battle';
    if (tf.mode === 'bat_swoop') return 'Transforms into ' + (tf.label || 'Shadow Bat') + ' to dive onto distant targets';
    if (tf.hpThreshold) return 'Transforms below ' + Math.round(tf.hpThreshold * 100) + '% HP into ' + (tf.label || 'alternate form');
    return 'Transforms into ' + (tf.label || 'alternate form');
  }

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
    aoeShot: 'Splash Shot',
    lifeDrain: 'Life Drain',
    transform: 'Shapeshifter'
  };

  const DMG_COLORS = {
    fire: '#ff9652',
    frost: '#7ee8ff',
    lightning: '#a78bfa',
    sacred: '#ffe27a',
    poison: '#98ef6e',
    arcane: '#cf98ff',
    pierce: '#eee6d4',
    slash: '#f3ebd8',
    blunt: '#dcd0be'
  };

  function emblemStyle(colors) {
    const rgb = M.utils.hexToRgb(colors.primary || '#333333');
    const lum = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
    const fg = lum > 0.62 ? ';color:#181c26;text-shadow:none' : '';
    return 'background:' + colors.primary + ';border-color:' + colors.secondary + fg;
  }

  const ROLE_ICONS = {
    pike: '▲',
    infantry: '⚔',
    ranged: '◎',
    cavalry: '»',
    chariot: '◆',
    flying: '✧',
    legendary: '♛',
    unique: '◈',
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
    aoeShot: 'SPLASH',
    lifeDrain: 'DRAIN',
    transform: 'SHIFT'
  };

  const TIER_RANK = { common: 0, uncommon: 1, rare: 2, mythic: 3, unique: 4 };
  const ROLE_RANK = { pike: 0, infantry: 1, ranged: 2, cavalry: 3, chariot: 4, flying: 5, mage: 6, legendary: 7, unique: 8 };
  const TIER_TINTS = {
    common: '#6d727c',
    uncommon: '#22a360',
    rare: '#2e6ef0',
    mythic: '#eba014',
    unique: '#ef6cff'
  };

  function getUnitTier(def) {
    if (def.role === 'unique' || def.unique) return { key: 'unique', label: 'UNIQUE', pips: '◈◈◈' };
    if (def.role === 'legendary' || def.cost >= 140) return { key: 'mythic', label: 'LEGENDARY', pips: '★' };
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
    canvas.dataset.spriteUnit = unitId;
    canvas.dataset.spritePose = String(pose || 0);
    canvas.dataset.spriteFacing = String(facing < 0 ? -1 : 1);
    canvas.dataset.spriteWide = isWide ? '1' : '0';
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
    const isUnique = tier.key === 'unique';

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
    if (isMythic || isUnique || def.role === 'mage' || def.role === 'flying') {
      const cx = gw * 0.5;
      const cy = horizon * 0.62;
      const maxR = isWide ? 19 : 11;
      for (let y = 0; y < horizon; y++) {
        for (let x = 0; x < gw; x++) {
          const d = Math.hypot((x - cx) * (isWide ? 0.78 : 1), y - cy);
          if (d < maxR && ((x + y) & 1) === 0) {
            ctx.globalAlpha = (1 - d / maxR) * (isUnique ? 0.38 : isMythic ? 0.32 : 0.2);
            ctx.fillStyle = isUnique
              ? (x + y) % 3 === 0 ? '#66e4ff' : (x + y) % 3 === 1 ? '#ff65d4' : '#fff08a'
              : glowCol;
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
    const shW = Math.round(w * (def.traits && def.traits.indexOf('large') !== -1 ? 0.56 : 0.42));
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
      if (M.sprites && M.sprites.onExternalLoaded) {
        M.sprites.onExternalLoaded((unitId) => this._refreshUnitPortraits(unitId));
      }
    }

    _refreshUnitPortraits(unitId) {
      const def = M.data.UNITS[unitId];
      if (!def) return;
      const fac = M.data.FACTIONS[def.faction];
      if (!fac) return;
      const list = document.querySelectorAll('canvas[data-sprite-unit="' + unitId + '"]');
      for (let i = 0; i < list.length; i++) {
        const cv = list[i];
        paintCardArt(
          cv,
          unitId,
          fac,
          def,
          parseInt(cv.dataset.spritePose || '0', 10),
          parseInt(cv.dataset.spriteFacing || '1', 10),
          cv.dataset.spriteWide === '1'
        );
      }
    }

    _initStaticSelects() {
      const D = M.data;
      const C = M.const;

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

      this.syncMenuMeta();
    }

    syncMenuMeta() {
      const best = M.gauntlet ? M.gauntlet.loadBestWave() : 0;
      const mb = el('menu-gauntlet-best');
      if (mb) mb.textContent = best > 0 ? ('Best Wave: ' + best) : 'New Run · 8+ Waves';
      const savedCount = M.storage ? M.storage.loadAll().length : 0;
      const sc = el('menu-saved-count');
      if (sc) sc.textContent = savedCount + ' Saved';
      const th = M.tournament ? M.tournament.loadHistory() : [];
      const tm = el('menu-tourney-meta');
      if (tm) tm.textContent = th.length > 0 ? (th.length + ' Crowns Won') : '8 / 16 Realms';
    }

    _bindEvents() {
      const app = this.app;

      // Mode-based Main Menu
      el('btn-mode-gauntlet').addEventListener('click', () => { app.sound.unlock(); app.openGauntletSetup(); });
      el('btn-mode-custom').addEventListener('click', () => { app.sound.unlock(); app.openSetup(); });
      el('btn-mode-duel').addEventListener('click', () => { app.sound.unlock(); app.openDuelSetup(); });
      const tmBtn = el('btn-mode-tournament');
      if (tmBtn) tmBtn.addEventListener('click', () => { app.sound.unlock(); app.openTournamentSetup(); });
      el('btn-mode-saved').addEventListener('click', () => { app.sound.unlock(); this.openSavedArmiesModal(null); });
      el('btn-title-quick').addEventListener('click', () => { app.sound.unlock(); app.launchRandomBattle(); });

      const btnCode = el('btn-copy-code');
      if (btnCode) btnCode.addEventListener('click', () => {
        const out = app.copyScenarioCode();
        btnCode.textContent = '✓ Copied!';
        btnCode.title = out.slice(0, 90) + '...';
        setTimeout(() => { btnCode.textContent = '🔗 Code'; }, 1400);
      });
      const btnPasteCode = el('btn-paste-code');
      if (btnPasteCode) btnPasteCode.addEventListener('click', () => {
        const raw = window.prompt('Paste StratRealm share link or SR1: scenario code:');
        if (!raw) return;
        try {
          app.importScenarioCode(raw);
        } catch (err) {
          alert('Could not load scenario code: ' + err.message);
        }
      });
      const expBtn = el('btn-export-scenario');
      if (expBtn) expBtn.addEventListener('click', () => { app.exportScenarioJson(); });
      const impBtn = el('btn-import-scenario');
      const impFile = el('inp-import-scenario');
      if (impBtn && impFile) {
        impBtn.addEventListener('click', () => impFile.click());
        impFile.addEventListener('change', (e) => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            try {
              app.importScenarioJson(String(reader.result || ''));
            } catch (err) {
              alert('Could not load scenario JSON: ' + err.message);
            }
            impFile.value = '';
          };
          reader.readAsText(file);
        });
      }

      el('btn-setup-home').addEventListener('click', () => app.openTitle());
      el('btn-open-presets').addEventListener('click', () => this.openPresetsModal());
      const btnIntel = el('btn-setup-intel');
      if (btnIntel) btnIntel.addEventListener('click', () => this.openMatchupLabModal());
      el('btn-setup-random').addEventListener('click', () => app.randomizeSetup());
      const toggle3d = () => app.toggleRendererMode();
      for (const tid of ['btn-toggle-3d', 'btn-title-3d', 'btn-mob-3d']) {
        const b = el(tid);
        if (!b) continue;
        b.textContent = tid === 'btn-mob-3d' ? (app.is3D ? '3D' : '2D') : (app.is3D ? '🧊 3D' : '🗺 2D');
        b.addEventListener('click', toggle3d);
      }
      const pPerf = el('btn-pref-perf');
      if (pPerf) pPerf.addEventListener('click', () => app.togglePref('perfMode'));
      const pMot = el('btn-pref-motion');
      if (pMot) pMot.addEventListener('click', () => app.togglePref('reducedMotion'));
      const pHud = el('btn-pref-hud');
      if (pHud) pHud.addEventListener('click', () => app.togglePref('largeHud'));
      const pCb = el('btn-pref-cbgrid');
      if (pCb) pCb.addEventListener('click', () => app.togglePref('cbGrid'));
      this.syncPrefButtons();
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
        this.syncSetupWeatherBadge();
      });
      const selLight = el('sel-lighting');
      if (selLight) {
        selLight.addEventListener('change', (e) => {
          app.config.lighting = e.target.value || '';
          app.sim.lightingOverride = app.config.lighting || null;
          if (app.renderer && app.renderer.setLightingOverride) {
            app.renderer.setLightingOverride(app.config.lighting || null);
          }
          this.syncSetupWeatherBadge();
        });
      }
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
      const btnStep = el('btn-step');
      if (btnStep) btnStep.addEventListener('click', () => app.stepOneFrame());
      const btnShare = el('btn-share-battle');
      if (btnShare) {
        btnShare.addEventListener('click', () => {
          const url = app.getShareUrl();
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(url).catch(() => {});
          }
          btnShare.textContent = '✓';
          setTimeout(() => { btnShare.textContent = '🔗'; }, 1400);
        });
      }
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
      const toggleGrid = () => {
        app.showTerrainOverlay = !app.showTerrainOverlay;
        this.syncControls();
      };
      for (const gid of ['btn-terrain-grid', 'btn-setup-grid']) {
        const gb = el(gid);
        if (gb) gb.addEventListener('click', toggleGrid);
      }
      const btnAng = el('btn-cam-angle');
      if (btnAng) {
        btnAng.addEventListener('click', () => {
          app.cam.cycleAnglePreset();
          this.syncControls();
        });
      }
      const btnVicRep = el('btn-vic-replay');
      if (btnVicRep) btnVicRep.addEventListener('click', () => app.openReplayScrubber());
      const repPlay = el('btn-replay-play');
      if (repPlay) repPlay.addEventListener('click', () => app.toggleReplayPlay());
      const repSpd = el('btn-replay-speed');
      if (repSpd) repSpd.addEventListener('click', () => app.cycleReplaySpeed());
      const repRange = el('replay-range');
      if (repRange) repRange.addEventListener('input', (e) => {
        if (app.replayPlaying) { app.replayPlaying = false; this.syncReplayControls(); }
        app.scrubReplay(parseInt(e.target.value, 10));
      });
      const repClose = el('btn-replay-close');
      if (repClose) repClose.addEventListener('click', () => app.closeReplayScrubber());
      const lfEnable = el('btn-lowfps-enable');
      if (lfEnable) lfEnable.addEventListener('click', () => {
        if (!app.prefs.perfMode) app.togglePref('perfMode');
        const t = el('low-fps-toast'); if (t) t.classList.add('hidden');
      });
      const lfDismiss = el('btn-lowfps-dismiss');
      if (lfDismiss) lfDismiss.addEventListener('click', () => {
        const t = el('low-fps-toast'); if (t) t.classList.add('hidden');
      });
      el('btn-audio').addEventListener('click', () => {
        app.sound.unlock();
        app.sound.toggleMute();
        this.syncControls();
      });
      el('btn-battle-rematch').addEventListener('click', () => { app.sound.unlock(); app.rematch(); });
      el('btn-battle-setup').addEventListener('click', () => {
        if (app.gameMode === 'duel') app.openDuelSetup();
        else if (app.gameMode === 'tournament') app.openTournamentSetup();
        else if (app.gameMode === 'gauntlet') app.openTitle();
        else app.openSetup();
      });

      // Victory Buttons
      el('btn-vic-rematch').addEventListener('click', () => { app.sound.unlock(); app.rematch(); });
      const vicShare = el('btn-vic-share');
      if (vicShare) {
        vicShare.addEventListener('click', () => {
          const text = (app.gameMode === 'gauntlet' && app.gauntlet && app.gauntlet.getShareSummary)
            ? app.gauntlet.getShareSummary()
            : app.getShareUrl();
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).catch(() => {});
          }
          vicShare.textContent = '✓ Copied!';
          setTimeout(() => { vicShare.textContent = '🔗 Share'; }, 1400);
        });
      }
      el('btn-vic-random').addEventListener('click', () => {
        app.sound.unlock();
        if (app.gameMode === 'duel') app.openDuelSetup();
        else if (app.gameMode === 'gauntlet') app.openGauntletSetup();
        else if (app.gameMode === 'tournament') app.openTournamentSetup();
        else app.launchRandomBattle();
      });
      el('btn-vic-setup').addEventListener('click', () => {
        if (app.gameMode === 'gauntlet' || app.gameMode === 'duel' || app.gameMode === 'tournament') app.openTitle();
        else app.openSetup();
      });

      window.addEventListener('resize', () => this.syncSetupDrawerOffset());
      window.addEventListener('keydown', (e) => {
        if (e.code === 'Escape') {
          if (this.deckSide !== null) this.closeCardDeck();
          else if (el('matchup-lab-overlay') && !el('matchup-lab-overlay').classList.contains('hidden')) this.closeMatchupLabModal();
          else if (!el('presets-overlay').classList.contains('hidden')) this.closePresetsModal();
          else if (!el('saved-armies-overlay').classList.contains('hidden')) this.closeSavedArmiesModal();
          else if (el('tournament-overlay') && !el('tournament-overlay').classList.contains('hidden')) app.openTitle();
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
      el('gauntlet-setup-overlay').classList.toggle('hidden', mode !== 'gauntlet_setup' && mode !== 'gauntlet_encounter');
      el('gauntlet-reward-overlay').classList.toggle('hidden', mode !== 'gauntlet_reward');
      el('duel-setup-overlay').classList.toggle('hidden', mode !== 'duel_setup');
      const tOv = el('tournament-overlay');
      if (tOv) tOv.classList.toggle('hidden', mode !== 'tournament_setup');
      el('setup-topbar').classList.toggle('hidden', mode !== 'setup');
      el('mobile-drawer-tabs').classList.toggle('hidden', mode !== 'setup');
      el('army-drawer-0').classList.toggle('hidden', mode !== 'setup');
      el('army-drawer-1').classList.toggle('hidden', mode !== 'setup');
      el('battle-topbar').classList.toggle('hidden', mode !== 'battle' && mode !== 'replay');
      el('battle-controls').classList.toggle('hidden', mode !== 'battle');
      const rBar = el('replay-scrubber-bar');
      if (rBar) {
        rBar.classList.toggle('hidden', mode !== 'replay');
        if (mode === 'replay' && this.app.sim.replayFrames) {
          const rg = el('replay-range');
          if (rg) {
            rg.max = String(Math.max(0, this.app.sim.replayFrames.length - 1));
            rg.value = rg.max;
          }
        }
      }
      el('gauntlet-hud-badge').classList.toggle('hidden', mode !== 'battle' || this.app.gameMode !== 'gauntlet');
      el('kill-feed').classList.toggle('hidden', mode !== 'battle');
      el('legendary-banner').classList.toggle('hidden', mode !== 'battle');
      el('victory-overlay').classList.toggle('hidden', mode !== 'victory');

      if (mode !== 'battle') {
        el('unit-inspector').classList.add('hidden');
        el('kill-feed').innerHTML = '';
        el('legendary-banner').innerHTML = '';
      }
      if (mode !== 'setup') {
        this.closeCardDeck();
        this.closePresetsModal();
        this.closeSavedArmiesModal();
      }
      if (mode === 'title') {
        this.syncMenuMeta();
      }
      if (mode === 'gauntlet_setup') {
        this.renderGauntletSetup();
      }
      if (mode === 'gauntlet_reward') {
        this.renderGauntletRewards();
      }
      if (mode === 'gauntlet_encounter') {
        this.renderGauntletEncounter();
      }
      if (mode === 'duel_setup') {
        this.renderDuelSetup();
      }
      if (mode === 'tournament_setup') {
        this.renderTournamentBracket();
      }
      if (mode === 'setup') {
        el('sel-biome').value = this.app.config.biomeId;
        el('sel-scale').value = this.app.config.scale;
        const sl = el('sel-lighting');
        if (sl) sl.value = this.app.config.lighting || '';
        this.renderArmyDrawer(0);
        this.renderArmyDrawer(1);
        requestAnimationFrame(() => this.syncSetupDrawerOffset());
      }
      if (mode === 'battle') {
        this.syncBattleHeaderColors();
        this.syncControls();
        const setupBtn = el('btn-battle-setup');
        if (setupBtn) {
          setupBtn.textContent = this.app.gameMode === 'duel' ? '👑 Arena' : this.app.gameMode === 'tournament' ? '🏆 Bracket' : this.app.gameMode === 'gauntlet' ? '⌂ Menu' : '⚙ Setup';
        }
        const gBadge = el('gauntlet-hud-badge');
        if (gBadge && this.app.gameMode === 'gauntlet') {
          const g = this.app.gauntlet;
          const modObj = g.nextEncounter && g.nextEncounter.mod && M.gauntlet.ENCOUNTER_MODS ? M.gauntlet.ENCOUNTER_MODS[g.nextEncounter.mod] : null;
          const syns = g.getActiveSynergies ? g.getActiveSynergies() : [];
          gBadge.textContent = (g.dailyMode ? '📅 DAILY · ' : '🔥 ') + 'WAVE ' + g.wave + (g.endless ? ' (ENDLESS)' : ' / ' + g.maxMilestone) + ' · ' + g.relics.length + ' RELIC' + (g.relics.length === 1 ? '' : 'S') + (syns.length ? ' · ' + syns[0].icon + ' ' + syns.length + ' SYN' : '') + (modObj ? ' · ' + modObj.icon + ' ' + modObj.label : '');
        }
      }
      if (mode === 'setup') {
        this.syncSetupWeatherBadge();
      }
      if (mode === 'victory') {
        this.renderVictory();
      }
    }

    syncSetupWeatherBadge() {
      const wb = el('setup-weather-badge');
      if (!wb) return;
      const biome = M.data.BIOMES[this.app.config.biomeId] || M.data.BIOMES.steppe;
      const wx = (M.const.WEATHER_EFFECTS && M.const.WEATHER_EFFECTS[biome.weather]) || M.const.WEATHER_EFFECTS.pollen;
      const lt = this.app.config.lighting;
      const ltTag = lt === 'night' ? ' · 🌙 Night' : lt === 'blood_moon' ? ' · 🩸 Blood Moon' : lt === 'eclipse' ? ' · ◉ Eclipse' : '';
      wb.textContent = wx.icon + ' ' + wx.label + ltTag;
      wb.title = biome.name + ' — ' + wx.summary + ' | Hills give +10% dmg/rng, Roads +14% spd, Forests/Walls -18–20% ranged dmg, Mud/Fords slow movement.';
    }

    syncBattleHeaderColors() {
      const f0 = M.data.FACTIONS[this.app.sim.leftFaction];
      const f1 = M.data.FACTIONS[this.app.sim.rightFaction];
      const biome = M.data.BIOMES[this.app.sim.biomeId];
      const wx = (M.const.WEATHER_EFFECTS && M.const.WEATHER_EFFECTS[biome.weather]) || M.const.WEATHER_EFFECTS.pollen;
      el('hud-name-0').textContent = f0.shortName;
      el('hud-name-1').textContent = f1.shortName;
      el('hud-biome').textContent = biome.name;
      const hw = el('hud-weather');
      if (hw) {
        const lt = this.app.sim.lightingOverride;
        const ltTag = lt === 'night' ? ' · 🌙 Night' : lt === 'blood_moon' ? ' · 🩸 Blood Moon' : lt === 'eclipse' ? ' · ◉ Eclipse' : '';
        const eMod = this.app.sim.encounterMod && M.gauntlet && M.gauntlet.ENCOUNTER_MODS ? M.gauntlet.ENCOUNTER_MODS[this.app.sim.encounterMod] : null;
        const modTag = eMod ? (' · ' + eMod.icon + ' ' + eMod.label) : '';
        hw.textContent = wx.icon + ' ' + wx.label + ltTag + modTag;
        hw.title = wx.summary + (eMod ? ' | ' + eMod.desc : '') + ' | Terrain: High ground +10% dmg/rng · Cover -12–20% ranged dmg · Road +14% spd · Mud/Ford slow';
      }

      const applyEmblem = (elm, fac) => {
        if (!elm) return;
        elm.innerHTML = renderFactionCrestSvg(fac.emblem, fac.colors, 20);
        elm.setAttribute('data-frame', fac.frameStyle || 'ancient');
        elm.style.background = fac.colors.primary;
        elm.style.borderColor = fac.colors.secondary;
        elm.style.setProperty('--fac-g', fac.colors.glow || fac.colors.secondary);
        const sideBlk = elm.closest('.side-block');
        if (sideBlk) {
          sideBlk.setAttribute('data-frame', fac.frameStyle || 'ancient');
          sideBlk.style.setProperty('--fac-s', fac.colors.secondary);
          sideBlk.style.setProperty('--fac-g', fac.colors.glow || fac.colors.secondary);
        }
      };
      applyEmblem(el('hud-emblem-0'), f0);
      applyEmblem(el('hud-emblem-1'), f1);

      el('power-fill-0').style.background = 'linear-gradient(90deg,' + f0.colors.primary + ',' + f0.colors.secondary + ')';
      el('power-fill-1').style.background = 'linear-gradient(90deg,' + f1.colors.secondary + ',' + f1.colors.primary + ')';
    }

    syncPrefButtons() {
      const p = this.app.prefs || {};
      const pPerf = el('btn-pref-perf');
      if (pPerf) { pPerf.textContent = '⚡ Perf: ' + (p.perfMode ? 'On' : 'Off'); pPerf.classList.toggle('active', !!p.perfMode); }
      const pMot = el('btn-pref-motion');
      if (pMot) { pMot.textContent = '◎ Shake: ' + (p.reducedMotion ? 'Off' : 'On'); pMot.classList.toggle('active', !!p.reducedMotion); }
      const pHud = el('btn-pref-hud');
      if (pHud) { pHud.textContent = 'Aa HUD: ' + (p.largeHud ? 'Large' : 'Normal'); pHud.classList.toggle('active', !!p.largeHud); }
      const pCb = el('btn-pref-cbgrid');
      if (pCb) { pCb.textContent = '◈ CB Grid: ' + (p.cbGrid ? 'On' : 'Off'); pCb.classList.toggle('active', !!p.cbGrid); }
    }

    syncReplayLabel(idx, fr) {
      const lbl = el('replay-time-lbl');
      if (lbl && fr) lbl.textContent = String(fr.time).padStart(2, '0') + 's · ' + fr.alive0 + ' vs ' + fr.alive1;
      const rg = el('replay-range');
      if (rg) rg.value = String(idx);
    }

    syncReplayControls() {
      const pb = el('btn-replay-play');
      if (pb) pb.textContent = this.app.replayPlaying ? '⏸' : '▶';
      const sb = el('btn-replay-speed');
      if (sb) sb.textContent = (this.app.replaySpeed || 1) + '×';
    }

    renderReplayBookmarks(bookmarks, totalFrames) {
      const wrap = el('replay-bookmarks');
      if (!wrap) return;
      const maxIdx = Math.max(1, (totalFrames || 1) - 1);
      wrap.innerHTML = (bookmarks || []).map(b => {
        const pct = Math.max(0, Math.min(100, (b.idx / maxIdx) * 100));
        return '<button type="button" class="replay-pip" style="left:' + pct.toFixed(1) + '%;border-color:' + b.color + ';color:' + b.color + '" data-bm-idx="' + b.idx + '" title="' + b.label + ' (' + b.time + 's)">' + b.icon + '</button>';
      }).join('');
      wrap.querySelectorAll('[data-bm-idx]').forEach(btn => {
        btn.addEventListener('click', () => {
          this.app.replayPlaying = false;
          this.syncReplayControls();
          this.app.scrubReplay(parseInt(btn.dataset.bmIdx, 10));
        });
      });
      this.syncReplayControls();
    }

    syncControls() {
      el('btn-pause').textContent = this.app.paused ? '▶' : '⏸';
      el('btn-pause').classList.toggle('active', this.app.paused);
      el('btn-cam-cinematic').classList.toggle('active', this.app.cam.cinematic);
      const ab = el('btn-cam-angle');
      if (ab && this.app.cam.getAngleLabel) ab.textContent = '∠ ' + this.app.cam.getAngleLabel();
      const gb = el('btn-terrain-grid');
      if (gb) gb.classList.toggle('active', !!this.app.showTerrainOverlay);
      const sgb = el('btn-setup-grid');
      if (sgb) sgb.classList.toggle('active', !!this.app.showTerrainOverlay);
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
          if (lbl) {
            const tip = t === 'transform' ? (' title="' + getTransformHint(u).replace(/"/g, '&quot;') + '"') : '';
            badges.push('<span class="px-badge"' + tip + '>' + lbl + '</span>');
          }
        }

        return (
          '<div class="squad-card tier-' + tier.key + (isSel ? ' selected' : '') + '"' + facFrameAttrs(fac) + ' data-uid="' + s.uid + '">' +
            '<div class="sc-head">' +
              '<div class="sc-title-wrap">' +
                '<span class="fac-mini-seal">' + renderFactionCrestSvg(fac.emblem, fac.colors, 13) + '</span>' +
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
                  '<span class="sc-role">' + roleIcon + ' ' + u.role + ' · ' + (u.mass || 1).toFixed(1) + 'wt</span>' +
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

      container.setAttribute('data-frame', fac.frameStyle || 'ancient');
      container.style.setProperty('--fac-p', fac.colors.primary);
      container.style.setProperty('--fac-s', fac.colors.secondary);
      container.style.setProperty('--fac-g', fac.colors.glow || fac.colors.secondary);
      container.innerHTML =
        '<div class="drawer-head" style="border-top: 3px solid ' + fac.colors.secondary + '">' +
          '<div class="drawer-title-row">' +
            '<span class="drawer-side-tag">' + (side === 0 ? 'WEST REALM' : 'EAST REALM') + '</span>' +
            '<span class="drawer-realm-sub" style="color:' + fac.colors.glow + '">' + fac.title + '</span>' +
          '</div>' +
          '<div class="drawer-nation-row">' +
            '<span class="side-emblem" data-frame="' + (fac.frameStyle || 'ancient') + '" style="' + emblemStyle(fac.colors) + '">' + renderFactionCrestSvg(fac.emblem, fac.colors, 20) + '</span>' +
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
          '<div class="drawer-preset-row">' +
            '<button type="button" class="mini-px-btn" id="btn-save-side-' + side + '"' + (squads.length === 0 ? ' disabled' : '') + '>💾 Save</button>' +
            '<button type="button" class="mini-px-btn" id="btn-load-side-' + side + '">📂 Load</button>' +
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
      container.querySelector('#btn-save-side-' + side).addEventListener('click', () => {
        if (squads.length === 0) return;
        this.openSaveArmyInline(side, factionId, squads);
      });
      container.querySelector('#btn-load-side-' + side).addEventListener('click', () => {
        this.openSavedArmiesModal(side);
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
        this.deckHoverPose = (this.deckHoverPose + 1) % 3;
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
        const inArmy = squadCountsByUnit[uid] || 0;
        const uniqueAlready = !!(u.unique || u.role === 'unique') && inArmy > 0;
        const draftQty = (u.unique || u.role === 'unique') ? 1 : Math.max(1, Math.round((budget * 0.10) / u.cost));
        const dmgCol = DMG_COLORS[u.damageType] || '#eee6d4';
        const roleIcon = ROLE_ICONS[u.role] || '⚔';
        const isSpot = this.deckSpotlight === uid;

        // Collect trait, resist, weakness & spell badges
        const tags = [];
        for (const t of (u.traits || [])) {
          if (tags.length >= 3) break;
          const tip = t === 'transform' ? (' title="' + getTransformHint(u).replace(/"/g, '&quot;') + '"') : '';
          tags.push('<span class="px-badge' + (t === 'transform' ? ' shift' : '') + '"' + tip + '>' + (SHORT_TRAITS[t] || formatTrait(t)) + '</span>');
        }
        if (u.abilities) {
          for (const ability of u.abilities) {
            if (tags.length >= 4) break;
            tags.push('<span class="px-badge spell">◈ ' + ability.name + '</span>');
          }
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

        let specialKey = 'MOM', specialVal = Math.round((u.mass || 1) * (u.speed || 0)), specialCol = '#ffcf70';
        if (u.energyShield > 0) { specialKey = 'E-SHD'; specialVal = u.energyShield; specialCol = '#6ef5ff'; }
        else if (u.mana > 0) { specialKey = 'MANA'; specialVal = u.mana; specialCol = '#cf9eff'; }
        else if (u.shield > 0) { specialKey = 'BLK'; specialVal = Math.round(u.shield * 100) + '%'; specialCol = '#cfe0f5'; }

        return (
          '<article class="tcg-card tier-' + tier.key + (isSpot ? ' spotlight' : '') + (uniqueAlready ? ' unique-locked' : '') + '"' + facFrameAttrs(fac) + ' data-draft-uid="' + u.id + '">' +
            '<div class="tcg-head">' +
              '<span class="fac-mini-seal">' + renderFactionCrestSvg(fac.emblem, fac.colors, 14) + '</span>' +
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
              '<div class="tcg-stat"><span class="tcg-stat-k">RNG</span><span class="tcg-stat-v">' + u.range + '</span></div>' +
              '<div class="tcg-stat"><span class="tcg-stat-k">SPD</span><span class="tcg-stat-v">' + u.speed + '</span></div>' +
              '<div class="tcg-stat"><span class="tcg-stat-k">WT</span><span class="tcg-stat-v">' + (u.mass || 1).toFixed(1) + '</span></div>' +
              '<div class="tcg-stat"><span class="tcg-stat-k">' + specialKey + '</span><span class="tcg-stat-v" style="color:' + specialCol + '">' + specialVal + '</span></div>' +
              '<div class="tcg-stat"><span class="tcg-stat-k">QTY</span><span class="tcg-stat-v" style="color:#ffe38e">×' + draftQty + '</span></div>' +
            '</div>' +
            '<div class="tcg-action-row">' +
              '<button type="button" class="tcg-add-btn" data-draft-btn="' + u.id + '"' + (uniqueAlready ? ' disabled' : '') + '>' + (uniqueAlready ? '◈ UNIQUE DEPLOYED' : '+ ADD ×' + draftQty + ' (' + M.utils.formatNum(draftQty * u.cost) + ')') + '</button>' +
              (!uniqueAlready && draftQty > 1 ? '<button type="button" class="tcg-add-one-btn" data-draft-one="' + u.id + '" title="Add just 1 unit">+1</button>' : '') +
            '</div>' +
          '</article>'
        );
      }).join('');

      overlay.innerHTML =
        '<div class="card-deck-shell"' + facFrameAttrs(fac) + ' role="dialog" aria-label="' + fac.name + ' Unit Deck">' +
          '<div class="deck-header">' +
            '<div class="deck-title-group">' +
              '<span class="deck-emblem" data-frame="' + (fac.frameStyle || 'ancient') + '" style="background:' + fac.colors.primary + ';border-color:' + fac.colors.secondary + '">' + renderFactionCrestSvg(fac.emblem, fac.colors, 26) + '</span>' +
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
      const hwLive = el('hud-weather');
      if (hwLive && sim.weatherFx) {
        const lt = sim.lightingOverride;
        const ltTag = lt === 'night' ? ' · 🌙 Night' : lt === 'blood_moon' ? ' · 🩸 Blood Moon' : lt === 'eclipse' ? ' · ◉ Eclipse' : '';
        const eMod = sim.encounterMod && M.gauntlet && M.gauntlet.ENCOUNTER_MODS ? M.gauntlet.ENCOUNTER_MODS[sim.encounterMod] : null;
        hwLive.textContent = sim.weatherFx.icon + ' ' + sim.weatherFx.label + ltTag + (eMod ? (' · ' + eMod.icon + ' ' + eMod.label) : '');
      }

      // Refresh kill feed, legendary banner & selected unit inspector live
      const kf = el('kill-feed');
      if (kf && sim.killFeed) {
        kf.innerHTML = sim.killFeed.map(item =>
          '<div class="kf-item" style="border-left:3px solid ' + item.color + ';opacity:' + Math.min(1, item.life / 1.4).toFixed(2) + '">' + item.text + '</div>'
        ).join('');
      }
      const tb = el('legendary-banner');
      if (tb) {
        if (sim.legendaryBanner || sim.cinematicBanner) {
          const banner = sim.legendaryBanner || sim.cinematicBanner;
          tb.classList.remove('hidden');
          tb.style.borderColor = banner.color;
          tb.style.opacity = String(Math.min(1, banner.life / 0.8));
          tb.innerHTML =
            '<div class="tb-title" style="color:' + banner.color + '">' + banner.title + '</div>' +
            '<div class="tb-sub">' + banner.sub + '</div>';
        } else {
          tb.classList.add('hidden');
          tb.innerHTML = '';
        }
      }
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
      const terrainChips = [];
      const tMeta = M.const.TERRAIN_META && M.const.TERRAIN_META[u.terrainType || 0];
      if (!u.flying && tMeta && tMeta.key !== 'open') {
        const sTag = tMeta.speed !== 1 ? (' ' + (tMeta.speed > 1 ? '+' : '') + Math.round((tMeta.speed - 1) * 100) + '% SPD') : '';
        terrainChips.push('<span class="tag-pill tag-terrain" style="border-color:' + tMeta.color + ';color:' + tMeta.color + '">' + tMeta.short + sTag + '</span>');
      }
      if (!u.flying && (u.coverPct || 0) > 0) {
        terrainChips.push('<span class="tag-pill tag-cover">COVER -' + u.coverPct + '% RNG</span>');
      }
      if (u.flying) {
        terrainChips.push('<span class="tag-pill tag-elev">AIRBORNE ↑</span>');
      } else if ((u.elevation || 0) >= 2) {
        terrainChips.push('<span class="tag-pill tag-elev">HIGH GROUND +10%</span>');
      } else if ((u.elevation || 0) === 1) {
        terrainChips.push('<span class="tag-pill tag-elev">RIDGE ↑</span>');
      }
      const wFx = this.app.sim.weatherFx;
      if (wFx && wFx.id !== 'pollen') {
        terrainChips.push('<span class="tag-pill tag-weather" title="' + wFx.summary + '">' + wFx.icon + ' ' + wFx.label + '</span>');
      }
      const allTraits = Array.from(new Set([...(def.traits || []), ...(u.extraTraits || [])]));
      const traitChips = allTraits.map(t => {
        const tip = t === 'transform' ? (' title="' + getTransformHint(def).replace(/"/g, '&quot;') + '"') : '';
        return '<span class="tag-pill' + (t === 'transform' ? ' tag-spell' : '') + '"' + tip + '>' + formatTrait(t) + '</span>';
      }).join('');
      const abilityChips = (def.abilities || []).map(a =>
        '<span class="tag-pill tag-spell" title="' + a.desc.replace(/"/g, '&quot;') + '">◈ ' + a.name + '</span>'
      ).join('');

      const vetTag = (u.vetRank || 0) >= 2 ? ' · ★★ HERO' : (u.vetRank || 0) === 1 ? ' · ★ VET' : '';
      const tfTag = (u.transformed && def.transform) ? (' · ' + (def.transform.label || 'SHIFTED').toUpperCase()) : '';
      const following = this.app.cam.followUnitId === u.id;
      box.className = 'hud-panel inspector-card tier-' + tier.key;
      box.setAttribute('data-frame', fac.frameStyle || 'ancient');
      box.style.setProperty('--fac-p', fac.colors.primary);
      box.style.setProperty('--fac-s', fac.colors.secondary);
      box.style.setProperty('--fac-g', fac.colors.glow || fac.colors.secondary);
      box.innerHTML =
        '<div class="ins-head">' +
          '<div class="ins-head-left">' +
            '<canvas id="ins-portrait-cv" class="ins-portrait" width="96" height="96"></canvas>' +
            '<div>' +
              '<div class="ins-name"><span class="fac-mini-seal">' + renderFactionCrestSvg(fac.emblem, fac.colors, 15) + '</span> ' + def.name + (u.alive ? '' : ' (Fallen)') + '</div>' +
              '<div class="ins-sub">' + fac.shortName + ' · ' + tier.label + vetTag + tfTag + (u.routing ? ' · ROUTING!' : '') + '</div>' +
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
        (!(def.traits && (def.traits.indexOf('construct') !== -1 || def.traits.indexOf('undead') !== -1)) ?
          '<div class="bar-row">' +
            '<div class="bar-label"><span>Stamina' + (u.fatigued ? ' · TIRED' : '') + '</span><span>' + Math.round(u.stamina !== undefined ? u.stamina : 100) + '%</span></div>' +
            '<div class="bar-bg"><div class="bar-fill" style="width:' + Math.max(0, Math.min(100, u.stamina !== undefined ? u.stamina : 100)) + '%;background:' + (u.fatigued ? '#ff9f43' : '#7ae89b') + '"></div></div>' +
          '</div>' : '') +
        '<div class="ins-stats">' +
          '<div><div class="ins-stat-val">' + Math.round(u.atkVal || def.attack) + '</div><div class="ins-stat-lbl">' + def.damageType + '</div></div>' +
          '<div><div class="ins-stat-val">' + (u.armorVal !== undefined ? u.armorVal : def.armor) + '</div><div class="ins-stat-lbl">Armor</div></div>' +
          '<div><div class="ins-stat-val">' + u.kills + '</div><div class="ins-stat-lbl">Kills</div></div>' +
          '<div><div class="ins-stat-val">' + Math.round(u.spdVal || def.speed) + '</div><div class="ins-stat-lbl">Speed</div></div>' +
          '<div><div class="ins-stat-val">' + (u.weight || def.mass || 1).toFixed(1) + '</div><div class="ins-stat-lbl">Weight</div></div>' +
          '<div><div class="ins-stat-val">' + Math.round((u.weight || def.mass || 1) * (u.spdVal || def.speed)) + '</div><div class="ins-stat-lbl">Force</div></div>' +
        '</div>' +
        '<div class="ins-tags">' + terrainChips.join('') + abilityChips + traitChips + resChips.join('') + spellChips + '</div>' +
        '<div style="display:flex;gap:6px;margin-top:8px">' +
          '<button class="btn btn-xs ' + (following ? 'btn-gold' : 'btn-dark') + '" id="ins-follow" style="flex:1">' + (following ? 'Following Cam' : '🎥 Follow Unit') + '</button>' +
        '</div>';

      // Draw crisp dithered retro pixel card portrait in inspector (shows active transformed form!)
      const pcv = box.querySelector('#ins-portrait-cv');
      if (pcv) {
        paintCardArt(pcv, (u.transformed && u.altSpriteKey) ? u.altSpriteKey : u.unitId, fac, def, 0, u.side === 0 ? 1 : -1, false);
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

      if (this.app.gameMode === 'gauntlet') {
        const g = this.app.gauntlet;
        if (g.recordDailyResult) g.recordDailyResult();
        const dailyBest = (g.dailyMode && M.gauntlet.loadDailyBest) ? M.gauntlet.loadDailyBest() : null;
        el('vic-subtitle').textContent = (g.dailyMode ? 'DAILY GAUNTLET · ' : 'GAUNTLET DEFEAT · ') + 'WAVE ' + g.wave + ' · BEST ' + (dailyBest ? dailyBest.wave : g.bestWave);
        el('vic-title').textContent = 'Your Host Has Fallen';
        el('btn-vic-rematch').textContent = '↻ Retry Wave ' + g.wave;
        el('btn-vic-random').textContent = '🔥 New Run';
        el('btn-vic-setup').textContent = '⌂ Main Menu';
      } else if (this.app.gameMode === 'duel') {
        el('vic-subtitle').textContent = 'DUEL ARENA · ' + dur;
        el('vic-title').textContent = sim.winner === 0 ? (f0.shortName + ' Victory!') : sim.winner === 1 ? (f1.shortName + ' Victory!') : 'Mutual Knock-Out!';
        el('btn-vic-rematch').textContent = '↻ Rematch';
        el('btn-vic-random').textContent = '👑 New Duel';
        el('btn-vic-setup').textContent = '⌂ Main Menu';
      } else if (this.app.gameMode === 'tournament') {
        el('vic-subtitle').textContent = 'TOURNAMENT MATCH · ' + dur;
        el('vic-title').textContent = sim.winner === 0 ? (f0.name + ' Advances!') : sim.winner === 1 ? (f1.name + ' Advances!') : 'Tiebreaker Decides!';
        el('btn-vic-rematch').textContent = '↻ Rewatch';
        el('btn-vic-random').textContent = '🏆 Bracket';
        el('btn-vic-setup').textContent = '⌂ Main Menu';
      } else {
        el('btn-vic-rematch').textContent = '↻ Rematch';
        el('btn-vic-random').textContent = '🎲 Random Clash';
        el('btn-vic-setup').textContent = '⚔ Army Setup';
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

      // Post-battle per-side damage share bar + role breakdown + Kills by Cause stacked bar
      const vc = el('vic-chart');
      if (vc) {
        const d0 = Math.max(0, Math.round(s0.dmgDealt || 0));
        const d1 = Math.max(0, Math.round(s1.dmgDealt || 0));
        const dtot = Math.max(1, d0 + d1);
        const p0 = (d0 / dtot) * 100;
        const topRoles = (s) => Object.entries(s.roleDmg || {})
          .sort((a, b) => b[1] - a[1]).slice(0, 3)
          .map(([r, v]) => r.toUpperCase() + ' ' + Math.round((v / Math.max(1, s.dmgDealt)) * 100) + '%').join(' · ');
        const CAUSE_META = [
          ['melee', 'MEL', '#e5884a'],
          ['ranged', 'RNG', '#6ec4ff'],
          ['spell', 'SPL', '#c48bff'],
          ['charge', 'CHG', '#ffe066'],
          ['flank', 'FLK', '#ff6e9c'],
          ['dot', 'DoT', '#7be088']
        ];
        const causeBar = (sideStats, label) => {
          const ck = sideStats.causeKills || {};
          const tot = CAUSE_META.reduce((a, [k]) => a + (ck[k] || 0), 0);
          if (tot <= 0) return '<div class="cause-row"><span class="cause-side">' + label + '</span><span class="muted">No kills recorded</span></div>';
          const segs = CAUSE_META.filter(([k]) => (ck[k] || 0) > 0)
            .map(([k, lbl, col]) => '<span class="cause-seg" style="width:' + (((ck[k] || 0) / tot) * 100).toFixed(1) + '%;background:' + col + '" title="' + lbl + ': ' + ck[k] + '"></span>').join('');
          const chips = CAUSE_META.filter(([k]) => (ck[k] || 0) > 0)
            .map(([k, lbl, col]) => '<span class="cause-chip" style="color:' + col + '">' + lbl + ' ' + ck[k] + '</span>').join(' ');
          return '<div class="cause-row"><span class="cause-side">' + label + '</span><div class="cause-track">' + segs + '</div><div class="cause-chips">' + chips + '</div></div>';
        };
        vc.innerHTML =
          '<div class="vc-label"><span>' + f0.shortName + ' ' + M.utils.formatNum(d0) + ' dmg</span><span>DAMAGE SHARE</span><span>' + M.utils.formatNum(d1) + ' dmg ' + f1.shortName + '</span></div>' +
          '<div class="vc-bar"><div style="width:' + p0.toFixed(1) + '%;background:' + f0.colors.secondary + '"></div><div style="width:' + (100 - p0).toFixed(1) + '%;background:' + f1.colors.secondary + '"></div></div>' +
          '<div class="vc-roles"><span>' + (topRoles(s0) || '—') + '</span><span>' + (topRoles(s1) || '—') + '</span></div>' +
          '<div class="vic-cause-strip"><div class="vc-label" style="justify-content:center"><span>KILLS BY CAUSE</span></div>' + causeBar(s0, f0.shortName) + causeBar(s1, f1.shortName) + '</div>';
      }

      const vicRep = el('btn-vic-replay');
      if (vicRep) vicRep.classList.toggle('hidden', !(sim.replayFrames && sim.replayFrames.length >= 2));

      const mvps = sim.getTopUnits(6);
      el('vic-mvps').innerHTML = mvps.length
        ? mvps.map((u, idx) => {
            const fac = M.data.FACTIONS[u.def.faction];
            const fc = fac.colors.glow;
            const stars = (u.vetRank || 0) >= 2 ? '★★ ' : (u.vetRank || 0) === 1 ? '★ ' : '';
            const eff = (u.dmgDealt / Math.max(1, u.def.cost || 1)).toFixed(1);
            return (
              '<div class="mvp-item mvp-portrait-card">' +
                '<canvas class="mvp-portrait" width="44" height="44" data-mvp-idx="' + idx + '" data-mvp-uid="' + u.def.id + '" data-mvp-fac="' + u.def.faction + '"></canvas>' +
                '<div class="mvp-meta">' +
                  '<div class="mvp-name" style="color:' + fc + '">' + stars + u.def.name + '</div>' +
                  '<div class="mvp-sub">' + u.kills + (u.kills === 1 ? ' kill · ' : ' kills · ') + M.utils.formatNum(u.dmgDealt) + ' dmg · <strong>' + eff + ' dmg/g</strong></div>' +
                '</div>' +
              '</div>'
            );
          }).join('')
        : '<div class="muted" style="grid-column:1/-1">No heroes recorded.</div>';
      el('vic-mvps').querySelectorAll('canvas[data-mvp-uid]').forEach(cv => {
        const uid = cv.dataset.mvpUid;
        const fac = M.data.FACTIONS[cv.dataset.mvpFac];
        const def = M.data.UNITS[uid];
        if (fac && def) paintCardArt(cv, uid, fac, def, 0, 1, false);
      });
      if (sim.battleTimeline && sim.battleTimeline.length >= 2) {
        const pts = sim.battleTimeline;
        const maxPop = Math.max(1, s0.startCount || 1, s1.startCount || 1, ...pts.map(p => Math.max(p.left, p.right)));
        const maxT = Math.max(1, pts[pts.length - 1].time || 1);
        const W = 320, H = 56, pad = 4;
        const toPt = (arr, key) => arr.map(p => {
          const x = (pad + (p.time / maxT) * (W - pad * 2)).toFixed(1);
          const y = (H - pad - (p[key] / maxPop) * (H - pad * 2)).toFixed(1);
          return x + ',' + y;
        }).join(' ');
        const pL = toPt(pts, 'left');
        const pR = toPt(pts, 'right');
        const end = pts[pts.length - 1];
        const svgHtml =
          '<div class="timeline-sparkline" style="grid-column:1/-1">' +
            '<div class="vc-label"><span>' + f0.shortName + ' ' + end.left + '</span><span>SURVIVORS OVER TIME (' + maxT + 's)</span><span>' + end.right + ' ' + f1.shortName + '</span></div>' +
            '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="Alive unit count sparkline">' +
              '<line x1="' + pad + '" y1="' + (H - pad) + '" x2="' + (W - pad) + '" y2="' + (H - pad) + '" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>' +
              '<line x1="' + pad + '" y1="' + (H * 0.5).toFixed(1) + '" x2="' + (W - pad) + '" y2="' + (H * 0.5).toFixed(1) + '" stroke="rgba(255,255,255,0.08)" stroke-dasharray="3,3" stroke-width="1"/>' +
              '<polyline fill="none" stroke="' + f0.colors.secondary + '" stroke-width="2.2" stroke-linejoin="round" points="' + pL + '"/>' +
              '<polyline fill="none" stroke="' + f1.colors.secondary + '" stroke-width="2.2" stroke-linejoin="round" points="' + pR + '"/>' +
            '</svg>' +
          '</div>';
        el('vic-mvps').insertAdjacentHTML('beforeend', svgHtml);
      }
    }

    /* ---- Presets Browser Modal (inside Custom Setup) ---- */
    openPresetsModal() {
      const ov = el('presets-overlay');
      const D = M.data;
      ov.classList.remove('hidden');
      ov.innerHTML =
        '<div class="card-deck-shell modal-shell" role="dialog" aria-label="Battle Presets">' +
          '<div class="deck-header">' +
            '<div class="deck-title-group"><div>' +
              '<div class="deck-kicker">CURATED CLASHES</div>' +
              '<h2 class="deck-title">BATTLE PRESETS</h2>' +
            '</div></div>' +
            '<button type="button" class="btn-pixel-close" id="btn-presets-close">CLOSE [ESC]</button>' +
          '</div>' +
          '<div class="preset-strip preset-modal-grid">' +
            D.PRESETS.map(p =>
              '<button type="button" class="preset-card" data-pick-preset="' + p.id + '">' +
                '<div class="preset-card-title">' + p.name + '</div>' +
                '<div class="preset-card-desc">' + p.desc + '</div>' +
              '</button>'
            ).join('') +
          '</div>' +
        '</div>';
      ov.onclick = (e) => { if (e.target === ov) this.closePresetsModal(); };
      ov.querySelector('#btn-presets-close').addEventListener('click', () => this.closePresetsModal());
      ov.querySelectorAll('[data-pick-preset]').forEach(btn => {
        btn.addEventListener('click', () => {
          this.app.sound.unlock();
          this.closePresetsModal();
          this.app.launchPreset(btn.dataset.pickPreset, false);
        });
      });
    }

    closePresetsModal() {
      const ov = el('presets-overlay');
      if (ov) { ov.classList.add('hidden'); ov.innerHTML = ''; }
    }

    /* ---- Pre-Battle Matchup Intel & 12x Monte Carlo Balance Lab ---- */
    _computeArmyProfile(side) {
      const D = M.data;
      const squads = (this.app.config.squads || []).filter(s => s.side === side && s.count > 0);
      const prof = { count: 0, pts: 0, hp: 0, rangedDps: 0, avgSpd: 0, flyers: 0, antiAir: 0, antiLarge: 0, large: 0, magic: 0, heavyVehicles: 0, fireUnits: 0 };
      let spdSum = 0;
      for (const s of squads) {
        const u = D.UNITS[s.unitId];
        if (!u) continue;
        const n = s.count;
        const traits = u.traits || [];
        const isFly = u.role === 'flying' || traits.indexOf('flying') !== -1;
        const isRng = (u.range || 0) >= 120 || u.role === 'ranged';
        const isLarge = traits.indexOf('large') !== -1 || (u.mass || 1) >= 6;
        const isHeavyVeh = traits.indexOf('construct') !== -1 && (u.mass || 1) >= 4 && !isFly;
        prof.count += n;
        prof.pts += n * u.cost;
        prof.hp += n * ((u.hp || 0) + (u.energyShield || 0)) * (1 + Math.max(0, u.armor || 0) * 0.045);
        if (isRng) {
          prof.rangedDps += n * ((u.attack || 0) / Math.max(0.2, u.cooldown || 1));
          prof.antiAir += n;
        }
        if (isFly) prof.flyers += n;
        if (traits.indexOf('antiLarge') !== -1 || (u.role === 'pike')) prof.antiLarge += n;
        if (isLarge) prof.large += n;
        if (u.role === 'mage' || (u.spells && u.spells.length > 0)) prof.magic += n;
        if (isHeavyVeh) prof.heavyVehicles += n;
        if (u.damageType === 'fire') prof.fireUnits += n;
        spdSum += n * (u.speed || 60);
      }
      prof.avgSpd = prof.count > 0 ? spdSum / prof.count : 0;
      return prof;
    }

    openMatchupLabModal() {
      const ov = el('matchup-lab-overlay');
      if (!ov) return;
      const D = M.data;
      const cfg = this.app.config;
      const f0 = D.FACTIONS[cfg.leftFaction] || D.FACTIONS.hoplites;
      const f1 = D.FACTIONS[cfg.rightFaction] || D.FACTIONS.hoplites;
      const biome = D.BIOMES[cfg.biomeId] || D.BIOMES.steppe;
      const p0 = this._computeArmyProfile(0);
      const p1 = this._computeArmyProfile(1);
      const esc = (str) => String(str || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

      const metrics = [
        ['EHP MASS', Math.round(p0.hp), Math.round(p1.hp), (v) => v >= 1000 ? (v / 1000).toFixed(1) + 'k' : String(v)],
        ['RANGED DPS', Math.round(p0.rangedDps), Math.round(p1.rangedDps), (v) => v >= 1000 ? (v / 1000).toFixed(1) + 'k' : String(v)],
        ['AVG SPEED', Math.round(p0.avgSpd), Math.round(p1.avgSpd), (v) => String(v)],
        ['AIR UNITS', p0.flyers, p1.flyers, (v) => String(v)],
        ['ANTI-LARGE', p0.antiLarge, p1.antiLarge, (v) => String(v)],
        ['CASTERS', p0.magic, p1.magic, (v) => String(v)]
      ];

      const warns = [];
      if (p1.flyers >= 2 && p0.antiAir === 0 && p0.flyers === 0) warns.push('⚠ West has no ranged or flying answer vs ' + p1.flyers + ' East flyers');
      if (p0.flyers >= 2 && p1.antiAir === 0 && p1.flyers === 0) warns.push('⚠ East has no ranged or flying answer vs ' + p0.flyers + ' West flyers');
      if (p1.large >= 2 && p0.antiLarge < 4) warns.push('⚠ West has low anti-large (' + p0.antiLarge + ') vs ' + p1.large + ' heavy foes');
      if (p0.large >= 2 && p1.antiLarge < 4) warns.push('⚠ East has low anti-large (' + p1.antiLarge + ') vs ' + p0.large + ' heavy foes');
      const isWetWx = biome.weather === 'rain' || biome.weather === 'neon_rain';
      if (isWetWx && p0.fireUnits >= 4) warns.push('🌧 Rain reduces West fire damage (' + p0.fireUnits + ' units)');
      if (isWetWx && p1.fireUnits >= 4) warns.push('🌧 Rain reduces East fire damage (' + p1.fireUnits + ' units)');
      const isMuddy = !!(biome.hasRiver && biome.riverType === 'water');
      if (isMuddy && p0.heavyVehicles >= 2) warns.push('🌊 River map slows West heavy vehicles (' + p0.heavyVehicles + ')');
      if (isMuddy && p1.heavyVehicles >= 2) warns.push('🌊 River map slows East heavy vehicles (' + p1.heavyVehicles + ')');
      if (p0.count > 0 && p1.count > 0) {
        const ratio = Math.max(p0.count, p1.count) / Math.min(p0.count, p1.count);
        if (ratio >= 5) {
          const big = p0.count > p1.count ? 'East' : 'West';
          warns.push('⚡ Hyper-elite clash: ' + Math.round(ratio) + ':1 numerical gap (' + big + ' outnumbered)');
        }
      }
      if (warns.length === 0) warns.push('✓ Well-matched combined arms on ' + biome.name);

      this._simLabToken = (this._simLabToken || 0) + 1;
      ov.classList.remove('hidden');
      ov.innerHTML =
        '<div class="card-deck-shell modal-shell intel-shell" role="dialog" aria-label="Matchup Intel and Sim Lab">' +
          '<div class="deck-header">' +
            '<div class="deck-title-group"><div>' +
              '<div class="deck-kicker">PRE-BATTLE INTELLIGENCE · ' + esc(biome.name) + '</div>' +
              '<h2 class="deck-title">MATCHUP &amp; SIM LAB</h2>' +
            '</div></div>' +
            '<button type="button" class="btn-pixel-close" id="btn-intel-close">CLOSE [ESC]</button>' +
          '</div>' +
          '<div class="intel-head-row">' +
            '<div class="intel-side west">' + esc(f0.shortName) + '<br>' + p0.count + ' units · ' + p0.pts.toLocaleString() + 'g</div>' +
            '<div class="intel-vs">VS</div>' +
            '<div class="intel-side east">' + esc(f1.shortName) + '<br>' + p1.count + ' units · ' + p1.pts.toLocaleString() + 'g</div>' +
          '</div>' +
          '<div class="intel-bars">' +
            metrics.map(([lbl, a, b, fmt]) => {
              const mx = Math.max(1, a, b);
              return '<div class="intel-bar-row">' +
                '<div class="intel-num-w">' + fmt(a) + '</div>' +
                '<div class="intel-track w"><div class="intel-fill-w" style="width:' + Math.round((a / mx) * 100) + '%"></div></div>' +
                '<div class="intel-lbl">' + lbl + '</div>' +
                '<div class="intel-track e"><div class="intel-fill-e" style="width:' + Math.round((b / mx) * 100) + '%"></div></div>' +
                '<div class="intel-num-e">' + fmt(b) + '</div>' +
              '</div>';
            }).join('') +
          '</div>' +
          '<div class="intel-warns">' +
            warns.map(w => '<span class="intel-chip' + (w.charAt(0) === '✓' ? ' ok' : '') + '">' + esc(w) + '</span>').join('') +
          '</div>' +
          '<div class="intel-lab-box">' +
            '<div class="intel-lab-top">' +
              '<div class="intel-lab-title">🧪 MONTE CARLO BALANCE LAB (12 SEEDS)</div>' +
              '<button type="button" class="btn btn-gold btn-xs" id="btn-intel-run">▶ Run 12× Sim</button>' +
            '</div>' +
            '<div id="intel-lab-out" style="font-family:var(--font-pixel);font-size:7.5px;color:#b8c7dc;">Runs 12 fast headless battles with the exact current armies, terrain &amp; lighting.</div>' +
          '</div>' +
        '</div>';

      ov.onclick = (e) => { if (e.target === ov) this.closeMatchupLabModal(); };
      ov.querySelector('#btn-intel-close').addEventListener('click', () => this.closeMatchupLabModal());
      const runBtn = ov.querySelector('#btn-intel-run');
      if (runBtn) runBtn.addEventListener('click', () => this._runMatchupMonteCarlo(f0, f1, esc));
    }

    _runMatchupMonteCarlo(f0, f1, esc) {
      const out = el('intel-lab-out');
      const runBtn = el('btn-intel-run');
      if (!out || !this.app.config.squads.length) return;
      const token = (this._simLabToken = (this._simLabToken || 0) + 1);
      const total = 12;
      const cfg = this.app.config;
      const sim = new M.BattleSimulation();
      let done = 0, w0 = 0, w1 = 0, dr = 0, durSum = 0, lost0 = 0, lost1 = 0;
      const mvpKills = {};
      if (runBtn) { runBtn.disabled = true; runBtn.textContent = 'Running...'; }

      const tickBatch = () => {
        if (this._simLabToken !== token) return;
        const batchEnd = Math.min(total, done + 2);
        for (; done < batchEnd; done++) {
          sim.loadSetup({
            biomeId: cfg.biomeId,
            lighting: cfg.lighting || null,
            scale: cfg.scale,
            leftFaction: cfg.leftFaction,
            rightFaction: cfg.rightFaction,
            seed: 4200 + done * 97,
            squads: cfg.squads.map(s => Object.assign({}, s))
          });
          sim.startBattle();
          for (let t = 0; t < 2000 && sim.phase !== 'ended'; t++) sim.step(1 / 25);
          if (sim.winner === 0) w0++;
          else if (sim.winner === 1) w1++;
          else {
            const p0 = sim.stats.sides[0].alivePower / Math.max(1, sim.stats.sides[0].startPower);
            const p1 = sim.stats.sides[1].alivePower / Math.max(1, sim.stats.sides[1].startPower);
            if (p0 > p1 + 0.08) w0++;
            else if (p1 > p0 + 0.08) w1++;
            else dr++;
          }
          durSum += sim.time || 0;
          lost0 += sim.stats.sides[0].lost || 0;
          lost1 += sim.stats.sides[1].lost || 0;
          for (let i = 0; i < sim.units.length; i++) {
            const u = sim.units[i];
            if ((u.kills || 0) > 0) {
              const nm = u.def ? u.def.name : u.unitId;
              mvpKills[nm] = (mvpKills[nm] || 0) + u.kills;
            }
          }
        }
        const pct0 = Math.round((w0 / Math.max(1, done)) * 100);
        const pctD = Math.round((dr / Math.max(1, done)) * 100);
        const pct1 = Math.max(0, 100 - pct0 - pctD);
        const topEntry = Object.entries(mvpKills).sort((a, b) => b[1] - a[1])[0];
        out.innerHTML =
          '<div class="intel-tug">' +
            '<div class="intel-tug-w" style="width:' + pct0 + '%"></div>' +
            '<div class="intel-tug-d" style="width:' + pctD + '%"></div>' +
            '<div class="intel-tug-e" style="width:' + pct1 + '%"></div>' +
          '</div>' +
          '<div class="intel-lab-grid">' +
            '<div class="intel-lab-stat"><span>' + esc(f0.shortName) + ' WINS</span>' + w0 + '/' + done + ' (' + pct0 + '%)</div>' +
            '<div class="intel-lab-stat"><span>DRAWS</span>' + dr + '/' + done + ' (' + pctD + '%)</div>' +
            '<div class="intel-lab-stat"><span>' + esc(f1.shortName) + ' WINS</span>' + w1 + '/' + done + ' (' + pct1 + '%)</div>' +
            '<div class="intel-lab-stat"><span>AVG DURATION</span>' + Math.round(durSum / Math.max(1, done)) + 's</div>' +
            '<div class="intel-lab-stat"><span>AVG LOSSES (W/E)</span>' + Math.round(lost0 / Math.max(1, done)) + ' / ' + Math.round(lost1 / Math.max(1, done)) + '</div>' +
            '<div class="intel-lab-stat"><span>TOP UNIT</span>' + (topEntry ? esc(topEntry[0]) + ' (' + topEntry[1] + ' kills)' : '—') + '</div>' +
          '</div>';
        if (done < total) {
          setTimeout(tickBatch, 16);
        } else if (runBtn) {
          runBtn.disabled = false;
          runBtn.textContent = '↻ Re-run 12×';
        }
      };
      setTimeout(tickBatch, 16);
    }

    closeMatchupLabModal() {
      this._simLabToken = (this._simLabToken || 0) + 1;
      const ov = el('matchup-lab-overlay');
      if (ov) { ov.classList.add('hidden'); ov.innerHTML = ''; }
    }

    /* ---- Save / Load Custom Armies Modal (localStorage) ---- */
    openSaveArmyInline(side, factionId, squads) {
      const ov = el('saved-armies-overlay');
      const fac = M.data.FACTIONS[factionId];
      ov.classList.remove('hidden');
      ov.innerHTML =
        '<div class="card-deck-shell modal-shell modal-narrow" role="dialog" aria-label="Save Army">' +
          '<div class="deck-header">' +
            '<div class="deck-title-group"><div>' +
              '<div class="deck-kicker">' + (side === 0 ? 'WEST REALM' : 'EAST REALM') + '</div>' +
              '<h2 class="deck-title">SAVE ARMY BUILD</h2>' +
            '</div></div>' +
            '<button type="button" class="btn-pixel-close" id="btn-sa-close">✕</button>' +
          '</div>' +
          '<div class="sa-form">' +
            '<input id="inp-army-name" class="px-input" type="text" maxlength="32" value="' + fac.shortName + ' Custom" placeholder="Army name..." />' +
            '<button type="button" class="btn-pixel-draft" id="btn-sa-confirm">💾 SAVE TO BROWSER</button>' +
          '</div>' +
        '</div>';
      const inp = ov.querySelector('#inp-army-name');
      inp.focus(); inp.select();
      const doSave = () => {
        M.storage.saveArmy(inp.value, factionId, squads);
        this.syncMenuMeta();
        this.closeSavedArmiesModal();
        this.openSavedArmiesModal(side);
      };
      ov.onclick = (e) => { if (e.target === ov) this.closeSavedArmiesModal(); };
      ov.querySelector('#btn-sa-close').addEventListener('click', () => this.closeSavedArmiesModal());
      ov.querySelector('#btn-sa-confirm').addEventListener('click', doSave);
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSave(); });
    }

    openSavedArmiesModal(targetSide) {
      const ov = el('saved-armies-overlay');
      const list = M.storage.loadAll();
      const D = M.data;
      ov.classList.remove('hidden');
      ov.innerHTML =
        '<div class="card-deck-shell modal-shell" role="dialog" aria-label="Saved Armies">' +
          '<div class="deck-header">' +
            '<div class="deck-title-group"><div>' +
              '<div class="deck-kicker">LOCAL STORAGE PRESETS</div>' +
              '<h2 class="deck-title">SAVED ARMIES (' + list.length + ')</h2>' +
            '</div></div>' +
            '<button type="button" class="btn-pixel-close" id="btn-sa-close">CLOSE [ESC]</button>' +
          '</div>' +
          (list.length === 0
            ? '<div class="empty-army-msg"><div class="empty-army-title">NO SAVED ARMIES YET</div><div class="empty-army-sub">Open <strong>Custom Battle</strong> and tap <strong>💾 Save</strong> inside either army drawer to store your favorite builds here!</div></div>'
            : '<div class="saved-grid">' + list.map(entry => {
                const fac = D.FACTIONS[entry.factionId] || D.FACTIONS.hoplites;
                const sum = M.storage.summarize(entry);
                return (
                  '<div class="saved-card">' +
                    '<div class="saved-card-head">' +
                      '<span class="side-emblem" data-frame="' + (fac.frameStyle || 'ancient') + '" style="' + emblemStyle(fac.colors) + '">' + renderFactionCrestSvg(fac.emblem, fac.colors, 20) + '</span>' +
                      '<div style="min-width:0;flex:1">' +
                        '<div class="saved-name">' + String(entry.name || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;') + '</div>' +
                        '<div class="saved-sub">' + fac.name + ' · ' + sum.units + ' units · ' + M.utils.formatNum(sum.pts) + ' pts</div>' +
                      '</div>' +
                      '<button type="button" class="sc-icon-btn del" data-del-sa="' + entry.id + '" title="Delete">✕</button>' +
                    '</div>' +
                    '<div class="saved-actions">' +
                      (targetSide === null || targetSide === 0 ? '<button type="button" class="btn btn-xs btn-gold" data-load-w="' + entry.id + '">Load West</button>' : '') +
                      (targetSide === null || targetSide === 1 ? '<button type="button" class="btn btn-xs btn-dark" data-load-e="' + entry.id + '">Load East</button>' : '') +
                    '</div>' +
                  '</div>'
                );
              }).join('') + '</div>') +
        '</div>';
      ov.onclick = (e) => { if (e.target === ov) this.closeSavedArmiesModal(); };
      ov.querySelector('#btn-sa-close').addEventListener('click', () => this.closeSavedArmiesModal());
      ov.querySelectorAll('[data-del-sa]').forEach(btn => {
        btn.addEventListener('click', () => {
          M.storage.deleteArmy(btn.dataset.delSa);
          this.syncMenuMeta();
          this.openSavedArmiesModal(targetSide);
        });
      });
      ov.querySelectorAll('[data-load-w]').forEach(btn => {
        btn.addEventListener('click', () => {
          const entry = list.find(x => x.id === btn.dataset.loadW);
          this.closeSavedArmiesModal();
          this.app.loadSavedArmyToSide(entry, 0);
        });
      });
      ov.querySelectorAll('[data-load-e]').forEach(btn => {
        btn.addEventListener('click', () => {
          const entry = list.find(x => x.id === btn.dataset.loadE);
          this.closeSavedArmiesModal();
          this.app.loadSavedArmyToSide(entry, 1);
        });
      });
    }

    closeSavedArmiesModal() {
      const ov = el('saved-armies-overlay');
      if (ov) { ov.classList.add('hidden'); ov.innerHTML = ''; }
    }

    /* ---- Roguelike Gauntlet Setup & Reward Screens ---- */
    renderGauntletEncounter() {
      const ov = el('gauntlet-setup-overlay');
      const g = this.app.gauntlet;
      const D = M.data;
      if (!ov) return;
      ov.classList.remove('hidden');
      ov.innerHTML =
        '<div class="card-deck-shell modal-shell" role="dialog" aria-label="Choose next Gauntlet encounter">' +
          '<div class="deck-header">' +
            '<div class="deck-title-group"><div>' +
              '<div class="deck-kicker">WAVE ' + (g.wave + 1) + ' · CHOOSE THE NEXT THREAT</div>' +
              '<h2 class="deck-title">ENCOUNTER ROUTE</h2>' +
              '<div class="deck-sub">Each route changes the enemy faction, biome and reward pressure.</div>' +
            '</div></div>' +
          '</div>' +
          '<div class="realm-pick-grid gauntlet-encounter-grid">' +
            g.encounterChoices.map(choice => {
              const fac = D.FACTIONS[choice.faction];
              const biome = D.BIOMES[choice.biome];
              const lightTag = choice.lighting === 'night' ? ' · 🌙 NIGHT' : choice.lighting === 'blood_moon' ? ' · 🩸 BLOOD MOON' : choice.lighting === 'eclipse' ? ' · ◉ ECLIPSE' : '';
              const modObj = choice.mod && M.gauntlet.ENCOUNTER_MODS ? M.gauntlet.ENCOUNTER_MODS[choice.mod] : null;
              return '<button type="button" class="realm-pick-card encounter-choice" data-gauntlet-encounter="' + choice.id + '">' +
                '<span class="encounter-icon">' + choice.icon + '</span>' +
                '<div class="rpc-info">' +
                  '<div class="rpc-name">' + choice.name + '</div>' +
                  '<div class="rpc-title" style="color:' + fac.colors.glow + '">' + fac.name + ' · ' + (biome ? biome.name : 'Unknown Battlefield') + lightTag + '</div>' +
                  '<div class="encounter-desc">' + choice.desc + '</div>' +
                  (modObj ? '<div class="encounter-hint" style="color:#ffd966">' + modObj.icon + ' ' + modObj.label + ' — ' + modObj.desc + '</div>' : '') +
                  '<div class="encounter-hint">' + choice.rewardHint + '</div>' +
                '</div>' +
              '</button>';
            }).join('') +
          '</div>' +
        '</div>';
      ov.querySelectorAll('[data-gauntlet-encounter]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (btn.disabled) return;
          ov.querySelectorAll('[data-gauntlet-encounter]').forEach(choiceBtn => { choiceBtn.disabled = true; });
          g.chooseEncounter(btn.dataset.gauntletEncounter);
          ov.classList.add('hidden');
          ov.innerHTML = '';
          this.app.launchGauntletWave();
        });
      });
    }

    renderGauntletSetup() {
      const ov = el('gauntlet-setup-overlay');
      const D = M.data;
      const best = M.gauntlet.loadBestWave();
      const selected = this._gauntletFaction || 'samurai';
      const selectedPath = this._gauntletPath || 'vanguard';
      ov.innerHTML =
        '<div class="card-deck-shell modal-shell" role="dialog" aria-label="Gauntlet Run Setup">' +
          '<div class="deck-header">' +
            '<div class="deck-title-group"><div>' +
              '<div class="deck-kicker">MAIN MODE · ROGUELIKE · BEST WAVE: ' + (best || '—') + '</div>' +
              '<h2 class="deck-title">🔥 GAUNTLET RUN</h2>' +
              '<div class="deck-sub">Start with a small warband and grow it wave by wave! After every victory, all squads are restored at 100% max health and keep their Veteran ranks.</div>' +
            '</div></div>' +
            '<button type="button" class="btn-pixel-close" id="btn-gs-back">⌂ MENU</button>' +
          '</div>' +
          '<div class="realm-pick-grid">' +
            D.FACTION_ORDER.map(fid => {
              const f = D.FACTIONS[fid];
              return (
                '<button type="button" class="realm-pick-card' + (fid === selected ? ' selected' : '') + '" data-g-fac="' + fid + '">' +
                  '<span class="side-emblem" data-frame="' + (f.frameStyle || 'ancient') + '" style="' + emblemStyle(f.colors) + '">' + renderFactionCrestSvg(f.emblem, f.colors, 20) + '</span>' +
                  '<div class="rpc-info">' +
                    '<div class="rpc-name">' + f.name + '</div>' +
                    '<div class="rpc-title" style="color:' + f.colors.glow + '">' + f.title + '</div>' +
                  '</div>' +
                '</button>'
              );
            }).join('') +
          '</div>' +
          '<div class="deck-kicker gauntlet-path-kicker">CHOOSE A RUN DOCTRINE</div>' +
          '<div class="gauntlet-path-grid">' +
            [
              { id: 'vanguard', icon: '⚔', name: 'Vanguard', desc: '+2 armor · steady line' },
              { id: 'swarm', icon: '♟', name: 'Rapid Swarm', desc: '+12% spd · fast atk · -8% HP' },
              { id: 'champions', icon: '♛', name: 'Champions', desc: '+8% HP · +8% ATK' },
              { id: 'arcane', icon: '✦', name: 'Arcane', desc: '+40% mana · +4% ATK · -6% HP' },
              { id: 'siege', icon: '⛨', name: 'Iron Siege', desc: '+6 armor · +12% ATK · -12% spd' }
            ].map(path =>
              '<button type="button" class="realm-pick-card gauntlet-path-card' + (path.id === selectedPath ? ' selected' : '') + '" data-g-path="' + path.id + '">' +
                '<span class="encounter-icon">' + path.icon + '</span>' +
                '<div class="rpc-info"><div class="rpc-name">' + path.name + '</div><div class="encounter-desc">' + path.desc + '</div></div>' +
              '</button>'
            ).join('') +
          '</div>' +
          '<div class="gauntlet-daily-bar">' +
            '<span class="muted">UTC Seed: <strong>' + (M.gauntlet.todaySeed ? M.gauntlet.todaySeed() : '—') + '</strong> (' + (M.gauntlet.todayLabel ? M.gauntlet.todayLabel() : 'today') + ')' +
            (() => {
              const db = M.gauntlet.loadDailyBest ? M.gauntlet.loadDailyBest() : null;
              return db ? (' · Today Best: <strong>Wave ' + db.wave + '</strong> (' + M.utils.formatNum(db.slain) + ' slain)') : '';
            })() +
            '</span>' +
            '<button type="button" class="btn btn-dark" id="btn-gs-daily">📅 Daily Challenge</button>' +
          '</div>' +
          '<div class="gauntlet-start-bar">' +
            '<button type="button" class="btn btn-gold btn-lg" id="btn-gs-start">🔥 BEGIN GAUNTLET (' + D.FACTIONS[selected].shortName.toUpperCase() + ')</button>' +
          '</div>' +
          (() => {
            const hist = M.gauntlet.loadRunHistory ? M.gauntlet.loadRunHistory().slice(0, 5) : [];
            if (!hist.length) return '';
            return '<div class="gauntlet-history-strip">' +
              '<div class="deck-kicker" style="margin-bottom:4px">RECENT RUN HISTORY</div>' +
              '<div class="gh-list">' + hist.map(h => {
                const hf = D.FACTIONS[h.factionId];
                const tag = h.outcome === 'champion' ? '👑 WIN' : '✕ END';
                return '<span class="gh-chip">' + tag + ' · ' + (hf ? hf.shortName : h.factionId) + ' W' + h.wave + ' · ' + h.slain + ' slain · ' + h.relics + ' rel</span>';
              }).join('') + '</div></div>';
          })() +
        '</div>';
      ov.querySelector('#btn-gs-back').addEventListener('click', () => this.app.openTitle());
      ov.querySelectorAll('[data-g-fac]').forEach(btn => {
        btn.addEventListener('click', () => {
          this._gauntletFaction = btn.dataset.gFac;
          this.renderGauntletSetup();
        });
      });
      ov.querySelectorAll('[data-g-path]').forEach(btn => {
        btn.addEventListener('click', () => {
          this._gauntletPath = btn.dataset.gPath;
          this.renderGauntletSetup();
        });
      });
      const dailyBtn = ov.querySelector('#btn-gs-daily');
      if (dailyBtn) {
        dailyBtn.addEventListener('click', () => {
          this.app.sound.unlock();
          this.app.startDailyGauntlet(selected, selectedPath);
        });
      }
      ov.querySelector('#btn-gs-start').addEventListener('click', () => {
        this.app.sound.unlock();
        this.app.startGauntlet(selected, selectedPath);
      });
    }

    renderGauntletRewards() {
      const ov = el('gauntlet-reward-overlay');
      const g = this.app.gauntlet;
      const D = M.data;
      const totals = g.getArmyTotals();
      const cardsHtml = g.rewards.map((rw, idx) => {
        if (rw.kind === 'unit') {
          const u = D.UNITS[rw.unitId];
          const fac = D.FACTIONS[rw.factionId];
          const tier = getUnitTier(u);
          return (
            '<article class="tcg-card tier-' + tier.key + '" data-rew-idx="' + idx + '">' +
              '<div class="tcg-head">' +
                '<span class="tcg-name">' + (rw.isMerc ? '★ ' : '') + u.name + '</span>' +
                '<span class="cost-gem tcg-cost">×' + rw.count + '</span>' +
              '</div>' +
              '<div class="tcg-art-box">' +
                '<canvas class="tcg-art-canvas" width="192" height="108" data-rew-art="' + u.id + '" data-rew-fac="' + fac.id + '"></canvas>' +
                '<span class="tcg-rarity-stamp">' + (rw.isMerc ? 'MERCENARY' : tier.label) + '</span>' +
              '</div>' +
              '<div class="tcg-type-bar"><span>' + rw.sub + '</span><span class="tcg-type-pips">' + tier.pips + '</span></div>' +
              '<div class="tcg-lore-box"><div class="tcg-desc">' + rw.desc + '</div></div>' +
              '<button type="button" class="tcg-add-btn">CLAIM REWARD</button>' +
            '</article>'
          );
        }
        const tierKey = rw.kind === 'relic' ? rw.relic.tier : (rw.tier || 'uncommon');
        const icon = rw.kind === 'relic' ? rw.relic.icon : rw.kind === 'gamble' ? '⚄' : '▲';
        return (
          '<article class="tcg-card tier-' + tierKey + '" data-rew-idx="' + idx + '">' +
            '<div class="tcg-head">' +
              '<span class="tcg-name">' + rw.title + '</span>' +
              '<span class="cost-gem tcg-cost">' + (rw.kind === 'relic' ? 'RELIC' : rw.kind === 'gamble' ? 'GAMBLE' : 'DRILL') + '</span>' +
            '</div>' +
            '<div class="tcg-art-box reward-icon-stage">' +
              '<div class="reward-big-icon">' + icon + '</div>' +
              '<span class="tcg-rarity-stamp">' + tierKey.toUpperCase() + '</span>' +
            '</div>' +
            '<div class="tcg-type-bar"><span>' + rw.sub + '</span></div>' +
            '<div class="tcg-lore-box"><div class="tcg-desc">' + rw.desc + '</div></div>' +
            '<button type="button" class="tcg-add-btn">CLAIM REWARD</button>' +
          '</article>'
        );
      }).join('');

      ov.innerHTML =
        '<div class="card-deck-shell modal-shell" role="dialog" aria-label="Wave Clear Rewards">' +
          '<div class="deck-header">' +
            '<div class="deck-title-group"><div>' +
              '<div class="deck-kicker">' + (g.pendingMilestone ? '👑 GRAND CHAMPION! MILESTONE CLEARED!' : 'WAVE ' + g.wave + ' CLEARED!') + '</div>' +
              '<h2 class="deck-title">' + (g.pendingMilestone ? 'CLAIM VICTORY OR GO ENDLESS' : 'CHOOSE 1 REWARD CARD') + '</h2>' +
              '<div class="deck-sub">Army Restored (100% HP): ' + totals.units + ' units (' + totals.squads + ' squads) · ' + g.relics.length + ' Relics · Total Slain: ' + M.utils.formatNum(g.totalSlain) +
              (() => {
                const syns = g.getActiveSynergies ? g.getActiveSynergies() : [];
                return syns.length ? (' · Active Synergy: ' + syns.map(s => s.icon + ' ' + s.name + ' (' + s.bonus + ')').join(', ')) : '';
              })() + '</div>' +
            '</div></div>' +
            '<button type="button" class="btn-pixel-close" id="btn-gr-menu">⌂ EXIT</button>' +
          '</div>' +
          '<div class="reward-objective">' +
            '<span>OBJECTIVE: ' + g.objective + '</span>' +
            '<span>Reward: ' + g.objectiveReward + '</span>' +
            '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
              '<button type="button" class="mini-px-btn" id="btn-gr-skip" title="Skip reward card to gain +1 Reroll and +2 units to your smallest non-legendary squad">⏭ Skip (+1 Reroll, +2)</button>' +
              '<button type="button" class="mini-px-btn" id="btn-gr-reroll"' + (g.rerolls > 0 ? '' : ' disabled') + '>↻ Reroll ×' + g.rerolls + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="tcg-grid reward-grid">' + cardsHtml + '</div>' +
        '</div>';

      ov.querySelectorAll('canvas[data-rew-art]').forEach(cv => {
        const uid = cv.dataset.rewArt;
        const fac = D.FACTIONS[cv.dataset.rewFac];
        paintCardArt(cv, uid, fac, D.UNITS[uid], 0, 1, true);
      });
      ov.querySelector('#btn-gr-menu').addEventListener('click', () => this.app.openTitle());
      const skipBtn = ov.querySelector('#btn-gr-skip');
      if (skipBtn) {
        skipBtn.addEventListener('click', () => {
          skipBtn.disabled = true;
          if (g.pendingMilestone) g.endless = true;
          this.app.sound.unlock();
          this.app.skipGauntletReward();
        });
      }
      const rerollBtn = ov.querySelector('#btn-gr-reroll');
      if (rerollBtn) {
        rerollBtn.addEventListener('click', () => {
          if (g.rerolls <= 0) return;
          rerollBtn.disabled = true;
          g.rerolls--;
          g.rewards = g._rollRewards();
          this.renderGauntletRewards();
        });
      }
      ov.querySelectorAll('[data-rew-idx]').forEach(elCard => {
        elCard.addEventListener('click', () => {
          if (elCard.classList.contains('claimed')) return;
          const idx = parseInt(elCard.dataset.rewIdx, 10);
          const reward = g.rewards[idx];
          if (!reward) return;
          ov.querySelectorAll('[data-rew-idx]').forEach(card => card.classList.add('claimed'));
          if (g.pendingMilestone) g.endless = true;
          this.app.sound.unlock();
          this.app.pickGauntletReward(reward);
        });
      });
    }

    /* ---- Duel Arena (1v1 / Champion Showdown) ---- */
    renderDuelSetup() {
      const ov = el('duel-setup-overlay');
      const D = M.data;
      const dc = this.app.duelConfig;
      const allUnitOpts = (selId) => D.FACTION_ORDER.map(fid => {
        const f = D.FACTIONS[fid];
        const sortedIds = sortUnitIdsLogically(f.unitIds);
        return '<optgroup label="' + f.name + '">' + sortedIds.map(uid =>
          '<option value="' + uid + '"' + (uid === selId ? ' selected' : '') + '>' + D.UNITS[uid].name + ' (' + D.UNITS[uid].cost + 'g)</option>'
        ).join('') + '</optgroup>';
      }).join('');
      const cntOpts = (val) => [1, 3, 5, 10, 20].map(n =>
        '<option value="' + n + '"' + (n === val ? ' selected' : '') + '>×' + n + '</option>'
      ).join('');
      const lu = D.UNITS[dc.leftUnitId] || D.UNITS.jed_grandmaster;
      const ru = D.UNITS[dc.rightUnitId] || D.UNITS.drg_elder;
      const lt = getUnitTier(lu), rt = getUnitTier(ru);
      const lf = D.FACTIONS[lu.faction], rf = D.FACTIONS[ru.faction];

      const quickDuels = [
        { label: 'Grail Lord vs Count', l: 'grl_champion', r: 'vam_count', lc: 1, rc: 1, b: 'astral' },
        { label: 'Grandmaster vs Dragon', l: 'jed_grandmaster', r: 'drg_elder', lc: 1, rc: 1, b: 'astral' },
        { label: 'Carnosaur vs Titan-X', l: 'liz_rex', r: 'mec_titanx', lc: 1, rc: 1, b: 'megacity' },
        { label: '1 Dragon vs 20 Hoplites', l: 'drg_elder', r: 'hop_hoplite', lc: 1, rc: 20, b: 'astral' }
      ];

      ov.innerHTML =
        '<div class="card-deck-shell modal-shell" role="dialog" aria-label="Duel Arena">' +
          '<div class="deck-header">' +
            '<div class="deck-title-group"><div>' +
              '<div class="deck-kicker">CHAMPION SHOWDOWN</div>' +
              '<h2 class="deck-title">👑 DUEL ARENA</h2>' +
            '</div></div>' +
            '<button type="button" class="btn-pixel-close" id="btn-duel-back">⌂ MENU</button>' +
          '</div>' +
          '<div class="duel-quick-strip">' +
            quickDuels.map((q, i) => '<button type="button" class="btn btn-xs btn-dark" data-qduel="' + i + '">' + q.label + '</button>').join('') +
          '</div>' +
          '<div class="duel-grid">' +
            '<div class="duel-pane tcg-card tier-' + lt.key + '"' + facFrameAttrs(lf) + '>' +
              '<div class="tcg-head"><span class="fac-mini-seal">' + renderFactionCrestSvg(lf.emblem, lf.colors, 14) + '</span><span class="tcg-name">WEST CHAMPION</span><span class="cost-gem tcg-cost">×' + dc.leftCount + '</span></div>' +
              '<div class="tcg-art-box"><canvas class="tcg-art-canvas" width="192" height="108" id="duel-art-0"></canvas><span class="tcg-rarity-stamp">' + lt.label + '</span></div>' +
              '<div class="duel-selects">' +
                '<select id="duel-sel-0">' + allUnitOpts(lu.id) + '</select>' +
                '<select id="duel-cnt-0">' + cntOpts(dc.leftCount) + '</select>' +
              '</div>' +
            '</div>' +
            '<div class="duel-vs">VS</div>' +
            '<div class="duel-pane tcg-card tier-' + rt.key + '"' + facFrameAttrs(rf) + '>' +
              '<div class="tcg-head"><span class="fac-mini-seal">' + renderFactionCrestSvg(rf.emblem, rf.colors, 14) + '</span><span class="tcg-name">EAST CHAMPION</span><span class="cost-gem tcg-cost">×' + dc.rightCount + '</span></div>' +
              '<div class="tcg-art-box"><canvas class="tcg-art-canvas" width="192" height="108" id="duel-art-1"></canvas><span class="tcg-rarity-stamp">' + rt.label + '</span></div>' +
              '<div class="duel-selects">' +
                '<select id="duel-sel-1">' + allUnitOpts(ru.id) + '</select>' +
                '<select id="duel-cnt-1">' + cntOpts(dc.rightCount) + '</select>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="duel-footer">' +
            '<label class="field-inline"><span>Arena</span><select id="duel-biome">' +
              ['astral', 'megacity', 'desert'].map(id => '<option value="' + id + '"' + (dc.biomeId === id ? ' selected' : '') + '>' + D.BIOMES[id].name + '</option>').join('') +
            '</select></label>' +
            '<button type="button" class="btn btn-gold btn-lg" id="btn-duel-fight">⚔ START DUEL</button>' +
          '</div>' +
        '</div>';

      paintCardArt(ov.querySelector('#duel-art-0'), lu.id, lf, lu, 2, 1, true);
      paintCardArt(ov.querySelector('#duel-art-1'), ru.id, rf, ru, 2, -1, true);

      ov.querySelector('#btn-duel-back').addEventListener('click', () => this.app.openTitle());
      ov.querySelector('#duel-sel-0').addEventListener('change', (e) => { dc.leftUnitId = e.target.value; this.renderDuelSetup(); });
      ov.querySelector('#duel-sel-1').addEventListener('change', (e) => { dc.rightUnitId = e.target.value; this.renderDuelSetup(); });
      ov.querySelector('#duel-cnt-0').addEventListener('change', (e) => { dc.leftCount = parseInt(e.target.value, 10); this.renderDuelSetup(); });
      ov.querySelector('#duel-cnt-1').addEventListener('change', (e) => { dc.rightCount = parseInt(e.target.value, 10); this.renderDuelSetup(); });
      ov.querySelector('#duel-biome').addEventListener('change', (e) => { dc.biomeId = e.target.value; });
      ov.querySelector('#btn-duel-fight').addEventListener('click', () => { this.app.sound.unlock(); this.app.startDuel(); });
      ov.querySelectorAll('[data-qduel]').forEach(btn => {
        btn.addEventListener('click', () => {
          const q = quickDuels[parseInt(btn.dataset.qduel, 10)];
          this.app.duelConfig = { leftUnitId: q.l, rightUnitId: q.r, leftCount: q.lc, rightCount: q.rc, biomeId: q.b };
          this.renderDuelSetup();
        });
      });
    }

    /* ---- Tournament Cup Bracket Overlay ---- */
    renderTournamentBracket() {
      const ov = el('tournament-overlay');
      const cup = this.app.tournament;
      const D = M.data;
      if (!ov || !cup) return;
      const next = cup.getCurrentMatch();
      const champFac = cup.champion ? D.FACTIONS[cup.champion] : null;
      const history = (M.tournament && M.tournament.loadHistory) ? M.tournament.loadHistory().slice(0, 5) : [];

      const roundsHtml = cup.rounds.map((round, rIdx) => {
        const lbl = cup.getRoundLabel(rIdx);
        const matchesHtml = round.map((m, mIdx) => {
          const f0 = m.f0 ? D.FACTIONS[m.f0] : null;
          const f1 = m.f1 ? D.FACTIONS[m.f1] : null;
          const isNext = next && next.roundIdx === rIdx && next.matchIdx === mIdx;
          const row = (f, side) => {
            const won = m.winner === side;
            const lost = m.winner !== null && m.winner !== side;
            return '<div class="tm-slot' + (won ? ' won' : lost ? ' lost' : '') + '">' +
              (f ? '<span class="tm-crest" style="background:' + f.colors.primary + ';border-color:' + f.colors.secondary + '">' + renderFactionCrestSvg(f.emblem, f.colors, 13) + '</span><span>' + f.shortName + '</span>' : '<span class="muted">TBD</span>') +
            '</div>';
          };
          return '<div class="tourney-match' + (isNext ? ' active' : '') + (m.winner !== null ? ' done' : '') + '">' +
            row(f0, 0) + row(f1, 1) +
            (m.score ? '<div class="tm-score">' + m.score + '</div>' : isNext ? '<div class="tm-actions"><button type="button" class="btn btn-xs btn-gold" data-t-watch="' + rIdx + ':' + mIdx + '">▶ Watch</button><button type="button" class="btn btn-xs btn-dark" data-t-sim="' + rIdx + ':' + mIdx + '">⚡ Sim</button></div>' : '') +
          '</div>';
        }).join('');
        return '<div class="tourney-round"><div class="tr-head">' + lbl + '</div><div class="tr-matches">' + matchesHtml + '</div></div>';
      }).join('');

      ov.innerHTML =
        '<div class="card-deck-shell modal-shell tourney-shell" role="dialog" aria-label="Tournament Bracket">' +
          '<div class="deck-header">' +
            '<div class="deck-title-group"><div>' +
              '<div class="deck-kicker">AUTOMATED SINGLE-ELIMINATION CUP</div>' +
              '<h2 class="deck-title">🏆 TOURNAMENT BRACKET (' + cup.size + ' REALMS)</h2>' +
            '</div></div>' +
            '<button type="button" class="btn-pixel-close" id="btn-tr-menu">⌂ MENU</button>' +
          '</div>' +
          (champFac ? '<div class="tourney-champ-banner">👑 CHAMPION: <strong style="color:' + champFac.colors.glow + '">' + champFac.name.toUpperCase() + '</strong></div>' : '') +
          '<div class="tourney-toolbar">' +
            '<button type="button" class="btn btn-xs btn-dark' + (cup.size === 8 ? ' active' : '') + '" id="btn-tr-8">8 Realms</button>' +
            '<button type="button" class="btn btn-xs btn-dark' + (cup.size === 16 ? ' active' : '') + '" id="btn-tr-16">16 Realms</button>' +
            '<button type="button" class="btn btn-xs btn-dark" id="btn-tr-new">🎲 New Bracket</button>' +
            (next ? '<button type="button" class="btn btn-xs btn-gold" id="btn-tr-watch-next">▶ Watch Next</button><button type="button" class="btn btn-xs btn-dark" id="btn-tr-sim-round">⚡ Sim Current Round</button>' : '') +
          '</div>' +
          '<div class="tourney-bracket">' + roundsHtml + '</div>' +
          (history.length ? '<div class="gauntlet-history-strip"><div class="deck-kicker" style="margin-bottom:4px">CROWN HISTORY</div><div class="gh-list">' +
            history.map(h => {
              const cf = D.FACTIONS[h.championId];
              return '<span class="gh-chip">👑 ' + (cf ? cf.shortName : h.championId) + ' (' + h.size + '-Cup · ' + h.date + ')</span>';
            }).join('') + '</div></div>' : '') +
        '</div>';

      ov.querySelector('#btn-tr-menu').addEventListener('click', () => this.app.openTitle());
      ov.querySelector('#btn-tr-8').addEventListener('click', () => { cup.start(8, cup.scale); this.renderTournamentBracket(); });
      ov.querySelector('#btn-tr-16').addEventListener('click', () => { cup.start(16, cup.scale); this.renderTournamentBracket(); });
      ov.querySelector('#btn-tr-new').addEventListener('click', () => { cup.start(cup.size, cup.scale); this.renderTournamentBracket(); });
      const wNext = ov.querySelector('#btn-tr-watch-next');
      if (wNext && next) wNext.addEventListener('click', () => { this.app.sound.unlock(); this.app.startTournamentMatch(next.roundIdx, next.matchIdx); });
      const simRd = ov.querySelector('#btn-tr-sim-round');
      if (simRd && next) {
        simRd.addEventListener('click', () => {
          const rd = cup.rounds[next.roundIdx];
          for (let i = 0; i < rd.length; i++) {
            if (rd[i].winner === null && rd[i].f0 && rd[i].f1) cup.autoSimMatch(next.roundIdx, i);
          }
          this.syncMenuMeta();
          this.renderTournamentBracket();
        });
      }
      ov.querySelectorAll('[data-t-watch]').forEach(btn => {
        btn.addEventListener('click', () => {
          const [r, m] = btn.dataset.tWatch.split(':').map(Number);
          this.app.sound.unlock();
          this.app.startTournamentMatch(r, m);
        });
      });
      ov.querySelectorAll('[data-t-sim]').forEach(btn => {
        btn.addEventListener('click', () => {
          const [r, m] = btn.dataset.tSim.split(':').map(Number);
          cup.autoSimMatch(r, m);
          this.syncMenuMeta();
          this.renderTournamentBracket();
        });
      });
    }
  }

  M.UIController = UIController;
})(window.StratRealm = window.StratRealm || {});
