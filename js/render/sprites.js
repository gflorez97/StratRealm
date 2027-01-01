/* ============================================================
   StratRealm — Handcrafted Pixel-Art Sprite Engine
   Renders crisp, outlined, multi-tone pixel-art miniatures for
   all 103 units across 18 realms (+ alt transformation forms!)
   with 3 animated poses and left/right mirrors. Zero external assets!
   ============================================================ */
(function (M) {
  'use strict';

  const { clamp, hexToRgb, rgba } = M.utils;
  const cache = new Map();
  const glowCache = new Map();
  let shadowCanvas = null;

    /* ---- External PNG Sprite Registry (falls back to procedural while loading / for unlisted units) ---- */
  const EXTERNAL_SPRITES = {
    hop_hoplite: {
      scale: 1.0,    // 1.0 keeps native 48x48 pixels sharp; use ~0.8 only to match old 38px height temporarily
      anchorY: 45,   // ~2-3 px up from bottom of 48x48 grid (where feet touch ground)
      poses: {
        0: 'assets/sprites/hoplites/hop_hoplite_0.png',
        1: 'assets/sprites/hoplites/hop_hoplite_1.png',
        2: 'assets/sprites/hoplites/hop_hoplite_2.png'
      }
    }
  };
  const extImages = new Map();
  const externalLoadedListeners = new Set();

  function onExternalLoaded(fn) {
    if (typeof fn === 'function') externalLoadedListeners.add(fn);
    return () => externalLoadedListeners.delete(fn);
  }

  function loadExternalImage(unitId, url) {
    let state = extImages.get(url);
    if (state) return state;
    const img = new Image();
    state = { img, ready: false, failed: false };
    img.onload = () => {
      state.ready = true;
      for (const p of [0, 1, 2, 3, 4, 5]) {
        cache.delete(unitId + '_' + p + '_1');
        cache.delete(unitId + '_' + p + '_-1');
      }
      externalLoadedListeners.forEach((fn) => {
        try { fn(unitId); } catch (_) {}
      });
    };
    img.onerror = () => {
      state.failed = true;
      console.warn('[StratRealm sprites] Failed to load:', url);
    };
    extImages.set(url, state);
    img.src = url;
    return state;
  }

  function imgToCanvas(img, facing) {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    if (facing < 0) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(img, 0, 0);
    return c;
  }

  function applyPose2Fx(rawCanvas, def, fCol, facing) {
    const v = def.visual || {};
    const ac = document.createElement('canvas');
    ac.width = rawCanvas.width + 4;
    ac.height = rawCanvas.height + 2;
    const actx = ac.getContext('2d');
    actx.imageSmoothingEnabled = false;
    const isGun = def.projType === 'bolt_round' || def.projType === 'firebomb' || def.projType === 'plasma_bolt' || def.projType === 'laser_orb';
    const isMage = def.role === 'mage';
    const isRoar = def.traits && def.traits.indexOf('large') !== -1 && !isGun;
    const shiftX = isGun ? -facing * 1 : facing * 2;
    const shiftY = isMage ? 0 : 1;
    actx.drawImage(rawCanvas, 2 + shiftX, 1 + shiftY);
    const gHex = (v.glow || fCol.glow || '#ffe388');
    if (isGun) {
      const fx = facing >= 0 ? ac.width - 5 : 3;
      const fy = Math.round(ac.height * 0.52);
      actx.fillStyle = def.projType === 'plasma_bolt' || def.projType === 'laser_orb' ? '#5ef5ff' : '#ffae33';
      actx.fillRect(fx - 1, fy - 3, 3, 7);
      actx.fillRect(fx - 3, fy - 1, 7, 3);
      actx.fillStyle = '#ffffff';
      actx.fillRect(fx, fy - 1, 2, 2);
    } else if (isMage) {
      const cx = Math.round(ac.width * 0.5 + facing * 3);
      actx.fillStyle = gHex;
      actx.fillRect(cx - 4, 2, 2, 2);
      actx.fillRect(cx + 3, 2, 2, 2);
      actx.fillRect(cx, 0, 2, 2);
      actx.fillStyle = '#ffffff';
      actx.fillRect(cx, 2, 2, 2);
    } else if (isRoar) {
      const rx = facing >= 0 ? ac.width - 6 : 4;
      const ry = Math.round(ac.height * 0.34);
      actx.fillStyle = gHex;
      actx.fillRect(rx, ry - 2, 2, 2);
      actx.fillRect(rx + facing * 2, ry + 1, 2, 2);
      actx.fillStyle = '#fff5cc';
      actx.fillRect(rx + facing * 1, ry - 1, 2, 2);
    } else {
      const wx = facing >= 0 ? ac.width - 5 : 3;
      const wy = Math.round(ac.height * 0.36);
      actx.fillStyle = gHex;
      actx.fillRect(wx, wy, 2, 5);
      actx.fillRect(wx - facing * 1, wy - 2, 2, 2);
      actx.fillStyle = '#ffffff';
      actx.fillRect(wx, wy + 1, 2, 2);
    }
    return ac;
  }

  function buildExternalSprite(unitId, def, fCol, pose, facing) {
    const cfg = getExternalConfig(unitId);
    if (!cfg || !cfg.poses) return null;

    let url = cfg.poses[pose];
    let needsFx = false;
    if (!url && pose === 2) {
      url = cfg.poses[1] || cfg.poses[0];
      needsFx = true;
    } else if (!url && pose === 1) {
      url = cfg.poses[0];
    }
    if (!url) return null;

    const state = loadExternalImage(unitId, url);
    if (!state.ready || state.failed) return null;

    let canvas = imgToCanvas(state.img, facing);
    if (needsFx) {
      canvas = applyPose2Fx(canvas, def, fCol, facing);
    }

    const pxScale = cfg.scale || 1.0;
    const baseAnchorY = cfg.anchorY !== undefined ? cfg.anchorY : (state.img.naturalHeight - 2);
    return {
      canvas,
      size: Math.round(canvas.width * pxScale),
      sizeW: Math.round(canvas.width * pxScale),
      sizeH: Math.round(canvas.height * pxScale),
      anchorY: Math.round((baseAnchorY + (needsFx ? 1 : 0)) * pxScale)
    };
  }


  /* ---- Color helpers returning packed RGBA uint32 (ABGR little-endian) ---- */
  function rgbStr(r, g, b, a) {
    return [clamp(r | 0, 0, 255), clamp(g | 0, 0, 255), clamp(b | 0, 0, 255), a === undefined ? 255 : clamp(a | 0, 0, 255)];
  }
  function parseCol(hex, mult, a) {
    if (Array.isArray(hex)) return hex;
    const c = hexToRgb(hex);
    const m = mult === undefined ? 1 : mult;
    return rgbStr(c.r * m, c.g * m, c.b * m, a);
  }
  function ramp(hex) {
    return {
      hi: parseCol(hex, 1.32),
      mid: parseCol(hex, 1.0),
      lo: parseCol(hex, 0.72),
      dk: parseCol(hex, 0.44)
    };
  }
  function mixCol(hexA, hexB, t) {
    const a = hexToRgb(hexA), b = hexToRgb(hexB);
    return rgbStr(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t);
  }

  /* ---- Fast Integer Pixel Buffer ---- */
  class PixelBuf {
    constructor(w, h) {
      this.w = w;
      this.h = h;
      this.data = new Uint8ClampedArray(w * h * 4);
    }

    px(x, y, col) {
      const ix = x | 0, iy = y | 0;
      if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h || !col) return;
      const i = (iy * this.w + ix) * 4;
      const a = col[3];
      if (a >= 250) {
        this.data[i] = col[0];
        this.data[i + 1] = col[1];
        this.data[i + 2] = col[2];
        this.data[i + 3] = 255;
      } else if (a > 0) {
        const t = a / 255;
        this.data[i] = (col[0] * t + this.data[i] * (1 - t)) | 0;
        this.data[i + 1] = (col[1] * t + this.data[i + 1] * (1 - t)) | 0;
        this.data[i + 2] = (col[2] * t + this.data[i + 2] * (1 - t)) | 0;
        this.data[i + 3] = Math.min(255, this.data[i + 3] + a);
      }
    }

    getA(x, y) {
      if (x < 0 || x >= this.w || y < 0 || y >= this.h) return 0;
      return this.data[(y * this.w + x) * 4 + 3];
    }

    rect(x, y, w, h, col) {
      for (let py = y | 0; py < (y + h) | 0; py++) {
        for (let px = x | 0; px < (x + w) | 0; px++) this.px(px, py, col);
      }
    }

    shadedBox(x, y, w, h, r) {
      for (let py = 0; py < h; py++) {
        for (let px = 0; px < w; px++) {
          const edge = (px === 0 || py === 0) ? r.hi : (px === w - 1 || py === h - 1) ? r.lo : r.mid;
          this.px(x + px, y + py, edge);
        }
      }
    }

    disc(cx, cy, radius, col, hiCol) {
      const r2 = radius * radius;
      for (let dy = -Math.ceil(radius); dy <= Math.ceil(radius); dy++) {
        for (let dx = -Math.ceil(radius); dx <= Math.ceil(radius); dx++) {
          if (dx * dx + dy * dy <= r2 + 0.1) {
            const isHi = hiCol && dx + dy < -radius * 0.45;
            this.px(Math.round(cx + dx), Math.round(cy + dy), isHi ? hiCol : col);
          }
        }
      }
    }

    ellipse(cx, cy, rx, ry, col, hiCol, loCol) {
      const irx = Math.ceil(rx), iry = Math.ceil(ry);
      for (let dy = -iry; dy <= iry; dy++) {
        for (let dx = -irx; dx <= irx; dx++) {
          const v = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
          if (v <= 1.0) {
            let c = col;
            if (hiCol && dx / rx + dy / ry < -0.55) c = hiCol;
            else if (loCol && dx / rx + dy / ry > 0.55) c = loCol;
            this.px(Math.round(cx + dx), Math.round(cy + dy), c);
          }
        }
      }
    }

    line(x0, y0, x1, y1, col, thick) {
      let ix0 = Math.round(x0), iy0 = Math.round(y0);
      const ix1 = Math.round(x1), iy1 = Math.round(y1);
      const dx = Math.abs(ix1 - ix0), dy = Math.abs(iy1 - iy0);
      const sx = ix0 < ix1 ? 1 : -1, sy = iy0 < iy1 ? 1 : -1;
      let err = dx - dy;
      const t = thick || 1;
      while (true) {
        if (t <= 1) this.px(ix0, iy0, col);
        else this.rect(ix0, iy0, t, t, col);
        if (ix0 === ix1 && iy0 === iy1) break;
        const e2 = 2 * err;
        if (e2 > -dy) { err -= dy; ix0 += sx; }
        if (e2 < dx) { err += dx; iy0 += sy; }
      }
    }

    /** Scanline-fill integer polygon for crisp wings, capes, horns & tails */
    poly(pts, col, hiCol, loCol) {
      let minY = this.h, maxY = 0;
      for (let i = 0; i < pts.length; i++) {
        if (pts[i][1] < minY) minY = Math.floor(pts[i][1]);
        if (pts[i][1] > maxY) maxY = Math.ceil(pts[i][1]);
      }
      minY = Math.max(0, minY);
      maxY = Math.min(this.h - 1, maxY);
      const span = Math.max(1, maxY - minY);
      for (let y = minY; y <= maxY; y++) {
        const nodes = [];
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const yi = pts[i][1], yj = pts[j][1];
          const xi = pts[i][0], xj = pts[j][0];
          if ((yi <= y && yj > y) || (yj <= y && yi > y)) {
            nodes.push(xi + ((y - yi) / (yj - yi)) * (xj - xi));
          }
        }
        nodes.sort((a, b) => a - b);
        for (let k = 0; k < nodes.length; k += 2) {
          if (nodes[k + 1] === undefined) break;
          const xStart = Math.max(0, Math.floor(nodes[k]));
          const xEnd = Math.min(this.w - 1, Math.ceil(nodes[k + 1]));
          for (let x = xStart; x <= xEnd; x++) {
            const relY = (y - minY) / span;
            let c = col;
            if (hiCol && relY < 0.28) c = hiCol;
            else if (loCol && relY > 0.72) c = loCol;
            this.px(x, y, c);
          }
        }
      }
    }

    /** Classic selective 1px dark pixel outline around exterior silhouette! */
    outline(col) {
      const oc = col || [18, 14, 18, 255];
      const w = this.w, h = this.h;
      const copy = new Uint8ClampedArray(this.data);
      const isOpaque = (x, y) => {
        if (x < 0 || x >= w || y < 0 || y >= h) return false;
        return copy[(y * w + x) * 4 + 3] >= 180;
      };
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = (y * w + x) * 4;
          if (copy[idx + 3] >= 180) continue;
          if (isOpaque(x - 1, y) || isOpaque(x + 1, y) || isOpaque(x, y - 1) || isOpaque(x, y + 1)) {
            this.data[idx] = oc[0];
            this.data[idx + 1] = oc[1];
            this.data[idx + 2] = oc[2];
            this.data[idx + 3] = 255;
          }
        }
      }
    }

    toCanvas(facing) {
      const c = document.createElement('canvas');
      c.width = this.w;
      c.height = this.h;
      const ctx = c.getContext('2d');
      const img = new ImageData(new Uint8ClampedArray(this.data), this.w, this.h);
      if (facing >= 0) {
        ctx.putImageData(img, 0, 0);
      } else {
        const tmp = document.createElement('canvas');
        tmp.width = this.w; tmp.height = this.h;
        tmp.getContext('2d').putImageData(img, 0, 0);
        ctx.translate(this.w, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(tmp, 0, 0);
      }
      return c;
    }
  }

  /* ---- Shared Pixel Material Ramps ---- */
  const WOOD = ramp('#7c522c');
  const DARK_WOOD = ramp('#4d321b');
  const BONE = ramp('#e6dcc3');
  const GOLD = ramp('#ebb944');
  const BRONZE = ramp('#cf9844');
  const STEEL = ramp('#b8c4d4');
  const OBSIDIAN = ramp('#3b3036');
  const FUR = ramp('#7d634d');
  const BARK = ramp('#63462c');
  const WHITE = parseCol('#fffdf5');
  const EYE_DARK = parseCol('#171214');

  function drawAngelWingPx(pb, ox, oy, flap, isGold, size) {
    const sc = size || 1;
    const tipY = oy - (flap ? 9 : 13) * sc;
    const spread = 13 * sc;
    const body = parseCol('#f5f0e1');
    const hi = parseCol('#fffdf6');
    const lo = isGold ? GOLD.mid : parseCol('#c7d2df');
    const tip = isGold ? GOLD.hi : parseCol('#e8d5a3');

    pb.poly([
      [ox, oy],
      [ox - 4 * sc, tipY + 1 * sc],
      [ox - spread, tipY + 3 * sc],
      [ox - spread + 2 * sc, oy - 3 * sc],
      [ox - spread + 4 * sc, oy + 1 * sc],
      [ox - 5 * sc, oy + 3 * sc],
      [ox, oy + 2 * sc]
    ], body, hi, lo);
    // crisp feather notches
    pb.line(ox - 3 * sc, tipY + 4 * sc, ox - spread + 2 * sc, tipY + 5 * sc, lo);
    pb.line(ox - 3 * sc, oy - 2 * sc, ox - spread + 4 * sc, oy - 1 * sc, lo);
    pb.px(Math.round(ox - spread + 1 * sc), Math.round(tipY + 3 * sc), tip);
    pb.px(Math.round(ox - spread + 3 * sc), Math.round(oy - 3 * sc), tip);
  }

  function drawBatWingPx(pb, ox, oy, memHex, veinHex, flap, sc, dir) {
    const d = dir === 1 ? 1 : -1;
    const mem = ramp(memHex);
    const vein = parseCol(veinHex);
    const up = flap ? 4 * sc : 0;
    const pts = [
      [ox, oy],
      [ox + d * 5 * sc, oy - 13 * sc + up],
      [ox + d * 16 * sc, oy - 9 * sc + up],
      [ox + d * 14 * sc, oy - 2 * sc + up * 0.5],
      [ox + d * 11 * sc, oy + 3 * sc],
      [ox + d * 6 * sc, oy + 1 * sc],
      [ox + d * 2 * sc, oy + 4 * sc]
    ];
    pb.poly(pts, mem.mid, mem.hi, mem.dk);
    pb.line(ox, oy, ox + d * 5 * sc, oy - 13 * sc + up, vein);
    pb.line(ox + d * 5 * sc, oy - 13 * sc + up, ox + d * 16 * sc, oy - 9 * sc + up, vein);
    pb.line(ox + d * 5 * sc, oy - 12 * sc + up, ox + d * 11 * sc, oy + 2 * sc, mem.dk);
    pb.line(ox + d * 5 * sc, oy - 12 * sc + up, ox + d * 6 * sc, oy + 1 * sc, mem.dk);
    // tiny wing-thumb claw
    pb.px(Math.round(ox + d * 5 * sc), Math.round(oy - 14 * sc + up), WHITE);
  }

  function drawWeaponPx(pb, wType, cx, cy, pose, P, S, G, st) {
    const push = pose ? 2 : 0;
    if (wType === 'spear' || wType === 'pike' || wType === 'lance' || wType === 'javelin') {
      const len = wType === 'pike' ? 14 : wType === 'lance' ? 13 : 11;
      pb.line(cx - 5 + push, cy + 4, cx + len + push, cy - 8 + (pose ? 2 : 0), WOOD.mid);
      const tx = cx + len + push, ty = cy - 8 + (pose ? 2 : 0);
      const head = wType === 'lance' ? GOLD.hi : STEEL.hi;
      pb.px(tx, ty, head); pb.px(tx + 1, ty - 1, WHITE); pb.px(tx, ty - 1, STEEL.mid);
    } else if (wType === 'sun_halberd') {
      // Sleek gilded steel halberd: spear spike + curved axe blade + gold ferrule
      pb.line(cx - 4 + push, cy + 5, cx + 10 + push, cy - 9, WOOD.hi);
      pb.px(cx + 8 + push, cy - 7, GOLD.hi);
      pb.line(cx + 9 + push, cy - 8, cx + 12 + push, cy - 11, STEEL.hi);
      pb.px(cx + 12 + push, cy - 12, WHITE);
      pb.poly([[cx + 8 + push, cy - 8], [cx + 12 + push, cy - 6], [cx + 11 + push, cy - 3], [cx + 7 + push, cy - 6]], STEEL.mid, WHITE, STEEL.dk);
      pb.px(cx + 11 + push, cy - 5, GOLD.hi);
    } else if (wType === 'gladius' || wType === 'flame_sword' || wType === 'hell_blade') {
      const isFire = wType === 'flame_sword' || wType === 'hell_blade';
      const blade = isFire ? parseCol(G || '#ff8224') : STEEL.hi;
      const tip = isFire ? parseCol('#fff2a6') : WHITE;
      pb.line(cx + push, cy + 1, cx + (wType === 'hell_blade' ? 10 : 7) + push, cy - (pose ? 2 : 7), blade, isFire ? 2 : 1);
      pb.px(cx + (wType === 'hell_blade' ? 10 : 7) + push, cy - (pose ? 2 : 7), tip);
      pb.rect(cx - 1 + push, cy, 4, 2, GOLD.mid);
    } else if (wType === 'khopesh') {
      pb.line(cx + push, cy + 1, cx + 5 + push, cy - 4, GOLD.mid);
      pb.line(cx + 5 + push, cy - 4, cx + 7 + push, cy - 2, GOLD.hi);
      pb.px(cx + 7 + push, cy - 3, WHITE);
    } else if (wType === 'axe' || wType === 'dual_axe') {
      pb.line(cx + push, cy + 2, cx + 6 + push, cy - 6 + (pose ? 3 : 0), WOOD.mid);
      pb.rect(cx + 5 + push, cy - 7 + (pose ? 3 : 0), 3, 4, STEEL.hi);
      pb.px(cx + 7 + push, cy - 7 + (pose ? 3 : 0), WHITE);
      if (wType === 'dual_axe') {
        pb.line(cx - 4, cy + 1, cx - 8, cy - 5 + (pose ? 2 : 0), WOOD.mid);
        pb.rect(cx - 10, cy - 6 + (pose ? 2 : 0), 3, 4, STEEL.mid);
      }
    } else if (wType === 'dual_blade') {
      pb.line(cx + push, cy, cx + 7 + push, cy - 5 + (pose ? 2 : 0), STEEL.hi);
      pb.px(cx + 7 + push, cy - 5 + (pose ? 2 : 0), G ? parseCol(G) : WHITE);
      pb.line(cx - 5, cy + 1, cx - 9, cy - 4, STEEL.mid);
    } else if (wType === 'longbow' || wType === 'bow') {
      const top = wType === 'longbow' ? -7 : -5;
      const bot = wType === 'longbow' ? 6 : 4;
      pb.line(cx + 2, cy + top, cx + 5, cy, WOOD.hi);
      pb.line(cx + 5, cy, cx + 2, cy + bot, WOOD.mid);
      pb.line(cx + 2, cy + top, cx + 2, cy + bot, parseCol('#ded5be'));
      if (pose) pb.line(cx + 2, cy, cx + 8, cy, G ? parseCol(G) : WHITE);
    } else if (wType && wType.indexOf('staff') !== -1) {
      pb.line(cx + 1, cy + 6, cx + 2, cy - 9, WOOD.mid);
      const gem = parseCol(G || '#ffd966');
      pb.disc(cx + 2, cy - 10, pose ? 2.4 : 1.9, gem, WHITE);
    }
  }

  function drawShieldPx(pb, type, cx, cy, P, S) {
    if (!type || type === 'none') return;
    if (type === 'tower') {
      pb.rect(cx - 3, cy - 5, 6, 10, P.mid);
      pb.rect(cx - 3, cy - 5, 6, 1, S.hi);
      pb.rect(cx - 3, cy + 4, 6, 1, S.lo);
      pb.rect(cx - 3, cy - 5, 1, 10, S.mid);
      pb.rect(cx + 2, cy - 5, 1, 10, S.lo);
      pb.rect(cx - 1, cy - 1, 2, 2, GOLD.hi);
    } else if (type === 'round' || type === 'buckler') {
      const r = type === 'buckler' ? 2.8 : 4.2;
      pb.disc(cx, cy, r, P.mid, P.hi);
      pb.disc(cx, cy, r - 1.2, S.mid, S.hi);
      pb.disc(cx, cy, r - 2.1, P.mid, P.hi);
      pb.px(cx, cy, GOLD.hi);
    } else if (type === 'kite' || type === 'leaf') {
      pb.poly([[cx - 3, cy - 4], [cx + 3, cy - 4], [cx + 3, cy + 1], [cx, cy + 5], [cx - 3, cy + 1]], P.mid, P.hi, P.lo);
      pb.line(cx, cy - 3, cx, cy + 3, S.hi);
      pb.px(cx, cy - 1, WHITE);
    }
  }

  /* ---- 1. Humanoid / Skeleton / Angel / Dragonkin / Mage (26×26 grid) ---- */
  function paintHumanoid(def, fCol, pose) {
    const v = def.visual || {};
    const pb = new PixelBuf(28, 28);
    const cx = 14, baseY = 25;
    const P = ramp(fCol.primary);
    const S = ramp(fCol.secondary);
    const sk = ramp(fCol.skin || '#d9b593');
    const G = v.glow || fCol.glow;
    const isSkel = v.body === 'skeleton';
    const isRobe = v.armorStyle === 'robe';
    const isBronze = v.armorStyle === 'bronze_plate';
    const isMarble = v.armorStyle === 'marble';
    const isObs = v.armorStyle === 'obsidian';
    const isFur = v.armorStyle === 'fur';
    const isLeaf = v.armorStyle === 'leaf';

    // Wings behind (Angels, Valkyries, Dawn Lancers, Choir Hierophants!)
    if (v.wings === 'angel') {
      drawAngelWingPx(pb, cx - 2, 13, pose === 1, def.faction === 'angels', 1.0);
    }

    // Flowing Cape
    if (v.cape) {
      pb.poly([[cx - 2, 12], [cx - 7 - pose, 22], [cx - 2, 21], [cx + 1, 13]], P.lo, P.mid, P.dk);
    }

    // Weapon hand slightly behind or extended
    drawWeaponPx(pb, v.weapon, cx + 4, 15, pose, P, S, G);

    // Legs (with crisp stride frame!)
    const stride = pose ? 2 : 0;
    const legCol = isSkel ? BONE.lo : isObs ? OBSIDIAN.dk : isBronze ? BRONZE.dk : P.dk;
    pb.rect(cx - 3 - stride, 19, 2, 5, legCol);
    pb.rect(cx + 1 + stride, 19, 2, 5, legCol);
    pb.px(cx - 3 - stride, 24, EYE_DARK);
    pb.px(cx + 2 + stride, 24, EYE_DARK);

    // Torso
    if (isRobe) {
      pb.poly([[cx - 4, 12], [cx + 4, 12], [cx + 6, 24], [cx - 6, 24]], P.mid, P.hi, P.lo);
      pb.rect(cx - 1, 12, 2, 12, S.mid);
      pb.px(cx, 13, S.hi);
    } else if (isSkel) {
      pb.rect(cx - 3, 12, 6, 6, BONE.mid);
      pb.rect(cx - 2, 13, 4, 1, EYE_DARK);
      pb.rect(cx - 2, 15, 4, 1, EYE_DARK);
      pb.rect(cx - 3, 18, 6, 2, v.armorStyle === 'bronze' ? BRONZE.mid : P.mid);
      if (v.armorStyle === 'bronze') {
        pb.rect(cx - 4, 11, 8, 3, GOLD.mid);
        pb.rect(cx - 3, 11, 5, 1, GOLD.hi);
      }
    } else {
      const torsoR = isBronze ? BRONZE : isMarble ? ramp('#efe8d8') : isObs ? OBSIDIAN : isFur ? FUR : isLeaf ? ramp('#2d7d47') : STEEL;
      pb.shadedBox(cx - 4, 11, 8, 8, torsoR);
      // Faction tabard & belt
      pb.rect(cx - 2, 12, 4, 7, P.mid);
      pb.rect(cx - 4, 17, 8, 1, S.hi);
      // Pauldrons (bold silhouette!)
      pb.rect(cx - 5, 11, 2, 3, S.hi);
      pb.rect(cx + 3, 11, 2, 3, S.mid);
      if (isFur) pb.rect(cx - 5, 10, 10, 2, parseCol('#c7beb0'));
    }

    // Head
    const hCol = isSkel ? BONE : isObs ? ramp('#8c2620') : isMarble ? sk : sk;
    pb.ellipse(cx, 8.2, 3.2, 3.2, hCol.mid, hCol.hi, hCol.lo);
    if (isSkel) {
      pb.px(cx + 1, 8, EYE_DARK);
      pb.px(cx + 2, 8, EYE_DARK);
      if (G) pb.px(cx + 1, 8, parseCol(G));
    } else if (isObs && G) {
      pb.px(cx + 1, 8, parseCol(G));
      pb.px(cx + 2, 8, parseCol('#ffe57a'));
    } else {
      pb.px(cx + 2, 8, EYE_DARK);
    }

    // Helms & Iconic Crowns / Crests / Halos
    if (v.helm === 'crest' || v.helm === 'plume') {
      // Iconic Hoplite Corinthian helmet + sweeping crimson/gold crest!
      pb.rect(cx - 3, 5, 6, 3, BRONZE.hi);
      pb.poly([[cx - 6, 4], [cx - 2, 1], [cx + 4, 2], [cx + 3, 5], [cx - 3, 5]], P.mid, P.hi, P.lo);
      pb.px(cx, 1, S.hi);
    } else if (v.helm === 'halo') {
      pb.ellipse(cx, 4.2, 4.2, 1.4, GOLD.hi);
      pb.ellipse(cx, 4.2, 2.2, 0.5, WHITE);
    } else if (v.helm === 'sun_crown') {
      pb.rect(cx - 3, 4, 6, 2, GOLD.mid);
      pb.px(cx - 3, 2, GOLD.hi); pb.px(cx, 1, WHITE); pb.px(cx + 3, 2, GOLD.hi);
    } else if (v.helm === 'hood') {
      pb.poly([[cx - 4, 10], [cx - 3, 4], [cx + 3, 5], [cx + 4, 7], [cx - 1, 8]], P.mid, P.hi, P.lo);
    } else if (v.helm === 'horned' || v.helm === 'horns_big') {
      pb.rect(cx - 3, 5, 6, 2, STEEL.mid);
      pb.line(cx - 2, 5, cx - 5, 2, BONE.hi);
      pb.line(cx + 2, 5, cx + 5, 2, BONE.hi);
    } else if (v.helm === 'horns_small') {
      pb.px(cx - 2, 4, BONE.hi); pb.px(cx + 2, 4, BONE.hi);
    } else if (v.helm === 'wolf') {
      pb.rect(cx - 3, 4, 6, 3, parseCol('#787069'));
      pb.px(cx - 2, 3, parseCol('#a69e96')); pb.px(cx + 2, 3, parseCol('#a69e96'));
    } else if (v.helm === 'nemes') {
      pb.poly([[cx - 5, 11], [cx - 3, 5], [cx + 3, 5], [cx + 5, 11]], GOLD.mid, GOLD.hi, GOLD.lo);
      pb.rect(cx - 4, 7, 8, 1, P.mid);
    } else if (v.helm === 'crown') {
      pb.rect(cx - 3, 4, 6, 2, GOLD.mid);
      pb.px(cx - 2, 2, parseCol(G || '#3bf0b4')); pb.px(cx, 2, GOLD.hi); pb.px(cx + 2, 2, parseCol(G || '#3bf0b4'));
    } else if (v.helm === 'antler') {
      pb.line(cx - 2, 5, cx - 6, 1, BONE.hi); pb.px(cx - 4, 1, BONE.hi);
      pb.line(cx + 2, 5, cx + 6, 1, BONE.hi); pb.px(cx + 4, 1, BONE.hi);
    } else if (v.helm === 'mitre') {
      pb.poly([[cx - 3, 5], [cx, 1], [cx + 3, 5]], WHITE, WHITE, GOLD.mid);
    } else if (v.helm === 'circlet') {
      pb.rect(cx - 3, 5, 6, 1, S.hi); pb.px(cx + 1, 5, WHITE);
    }

    // Shield in front!
    if (v.shield && v.shield !== 'none') {
      drawShieldPx(pb, v.shield, cx + 4, 16, P, S);
    }

    pb.outline([18, 13, 16, 255]);
    return { pb, anchorY: baseY };
  }

  /* ---- 2. Cavalry & Scythed Chariot (38×32 grid) ---- */
  function paintCavalry(def, fCol, pose) {
    const v = def.visual || {};
    const pb = new PixelBuf(38, 32);
    const P = ramp(fCol.primary);
    const S = ramp(fCol.secondary);
    const stride = pose ? 3 : 0;

    if (v.body === 'chariot') {
      // Undead Horse
      const hc = BONE;
      pb.line(22, 20, 20 - stride, 28, hc.lo);
      pb.line(27, 20, 29 + stride, 28, hc.mid);
      pb.ellipse(25, 19, 6, 3.2, hc.mid, hc.hi, hc.lo);
      pb.poly([[28, 18], [32, 11], [35, 13], [31, 19]], hc.mid, hc.hi, hc.lo);
      // Harness pole
      pb.line(15, 20, 27, 19, GOLD.mid);
      // Chariot Cab
      pb.shadedBox(6, 15, 10, 9, GOLD);
      pb.rect(7, 17, 8, 2, P.mid);
      // Spiked bronze wheel
      pb.disc(11, 24, 5.2, DARK_WOOD.mid, WOOD.hi);
      pb.disc(11, 24, 2.2, GOLD.mid, GOLD.hi);
      pb.line(11, 24, 18, 26, STEEL.hi);
      // Charioteer torso & nemes
      pb.rect(8, 9, 5, 7, BONE.mid);
      pb.rect(8, 5, 5, 4, GOLD.hi);
      pb.rect(8, 7, 5, 1, P.mid);
      pb.line(11, 12, 22 + stride, 6, WOOD.hi);
      pb.px(23 + stride, 5, parseCol('#3bf0b4'));
    } else {
      const mCol =
        v.mount === 'wolf' ? ramp('#6e7f91') :
        v.mount === 'stag' ? ramp('#9e7242') :
        ramp('#7a5333');
      // Four galloping legs
      pb.line(11, 20, 8 - stride, 29, mCol.dk);
      pb.line(15, 20, 14 + stride, 29, mCol.lo);
      pb.line(23, 20, 21 - stride, 29, mCol.lo);
      pb.line(26, 20, 30 + stride, 29, mCol.mid);
      // Tail
      pb.poly([[10, 17], [4, 20 - pose], [6, 22]], mCol.dk, mCol.lo, mCol.dk);
      // Body & barding
      pb.ellipse(19, 18, 9.5, 4.8, mCol.mid, mCol.hi, mCol.lo);
      if (v.mount === 'horse_armored') {
        pb.rect(12, 16, 14, 5, P.mid);
        pb.rect(12, 20, 14, 1, S.hi);
      }
      // Neck & head
      pb.poly([[24, 16], [28, 9], [33, 12], [29, 18]], mCol.mid, mCol.hi, mCol.lo);
      if (v.mount === 'stag') {
        pb.line(29, 9, 25, 2, BONE.hi);
        pb.line(27, 6, 31, 2, BONE.hi);
        pb.line(31, 4, 33, 2, BONE.hi);
      } else if (v.mount === 'wolf') {
        pb.px(31, 11, parseCol('#78e8ff'));
        pb.px(33, 13, WHITE);
      }
      // Rider!
      pb.poly([[15, 9], [10, 17], [15, 17]], P.lo, P.mid, P.dk);
      pb.shadedBox(15, 8, 6, 7, v.mount === 'stag' ? ramp('#2d7d47') : v.mount === 'wolf' ? FUR : BRONZE);
      pb.ellipse(18, 5, 2.8, 2.8, ramp('#e0c0a0').mid, ramp('#e0c0a0').hi);
      if (v.helm === 'crest') pb.poly([[14, 3], [18, 0], [22, 2], [20, 4], [15, 4]], P.mid, P.hi);
      if (v.helm === 'antler') { pb.line(17, 3, 15, 0, BONE.hi); pb.line(19, 3, 21, 0, BONE.hi); }
      if (v.helm === 'horned') { pb.px(16, 2, BONE.hi); pb.px(20, 2, BONE.hi); }
      // Lance / Spear!
      pb.line(14, 13, 35, 9 + (pose ? 2 : 0), WOOD.hi);
      pb.px(36, 9 + (pose ? 2 : 0), S.hi);
      pb.px(37, 8 + (pose ? 2 : 0), WHITE);
      drawShieldPx(pb, v.shield, 20, 13, P, S);
    }

    pb.outline([18, 13, 16, 255]);
    return { pb, anchorY: 29 };
  }

  /* ---- 3. Wooden Siege Ballista (36×30 grid) ---- */
  function paintBallista(fCol) {
    const pb = new PixelBuf(36, 30);
    const P = ramp(fCol.primary);
    // Heavy frame rail
    pb.shadedBox(8, 14, 21, 5, WOOD);
    // Crossbow torsion arms
    pb.line(25, 16, 20, 4, DARK_WOOD.mid, 2);
    pb.line(25, 16, 20, 26, DARK_WOOD.mid, 2);
    pb.rect(24, 12, 3, 8, BRONZE.mid);
    // Taut bowstring
    pb.line(21, 5, 10, 16, BONE.hi);
    pb.line(21, 26, 10, 16, BONE.hi);
    // Massive Iron-Tipped Siege Bolt!
    pb.rect(10, 15, 20, 2, DARK_WOOD.hi);
    pb.poly([[28, 13], [34, 16], [28, 19]], STEEL.hi, WHITE, STEEL.lo);
    // Spoked Wheel
    pb.disc(16, 22, 5.2, DARK_WOOD.mid, WOOD.hi);
    pb.disc(16, 22, 3.0, BRONZE.mid, BRONZE.hi);
    pb.disc(16, 22, 1.4, EYE_DARK);
    // Bronze-crested Hoplite Engineer
    pb.rect(3, 12, 6, 11, P.mid);
    pb.rect(3, 12, 6, 2, BRONZE.hi);
    pb.ellipse(6, 9, 2.8, 2.8, parseCol('#d9b28c'));
    pb.poly([[2, 6], [6, 3], [9, 6], [4, 7]], P.mid, P.hi);

    pb.outline([18, 13, 16, 255]);
    return { pb, anchorY: 27 };
  }

  /* ---- 4. Elder Fire Dragon / Drake / Wyvern (56×48 / 42×36) ---- */
  function paintDragon(def, pose) {
    const v = def.visual || {};
    const isElder = v.body === 'dragon';
    const w = isElder ? 64 : 44;
    const h = isElder ? 52 : 38;
    const pb = new PixelBuf(w, h);
    const sc = isElder ? 1.0 : 0.72;
    const cx = w * 0.49, cy = h * 0.56;

    const isJade = v.armorStyle === 'scales_jade';
    const isPhoenix = v.armorStyle === 'scales_phoenix';
    const scaleHex = isJade ? '#1d875c' : isPhoenix ? '#e86e18' : (v.armorStyle === 'scales_dark' ? '#473236' : '#ab1e1a');
    const wingMem = isJade ? '#13543b' : isPhoenix ? '#ffd966' : (v.armorStyle === 'scales_dark' ? '#66281f' : '#7d1514');
    const wingEdge = isJade ? '#4ff5b4' : isPhoenix ? '#fff5be' : '#ff9224';
    const bellyHex = isJade ? '#f0be4a' : isPhoenix ? '#fff2a8' : (v.armorStyle === 'scales_dark' ? '#e07b2d' : '#ffa133');
    const R = ramp(scaleHex);
    const B = ramp(bellyHex);

    // Massive Articulated Back Wing
    drawBatWingPx(pb, cx - 2 * sc, cy - 4 * sc, wingMem, wingEdge, pose === 1, sc * 1.48);

    // Coiled Barbed Tail
    pb.poly([
      [cx - 8 * sc, cy + 4 * sc],
      [cx - 22 * sc, cy + 12 * sc],
      [cx - 25 * sc, cy + 3 * sc + pose * 2],
      [cx - 19 * sc, cy + 6 * sc],
      [cx - 8 * sc, cy - 2 * sc]
    ], R.mid, R.hi, R.dk);
    pb.px(Math.round(cx - 25 * sc), Math.round(cy + 2 * sc + pose * 2), GOLD.hi);

    // Muscular Clawed Legs with dark curved talons (no bright white block!)
    pb.rect(cx - 7 * sc, cy + 6 * sc, 5 * sc, 8 * sc, R.lo);
    pb.rect(cx + 3 * sc, cy + 6 * sc, 5 * sc, 8 * sc, R.mid);
    pb.px(Math.round(cx + 2 * sc), Math.round(cy + 14 * sc), R.dk);
    pb.px(Math.round(cx + 4 * sc), Math.round(cy + 14 * sc), BRONZE.mid);
    pb.px(Math.round(cx + 7 * sc), Math.round(cy + 14 * sc), BRONZE.hi);
    pb.px(Math.round(cx - 7 * sc), Math.round(cy + 14 * sc), BRONZE.mid);
    pb.px(Math.round(cx - 4 * sc), Math.round(cy + 14 * sc), BRONZE.hi);

    // Barrel Chest + Glowing Molten Belly Plates + Subtle Scale Dither
    pb.ellipse(cx, cy + 2 * sc, 11 * sc, 7.5 * sc, R.mid, R.hi, R.lo);
    pb.ellipse(cx + 2 * sc, cy + 5 * sc, 8 * sc, 3.6 * sc, B.mid, B.hi, B.lo);
    // ribbed belly plates
    for (let k = -2; k <= 3; k++) {
      pb.line(cx + (k * 2.2) * sc, cy + 3 * sc, cx + (k * 2.2 + 1) * sc, cy + 7.5 * sc, B.dk);
    }
    // dark scale texture specks along flank
    pb.px(Math.round(cx - 5 * sc), Math.round(cy + 1 * sc), R.dk);
    pb.px(Math.round(cx - 1 * sc), Math.round(cy + 0 * sc), R.dk);
    pb.px(Math.round(cx + 4 * sc), Math.round(cy + 1 * sc), R.dk);
    pb.px(Math.round(cx - 3 * sc), Math.round(cy + 3 * sc), R.hi);

    // Dorsal Back Spikes
    for (let i = -2; i <= 2; i++) {
      const sx = cx + i * 4 * sc;
      pb.poly([[sx - 1.5, cy - 4 * sc], [sx, cy - 9 * sc], [sx + 1.5, cy - 4 * sc]], GOLD.mid, GOLD.hi);
    }

    // Sweeping Neck & Fierce Horned Head
    pb.poly([
      [cx + 6 * sc, cy - 2 * sc],
      [cx + 15 * sc, cy - 13 * sc + pose * 2],
      [cx + 21 * sc, cy - 11 * sc + pose * 2],
      [cx + 13 * sc, cy + 3 * sc]
    ], R.mid, R.hi, R.lo);
    const hx = cx + 19 * sc, hy = cy - 11 * sc + pose * 2;
    pb.ellipse(hx, hy, 6.2 * sc, 4.0 * sc, R.mid, R.hi, R.lo);
    // Open blazing jaw on attack frame!
    if (pose) {
      pb.poly([[hx + 2 * sc, hy + 1 * sc], [hx + 9 * sc, hy + 4 * sc], [hx + 2 * sc, hy + 4 * sc]], B.hi, WHITE);
    } else {
      pb.rect(hx + 3 * sc, hy, 5 * sc, 2 * sc, R.hi);
    }
    // Curved Golden Horns & Glowing Eye
    pb.line(hx - 2 * sc, hy - 3 * sc, hx - 9 * sc, hy - 10 * sc, GOLD.hi, 2);
    pb.px(Math.round(hx + 2 * sc), Math.round(hy - 1 * sc), WHITE);
    pb.px(Math.round(hx + 1 * sc), Math.round(hy - 1 * sc), parseCol('#ffe566'));

    // Secondary foreground wing tip for depth
    drawBatWingPx(pb, cx + 1 * sc, cy - 2 * sc, '#b8251e', '#ffbf47', pose === 0, sc * 1.12);

    pb.outline([22, 10, 12, 255]);
    return { pb, anchorY: h - 5 };
  }

  /* ---- 5. Six-Winged Archangel Seraph (54×50 grid — radiant triple-tier wings & sunburst halo!) ---- */
  function paintSeraph(fCol, pose) {
    const pb = new PixelBuf(54, 50);
    const cx = 27, cy = 27;
    const G = GOLD;
    const wingShd = parseCol('#9bb0c9');

    // Radiant Golden Sunburst Rays & Sacred Ring behind shoulders
    pb.ellipse(cx, 18, 13, 12, parseCol('#c98f1e'));
    pb.ellipse(cx, 18, 11, 10, parseCol('#fff3b0'));
    pb.ellipse(cx, 18, 9, 8, parseCol('#e5e1d6'));
    for (let r = -4; r <= 4; r++) {
      const a = -Math.PI * 0.5 + r * 0.28;
      pb.line(cx, 15, cx + Math.cos(a) * 20, 15 + Math.sin(a) * 15, r % 2 === 0 ? parseCol('#fff3a8') : G.hi);
    }

    // Three magnificent staggered pairs of feathered wings!
    drawAngelWingPx(pb, cx - 2, cy - 2, pose === 1, true, 1.52);
    pb.line(cx - 4, cy - 4, cx - 18, cy - 15 + (pose ? 5 : 0), wingShd);
    drawAngelWingPx(pb, cx - 4, cy + 7, pose === 0, true, 1.24);
    pb.line(cx - 5, cy + 5, cx - 16, cy - 2 + (pose ? 0 : 4), wingShd);
    drawAngelWingPx(pb, cx - 1, cy - 9, pose === 1, false, 1.12);
    // Secondary foreground right feather tips with gold leading edges
    pb.poly([[cx + 3, cy - 7], [cx + 14, cy - 19 + pose * 2], [cx + 18, cy - 10 + pose * 2], [cx + 7, cy - 1]], parseCol('#edf3f9'), WHITE, wingShd);
    pb.line(cx + 6, cy - 5, cx + 15, cy - 13 + pose * 2, G.hi);
    pb.poly([[cx + 4, cy + 2], [cx + 14, cy - 5 + pose * 2], [cx + 16, cy + 3], [cx + 6, cy + 7]], parseCol('#f5f0e1'), WHITE, G.mid);

    // Radiant white-gold flowing robes, crimson royal sash & gilded breastplate filigree
    pb.poly([[cx - 8, 17], [cx + 8, 17], [cx + 12, 42], [cx - 12, 42]], parseCol('#e5e1d6'), WHITE, parseCol('#9da8ba'));
    pb.line(cx - 10, 41, cx + 10, 41, G.hi);
    pb.line(cx - 6, 28, cx - 8, 41, parseCol('#97a3b5'));
    pb.line(cx + 6, 28, cx + 8, 41, parseCol('#97a3b5'));
    pb.shadedBox(cx - 6, 16, 12, 9, GOLD);
    pb.rect(cx - 2, 16, 4, 26, parseCol('#c42736'));
    pb.rect(cx - 1, 16, 2, 26, G.hi);
    pb.disc(cx - 8, 18, 4.2, G.mid, WHITE);
    pb.disc(cx + 8, 18, 4.2, G.mid, WHITE);
    pb.px(cx - 8, 18, parseCol('#4fc8ff')); pb.px(cx + 8, 18, parseCol('#4fc8ff'));
    pb.rect(cx - 7, 25, 14, 3, parseCol('#1d5da3'));
    pb.rect(cx - 2, 25, 4, 3, G.hi);
    pb.px(cx, 26, WHITE);

    // Blazing Flaming Sun Greatsword with orbiting ember motes!
    pb.line(cx + 8, 23, cx + 23, 8 + pose * 3, parseCol('#ffae24'), 4);
    pb.line(cx + 9, 22, cx + 23, 8 + pose * 3, parseCol('#ffe885'), 2);
    pb.line(cx + 10, 21, cx + 23, 8 + pose * 3, WHITE, 1);
    pb.px(cx + 21, 5 + pose * 2, WHITE);
    pb.px(cx + 16, 10 + pose * 2, parseCol('#ffe885'));
    pb.rect(cx + 5, 22, 7, 2, G.hi);

    // Head, Double Halo Ring & Sun Crown
    pb.ellipse(cx, 12, 4.6, 4.6, parseCol('#fff0d6'), WHITE, parseCol('#d9be9c'));
    pb.ellipse(cx, 5.5, 8.6, 2.6, G.hi);
    pb.ellipse(cx, 5.5, 5.4, 1.2, WHITE);
    pb.px(cx - 4, 6, G.hi); pb.px(cx - 2, 3, G.hi); pb.px(cx, 2, WHITE); pb.px(cx + 2, 3, G.hi); pb.px(cx + 4, 6, G.hi);

    pb.outline([36, 24, 12, 255]);
    return { pb, anchorY: 44 };
  }

  /* ---- 6. Giants: Rime Jotun, Ancient Treant, Bone Colossus (44×44) ---- */
  function paintGiant(def, pose) {
    const v = def.visual || {};
    const pb = new PixelBuf(44, 44);
    const cx = 22;

    if (v.body === 'treant') {
      // Towering gnarled Ancient Treant (50×48 — mossy root feet, hollow spirit face, blooming antlers!)
      const bk = BARK;
      const pb2 = new PixelBuf(50, 48);
      const c2 = 25;
      const lf = ramp('#2d7d36');
      // Gnarled spreading root legs
      pb2.poly([[c2 - 12, 33], [c2 - 5, 31], [c2 - 3, 44], [c2 - 13, 44]], bk.lo, bk.mid, bk.dk);
      pb2.poly([[c2 + 5, 31], [c2 + 12, 33], [c2 + 14, 44], [c2 + 3, 44]], bk.mid, bk.hi, bk.dk);
      // Thick twisted bark trunk with vertical crevices & mossy ledges
      pb2.poly([[c2 - 12, 16], [c2 + 12, 16], [c2 + 14, 34], [c2 - 14, 34]], bk.mid, bk.hi, bk.dk);
      pb2.line(c2 - 7, 17, c2 - 9, 32, bk.dk, 1);
      pb2.line(c2 + 2, 18, c2 + 1, 33, bk.dk, 1);
      pb2.line(c2 + 8, 17, c2 + 9, 32, bk.dk, 1);
      // Expressive hollow spirit eyes & glowing bark mouth!
      pb2.rect(c2 - 6, 22, 4, 3, EYE_DARK); pb2.rect(c2 - 5, 23, 2, 1, parseCol('#aaff7a'));
      pb2.rect(c2 + 2, 22, 4, 3, EYE_DARK); pb2.rect(c2 + 3, 23, 2, 1, parseCol('#aaff7a'));
      pb2.rect(c2 - 3, 27, 6, 2, EYE_DARK);
      // Branch antlers & lush 4-tone dappled foliage crown + blossoms!
      pb2.line(c2 - 9, 16, c2 - 18, 6, bk.hi, 2);
      pb2.line(c2 + 9, 16, c2 + 18, 5, bk.hi, 2);
      pb2.disc(c2 - 11, 13, 9.0, lf.mid, lf.hi);
      pb2.disc(c2 + 11, 14, 8.4, lf.lo, lf.mid);
      pb2.disc(c2, 9, 10.6, lf.mid, parseCol('#8af569'));
      pb2.px(c2 - 5, 5, parseCol('#d9ff9e')); pb2.px(c2 + 4, 6, parseCol('#aaff7a'));
      pb2.px(c2 - 12, 10, parseCol('#ffe88a')); pb2.px(c2 + 10, 11, parseCol('#ffe88a'));
      pb2.line(c2 - 14, 18, c2 - 14, 24, lf.mid);
      pb2.line(c2 + 13, 19, c2 + 13, 26, lf.lo);
      // Huge knotted smashing bough arm!
      pb2.line(c2 + 11, 22, c2 + 22, 29 - pose * 8, bk.mid, 4);
      pb2.disc(c2 + 22, 29 - pose * 8, 4.0, lf.hi, parseCol('#d9ff9e'));
      pb2.outline([18, 13, 18, 255]);
      return { pb: pb2, anchorY: 44 };
    } else if (v.body === 'colossus') {
      // Towering Royal Ushabti Bone Colossus (50×48 — glowing jade ribs & ornate pharaoh collar!)
      const ob = OBSIDIAN;
      const pb2 = new PixelBuf(50, 48);
      const c2 = 25;
      const JD = parseCol('#3bf0b4');
      pb2.rect(c2 - 9, 32, 7, 12, ob.dk);
      pb2.rect(c2 + 2, 32, 7, 12, ob.mid);
      pb2.rect(c2 - 9, 35, 7, 3, GOLD.mid);
      pb2.rect(c2 + 2, 35, 7, 3, GOLD.hi);
      pb2.shadedBox(c2 - 11, 15, 22, 18, ob);
      // Royal lapis tabard & gilded waist belt
      pb2.rect(c2 - 4, 29, 8, 10, parseCol('#1f4d78'));
      pb2.rect(c2 - 2, 29, 4, 10, GOLD.hi);
      // Towering golden shoulder plates with floating jade ankhs!
      pb2.disc(c2 - 12, 17, 4.4, GOLD.mid, GOLD.hi);
      pb2.disc(c2 + 12, 17, 4.4, GOLD.mid, GOLD.hi);
      pb2.rect(c2 - 9, 15, 18, 6, GOLD.mid);
      pb2.rect(c2 - 8, 17, 16, 2, parseCol('#1f4d78'));
      pb2.rect(c2 - 8, 20, 16, 1, GOLD.hi);
      // Exposed glowing jade rib-core!
      pb2.disc(c2, 25, 3.6, JD, WHITE);
      pb2.line(c2 - 7, 25, c2 - 4, 25, JD, 2);
      pb2.line(c2 + 4, 25, c2 + 7, 25, JD, 2);
      // Taller ornate striped Pharaoh Nemes hood & glowing eyes
      pb2.poly([[c2 - 11, 15], [c2 - 8, 3], [c2 + 8, 3], [c2 + 11, 15]], GOLD.mid, GOLD.hi, GOLD.lo);
      pb2.rect(c2 - 8, 7, 16, 2, parseCol('#1f4d78'));
      pb2.rect(c2 - 9, 11, 18, 1, parseCol('#1f4d78'));
      pb2.ellipse(c2, 10, 4.4, 4.2, ob.mid);
      pb2.rect(c2 - 3, 9, 2, 2, JD); pb2.rect(c2 + 1, 9, 2, 2, JD);
      pb2.px(c2, 5, JD);
      // Giant curved gilded jade-edged Khopesh!
      pb2.line(c2 + 11, 24, c2 + 22, 10 + pose * 9, GOLD.hi, 4);
      pb2.line(c2 + 13, 22, c2 + 22, 10 + pose * 9, JD, 1);
      pb2.px(c2 + 23, 9 + pose * 9, WHITE);
      pb2.outline([18, 13, 18, 255]);
      return { pb: pb2, anchorY: 44 };
    } else {
      // Rime Jotun Frost Giant — sculpted musculature, fur mantle, leather straps & iron buckle!
      const frost = ramp('#8dc6e6');
      pb.rect(cx - 9, 29, 6, 12, frost.lo);
      pb.rect(cx + 3, 29, 6, 12, frost.mid);
      // knee wraps & fur boots
      pb.rect(cx - 9, 34, 6, 2, FUR.lo);
      pb.rect(cx + 3, 34, 6, 2, FUR.mid);
      pb.rect(cx - 9, 39, 6, 2, DARK_WOOD.mid);
      pb.rect(cx + 3, 39, 6, 2, DARK_WOOD.mid);
      // Fur kilt + steel belt buckle
      pb.rect(cx - 10, 26, 20, 6, FUR.mid);
      pb.rect(cx - 10, 26, 20, 2, FUR.hi);
      pb.rect(cx - 10, 31, 20, 1, FUR.dk);
      pb.rect(cx - 3, 26, 6, 3, STEEL.hi);
      pb.rect(cx - 1, 27, 2, 1, EYE_DARK);
      // Broad muscular frost torso with pectoral/abdominal shading & cross-strap!
      pb.shadedBox(cx - 11, 13, 22, 14, frost);
      pb.rect(cx - 8, 16, 7, 4, frost.hi);
      pb.rect(cx + 1, 16, 7, 4, frost.hi);
      pb.line(cx - 8, 20, cx - 1, 20, frost.lo);
      pb.line(cx + 1, 20, cx + 8, 20, frost.lo);
      pb.line(cx, 16, cx, 25, frost.dk);
      pb.line(cx - 4, 22, cx + 4, 22, frost.lo);
      pb.line(cx - 4, 24, cx + 4, 24, frost.lo);
      // diagonal leather battle-strap
      pb.line(cx - 9, 13, cx + 8, 25, DARK_WOOD.mid, 2);
      pb.px(cx - 1, 19, STEEL.hi);
      // Heavy shaggy fur shoulder mantle + glacial ice spikes!
      pb.rect(cx - 12, 12, 7, 5, FUR.hi);
      pb.rect(cx + 5, 12, 7, 5, FUR.mid);
      pb.poly([[cx - 12, 12], [cx - 10, 8], [cx - 7, 12]], parseCol('#b8f0ff'), WHITE);
      pb.poly([[cx + 7, 12], [cx + 10, 8], [cx + 12, 12]], parseCol('#b8f0ff'), WHITE);
      // Head, wild braided white beard & horned iron helm
      pb.ellipse(cx, 9, 4.8, 4.8, frost.mid, frost.hi);
      pb.poly([[cx - 4, 10], [cx + 4, 10], [cx + 3, 16], [cx, 18], [cx - 3, 16]], WHITE, WHITE, parseCol('#bdd3e6'));
      pb.line(cx - 1, 12, cx - 1, 16, parseCol('#9bb4c9'));
      pb.line(cx + 1, 12, cx + 1, 16, parseCol('#9bb4c9'));
      pb.rect(cx - 5, 4, 10, 3, STEEL.mid);
      pb.line(cx - 4, 5, cx - 9, 1, BONE.hi, 2);
      pb.line(cx + 4, 5, cx + 9, 1, BONE.hi, 2);
      pb.px(cx - 1, 8, parseCol('#5ce1ff')); pb.px(cx + 2, 8, parseCol('#5ce1ff'));
      // Huge Jagged Glacial Ice Club!
      pb.line(cx + 11, 22, cx + 19, 8 + pose * 8, parseCol('#78dcff'), 4);
      pb.line(cx + 12, 21, cx + 19, 8 + pose * 8, WHITE, 1);
    }

    pb.outline([18, 13, 18, 255]);
    return { pb, anchorY: 41 };
  }

  /* ---- 7. Space Marines (Cobalt Power Armor, Bolt Rifles, Jump-Packs & EPIC Dreadnought!) ---- */
  function paintMarine(def, fCol, pose) {
    const v = def.visual || {};
    if (v.body === 'dreadnought') {
      // Towering Heavy Armored Iron Dreadnought War-Walker (54×50 — banner, rotary cannon, pistons & power claw!)
      const pb = new PixelBuf(54, 50);
      const cx = 27;
      const B = ramp('#23519e');
      const B_DK = ramp('#163161');
      const G = GOLD;
      const S = STEEL;
      const CY = parseCol('#5ce6ff');
      const RD = ramp('#b8242c');
      const st = pose ? 1 : 0;

      // Flowing heraldic cobalt-and-gold back banner rising above hull!
      pb.line(cx - 10, 14, cx - 10, 1, S.hi, 1);
      pb.poly([[cx - 10, 1], [cx - 21 - pose, 2], [cx - 19, 8], [cx - 22 - pose, 13], [cx - 10, 12]], B.mid, B.hi, B_DK.dk);
      pb.rect(cx - 17, 4, 4, 4, G.hi);
      pb.px(cx - 15, 6, WHITE);

      // Twin tall armored exhaust smokestacks venting hot haze
      pb.shadedBox(cx - 5, 6, 4, 8, S);
      pb.shadedBox(cx + 4, 6, 4, 8, S);
      pb.disc(cx - 3, 4 - st, 2.0, parseCol('#d9dfe6'), WHITE);
      pb.disc(cx + 6, 4, 1.8, parseCol('#b8c4d4'));

      // Heavy reverse-joint articulated piston legs & wide clawed steel feet
      pb.shadedBox(cx - 12, 31, 8, 9, S);
      pb.shadedBox(cx + 4, 31, 8, 9, S);
      pb.shadedBox(cx - 13, 35, 10, 6, B);
      pb.shadedBox(cx + 3, 35, 10, 6, B);
      pb.rect(cx - 12, 36, 8, 2, G.hi);
      pb.rect(cx + 4, 36, 8, 2, G.hi);
      pb.rect(cx - 14, 41, 12, 4, S.lo);
      pb.rect(cx + 2, 41, 12, 4, S.lo);
      pb.px(cx - 14, 44, WHITE); pb.px(cx - 4, 44, WHITE);
      pb.px(cx + 2, 44, WHITE); pb.px(cx + 12, 44, WHITE);

      // Iconic Heavy Armored Sarcophagus Chassis (layered cobalt plates + gold gothic frame!)
      pb.poly([[cx - 14, 13], [cx + 14, 13], [cx + 13, 31], [cx - 13, 31]], B.mid, B.hi, B_DK.dk);
      pb.rect(cx - 12, 13, 24, 2, G.hi);
      pb.rect(cx - 12, 29, 24, 2, G.mid);
      pb.rect(cx - 13, 14, 2, 16, G.mid);
      pb.rect(cx + 11, 14, 2, 16, G.lo);
      // Angled shoulder armored missile pod (top right)
      pb.shadedBox(cx + 8, 7, 10, 7, S);
      pb.rect(cx + 9, 8, 8, 5, EYE_DARK);
      pb.px(cx + 10, 9, RD.hi); pb.px(cx + 13, 9, RD.hi); pb.px(cx + 15, 9, RD.hi);
      pb.px(cx + 10, 11, RD.hi); pb.px(cx + 13, 11, RD.hi); pb.px(cx + 15, 11, RD.hi);

      // Recessed sarcophagus visor helmet & golden chest Aquila wings!
      pb.shadedBox(cx - 7, 16, 14, 8, S);
      pb.rect(cx - 5, 18, 10, 3, EYE_DARK);
      pb.rect(cx - 4, 19, 8, 1, CY);
      pb.px(cx, 19, WHITE);
      // Aquila emblem
      pb.line(cx - 9, 25, cx - 2, 27, G.hi, 1);
      pb.line(cx + 9, 25, cx + 2, 27, G.hi, 1);
      pb.disc(cx, 26, 2.0, G.hi, WHITE);
      // Parchment purity seals dangling from chassis!
      pb.rect(cx - 8, 28, 2, 5, WHITE);
      pb.px(cx - 8, 28, RD.hi);

      // Right Arm: Massive Multi-Barrel Rotary Gatling Autocannon + Brass Ammo Belt!
      pb.shadedBox(cx + 12, 16, 7, 10, B);
      pb.rect(cx + 13, 16, 5, 2, G.hi);
      pb.rect(cx + 19, 17, 9, 2, S.hi);
      pb.rect(cx + 19, 20, 9, 2, S.mid);
      pb.rect(cx + 19, 23, 8, 2, S.lo);
      pb.rect(cx + 23, 16, 2, 9, EYE_DARK); // barrel clamp ring
      pb.line(cx + 13, 26, cx + 19, 27, G.mid, 2); // brass ammo feed!
      if (pose) {
        pb.disc(cx + 28, 20, 3.2, parseCol('#ff9d24'), WHITE);
        pb.px(cx + 31, 20, parseCol('#ffe885'));
      }

      // Left Arm: Huge Power-Fist Hydraulic Siege Claw glowing Cyan!
      pb.shadedBox(cx - 21, 16, 8, 12, B);
      pb.rect(cx - 20, 17, 6, 2, G.hi);
      pb.line(cx - 19, 28, cx - 22, 34, S.hi, 2);
      pb.line(cx - 16, 28, cx - 14, 34, S.hi, 2);
      pb.line(cx - 19, 28, cx - 17, 35, CY, 1);
      pb.outline([12, 14, 24, 255]);
      return { pb, anchorY: 45 };
    }

    const pb = new PixelBuf(28, 28);
    const cx = 14;
    const isScout = v.body === 'marine_scout';
    const isJump = v.body === 'marine_jump';
    const isPlasma = v.body === 'marine_plasma';
    const isChap = v.body === 'marine_chaplain';
    const B = isChap ? ramp('#2d3340') : ramp(fCol.primary);
    const G = GOLD;
    const S = STEEL;
    const CY = parseCol('#5ce6ff');
    const stride = pose ? 2 : 0;

    // Jump-pack wings + roaring thruster flame!
    if (isJump) {
      pb.shadedBox(cx - 7, 10, 5, 9, S);
      pb.poly([[cx - 7, 19], [cx - 9, 25 + pose * 2], [cx - 3, 24 + pose]], parseCol('#ff7b24'), parseCol('#fff1a6'));
    }
    // Bulky power-pack
    if (!isScout) pb.shadedBox(cx - 6, 11, 4, 7, B);

    // Legs & heavy greaves
    pb.rect(cx - 3 - stride, 19, 3, 5, B.lo);
    pb.rect(cx + 1 + stride, 19, 3, 5, B.mid);
    pb.rect(cx - 4 - stride, 24, 4, 2, S.dk);
    pb.rect(cx + 1 + stride, 24, 4, 2, S.lo);

    // Torso & iconic oversized pauldrons!
    pb.shadedBox(cx - 4, 11, 8, 8, B);
    pb.rect(cx - 2, 13, 4, 2, G.hi); // golden chest crest
    if (!isScout) {
      pb.disc(cx - 5, 12, 3.0, B.mid, B.hi);
      pb.disc(cx + 5, 12, 3.0, B.mid, B.hi);
      pb.px(cx - 5, 11, G.hi); pb.px(cx + 5, 11, G.hi);
    }

    // Iconic T-Visor Power Helmet
    pb.ellipse(cx, 7.8, 3.4, 3.4, isChap ? parseCol('#e8e3d5') : B.mid, B.hi, B.lo);
    pb.rect(cx, 7, 3, 1, isChap ? parseCol('#ff6a24') : CY);
    if (isChap) pb.px(cx + 1, 9, EYE_DARK);

    // Iconic weapons!
    if (isJump) {
      pb.line(cx + 4, 16, cx + 11, 9 + pose * 3, S.hi, 2);
      pb.px(cx + 11, 9 + pose * 3, parseCol('#ff9633'));
    } else if (isPlasma) {
      pb.rect(cx + 2, 14, 9, 4, S.mid);
      pb.rect(cx + 4, 14, 5, 2, CY);
      if (pose) pb.disc(cx + 11, 16, 2.2, CY, WHITE);
    } else if (isChap) {
      pb.line(cx + 4, 21, cx + 6, 6, S.hi);
      pb.disc(cx + 6, 5, 2.4, CY, WHITE);
    } else if (isScout) {
      pb.rect(cx + 2, 14, 10, 2, S.mid);
      pb.px(cx + 12, 14, parseCol('#ffe57f'));
    } else {
      // Heavy Bolt Rifle!
      pb.rect(cx + 2, 14, 9, 3, EYE_DARK);
      pb.rect(cx + 3, 14, 5, 1, S.hi);
      if (pose) pb.disc(cx + 11, 15, 1.8, parseCol('#ffcf4d'), WHITE);
    }

    pb.outline([14, 15, 24, 255]);
    return { pb, anchorY: 25 };
  }

  /* ---- 8. Mecha Corps (Pearl White/Crimson/Gold Gundam Frames, Drones, Spider Tanks) ---- */
  function paintMech(def, fCol, pose) {
    const v = def.visual || {};
    const W = ramp('#e6ebf2');
    const R = ramp('#d9383a');
    const G = GOLD;
    const S = ramp('#4d5866');
    const CY = parseCol('#4ff2ff');

    if (v.body === 'drone') {
      const pb = new PixelBuf(24, 24);
      const cx = 12, cy = 12 + (pose ? -1 : 1);
      pb.line(cx - 8, cy, cx + 8, cy, S.mid, 2);
      pb.disc(cx, cy, 5.2, W.mid, W.hi);
      pb.rect(cx - 4, cy - 1, 8, 2, S.dk);
      pb.disc(cx + 2, cy, 1.6, CY, WHITE);
      pb.px(cx - 7, cy + 2, CY); pb.px(cx + 7, cy + 2, CY);
      pb.outline([18, 22, 30, 255]);
      return { pb, anchorY: 20 };
    }

    if (v.body === 'spider_tank') {
      const pb = new PixelBuf(38, 32);
      const cx = 19;
      // 4 articulated mechanical spider legs!
      const s = pose ? 2 : 0;
      pb.line(cx - 7, 20, cx - 15, 14, S.hi, 2); pb.line(cx - 15, 14, cx - 16, 27 - s, S.mid, 2);
      pb.line(cx - 5, 22, cx - 11, 29 + s, S.dk, 2);
      pb.line(cx + 7, 20, cx + 15, 14, S.hi, 2); pb.line(cx + 15, 14, cx + 16, 27 + s, S.mid, 2);
      pb.line(cx + 5, 22, cx + 11, 29 - s, S.dk, 2);
      // Armored white-red chassis + missile launcher rack!
      pb.ellipse(cx, 18, 9, 5.2, W.mid, W.hi, W.lo);
      pb.rect(cx - 7, 17, 14, 2, R.mid);
      pb.shadedBox(cx - 6, 9, 12, 7, S);
      pb.px(cx - 4, 11, parseCol('#ff6a24')); pb.px(cx - 1, 11, parseCol('#ff6a24'));
      pb.px(cx + 2, 11, parseCol('#ff6a24')); pb.px(cx + 4, 11, CY);
      pb.outline([18, 22, 30, 255]);
      return { pb, anchorY: 29 };
    }

    if (v.body === 'jet_mech') {
      const pb = new PixelBuf(38, 30);
      const cx = 19, cy = 15 + (pose ? -1 : 1);
      // Thruster plumes
      pb.poly([[cx - 11, cy], [cx - 18 - pose * 2, cy - 2], [cx - 18 - pose * 2, cy + 3]], CY, WHITE);
      // Swept crimson-white fighter wings
      pb.poly([[cx - 4, cy - 2], [cx - 10, cy - 11], [cx + 2, cy - 3]], W.mid, WHITE, R.mid);
      pb.poly([[cx - 4, cy + 2], [cx - 10, cy + 11], [cx + 2, cy + 3]], W.lo, W.mid, R.dk);
      // Sleek fuselage & cyan cockpit canopy
      pb.poly([[cx - 11, cy - 3], [cx + 12, cy - 2], [cx + 17, cy + 1], [cx + 10, cy + 4], [cx - 11, cy + 3]], W.mid, WHITE, S.lo);
      pb.rect(cx + 2, cy - 2, 6, 2, CY);
      pb.line(cx - 8, cy + 1, cx + 6, cy + 1, R.mid);
      pb.outline([18, 22, 30, 255]);
      return { pb, anchorY: 25 };
    }

    if (v.body === 'mech_titan') {
      // COLOSSUS TITAN-X (54×50 — iconic giant pearl-white, crimson & gold Gundam/Pacific Rim centerpiece!)
      const pb = new PixelBuf(54, 50);
      const cx = 27;
      // Winged flight/stabilizer backpack with roaring cyan jet thrusters!
      pb.poly([[cx - 6, 15], [cx - 21, 5 - pose * 2], [cx - 23, 12], [cx - 9, 23]], W.mid, WHITE, S.lo);
      pb.line(cx - 10, 12, cx - 20, 7 - pose * 2, R.mid, 2);
      pb.poly([[cx + 6, 15], [cx + 20, 6 - pose * 2], [cx + 22, 13], [cx + 9, 22]], W.lo, W.mid, S.dk);
      pb.poly([[cx - 20, 13], [cx - 25 - pose * 2, 18], [cx - 17, 19]], CY, WHITE);
      pb.poly([[cx + 19, 14], [cx + 24 + pose * 2, 18], [cx + 16, 19]], CY, WHITE);
      // Heavy articulated armored legs with red knee plates
      pb.shadedBox(cx - 11, 29, 8, 15, W);
      pb.shadedBox(cx + 3, 29, 8, 15, W);
      pb.rect(cx - 10, 34, 6, 3, R.mid);
      pb.rect(cx + 4, 34, 6, 3, R.mid);
      pb.rect(cx - 13, 43, 11, 3, R.lo);
      pb.rect(cx + 2, 43, 11, 3, R.lo);
      // Waist armor skirt
      pb.shadedBox(cx - 10, 25, 20, 5, W);
      pb.rect(cx - 2, 25, 4, 5, G.hi);
      // Broad heroic chest + blazing cyan Reactor Core!
      pb.shadedBox(cx - 11, 12, 22, 14, W);
      pb.rect(cx - 9, 14, 18, 7, R.mid);
      pb.rect(cx - 7, 13, 14, 2, R.hi);
      pb.disc(cx, 18, 3.2, CY, WHITE);
      // Giant angular shoulder missile pauldrons
      pb.shadedBox(cx - 17, 10, 7, 9, W);
      pb.rect(cx - 16, 11, 5, 2, R.hi);
      pb.shadedBox(cx + 10, 10, 7, 9, W);
      pb.rect(cx + 11, 11, 5, 2, R.hi);
      // Iconic Head + Golden V-Fin Antenna!
      pb.shadedBox(cx - 4, 6, 8, 6, W);
      pb.rect(cx - 3, 9, 6, 1, CY);
      pb.line(cx, 7, cx - 9, 2, G.hi, 2);
      pb.line(cx, 7, cx + 9, 2, G.hi, 2);
      pb.px(cx, 6, R.hi);
      // Blazing Cyan Beam Saber!!
      pb.line(cx + 14, 22, cx + 25, 6 + pose * 5, CY, 3);
      pb.line(cx + 15, 21, cx + 25, 6 + pose * 5, WHITE, 1);
      pb.rect(cx + 12, 21, 5, 3, S.mid);
      pb.outline([18, 22, 32, 255]);
      return { pb, anchorY: 46 };
    }

    // Striker Frame & Aegis Commander (32×32)
    const pb = new PixelBuf(32, 32);
    const cx = 16;
    const isCmd = v.body === 'mech_cmd';
    const stride = pose ? 2 : 0;
    pb.rect(cx - 5 - stride, 20, 4, 7, W.lo);
    pb.rect(cx + 1 + stride, 20, 4, 7, W.mid);
    pb.rect(cx - 6 - stride, 27, 5, 2, R.lo);
    pb.rect(cx + 1 + stride, 27, 5, 2, R.mid);
    pb.shadedBox(cx - 6, 11, 12, 9, W);
    pb.rect(cx - 5, 13, 10, 3, R.mid);
    pb.px(cx, 14, CY);
    pb.rect(cx - 8, 10, 3, 5, isCmd ? G.hi : R.mid);
    pb.rect(cx + 5, 10, 3, 5, isCmd ? G.hi : R.mid);
    pb.shadedBox(cx - 3, 5, 6, 6, W);
    pb.rect(cx - 2, 8, 4, 1, CY);
    // Golden V-Fin!
    pb.line(cx, 6, cx - 5, 2, G.hi);
    pb.line(cx, 6, cx + 5, 2, G.hi);
    // Pulse rifle or Commander emitter
    pb.rect(cx + 5, 15, 9, 3, S.mid);
    pb.px(cx + 14, 16, pose ? WHITE : CY);
    pb.outline([18, 22, 32, 255]);
    return { pb, anchorY: 29 };
  }

  /* ---- 9. Xenomorph Swarm (Bio-Chitin, Acid Lime & Towering Hive Queen) ---- */
  function paintXeno(def, pose) {
    const v = def.visual || {};
    const CH = ramp('#42335c');
    const AC = parseCol('#8aff47');
    const AC_HI = parseCol('#dcff9e');
    const SL = ramp('#6c5691');

    if (v.body === 'xeno_queen') {
      // Towering Bio-Mechanical Nightmare HIVE QUEEN (62×54 — massive flared crown, curved bio-pipes, dual scythes & scorpion whip tail!)
      const pb = new PixelBuf(62, 54);
      const cx = 29;
      const DK = ramp('#281c3b');

      // Dramatic S-curved razor-barbed scorpion whip tail!
      pb.poly([
        [cx - 8, 33], [cx - 21, 41], [cx - 27, 28 + pose * 2], [cx - 25, 16],
        [cx - 20, 21 + pose * 2], [cx - 22, 31], [cx - 10, 27]
      ], CH.mid, SL.hi, DK.dk);
      pb.poly([[cx - 26, 17], [cx - 21, 9], [cx - 20, 18]], AC, AC_HI, CH.dk);

      // Four towering curved dorsal alien bio-chimney tubes glowing acid lime!
      pb.line(cx - 8, 22, cx - 18, 9, SL.mid, 3);
      pb.line(cx - 4, 20, cx - 14, 6, SL.hi, 3);
      pb.line(cx, 20, cx - 8, 6, CH.mid, 2);
      pb.px(cx - 18, 8, AC_HI); pb.px(cx - 14, 5, AC_HI); pb.px(cx - 8, 5, AC);

      // Articulated hunched digitigrade hind legs & razor spur knees!
      pb.poly([[cx - 11, 32], [cx - 4, 32], [cx - 8, 42], [cx - 14, 49], [cx - 10, 49], [cx - 4, 42]], CH.lo, SL.mid, DK.dk);
      pb.poly([[cx + 1, 32], [cx + 8, 32], [cx + 7, 41], [cx + 10, 49], [cx + 5, 49], [cx + 2, 41]], CH.mid, SL.hi, DK.dk);
      pb.px(cx - 14, 49, AC); pb.px(cx + 10, 49, AC);

      // Segmented glossy ribbed abdomen & chest carapace
      pb.ellipse(cx - 2, 29, 12.5, 9.5, CH.mid, SL.hi, DK.dk);
      for (let r = -2; r <= 2; r++) {
        pb.line(cx - 9 + r * 3.5, 22, cx - 6 + r * 3.5, 36, DK.dk);
        pb.px(cx - 7 + r * 3.5, 24, SL.hi);
      }
      pb.ellipse(cx + 4, 22, 8.5, 6.0, CH.mid, SL.hi, DK.dk);

      // TWO HUGE pairs of hooked 2-jointed mantis scythe arms dripping acid lime!
      pb.line(cx + 7, 22, cx + 17, 15, SL.hi, 3);
      pb.line(cx + 17, 15, cx + 27, 22 + pose * 5, AC, 2);
      pb.px(cx + 28, 22 + pose * 5, AC_HI);
      pb.line(cx + 8, 28, cx + 18, 29, SL.mid, 3);
      pb.line(cx + 18, 29, cx + 25, 37 - pose * 4, AC, 2);
      pb.px(cx + 26, 37 - pose * 4, AC_HI);

      // ICONIC MASSIVE SWEPT-BACK RIBBED ALIEN CREST CROWN!
      pb.poly([
        [cx + 10, 14], [cx - 4, 2], [cx - 18, 1], [cx - 23, 8], [cx - 15, 16], [cx + 1, 17]
      ], CH.mid, SL.hi, DK.dk);
      // Glowing bio-rib ridges across crown!
      pb.line(cx + 5, 12, cx - 17, 4, AC);
      pb.line(cx + 2, 14, cx - 19, 9, SL.hi);
      pb.line(cx - 2, 16, cx - 14, 13, AC);
      // Elongated glossy skull & roaring inner acid-dripping jaw!
      pb.ellipse(cx + 12, 13, 10, 4.4, CH.mid, SL.hi, DK.dk);
      pb.rect(cx + 14, 14, 9, 3, EYE_DARK);
      pb.line(cx + 15, 15, cx + 23, 15, pose ? AC_HI : AC);
      pb.px(cx + 20, 18, AC_HI); pb.px(cx + 22, 19, AC); // dripping acid saliva!
      pb.px(cx + 17, 11, SL.hi); pb.px(cx + 15, 10, WHITE); // glossy dome glint!
      pb.outline([10, 8, 16, 255]);
      return { pb, anchorY: 50 };
    }

    if (v.body === 'xeno_stalker') {
      const pb = new PixelBuf(36, 28);
      const s = pose ? 3 : 0;
      pb.line(10, 18, 5 - s, 25, CH.dk, 2);
      pb.line(22, 18, 28 + s, 25, CH.mid, 2);
      pb.poly([[10, 16], [2, 12], [6, 19]], CH.lo, SL.mid);
      pb.ellipse(18, 15, 9, 4.2, CH.mid, SL.hi, CH.dk);
      pb.ellipse(27, 12, 6, 3.0, CH.mid, SL.hi);
      pb.px(32, 13, AC_HI); pb.px(19, 12, AC);
      pb.outline([12, 10, 16, 255]);
      return { pb, anchorY: 26 };
    }

    if (v.body === 'xeno_flyer') {
      const pb = new PixelBuf(32, 28);
      drawBatWingPx(pb, 14, 13, '#332347', '#8aff47', pose === 1, 0.95);
      pb.ellipse(16, 16, 7, 4, CH.mid, SL.hi, CH.dk);
      pb.ellipse(22, 12, 5.2, 2.8, CH.mid, SL.hi);
      pb.px(26, 13, AC_HI);
      pb.line(12, 19, 7, 24, SL.mid, 2);
      pb.outline([12, 10, 16, 255]);
      return { pb, anchorY: 24 };
    }

    // Drone Crawler / Acid Spitter / Brood Matriarch (26×26)
    const pb = new PixelBuf(28, 26);
    const cx = 14;
    const isSpit = v.body === 'xeno_spitter';
    const isMat = v.body === 'xeno_matriarch';
    const st = pose ? 2 : 0;
    pb.line(cx - 4, 17, cx - 10, 21 - pose, CH.lo);
    pb.rect(cx - 3 - st, 18, 2, 5, CH.lo);
    pb.rect(cx + 2 + st, 18, 2, 5, CH.mid);
    pb.ellipse(cx, 14, isMat ? 6.5 : 5, 4.5, CH.mid, SL.hi, CH.dk);
    // Elongated glossy alien dome head!
    pb.ellipse(cx + 3, 9, 6.2, 3.0, CH.mid, SL.hi, CH.dk);
    if (isMat) pb.poly([[cx - 2, 7], [cx - 8, 2], [cx + 2, 6]], CH.mid, AC);
    pb.px(cx + 8, 10, isSpit || isMat ? AC_HI : AC);
    pb.line(cx + 4, 15, cx + 9, 17 - pose * 2, SL.hi);
    pb.outline([12, 10, 16, 255]);
    return { pb, anchorY: 24 };
  }

  /* ---- 10. Steampunk Dwarves (Stout Brass Armor, Flamers, Gyrocopters, Steam Golem) ---- */
  function paintDwarf(def, fCol, pose) {
    const v = def.visual || {};
    const BR = BRONZE;
    const T = ramp(fCol.primary);
    const BEARD = ramp('#b86528');
    const S = STEEL;
    const GL = parseCol('#ffcf66');

    if (v.body === 'gyrocopter') {
      const pb = new PixelBuf(38, 32);
      const cx = 19, cy = 17;
      // Overhead whirring brass rotor blades!
      const rot = pose ? 14 : 6;
      pb.line(cx - rot, 7, cx + rot, 7, S.hi, 2);
      pb.rect(cx - 1, 7, 2, 6, BR.mid);
      // Tail fin + thruster puff
      pb.line(cx - 7, cy, cx - 16, cy - 3, BR.lo, 2);
      pb.rect(cx - 17, cy - 7, 2, 8, T.mid);
      // Round riveted brass & teal gondola hull
      pb.ellipse(cx, cy, 9.5, 5.8, BR.mid, BR.hi, BR.lo);
      pb.rect(cx - 6, cy - 1, 12, 2, T.mid);
      pb.disc(cx + 5, cy - 2, 2.2, parseCol('#61dcff'), WHITE);
      // Bottom bomb pod
      pb.rect(cx - 2, cy + 5, 5, 3, EYE_DARK);
      pb.px(cx + 2, cy + 6, parseCol('#ff7b24'));
      pb.outline([18, 14, 14, 255]);
      return { pb, anchorY: 28 };
    }

    if (v.body === 'dwarf_colossus') {
      // Riveted Brass Forge Colossus Steam-Walker (52×50 — shoulder mortars, glowing furnace & copper pipes!)
      const pb = new PixelBuf(52, 50);
      const cx = 26;
      // Twin tall smokestacks + shoulder mortar cannons!
      pb.rect(cx - 14, 5, 4, 12, S.mid);
      pb.rect(cx + 10, 5, 4, 12, S.mid);
      pb.disc(cx - 12, 3 - pose, 3.2, parseCol('#e8e4dc'), WHITE);
      pb.disc(cx + 12, 3, 2.8, parseCol('#d8e0eb'));
      pb.shadedBox(cx - 19, 10, 7, 7, S);
      pb.shadedBox(cx + 12, 10, 7, 7, S);
      pb.px(cx - 16, 11, parseCol('#ff8224')); pb.px(cx + 15, 11, parseCol('#ff8224'));
      // Stout brass piston legs
      pb.shadedBox(cx - 11, 31, 9, 12, S);
      pb.shadedBox(cx + 2, 31, 9, 12, S);
      pb.rect(cx - 12, 41, 11, 4, BR.lo);
      pb.rect(cx + 1, 41, 11, 4, BR.lo);
      // Domed riveted brass boiler chassis + teal dwarf heraldry strip!
      pb.poly([[cx - 14, 15], [cx + 14, 15], [cx + 15, 33], [cx - 15, 33]], BR.mid, BR.hi, BR.dk);
      pb.ellipse(cx, 15, 12, 5.5, BR.mid, BR.hi, BR.lo);
      pb.rect(cx - 12, 16, 24, 3, T.mid);
      // Glowing molten furnace rib-grate belly!
      pb.rect(cx - 7, 21, 14, 8, EYE_DARK);
      pb.rect(cx - 6, 22, 12, 6, parseCol('#ff5e14'));
      pb.rect(cx - 4, 24, 8, 3, parseCol('#ffe066'));
      pb.line(cx - 3, 21, cx - 3, 29, BR.dk);
      pb.line(cx, 21, cx, 29, BR.dk);
      pb.line(cx + 3, 21, cx + 3, 29, BR.dk);
      // Glowing dome visor head
      pb.ellipse(cx, 12, 5.5, 4.2, BR.mid, BR.hi);
      pb.rect(cx - 4, 11, 8, 2, GL);
      // Left glowing rune buckler + Right Huge Steam-Piston Hammer!
      pb.shadedBox(cx - 21, 19, 7, 13, T);
      pb.rect(cx - 19, 23, 3, 5, GL);
      pb.shadedBox(cx + 14, 18, 6, 10, S);
      pb.rect(cx + 17, 19 + pose * 5, 10, 7, S.hi);
      pb.rect(cx + 17, 19 + pose * 5, 10, 2, WHITE);
      pb.px(cx + 25, 22 + pose * 5, parseCol('#ff9224'));
      pb.outline([20, 15, 12, 255]);
      return { pb, anchorY: 46 };
    }

    // Stout short Dwarf infantry / rifle / flamer / runesmith (26×26)
    const pb = new PixelBuf(28, 26);
    const cx = 14;
    const isRifle = v.body === 'dwarf_rifle';
    const isFlamer = v.body === 'dwarf_flamer';
    const isRune = v.body === 'dwarf_rune';
    const st = pose ? 1 : 0;

    if (isFlamer) pb.shadedBox(cx - 7, 11, 4, 8, BR); // brass fuel tank!
    pb.rect(cx - 4 - st, 19, 3, 4, S.dk);
    pb.rect(cx + 1 + st, 19, 3, 4, S.lo);
    // Wide armored brass torso
    pb.shadedBox(cx - 5, 12, 10, 8, BR);
    pb.rect(cx - 4, 14, 8, 2, T.mid);
    // Iconic big braided beard!
    pb.poly([[cx - 4, 11], [cx + 4, 11], [cx + 3, 19], [cx, 20], [cx - 3, 19]], BEARD.mid, BEARD.hi, BEARD.lo);
    // Helm & goggles
    pb.ellipse(cx, 8.8, 3.8, 3.2, S.mid, S.hi);
    pb.rect(cx - 4, 7, 8, 2, BR.hi);
    if (isRifle || isFlamer) pb.rect(cx, 8, 3, 1, GL);
    if (isRifle) {
      pb.rect(cx + 3, 15, 10, 2, DARK_WOOD.mid);
      pb.px(cx + 13, 15, pose ? WHITE : S.hi);
    } else if (isFlamer) {
      pb.rect(cx + 3, 15, 8, 3, BR.hi);
      pb.disc(cx + 11, 16, pose ? 2.8 : 1.8, parseCol('#ff7b24'), parseCol('#ffe57f'));
    } else if (isRune) {
      pb.line(cx + 4, 21, cx + 6, 7, BR.hi);
      pb.disc(cx + 6, 6, 2.3, GL, WHITE);
    } else {
      drawWeaponPx(pb, 'axe', cx + 4, 15, pose, T, BR, GL);
      drawShieldPx(pb, 'tower', cx + 5, 17, T, BR);
    }
    pb.outline([20, 14, 12, 255]);
    return { pb, anchorY: 24 };
  }

  /* ---- 11. Cosmic Horrors (Floating Eyes, Shoggoths, Cultists & The Deep Sleeper!) ---- */
  function paintEldritch(def, pose) {
    const v = def.visual || {};
    const V = ramp('#36205c');
    const MG = parseCol('#c442f5');
    const TL = parseCol('#5cf2d6');
    const FL = ramp('#5f7d8f');

    if (v.body === 'eld_sleeper') {
      // COLOSSAL WINGED TENTACLE-FACED DEEP SLEEPER (74×56 — symmetrical spread wings, arcane halo portal & curved tentacles!)
      const pb = new PixelBuf(74, 56);
      const cx = 37;
      // Glowing cosmic rift ring hovering behind the godling!
      pb.ellipse(cx, 19, 17, 15, parseCol('#3b1866'));
      pb.ellipse(cx, 19, 14, 12, parseCol('#120a24'));
      pb.px(cx - 14, 13, TL); pb.px(cx + 13, 12, MG); pb.px(cx - 11, 26, MG); pb.px(cx + 12, 27, TL);
      // Symmetrical Eldritch Indigo Bat Wings with starfield specks
      drawBatWingPx(pb, cx - 7, 23, '#241242', '#c442f5', pose === 1, 1.46, -1);
      drawBatWingPx(pb, cx + 7, 23, '#1b0d33', '#5cf2d6', pose === 1, 1.46, 1);
      // Towering muscular sea-god body & ribbed deep-sea armor
      pb.rect(cx - 11, 35, 8, 14, FL.lo);
      pb.rect(cx + 3, 35, 8, 14, FL.mid);
      pb.ellipse(cx, 28, 14, 11.5, FL.mid, FL.hi, FL.dk);
      pb.line(cx - 8, 23, cx + 8, 23, FL.dk);
      pb.line(cx - 7, 30, cx + 7, 30, FL.dk);
      pb.disc(cx, 26, 3.6, MG, TL);
      pb.px(cx, 26, WHITE);
      // Huge clawed arms
      pb.line(cx + 12, 24, cx + 24, 33 - pose * 5, FL.hi, 3);
      pb.px(cx + 25, 34 - pose * 5, TL);
      pb.line(cx - 12, 24, cx - 24, 31 + pose * 3, FL.mid, 3);
      // Bulbous eldritch skull + 6 sinuous writhing tentacles!
      pb.ellipse(cx, 13, 8.2, 6.8, FL.mid, FL.hi, FL.dk);
      for (let t = -2.5; t <= 2.5; t += 1) {
        const sway = (pose ? 1.5 : -1.5) * (Math.abs(t) % 2 === 0 ? 1 : -1);
        pb.line(cx + t * 2.1, 18, cx + t * 3.1 + sway, 27 + Math.abs(t), FL.hi, 2);
        pb.px(Math.round(cx + t * 3.1 + sway), Math.round(27 + Math.abs(t)), TL);
      }
      pb.rect(cx - 4, 12, 2, 2, TL);
      pb.rect(cx + 2, 12, 2, 2, TL);
      pb.px(cx, 9, MG); pb.px(cx, 8, WHITE);
      pb.outline([14, 8, 22, 255]);
      return { pb, anchorY: 50 };
    }

    if (v.body === 'eld_eye') {
      const pb = new PixelBuf(28, 28);
      const cx = 14, cy = 12 + (pose ? -1 : 1);
      // Trailing dangling tentacles
      for (let t = -2; t <= 2; t++) {
        pb.line(cx + t * 2.5, cy + 5, cx + t * 3 + (pose ? 1 : -1), 24 - Math.abs(t), V.mid);
      }
      // Floating eyeball!
      pb.disc(cx, cy, 7.0, parseCol('#e8e2f0'), WHITE);
      pb.disc(cx + 1.5, cy, 3.4, MG, parseCol('#ff99ff'));
      pb.disc(cx + 2.0, cy, 1.4, EYE_DARK);
      pb.px(cx + 3, cy - 1, WHITE);
      pb.outline([16, 8, 24, 255]);
      return { pb, anchorY: 25 };
    }

    if (v.body === 'shoggoth') {
      const pb = new PixelBuf(36, 30);
      const cx = 18;
      // Writhing protoplasmic mass studded with blinking cyan/magenta eyes!
      pb.ellipse(cx, 19, 12, 8.2, FL.lo, FL.mid, V.dk);
      pb.disc(cx - 6, 14, 5.2, FL.mid, FL.hi);
      pb.disc(cx + 5, 15, 5.8, V.mid, FL.hi);
      pb.disc(cx, 12, 6.2, FL.mid, TL);
      pb.px(cx - 7, 13, MG); pb.px(cx - 2, 12, WHITE);
      pb.px(cx + 4, 14, TL); pb.px(cx + 7, 18, MG);
      pb.px(cx - 3, 20, TL); pb.px(cx + 1, 21, WHITE);
      pb.line(cx + 10, 19, cx + 15, 12 + pose * 5, FL.hi, 2);
      pb.outline([14, 8, 22, 255]);
      return { pb, anchorY: 27 };
    }

    if (v.body === 'eld_gaunt') {
      const pb = new PixelBuf(30, 28);
      drawBatWingPx(pb, 14, 13, '#2b1647', '#c442f5', pose === 1, 1.0);
      pb.ellipse(15, 15, 5.5, 4.5, V.dk, V.mid);
      pb.line(18, 12, 24, 7 + pose * 2, MG, 2);
      pb.px(19, 11, TL);
      pb.outline([12, 8, 20, 255]);
      return { pb, anchorY: 24 };
    }

    // Void Cultist / Star-Seer (26×26)
    const pb = new PixelBuf(28, 26);
    const cx = 14;
    pb.poly([[cx - 4, 11], [cx + 4, 11], [cx + 6, 23], [cx - 6, 23]], V.mid, V.hi, V.dk);
    pb.rect(cx - 1, 12, 2, 10, MG);
    pb.poly([[cx - 4, 11], [cx, 3], [cx + 4, 11]], V.mid, V.hi);
    pb.px(cx + 1, 8, TL);
    pb.px(cx - 1, 8, TL);
    drawWeaponPx(pb, def.role === 'mage' ? 'arc_staff' : 'gladius', cx + 4, 15, pose, V, ramp('#c442f5'), def.role === 'mage' ? '#5cf2d6' : '#c442f5');
    pb.outline([14, 8, 20, 255]);
    return { pb, anchorY: 24 };
  }

  /* ---- 12. Shogunate Yokai (Samurai, Ashigaru, Tengu, Onmyoji & Oni!) ---- */
  function paintSamurai(def, fCol, pose) {
    const v = def.visual || {};
    const P = ramp(fCol.primary);
    const G = ramp(fCol.secondary);
    const S = ramp(fCol.steel);
    const SK = ramp(fCol.skin);
    const GL = parseCol(v.glow || fCol.glow);
    const st = pose ? 1 : 0;

    if (v.body === 'oni') {
      // Towering Crimson Horned Shogun Oni Titan (52×50 — ornate sode armor, glowing cracks & flaming kanabo!)
      const pb = new PixelBuf(52, 50);
      const cx = 26;
      const ONI = ramp('#b8242c');
      const PELT = ramp('#e3a734');
      // Waving crimson back sash ribbons
      pb.poly([[cx - 9, 20], [cx - 21 - pose, 16], [cx - 19, 22], [cx - 9, 26]], P.mid, P.hi, P.dk);
      pb.poly([[cx + 9, 20], [cx + 21 + pose, 17], [cx + 19, 23], [cx + 9, 26]], P.lo, P.mid, P.dk);
      // Thick muscular legs & golden shin guards + tiger-pelt loincloth
      pb.rect(cx - 10, 32, 7, 13, ONI.lo);
      pb.rect(cx + 3, 32, 7, 13, ONI.mid);
      pb.rect(cx - 10, 38, 7, 3, GOLD.mid);
      pb.rect(cx + 3, 38, 7, 3, GOLD.hi);
      pb.shadedBox(cx - 11, 27, 22, 7, PELT);
      pb.px(cx - 7, 29, EYE_DARK); pb.px(cx - 2, 31, EYE_DARK); pb.px(cx + 5, 30, EYE_DARK);
      // Huge barrel chest with glowing hellfire vein fissures!
      pb.ellipse(cx, 21, 12.5, 10, ONI.mid, ONI.hi, ONI.dk);
      pb.line(cx - 5, 16, cx - 2, 24, GL);
      pb.line(cx + 4, 17, cx + 1, 23, parseCol('#ffe37a'));
      // Ornate gold & lacquer Shogun sode shoulder plates!
      pb.shadedBox(cx - 16, 13, 8, 8, P);
      pb.rect(cx - 15, 15, 6, 2, GOLD.hi);
      pb.shadedBox(cx + 8, 13, 8, 8, P);
      pb.rect(cx + 9, 15, 6, 2, GOLD.hi);
      // Wild white mane, curved gold horns & grimacing fanged Oni mask!
      pb.ellipse(cx, 10, 8.2, 6.2, WHITE, WHITE, parseCol('#d9dfe6'));
      pb.ellipse(cx, 10.5, 6.4, 5.2, ONI.mid, ONI.hi, ONI.dk);
      pb.poly([[cx - 4, 6], [cx - 7, 0], [cx - 2, 5]], GOLD.hi, WHITE);
      pb.poly([[cx + 4, 6], [cx + 7, 0], [cx + 2, 5]], GOLD.hi, WHITE);
      pb.rect(cx - 3, 9, 2, 2, parseCol('#ffe37a'));
      pb.rect(cx + 1, 9, 2, 2, parseCol('#ffe37a'));
      pb.px(cx - 2, 13, WHITE); pb.px(cx + 2, 13, WHITE);
      // Massive spiked flaming iron kanabo club!
      pb.line(cx + 11, 24, cx + 24, 6 + pose * 10, S.mid, 5);
      pb.line(cx + 14, 20, cx + 23, 7 + pose * 10, S.hi, 2);
      pb.disc(cx + 23, 7 + pose * 10, 3.0, GL, parseCol('#ffe37a'));
      pb.outline([22, 10, 12, 255]);
      return { pb, anchorY: 46 };
    }

    if (v.body === 'tengu') {
      const pb = new PixelBuf(44, 30);
      const cx = 22;
      // Symmetrical dark crow-feathered Tengu wings
      drawBatWingPx(pb, cx - 4, 15, '#20222e', '#58627a', pose === 1, 0.92, -1);
      drawBatWingPx(pb, cx + 4, 15, '#191a26', '#6cf2e0', pose === 1, 0.92, 1);
      // Agile kimono legs
      pb.rect(cx - 4 - st, 21, 3, 5, S.dk);
      pb.rect(cx + 1 + st, 21, 3, 5, S.lo);
      pb.shadedBox(cx - 5, 13, 10, 9, P);
      pb.rect(cx - 5, 18, 10, 2, G.mid);
      // Iconic red Tengu mask + pillbox cap
      pb.disc(cx, 9.5, 3.6, parseCol('#d92e36'), parseCol('#ff7272'));
      pb.rect(cx + 3, 9, 4, 2, parseCol('#d92e36')); // long Tengu nose!
      pb.rect(cx - 3, 6, 6, 2, EYE_DARK);
      pb.px(cx + 1, 9, WHITE);
      // Curved katana slash!
      pb.line(cx + 4, 15, cx + 14, 7 + pose * 6, STEEL.hi, 2);
      pb.px(cx + 14, 7 + pose * 6, GL);
      pb.outline([16, 12, 18, 255]);
      return { pb, anchorY: 26 };
    }

    if (v.body === 'onmyoji') {
      const pb = new PixelBuf(28, 28);
      const cx = 14;
      const ROBE = ramp('#e8e4da');
      pb.poly([[cx - 4, 12], [cx + 4, 12], [cx + 6, 24], [cx - 6, 24]], ROBE.mid, ROBE.hi, ROBE.lo);
      pb.rect(cx - 1, 12, 2, 12, parseCol('#2a4d8f'));
      pb.rect(cx - 4, 18, 8, 2, P.mid);
      pb.disc(cx, 9, 3.2, SK.mid, SK.hi);
      // Tall eboshi court hat
      pb.poly([[cx - 3, 7], [cx, 1], [cx + 3, 7]], EYE_DARK, S.mid);
      // Spirit gohei / lightning talisman staff!
      pb.line(cx + 5, 22, cx + 6, 6, WOOD.mid);
      pb.rect(cx + 4, 5, 5, 4, WHITE);
      pb.disc(cx + 7, 5, 2.0, GL, WHITE);
      pb.outline([18, 16, 24, 255]);
      return { pb, anchorY: 25 };
    }

    // Ashigaru / Yumi / Katana Samurai (32×28)
    const pb = new PixelBuf(32, 28);
    const cx = 15;
    const isYari = v.body === 'samurai_yari';
    const isBow = v.body === 'samurai_bow';
    pb.rect(cx - 4 - st, 20, 3, 5, S.dk);
    pb.rect(cx + 1 + st, 20, 3, 5, S.lo);
    // Lacquered lamellar armor torso
    pb.shadedBox(cx - 5, 12, 10, 9, isBow ? S : P);
    pb.rect(cx - 5, 16, 10, 2, G.mid);
    if (!isBow) {
      pb.rect(cx - 7, 12, 3, 4, P.hi); // sode shoulder plates!
      pb.rect(cx + 4, 12, 3, 4, P.hi);
    }
    pb.disc(cx, 8.8, 3.1, SK.mid, SK.hi);
    if (isYari) {
      // Conical jingasa hat
      pb.poly([[cx - 6, 8], [cx, 4], [cx + 6, 8]], S.mid, S.hi, S.dk);
      pb.line(cx + 2, 18, cx + 15, 10 + pose * 2, WOOD.mid);
      pb.rect(cx + 14, 9 + pose * 2, 3, 2, STEEL.hi);
    } else if (isBow) {
      pb.poly([[cx - 5, 8], [cx, 5], [cx + 5, 8]], S.dk, S.mid);
      // Tall asymmetrical yumi bow!
      pb.line(cx + 5, 3, cx + 8, 12, WOOD.hi);
      pb.line(cx + 8, 12, cx + 5, 22, WOOD.mid);
      pb.line(cx + 4, 13, cx + 12, 13, parseCol('#ff5252'));
    } else {
      // Iconic kabuto helmet with golden crescent maedate crest!
      pb.ellipse(cx, 8.2, 4.0, 3.2, S.mid, S.hi);
      pb.line(cx - 3, 5, cx, 2, GOLD.hi);
      pb.line(cx + 3, 5, cx, 2, GOLD.hi);
      // Gleaming curved katana!
      pb.line(cx + 4, 15, cx + 14, 6 + pose * 7, STEEL.hi, 2);
      pb.px(cx + 14, 6 + pose * 7, WHITE);
      pb.px(cx + 4, 15, GOLD.hi);
    }
    pb.outline([18, 12, 14, 255]);
    return { pb, anchorY: 26 };
  }

  /* ---- 13. Spanish Tercios (Pikes, Arquebus, Rodeleros & Bronze Culverin!) ---- */
  function paintTercio(def, fCol, pose) {
    const v = def.visual || {};
    const P = ramp(fCol.primary);
    const G = ramp(fCol.secondary);
    const S = ramp(fCol.steel);
    const SK = ramp(fCol.skin);
    const GL = parseCol(v.glow || fCol.glow);
    const st = pose ? 1 : 0;

    if (v.body === 'cannon') {
      // Ornate Bronze Royal Culverin siege cannon on wooden gun carriage (42×28)
      const pb = new PixelBuf(42, 28);
      // Wooden carriage tail & heavy spoked wheel
      pb.line(6, 22, 22, 15, WOOD.mid, 3);
      pb.rect(18, 14, 10, 5, WOOD.dk);
      // Long bronze cannon barrel!
      pb.rect(14, 10, 22, 6, BRONZE.mid);
      pb.rect(14, 10, 22, 2, BRONZE.hi);
      pb.rect(14, 15, 22, 1, BRONZE.dk);
      pb.rect(34, 9, 3, 8, GOLD.hi); // muzzle ring
      pb.rect(13, 11, 2, 4, GOLD.mid); // breech knob
      // Big spoked wheel
      pb.disc(22, 20, 6.2, DARK_WOOD.mid, WOOD.hi);
      pb.disc(22, 20, 3.6, EYE_DARK);
      pb.rect(21, 14, 2, 12, WOOD.hi);
      pb.rect(16, 19, 12, 2, WOOD.hi);
      pb.disc(22, 20, 1.5, GOLD.hi);
      // Small cannonball stack
      pb.disc(11, 23, 2.0, S.dk, S.mid);
      pb.disc(14, 23, 2.0, S.dk, S.mid);
      pb.px(13, 9, pose ? GL : WHITE); // glowing fuse spark!
      pb.outline([20, 14, 12, 255]);
      return { pb, anchorY: 26 };
    }

    const pb = new PixelBuf(34, 28);
    const cx = 14;
    const isPike = v.body === 'tercio_pike';
    const isGun = v.body === 'tercio_gun';
    pb.rect(cx - 4 - st, 20, 3, 5, P.dk);
    pb.rect(cx + 1 + st, 20, 3, 5, P.lo);
    // Steel breastplate + crimson Burgundy sash!
    pb.shadedBox(cx - 5, 12, 10, 8, S);
    pb.line(cx - 4, 12, cx + 4, 19, P.hi, 2);
    // White lace collar / ruff
    pb.rect(cx - 4, 11, 8, 2, WHITE);
    pb.disc(cx, 8.8, 3.0, SK.mid, SK.hi);
    // Iconic Spanish swept-brim Morion steel helmet!
    pb.ellipse(cx, 7.2, 4.2, 2.8, S.mid, S.hi);
    pb.line(cx - 5, 8, cx + 5, 8, S.hi);
    pb.line(cx, 3, cx, 6, S.hi);
    pb.px(cx - 3, 5, P.hi); // red plume!

    if (isPike) {
      // Extra-long Tercio pike!
      pb.line(cx + 1, 18, cx + 19, 10 + pose * 2, WOOD.mid);
      pb.rect(cx + 18, 9 + pose * 2, 3, 2, STEEL.hi);
    } else if (isGun) {
      // Matchlock arquebus + glowing match flash
      pb.rect(cx + 2, 14, 12, 2, DARK_WOOD.mid);
      pb.rect(cx + 6, 14, 8, 1, S.hi);
      if (pose) pb.disc(cx + 15, 14, 2.0, GL, WHITE);
    } else {
      // Rodelero: steel buckler + gleaming rapier!
      drawWeaponPx(pb, 'gladius', cx + 4, 15, pose, P, G, GL);
      drawShieldPx(pb, 'round', cx + 5, 17, S, G);
    }
    pb.outline([18, 14, 14, 255]);
    return { pb, anchorY: 26 };
  }

  /* ---- 14. Starlight Order (Plasma-Blade Knights, Sages & Grandmaster!) ---- */
  function drawSaberPx(pb, x1, y1, x2, y2, hexCol) {
    const glow = parseCol(hexCol || '#45f0ff');
    pb.line(x1, y1, x2, y2, glow, 3);
    pb.line(x1, y1, x2, y2, WHITE, 1);
  }

  function paintJedi(def, fCol, pose) {
    const v = def.visual || {};
    const ROBE = ramp('#b89f78');
    const CLOAK = ramp(fCol.primary);
    const SK = ramp(fCol.skin);
    const saberCol = v.saber || '#45f0ff';
    const st = pose ? 1 : 0;

    if (v.body === 'jedi_master') {
      // Ornate Radiant Hooded Grandmaster Prime (44×40 — sharp peaked hood, bright Force shoulder arc, gilded mantle & crackling plasma blade!)
      const pb = new PixelBuf(44, 40);
      const cx = 21;
      const CYAN = parseCol(saberCol);
      const PALE_R = ramp('#ece6d4');
      // Crisp radiant cyan Force ring behind shoulders (leaves peaked hood silhouette sharply framed!)
      pb.ellipse(cx, 19, 13, 10, CYAN);
      pb.ellipse(cx, 19, 11, 8, parseCol('#12294a'));
      pb.px(cx - 13, 11, WHITE); pb.px(cx + 13, 11, GOLD.hi);
      pb.px(cx - 14, 19, GOLD.hi); pb.px(cx + 14, 19, WHITE);
      // Tapered billowing royal-blue cape with sharp gold borders (clean shouldered hero silhouette!)
      pb.poly([[cx - 9, 14], [cx - 16 - pose, 23], [cx - 13, 36], [cx + 12, 36], [cx + 13, 23], [cx + 9, 14]], CLOAK.mid, CLOAK.hi, CLOAK.dk);
      pb.line(cx - 16 - pose, 23, cx - 13, 36, GOLD.hi);
      pb.line(cx + 13, 35, cx - 13, 35, GOLD.mid);
      // Ornate ivory-and-gold Master robes + embossed starlight chest tabard
      pb.poly([[cx - 6, 13], [cx + 6, 13], [cx + 6, 35], [cx - 6, 35]], PALE_R.mid, WHITE, PALE_R.lo);
      pb.rect(cx - 2, 13, 4, 22, CLOAK.hi);
      pb.rect(cx - 1, 13, 2, 22, GOLD.hi);
      pb.rect(cx - 6, 22, 12, 3, GOLD.mid);
      pb.rect(cx - 2, 22, 4, 3, WHITE);
      // Raised jeweled golden shoulder mantle pauldrons!
      pb.rect(cx - 9, 12, 18, 3, GOLD.hi);
      pb.disc(cx - 8, 14, 3.0, GOLD.mid, WHITE);
      pb.disc(cx + 8, 14, 3.0, GOLD.mid, WHITE);
      pb.px(cx - 8, 14, CYAN); pb.px(cx + 8, 14, CYAN);
      // Distinct tall pointed gold-trimmed Jedi hood, wise bearded face & glowing cyan eyes!
      pb.poly([[cx - 5, 12], [cx - 6, 6], [cx, 1], [cx + 6, 6], [cx + 5, 12]], CLOAK.mid, CLOAK.hi, CLOAK.dk);
      pb.line(cx - 5, 6, cx, 1, GOLD.hi); pb.line(cx, 1, cx + 5, 6, GOLD.hi);
      pb.rect(cx - 2, 6, 5, 5, SK.mid);
      pb.rect(cx - 2, 9, 5, 3, WHITE);
      pb.px(cx - 1, 7, WHITE); pb.px(cx + 2, 7, CYAN);
      // Winged gold lightsaber hilt + double-radiance crackling plasma blade!
      pb.rect(cx + 4, 19, 5, 3, GOLD.hi);
      pb.px(cx + 8, 19, WHITE);
      drawSaberPx(pb, cx + 7, 19, cx + 21, 3 + pose * 13, saberCol);
      pb.px(cx + 18, 6 + pose * 10, WHITE);
      pb.px(cx + 14, 8 + pose * 8, GOLD.hi);
      pb.outline([14, 18, 32, 255]);
      return { pb, anchorY: 37 };
    }

    const pb = new PixelBuf(32, 28);
    const cx = 14;
    const isDual = v.body === 'jedi_dual';
    const isJump = v.body === 'jedi_jump';
    const isSage = v.body === 'jedi_sage';
    const isRobe = v.body === 'jedi_robe';

    // Flowing cloak / boots
    if (isJump) {
      pb.poly([[cx - 3, 12], [cx - 11, 18 + pose * 2], [cx - 9, 23]], CLOAK.mid, CLOAK.hi, CLOAK.dk);
    } else {
      pb.rect(cx - 4 - st, 20, 3, 5, CLOAK.dk);
      pb.rect(cx + 1 + st, 20, 3, 5, CLOAK.lo);
    }
    pb.poly([[cx - 4, 11], [cx + 4, 11], [cx + 5, 22], [cx - 5, 22]], isRobe || isSage ? CLOAK.mid : ROBE.mid, ROBE.hi, ROBE.lo);
    pb.rect(cx - 4, 17, 8, 2, DARK_WOOD.mid);
    // Head / hood
    if (isSage) {
      pb.ellipse(cx, 8.6, 3.6, 3.4, parseCol('#e8e4da'), WHITE);
      pb.rect(cx - 2, 8, 4, 2, SK.mid);
    } else {
      pb.ellipse(cx, 8.6, 3.7, 3.5, CLOAK.mid, CLOAK.hi);
      pb.rect(cx - 2, 8, 4, 2, SK.mid);
    }
    // Plasma lightsaber(s)!
    if (isDual) {
      drawSaberPx(pb, cx + 4, 15, cx + 13, 5 + pose * 6, '#5cf57a');
      drawSaberPx(pb, cx - 4, 15, cx - 12, 7 + pose * 5, '#45f0ff');
    } else if (isRobe) {
      pb.disc(cx + 8, 13 - pose, 2.4, parseCol(saberCol), WHITE);
      drawSaberPx(pb, cx + 4, 16, cx + 6, 8, saberCol);
    } else if (isSage) {
      drawSaberPx(pb, cx + 5, 16, cx + 13, 7 + pose * 4, saberCol);
      pb.disc(cx - 6, 10 - pose, 2.2, parseCol('#45f0ff'), WHITE);
    } else {
      drawSaberPx(pb, cx + 4, 15, cx + 14, 5 + pose * 7, saberCol);
    }
    pb.outline([12, 16, 26, 255]);
    return { pb, anchorY: 26 };
  }

  /* ---- 15. Saurian Dominion (Skinks, Saurus, Raptor Riders, Pterosaurs & Apex Carnosaur!) ---- */
  function paintLizard(def, fCol, pose) {
    const v = def.visual || {};
    const JADE = ramp(fCol.primary);
    const GOLD_T = ramp(fCol.secondary);
    const CREST = ramp('#cf3a2b');
    const GL = parseCol(v.glow || fCol.glow);
    const st = pose ? 1 : 0;

    if (v.body === 'carnosaur') {
      // COLOSSAL T-REX APEX CARNOSAUR (58×48!)
      const pb = new PixelBuf(58, 48);
      const BODY = ramp('#1d6b4c');
      const BELLY = ramp('#c9b06b');
      // Heavy sweeping tail extending left
      pb.poly([[3, 22 + pose * 2], [20, 22], [22, 30], [10, 28]], BODY.mid, CREST.mid, BODY.dk);
      // Striped crimson dorsal ridge!
      pb.rect(14, 21, 3, 2, CREST.hi);
      pb.rect(20, 17, 4, 3, CREST.hi);
      pb.rect(26, 14, 4, 3, CREST.hi);
      // Powerful muscular legs
      pb.poly([[18, 28], [26, 28], [25, 43], [19, 43]], BODY.lo, BODY.mid, BODY.dk);
      pb.poly([[27, 29], [36, 29], [34 + st * 2, 44], [28 + st * 2, 44]], BODY.mid, BODY.hi, BODY.dk);
      pb.rect(27 + st * 2, 42, 9, 3, GOLD_T.lo);
      pb.rect(18, 41, 8, 3, GOLD_T.lo);
      // Thick barrel torso + pale underbelly
      pb.ellipse(29, 25, 13, 9.5, BODY.mid, BODY.hi, BODY.dk);
      pb.ellipse(31, 29, 9, 4.5, BELLY.mid, BELLY.hi);
      // Golden temple harness!
      pb.rect(24, 18, 4, 12, GOLD_T.mid);
      // Tiny clawed T-Rex forearms
      pb.line(38, 27, 43, 30, BODY.hi, 2);
      // HUGE roaring T-Rex skull, glowing inner throat & curved toothy jaws!
      pb.poly([[35, 11], [54, 10], [56, 14], [54, 18], [38, 20]], BODY.mid, CREST.hi, BODY.dk);
      pb.poly([[38, 21], [52, 21 + pose * 3], [50, 26 + pose * 3], [38, 25]], BODY.lo, BODY.mid);
      pb.rect(40, 18, 12, 3 + pose * 2, parseCol('#8c1a24'));
      // Golden Mayan crown crest on brow!
      pb.poly([[36, 11], [39, 5], [42, 10]], GOLD_T.hi, WHITE);
      // Bright white razor teeth!
      for (let tx = 41; tx <= 51; tx += 3) {
        pb.px(tx, 18, WHITE);
        pb.px(tx + 1, 20 + pose * 2, WHITE);
      }
      pb.rect(41, 13, 3, 2, parseCol('#ffe347')); // fierce yellow predator eye!
      pb.px(42, 13, EYE_DARK);
      pb.outline([12, 20, 14, 255]);
      return { pb, anchorY: 45 };
    }

    if (v.body === 'raptor_rider') {
      const pb = new PixelBuf(40, 32);
      const R = ramp('#b83428');
      // Raptor tail & legs
      pb.poly([[3, 18], [15, 18], [16, 23], [8, 22]], R.mid, R.hi, R.dk);
      pb.rect(14 - st, 22, 3, 7, R.lo);
      pb.rect(22 + st, 22, 3, 7, R.mid);
      // Feathered raptor body & snapping jaws
      pb.ellipse(21, 19, 8.5, 5.2, R.mid, R.hi, R.dk);
      pb.poly([[27, 13], [36, 12], [36, 18], [28, 18]], R.mid, GOLD_T.hi);
      pb.px(31, 14, parseCol('#ffe347'));
      pb.px(35, 17, WHITE);
      // Crested Saurus rider with gold spear!
      pb.shadedBox(18, 9, 6, 8, JADE);
      pb.disc(21, 7, 2.8, JADE.mid, CREST.hi);
      pb.line(18, 14, 34, 8 + pose * 3, GOLD_T.hi, 2);
      pb.px(35, 8 + pose * 3, WHITE);
      pb.outline([14, 18, 14, 255]);
      return { pb, anchorY: 29 };
    }

    if (v.body === 'pterosaur') {
      const pb = new PixelBuf(40, 30);
      const cx = 20;
      const PW = ramp('#28728c');
      // Wide sweeping leathery pterosaur wings
      pb.poly([[cx, 14], [cx - 18, 7 + pose * 8], [cx - 14, 16 + pose * 4], [cx, 17]], PW.mid, PW.hi, PW.dk);
      pb.poly([[cx, 14], [cx + 18, 7 + pose * 8], [cx + 14, 16 + pose * 4], [cx, 17]], PW.mid, GOLD_T.hi, PW.dk);
      // Long beak & head crest!
      pb.poly([[cx + 2, 14], [cx + 15, 17], [cx + 2, 19]], GOLD_T.mid, GOLD_T.hi);
      pb.poly([[cx, 14], [cx - 7, 10], [cx + 1, 12]], CREST.mid, CREST.hi);
      // Skink rider tossing venom dart
      pb.disc(cx, 11, 2.6, JADE.mid, JADE.hi);
      pb.px(cx + 1, 8, CREST.hi);
      pb.px(cx + 6, 10, GL);
      pb.outline([14, 20, 22, 255]);
      return { pb, anchorY: 26 };
    }

    // Skink / Saurus Warrior / Sun-Scale Priest (30×28)
    const pb = new PixelBuf(30, 28);
    const cx = 14;
    const isSkink = v.body === 'skink';
    const isMage = v.body === 'saurus_mage';
    pb.line(cx - 3, 20, cx - 10, 23, JADE.lo, 2); // lizard tail!
    pb.rect(cx - 4 - st, 20, 3, 5, JADE.dk);
    pb.rect(cx + 1 + st, 20, 3, 5, JADE.lo);
    // Muscular scaly torso + golden collar
    pb.shadedBox(cx - (isSkink ? 4 : 5), 12, isSkink ? 8 : 10, 9, isMage ? GOLD_T : JADE);
    pb.rect(cx - 4, 12, 8, 2, GOLD_T.hi);
    // Snouted reptilian head & scarlet crest!
    pb.ellipse(cx + 1, 8.8, isSkink ? 3.2 : 4.0, 3.0, JADE.mid, JADE.hi);
    pb.poly([[cx - 2, 6], [cx + 1, 2], [cx + 3, 6]], CREST.mid, CREST.hi);
    pb.px(cx + 3, 8, parseCol('#ffe347'));
    if (isSkink) {
      // Blowgun dart pipe!
      pb.line(cx + 3, 12, cx + 13, 11, WOOD.hi);
      pb.px(cx + 14, 11, GL);
    } else if (isMage) {
      // Golden sun-feather crest + solar staff
      pb.line(cx - 4, 4, cx + 4, 4, GOLD_T.hi);
      pb.line(cx + 5, 22, cx + 6, 6, GOLD_T.hi);
      pb.disc(cx + 6, 5, 2.5, GL, WHITE);
    } else {
      // Saurus golden temple shield + obsidian club!
      drawWeaponPx(pb, 'axe', cx + 4, 15, pose, JADE, OBSIDIAN, GL);
      drawShieldPx(pb, 'round', cx + 5, 17, GOLD_T, CREST);
    }
    pb.outline([14, 20, 14, 255]);
    return { pb, anchorY: 26 };
  }

  /* ---- 16. Order of the Grail (Arthurian Knights, Pegasus Riders & Sun-Grail Lord!) ---- */
  function paintGrail(def, fCol, pose) {
    const v = def.visual || {};
    const B = ramp(fCol.primary);    // royal cobalt blue
    const G = ramp(fCol.secondary);  // sun gold
    const W = ramp('#f4f2eb');       // shining white-silver
    const S = ramp(fCol.steel);      // polished steel
    const SK = ramp(fCol.skin);
    const st = pose ? 2 : 0;

    if (v.body === 'grail_lord') {
      // Ornate Sun-Grail High King astride a gleaming golden-barded royal charger! (52×48)
      const pb = new PixelBuf(52, 48);
      // Sunburst golden halo rays behind the crowned High King!
      for (let r = -3; r <= 3; r++) {
        const a = -Math.PI * 0.5 + r * 0.36;
        pb.line(25, 10, 25 + Math.cos(a) * 12, 10 + Math.sin(a) * 9, r % 2 === 0 ? WHITE : parseCol('#ffe48a'));
      }
      // Grand swallowtail royal cobalt-and-gold back war-banner with glowing chalice crest!
      pb.line(18, 22, 12, 1, G.hi, 2);
      pb.poly([[12, 1], [1, 3 + pose], [6, 9], [1, 16 + pose], [12, 14]], B.mid, B.hi, B.dk);
      pb.line(12, 2, 2, 3 + pose, G.hi); pb.line(12, 13, 2, 15 + pose, G.hi);
      pb.rect(7, 5, 4, 5, G.hi); pb.px(8, 6, WHITE); pb.px(9, 10, G.hi);
      pb.px(12, 1, WHITE); // golden banner finial!
      // Heavy white warhorse legs & gleaming golden hooves
      pb.line(14, 30, 10 - st, 44, W.lo, 3);
      pb.line(21, 31, 19 + st, 44, W.mid, 3);
      pb.line(31, 31, 29 - st, 44, W.mid, 3);
      pb.line(36, 30, 41 + st, 44, W.hi, 3);
      pb.rect(9 - st, 42, 3, 2, G.hi); pb.rect(18 + st, 42, 3, 2, G.hi);
      pb.rect(28 - st, 42, 3, 2, G.hi); pb.rect(40 + st, 42, 3, 2, G.hi);
      // Ornate gold-and-cobalt scalloped barding & sunlit white flowing tail
      pb.poly([[13, 27], [3, 34 - pose], [7, 39]], W.lo, WHITE);
      pb.ellipse(26, 28, 13.5, 6.8, W.mid, WHITE, W.lo);
      pb.rect(15, 24, 22, 9, B.mid);
      pb.line(15, 24, 36, 24, G.hi);
      pb.rect(15, 31, 22, 2, G.hi);
      pb.px(17, 33, G.hi); pb.px(21, 33, G.hi); pb.px(25, 33, G.hi); pb.px(29, 33, G.hi); pb.px(33, 33, G.hi);
      pb.rect(23, 25, 6, 5, G.hi); pb.rect(24, 26, 4, 3, WHITE); // gleaming Grail emblem!
      // Warhorse armored head, golden winged chamfron & radiant brow crest
      pb.poly([[34, 26], [40, 15], [47, 19], [41, 28]], W.mid, WHITE, W.lo);
      pb.line(39, 15, 46, 19, G.hi, 2);
      pb.line(38, 15, 41, 10, G.hi); pb.px(42, 9, WHITE);
      pb.px(44, 18, WHITE);
      // Jeweled flowing royal cobalt cape with gold trim!
      pb.poly([[21, 13], [9 - pose, 24], [19, 25]], B.mid, B.hi, B.dk);
      pb.line(9 - pose, 24, 19, 25, G.hi);
      // Gilded Arthurian plate torso & embossed sapphire pauldrons
      pb.shadedBox(20, 12, 10, 11, S);
      pb.rect(23, 12, 4, 11, G.hi);
      pb.px(24, 16, WHITE); pb.px(25, 16, WHITE);
      pb.disc(20, 14, 3.6, G.mid, WHITE);
      pb.disc(30, 14, 3.6, G.mid, WHITE);
      pb.px(20, 14, B.hi); pb.px(30, 14, B.hi);
      // Crowned great-helm + golden crown points & radiant white plume
      pb.poly([[22, 6], [17, 3], [21, 2]], WHITE, G.hi);
      pb.ellipse(25, 8, 4.0, 4.0, S.mid, WHITE);
      pb.rect(23, 8, 5, 1, parseCol('#ffe48a'));
      pb.rect(21, 4, 8, 2, G.hi);
      pb.px(21, 2, G.hi); pb.px(25, 0, WHITE); pb.px(28, 2, G.hi);
      // Blazing Golden Excalibur Sun-Blade raised high with sparks!
      pb.line(31, 18, 47, 4 + pose * 8, parseCol('#ffbe33'), 4);
      pb.line(31, 18, 47, 4 + pose * 8, G.hi, 2);
      pb.line(32, 17, 47, 4 + pose * 8, WHITE, 1);
      pb.px(44, 2 + pose * 6, WHITE); pb.px(49, 6 + pose * 8, parseCol('#ffe48a'));
      pb.rect(28, 17, 6, 2, G.hi);
      pb.outline([18, 20, 34, 255]);
      return { pb, anchorY: 45 };
    }

    if (v.body === 'grail_pegasus') {
      // Soaring Winged White Pegasus Knight! (42×36)
      const pb = new PixelBuf(42, 36);
      drawAngelWingPx(pb, 20, 17, pose === 1, true, 1.25);
      // White Pegasus body & flying legs
      pb.line(12, 22, 7 - st, 29, W.lo, 2);
      pb.line(25, 22, 31 + st, 28, W.mid, 2);
      pb.ellipse(20, 20, 9.5, 4.8, W.mid, WHITE, W.lo);
      pb.poly([[26, 18], [31, 10], [36, 13], [31, 19]], W.mid, WHITE, W.lo);
      // Royal cobalt knight with shining lance & shield
      pb.poly([[16, 10], [10, 18], [16, 18]], B.mid, B.hi, B.dk);
      pb.shadedBox(16, 9, 6, 7, S);
      pb.rect(18, 10, 2, 6, G.hi);
      pb.ellipse(19, 6, 2.8, 2.8, S.mid, WHITE);
      pb.poly([[16, 3], [20, 0], [23, 3]], B.hi, G.hi);
      pb.line(16, 14, 39, 9 + pose * 2, G.hi, 2);
      pb.px(40, 8 + pose * 2, WHITE);
      drawShieldPx(pb, 'kite', 22, 14, B, G);
      pb.outline([18, 20, 34, 255]);
      return { pb, anchorY: 31 };
    }

    if (v.body === 'grail_knight') {
      // Heavy Shining Barded Warhorse Lancer! (40×34)
      const pb = new PixelBuf(40, 34);
      pb.line(11, 21, 7 - st, 30, W.dk, 2);
      pb.line(16, 21, 14 + st, 30, W.lo, 2);
      pb.line(24, 21, 22 - st, 30, W.mid, 2);
      pb.line(28, 21, 32 + st, 30, W.hi, 2);
      pb.ellipse(20, 19, 10, 5.2, W.mid, WHITE, W.lo);
      pb.rect(12, 17, 15, 5, B.mid);
      pb.rect(12, 21, 15, 1, G.hi);
      pb.poly([[25, 17], [30, 9], [35, 12], [30, 19]], W.mid, WHITE);
      pb.poly([[15, 10], [9, 18], [15, 18]], B.mid, B.hi, B.dk);
      pb.shadedBox(15, 9, 6, 7, S);
      pb.ellipse(18, 6, 2.8, 2.8, S.mid, WHITE);
      pb.poly([[15, 3], [19, 0], [23, 3]], G.hi, WHITE);
      // Long jousting lance with cobalt-gold pennant!
      pb.line(14, 13, 37, 9 + pose * 2, G.mid, 2);
      pb.poly([[28, 11], [23, 14], [28, 15]], B.hi, G.hi);
      pb.px(38, 8 + pose * 2, WHITE);
      drawShieldPx(pb, 'kite', 20, 14, B, G);
      pb.outline([18, 20, 34, 255]);
      return { pb, anchorY: 31 };
    }

    // Halberdier / Longbowman / Grail Paladin (32×28)
    const pb = new PixelBuf(32, 28);
    const cx = 15;
    const isArch = v.body === 'grail_archer';
    const isPal = v.body === 'grail_paladin';
    const st1 = pose ? 1 : 0;
    if (isPal) pb.poly([[cx - 2, 12], [cx - 9 - pose, 23], [cx - 2, 22]], B.mid, B.hi, B.dk);
    pb.rect(cx - 4 - st1, 20, 3, 5, S.dk);
    pb.rect(cx + 1 + st1, 20, 3, 5, S.lo);
    pb.shadedBox(cx - 5, 12, 10, 8, isArch ? B : S);
    pb.rect(cx - 2, 12, 4, 8, isPal ? G.hi : B.mid);
    if (isPal) {
      pb.disc(cx - 5, 13, 2.4, G.mid, WHITE);
      pb.disc(cx + 5, 13, 2.4, G.mid, WHITE);
    }
    pb.disc(cx, 8.8, 3.0, isArch ? SK.mid : S.mid, WHITE);
    if (isArch) {
      pb.poly([[cx - 4, 8], [cx, 4], [cx + 4, 8]], B.mid, B.hi);
      drawWeaponPx(pb, 'longbow', cx + 4, 14, pose, B, G, '#ffe48a');
    } else if (isPal) {
      pb.rect(cx - 3, 5, 6, 2, G.hi);
      pb.px(cx, 3, WHITE);
      drawWeaponPx(pb, 'flame_sword', cx + 4, 15, pose, B, G, '#ffe48a');
      drawShieldPx(pb, 'kite', cx + 5, 17, B, G);
    } else {
      pb.poly([[cx - 4, 7], [cx, 3], [cx + 4, 7]], S.mid, WHITE);
      drawWeaponPx(pb, 'sun_halberd', cx + 4, 15, pose, B, G, '#dce4f0');
      drawShieldPx(pb, 'kite', cx + 5, 17, B, G);
    }
    pb.outline([18, 20, 34, 255]);
    return { pb, anchorY: 26 };
  }

  /* ---- 17. Crimson Covenant (Vampires, Blood Knights & Transforming Bat / Dread Horror Forms!) ---- */
  function paintVampire(def, fCol, pose) {
    const v = def.visual || {};
    const CR = ramp('#8f1428');     // blood crimson
    const DK = ramp('#261420');     // midnight obsidian
    const SK = ramp('#cfc5ce');     // pale vampire skin
    const SL = ramp('#c9c0d1');     // moonlight silver
    const GL = parseCol('#ff2b55');
    const st = pose ? 2 : 0;

    if (v.body === 'alt_vamp_bat') {
      // Swooping Shadow Bat Swarm Form (46×28 — symmetrical spread bat wings!)
      const pb = new PixelBuf(46, 28);
      const cx = 23, cy = 14 + (pose ? -2 : 1);
      drawBatWingPx(pb, cx - 3, cy, '#421226', '#ff2b55', pose === 1, 1.05, -1);
      drawBatWingPx(pb, cx + 3, cy, '#2e0b1c', '#d14cf5', pose === 1, 1.05, 1);
      pb.ellipse(cx, cy + 1, 4.5, 5.2, DK.mid, DK.hi, DK.dk);
      pb.px(cx - 2, cy - 1, GL); pb.px(cx + 2, cy - 1, GL);
      pb.px(cx - 1, cy + 2, WHITE); pb.px(cx + 1, cy + 2, WHITE);
      pb.px(cx - 2, cy - 4, DK.hi); pb.px(cx + 2, cy - 4, DK.hi);
      // Companion tiny swooping bat silhouettes for swarm feel!
      pb.line(cx - 19, cy - 9, cx - 16, cy - 7, DK.hi); pb.line(cx - 16, cy - 7, cx - 13, cy - 9, DK.hi);
      pb.line(cx + 12, cy + 8, cx + 15, cy + 6, DK.hi); pb.line(cx + 15, cy + 6, cx + 18, cy + 8, DK.hi);
      pb.outline([12, 4, 14, 255]);
      return { pb, anchorY: 24 };
    }

    if (v.body === 'alt_vamp_horror') {
      // COLOSSAL WINGED DREAD BAT-HORROR (74×56 — symmetrical spread wings, glowing scarlet eyes & hooked claws!)
      const pb = new PixelBuf(74, 56);
      const cx = 37;
      drawBatWingPx(pb, cx - 7, 23, '#631026', '#ff3b5c', pose === 1, 1.48, -1);
      drawBatWingPx(pb, cx + 7, 23, '#470a1c', '#ff3b5c', pose === 1, 1.48, 1);
      // Muscular obsidian-crimson gargoyle torso & digitigrade claws
      pb.poly([[cx - 11, 35], [cx - 4, 35], [cx - 9, 50], [cx - 13, 50]], DK.mid, CR.mid, DK.dk);
      pb.poly([[cx + 3, 35], [cx + 10, 35], [cx + 11, 50], [cx + 6, 50]], DK.mid, CR.hi, DK.dk);
      pb.ellipse(cx, 27, 11.5, 10.5, DK.mid, CR.mid, DK.dk);
      // Ribbed blood-lit chest & exposed pulsing crimson heart core!
      pb.line(cx - 6, 22, cx + 6, 22, CR.lo);
      pb.line(cx - 5, 31, cx + 5, 31, CR.lo);
      pb.disc(cx, 26, 3.8, GL, WHITE);
      // Massive hooked bat claws!
      pb.line(cx + 10, 24, cx + 22, 15 + pose * 8, DK.hi, 3);
      pb.px(cx + 23, 14 + pose * 8, GL); pb.px(cx + 24, 17 + pose * 7, WHITE);
      pb.line(cx - 10, 24, cx - 22, 19 - pose * 4, DK.mid, 3);
      pb.px(cx - 23, 18 - pose * 4, GL); pb.px(cx - 24, 21 - pose * 4, WHITE);
      // Fierce horned Bat-Lord skull, blazing scarlet-gold eyes & fanged roaring jaws!
      pb.ellipse(cx, 13, 7.2, 5.8, DK.mid, CR.hi, DK.dk);
      pb.poly([[cx - 5, 9], [cx - 10, 2], [cx - 2, 8]], DK.hi, CR.hi);
      pb.poly([[cx + 5, 9], [cx + 10, 2], [cx + 2, 8]], DK.hi, CR.hi);
      pb.rect(cx - 4, 11, 3, 2, GL); pb.px(cx - 3, 11, parseCol('#ffe37a'));
      pb.rect(cx + 1, 11, 3, 2, GL); pb.px(cx + 2, 11, parseCol('#ffe37a'));
      pb.rect(cx - 3, 15, 6, 2, parseCol('#470514'));
      pb.px(cx - 2, 15, WHITE); pb.px(cx + 2, 15, WHITE);
      pb.outline([14, 4, 12, 255]);
      return { pb, anchorY: 52 };
    }

    if (v.body === 'vamp_count') {
      // Regal Ornate High Vampire Count (46×46 — nocturnal sigil, horned gold coronet, scarlet/gold Dracula collar & runic claymore!)
      const pb = new PixelBuf(46, 46);
      const cx = 23;
      // Subtle luminous crimson blood-moon crescent halo behind shoulders so he pops on dark maps!
      pb.ellipse(cx, 15, 12, 11, parseCol('#b81d3e'));
      pb.ellipse(cx, 15, 9, 8, DK.dk);
      // Sleek flared crimson-lined cape with vivid scarlet & gold edging!
      pb.poly([[cx - 11, 15], [cx - 16 - pose, 24], [cx - 13, 42], [cx - 4, 39], [cx + 4, 39], [cx + 13, 42], [cx + 16 + pose, 24], [cx + 11, 15]], CR.mid, CR.hi, CR.dk);
      pb.line(cx - 16 - pose, 24, cx - 13, 42, GOLD.hi);
      pb.line(cx + 16 + pose, 24, cx + 13, 42, GOLD.hi);
      // Swirling crimson blood wisps near cloak hem
      pb.px(cx - 16, 35 - pose * 2, GL); pb.px(cx + 16, 33 + pose * 2, GL);
      pb.px(cx - 15, 29, parseCol('#ff9eb0'));
      // Iconic jagged Dracula bat-wing high collar trimmed in gold & scarlet!
      pb.poly([[cx - 4, 14], [cx - 14, 3], [cx - 9, 14]], CR.hi, GL, CR.dk);
      pb.line(cx - 14, 3, cx - 9, 14, GOLD.hi);
      pb.poly([[cx + 4, 14], [cx + 14, 3], [cx + 9, 14]], CR.hi, GL, CR.dk);
      pb.line(cx + 14, 3, cx + 9, 14, GOLD.hi);
      // Spiked gilded obsidian pauldrons with glowing ruby gems + crossed gold baldric!
      pb.disc(cx - 9, 16, 4.0, DK.mid, GOLD.hi);
      pb.disc(cx + 9, 16, 4.0, DK.mid, GOLD.hi);
      pb.px(cx - 9, 16, GL); pb.px(cx + 9, 16, GL);
      pb.poly([[cx - 8, 15], [cx + 8, 15], [cx + 5, 25], [cx - 5, 25]], DK.mid, DK.hi, DK.dk);
      pb.line(cx - 6, 15, cx + 5, 24, GOLD.mid);
      pb.line(cx + 6, 15, cx - 5, 24, GOLD.mid);
      pb.disc(cx, 19, 2.2, GL, WHITE); // pulsing ruby brooch!
      pb.rect(cx - 5, 24, 10, 2, GOLD.hi);
      pb.rect(cx - 5, 26, 10, 14, DK.dk);
      pb.rect(cx - 1, 26, 2, 14, CR.hi);
      pb.line(cx - 5, 39, cx + 5, 39, GOLD.mid);
      pb.px(cx - 4, 41, DK.lo); pb.px(cx + 3, 41, DK.lo);
      // Pale aristocratic head, dark widow's peak hair, antique-gold horned coronet & fiery ruby eyes!
      pb.ellipse(cx, 10.5, 4.0, 4.3, SK.mid, WHITE, SK.lo);
      pb.poly([[cx - 4, 10], [cx - 3, 4], [cx, 7], [cx + 3, 4], [cx + 4, 10]], DK.dk, DK.hi);
      pb.rect(cx - 4, 5, 8, 2, GOLD.hi);
      pb.px(cx - 4, 2, GOLD.hi); pb.px(cx, 2, GL); pb.px(cx + 4, 2, GOLD.hi); pb.px(cx, 3, WHITE);
      pb.px(cx - 2, 10, GL); pb.px(cx + 2, 10, GL);
      pb.px(cx - 1, 13, WHITE); pb.px(cx + 1, 13, WHITE);
      // Wicked crimson-runed claymore with winged gold crossguard & spark motes!
      pb.line(cx + 8, 22, cx + 21, 4 + pose * 11, GL, 4);
      pb.line(cx + 8, 22, cx + 21, 4 + pose * 11, parseCol('#ff8aa3'), 2);
      pb.line(cx + 9, 21, cx + 21, 4 + pose * 11, WHITE, 1);
      pb.px(cx + 22, 3 + pose * 11, WHITE);
      pb.rect(cx + 5, 21, 7, 2, GOLD.hi);
      pb.outline([18, 6, 14, 255]);
      return { pb, anchorY: 43 };
    }

    if (v.body === 'vamp_knight') {
      // Blood Knight on Armored Nightmare Steed! (40×34)
      const pb = new PixelBuf(40, 34);
      pb.line(11, 21, 7 - st, 30, DK.dk, 2);
      pb.line(16, 21, 14 + st, 30, DK.lo, 2);
      pb.line(24, 21, 22 - st, 30, DK.mid, 2);
      pb.line(28, 21, 32 + st, 30, DK.hi, 2);
      pb.ellipse(20, 19, 10, 5.2, DK.mid, CR.lo, DK.dk);
      pb.rect(12, 17, 15, 5, CR.mid);
      pb.rect(12, 21, 15, 1, SL.hi);
      pb.poly([[25, 17], [30, 9], [35, 12], [30, 19]], DK.mid, DK.hi);
      pb.px(32, 12, GL); // glowing nightmare eye!
      pb.poly([[15, 10], [8, 18], [15, 18]], CR.mid, CR.hi, CR.dk);
      pb.shadedBox(15, 9, 6, 7, CR);
      pb.ellipse(18, 6, 2.8, 2.8, DK.mid, CR.hi);
      pb.px(20, 6, GL);
      pb.line(14, 13, 37, 9 + pose * 2, CR.hi, 2);
      pb.px(38, 8 + pose * 2, WHITE);
      drawShieldPx(pb, 'kite', 20, 14, DK, CR);
      pb.outline([14, 4, 12, 255]);
      return { pb, anchorY: 31 };
    }

    // Thrall / Dusk Arbalest / Vampire Duelist / Nocturne Countess (30×28)
    const pb = new PixelBuf(30, 28);
    const cx = 14;
    const isXbow = v.body === 'vamp_crossbow';
    const isNoble = v.body === 'vamp_noble';
    const isMat = v.body === 'vamp_matron';
    const st1 = pose ? 1 : 0;

    if (isNoble || isMat) pb.poly([[cx - 2, 12], [cx - 9 - pose, 23], [cx - 1, 22]], CR.mid, CR.hi, CR.dk);
    if (isMat) {
      pb.poly([[cx - 5, 12], [cx + 5, 12], [cx + 7, 25], [cx - 7, 25]], CR.mid, CR.hi, DK.dk);
      pb.rect(cx - 2, 12, 4, 13, DK.mid);
    } else {
      pb.rect(cx - 4 - st1, 20, 3, 5, DK.dk);
      pb.rect(cx + 1 + st1, 20, 3, 5, DK.lo);
      pb.shadedBox(cx - 4, 12, 8, 8, isNoble ? CR : DK);
      pb.rect(cx - 4, 17, 8, 1, SL.hi);
    }
    pb.disc(cx, 8.8, 3.0, SK.mid, WHITE);
    pb.px(cx + 2, 8, GL);
    if (isXbow) {
      pb.poly([[cx - 4, 9], [cx, 4], [cx + 4, 9]], DK.mid, DK.hi);
      pb.rect(cx + 2, 14, 11, 2, DARK_WOOD.mid);
      pb.line(cx + 10, 11, cx + 10, 18, SL.hi);
      pb.px(cx + 13, 14, GL);
    } else if (isMat) {
      pb.rect(cx - 3, 5, 6, 2, SL.hi);
      pb.line(cx + 5, 22, cx + 6, 7, DK.mid);
      pb.disc(cx + 6, 6, 2.5, GL, WHITE);
    } else if (isNoble) {
      pb.poly([[cx - 4, 8], [cx, 4], [cx + 4, 8]], DK.mid, DK.hi);
      drawSaberPx(pb, cx + 4, 15, cx + 13, 8 + pose * 5, '#ff3b5c');
    } else {
      drawWeaponPx(pb, 'gladius', cx + 4, 15, pose, DK, CR, '#ff3b5c');
    }
    pb.outline([14, 4, 12, 255]);
    return { pb, anchorY: 26 };
  }

  /* ---- Dedicated Historical / Modern Infantry Sprites (Bearskin Guard, MG Crew, AT Faust) ---- */
  function paintEraInfantry(def, fCol, pose) {
    const v = def.visual || {};
    const P = ramp(fCol.primary);
    const G = ramp(fCol.secondary);
    const S = ramp(fCol.steel);
    const SK = ramp(fCol.skin);
    const GL = parseCol(v.glow || fCol.glow);
    const st = pose ? 1 : 0;

    if (v.body === 'nap_bearskin') {
      const pb = new PixelBuf(34, 34);
      const cx = 14;
      // White gaiter boots + blue/white Old Guard coat with crisp X crossbelt
      pb.rect(cx - 4 - st, 25, 3, 6, WHITE);
      pb.rect(cx + 1 + st, 25, 3, 6, WHITE);
      pb.rect(cx - 4 - st, 29, 3, 2, EYE_DARK);
      pb.rect(cx + 1 + st, 29, 3, 2, EYE_DARK);
      pb.shadedBox(cx - 5, 16, 10, 10, P);
      pb.line(cx - 4, 16, cx + 4, 24, WHITE, 1);
      pb.line(cx + 4, 16, cx - 4, 24, WHITE, 1);
      pb.rect(cx - 5, 22, 10, 2, G.hi);
      // Face + tall iconic bearskin cap with red/gold plume!
      pb.disc(cx, 13, 2.8, SK.mid, SK.hi);
      pb.rect(cx - 4, 4, 8, 8, parseCol('#1b1a1f'));
      pb.rect(cx - 3, 5, 6, 3, parseCol('#2d2b33'));
      pb.rect(cx - 3, 10, 6, 2, G.hi); // brass front plate
      pb.line(cx - 4, 9, cx - 4, 3, parseCol('#d92e36'), 2); // scarlet plume!
      // Musket + gleaming bayonet pointed forward
      pb.line(cx + 1, 20, cx + 16, 8 + pose * 4, WOOD.mid, 2);
      pb.line(cx + 10, 13, cx + 20, 5 + pose * 4, STEEL.hi, 1);
      if (pose === 2) pb.px(cx + 20, 5 + pose * 4, WHITE);
      pb.outline([16, 14, 18, 255]);
      return { pb, anchorY: 31 };
    }

    // Field-grey tactical soldier (MG crew or AT Faust anti-armor — NO dwarf beard!)
    const pb = new PixelBuf(36, 28);
    const cx = 13;
    const isMg = v.body === 'ax_mg';
    pb.rect(cx - 4 - st, 20, 3, 6, P.dk);
    pb.rect(cx + 1 + st, 20, 3, 6, P.lo);
    pb.rect(cx - 4 - st, 24, 3, 2, EYE_DARK);
    pb.rect(cx + 1 + st, 24, 3, 2, EYE_DARK);
    pb.shadedBox(cx - 5, 12, 10, 9, P);
    pb.rect(cx - 5, 18, 10, 2, EYE_DARK); // field belt
    pb.px(cx, 18, G.hi); // brass buckle
    pb.px(cx - 4, 14, parseCol('#a82828')); // subtle crimson collar pip
    // Rounded steel helmet + face
    pb.disc(cx, 9.2, 2.8, SK.mid, SK.hi);
    pb.ellipse(cx, 7.2, 4.4, 2.6, S.mid, S.hi, S.dk);
    pb.rect(cx - 5, 8, 10, 2, S.dk);

    if (isMg) {
      // Heavy tripod-mounted MG barrel extending forward
      pb.line(cx + 2, 15, cx + 19, 15 - (pose === 2 ? 1 : 0), EYE_DARK, 3);
      pb.line(cx + 12, 15, cx + 21, 15 - (pose === 2 ? 1 : 0), S.hi, 2);
      pb.line(cx + 11, 16, cx + 9, 25, S.dk, 1);
      pb.line(cx + 11, 16, cx + 14, 25, S.dk, 1);
      pb.rect(cx + 3, 16, 4, 3, G.mid); // brass ammo belt
      if (pose) { pb.disc(cx + 22, 15, 2.0, GL, WHITE); }
    } else {
      // Shoulder-fired AT Faust anti-tank launcher tube + bulbous shaped-charge warhead!
      pb.line(cx - 6, 12, cx + 12, 10 - (pose === 2 ? 1 : 0), parseCol('#5c5238'), 3);
      pb.ellipse(cx + 14, 10 - (pose === 2 ? 1 : 0), 3.2, 2.2, parseCol('#384038'), S.hi, EYE_DARK);
      if (pose) { pb.disc(cx - 8, 13, 2.2, GL, WHITE); } // backblast flash!
    }
    pb.outline([14, 14, 16, 255]);
    return { pb, anchorY: 26 };
  }

  /* ---- Bespoke Procedural Pixel Sprites for Lycan, Clockwork, Simians & Saiyans ---- */
  function paintNewRealms(def, fCol, pose) {
    const v = def.visual || {};
    const b = v.body;
    const st = pose ? 1 : 0;
    const P = ramp(fCol.primary || '#555555');
    const S = ramp(fCol.steel || '#888888');
    const G = ramp(fCol.secondary || '#e0aa3e');
    const SK = ramp(fCol.skin || '#d4a682');
    const GL = parseCol(v.glow || fCol.glow || '#ffe388');

    if (b === 'lyc_wolf') {
      const pb = new PixelBuf(32, 22);
      const fur = ramp('#6c6b70');
      const furDk = ramp('#3b3a40');
      pb.line(4, 11, 9, 13, furDk.dk, 3); // bushy tail
      pb.rect(8 - st, 14, 3, 6, furDk.lo);
      pb.rect(19 + st, 14, 3, 6, fur.lo);
      pb.ellipse(15, 12, 7.5, 4.2, fur.mid, fur.hi, furDk.dk);
      pb.ellipse(23, 9 - pose, 4.4, 3.2, fur.mid, fur.hi, furDk.dk);
      pb.rect(25, 9 - pose, 4, 2, furDk.mid); // snout
      pb.px(22, 6 - pose, furDk.dk); pb.px(24, 6 - pose, furDk.dk); // ears
      pb.px(24, 8 - pose, GL); // glowing scarlet eye
      if (pose) pb.px(28, 10 - pose, WHITE); // fangs
      pb.outline([14, 12, 16, 255]);
      return { pb, anchorY: 20 };
    }
    if (b === 'lyc_werewolf') {
      const pb = new PixelBuf(32, 34);
      const fur = ramp('#59565c');
      pb.rect(10 - st, 22, 4, 9, fur.dk);
      pb.rect(17 + st, 22, 4, 9, fur.lo);
      pb.ellipse(15, 15, 6.8, 7.6, fur.mid, fur.hi, fur.dk);
      pb.ellipse(18, 7, 4.8, 4.2, fur.mid, fur.hi, fur.dk);
      pb.rect(21, 6, 5, 3, fur.lo); // muzzle
      pb.px(16, 3, fur.dk); pb.px(19, 3, fur.dk); // pointed ears
      pb.px(20, 6, GL); // scarlet eyes
      pb.line(20, 15, 28, 19 - pose * 4, fur.hi, 3); // slashing clawed arm
      pb.px(29, 19 - pose * 4, WHITE); pb.px(29, 17 - pose * 4, WHITE);
      pb.outline([14, 12, 16, 255]);
      return { pb, anchorY: 31 };
    }
    if (b === 'clk_automaton') {
      const pb = new PixelBuf(32, 32);
      const brass = ramp('#b58238');
      const cop = ramp('#8a5228');
      pb.rect(10 - st, 21, 4, 8, cop.dk);
      pb.rect(16 + st, 21, 4, 8, brass.lo);
      pb.shadedBox(9, 11, 12, 11, brass);
      pb.rect(11, 14, 8, 5, S.dk);
      pb.rect(12, 15, 6, 3, GL); // glowing steam core
      pb.rect(10, 4, 2, 7, S.dk); // twin brass smokestack
      pb.disc(15, 7, 4.2, brass.mid, brass.hi);
      pb.rect(13, 6, 5, 2, GL); // glowing visor slit
      if (def.role === 'pike') {
        pb.line(18, 18, 29, 4 + pose * 4, brass.dk, 2);
        pb.line(26, 7 + pose * 4, 30, 11 + pose * 4, S.hi, 2);
      } else {
        pb.line(17, 16, 30, 15 - pose, EYE_DARK, 3);
        pb.line(24, 15 - pose, 30, 15 - pose, S.hi, 2);
        if (pose) pb.disc(30, 15 - pose, 2, GL, WHITE);
      }
      pb.outline([18, 14, 10, 255]);
      return { pb, anchorY: 29 };
    }
    if (b === 'sim_monkey' || b === 'sim_chimp' || b === 'sim_gorilla' || v.armorStyle === 'gorilla_kong') {
      const isKong = v.armorStyle === 'gorilla_kong';
      const isG = b === 'sim_gorilla' || isKong;
      const isC = b === 'sim_chimp';
      const W = isKong ? 52 : isG ? 44 : 30;
      const H = isKong ? 50 : isG ? 40 : 28;
      const pb = new PixelBuf(W, H);
      const fur = ramp(isKong ? '#2b2d36' : isG ? '#3a3a40' : isC ? '#4a382c' : '#7d5a3b');
      const saddle = ramp(isKong ? '#b8c4d4' : '#a8afb8');
      const cx = Math.floor(W * 0.48);
      const cy = Math.floor(H * (isKong ? 0.54 : 0.56));
      if (!isG && !isC) pb.line(cx - 10, cy + 4, cx - 5, cy + 1, fur.dk, 2); // curled monkey tail!
      pb.rect(cx - (isKong ? 11 : isG ? 9 : 4) - st, cy + (isKong ? 10 : isG ? 7 : 3), isKong ? 8 : isG ? 6 : 3, isKong ? 12 : isG ? 10 : 7, fur.dk);
      pb.rect(cx + (isKong ? 3 : isG ? 3 : 2) + st, cy + (isKong ? 10 : isG ? 7 : 3), isKong ? 8 : isG ? 6 : 3, isKong ? 12 : isG ? 10 : 7, fur.lo);
      pb.ellipse(cx, cy, isKong ? 14 : isG ? 11 : isC ? 6.5 : 5, isKong ? 12 : isG ? 9.5 : isC ? 6 : 4.8, fur.mid, isG ? saddle.hi : fur.hi, fur.dk);
      if (isKong) {
        // War-painted jungle vine sash & golden tusk-crown collar!
        pb.line(cx - 10, cy - 4, cx + 10, cy + 7, parseCol('#4e7d32'), 3);
        pb.line(cx - 6, cy - 9, cx + 8, cy - 6, G.hi, 2);
      }
      pb.disc(cx + (isKong ? 5 : isG ? 6 : 2), cy - (isKong ? 14 : isG ? 10 : 6), isKong ? 7.8 : isG ? 6.2 : isC ? 4 : 3.2, fur.mid, fur.hi);
      pb.disc(cx + (isKong ? 8 : isG ? 8 : 3), cy - (isKong ? 13 : isG ? 9 : 5.5), isKong ? 4.0 : isG ? 3.2 : 2, SK.mid, SK.hi);
      pb.px(cx + (isKong ? 9 : isG ? 9 : 4), cy - (isKong ? 14 : isG ? 10 : 6), isKong ? GL : EYE_DARK);
      if (isKong) {
        pb.px(cx + 10, cy - 14, GL);
        pb.rect(cx + 6, cy - 10, 5, 2, parseCol('#240a0e'));
        pb.px(cx + 7, cy - 10, WHITE); pb.px(cx + 10, cy - 10, WHITE);
      }
      if (isG) {
        pb.line(cx + (isKong ? 10 : 8), cy - 2, cx + (isKong ? 20 : 16), cy + (isKong ? 14 : 10) - pose * (isKong ? 10 : 8), fur.lo, isKong ? 6 : 5); // giant gorilla fist!
      } else if (def.role === 'pike') {
        pb.line(cx + 2, cy, cx + 14, cy - 10 + pose * 4, parseCol('#9eb54e'), 2);
      } else if (def.role === 'ranged') {
        pb.line(cx + 3, cy - 2, cx + 11, cy - 6 + pose * 2, parseCol('#c4a46c'), 2);
      } else {
        pb.line(cx + 3, cy, cx + 12, cy + 2 - pose * 4, S.hi, 2);
      }
      pb.outline([16, 14, 12, 255]);
      return { pb, anchorY: H - 2 };
    }
    // Colossal Dread Fenrir Alpha Wolf & Bloodmoon Werewolf Alts!
    if (b === 'lyc_alpha_alt' || b === 'lyc_werewolf_alt') {
      const isAlpha = b === 'lyc_alpha_alt';
      const W = isAlpha ? 48 : 38;
      const H = isAlpha ? 44 : 38;
      const pb = new PixelBuf(W, H);
      const fur = ramp(isAlpha ? '#33313b' : '#4a4550');
      const mane = ramp(isAlpha ? '#6e1d2c' : '#5e3c45');
      const cx = Math.floor(W * 0.46);
      // Glowing crimson moonlight aura spikes on Alpha
      if (isAlpha) {
        pb.line(6, H - 14, 2, 14, GL, 2);
        pb.line(W - 8, H - 14, W - 3, 12, GL, 2);
        pb.line(cx - 8, 8, cx - 14, 1, GL, 1);
        pb.line(cx + 6, 8, cx + 12, 1, GL, 1);
      }
      pb.rect(cx - (isAlpha ? 10 : 6) - st, H - 14, isAlpha ? 7 : 5, 11, fur.dk);
      pb.rect(cx + (isAlpha ? 3 : 2) + st, H - 14, isAlpha ? 7 : 5, 11, fur.lo);
      pb.line(cx - 8, H - 16, cx - (isAlpha ? 19 : 14), H - 11, mane.dk, isAlpha ? 5 : 3); // ragged wolf tail
      pb.ellipse(cx, H - 22, isAlpha ? 12 : 9, isAlpha ? 11 : 9, fur.mid, mane.hi, fur.dk);
      // Broad bristling shoulder mane
      pb.ellipse(cx + 2, H - 28, isAlpha ? 11 : 8, isAlpha ? 7 : 5.5, mane.mid, mane.hi, mane.dk);
      // Snarling lupine head + long muzzle + fangs + blazing scarlet eyes
      pb.ellipse(cx + (isAlpha ? 7 : 5), H - 33, isAlpha ? 8 : 6, isAlpha ? 6 : 4.5, fur.mid, fur.hi, fur.dk);
      pb.rect(cx + (isAlpha ? 12 : 9), H - 34, isAlpha ? 8 : 6, isAlpha ? 4 : 3, fur.lo);
      pb.px(cx + (isAlpha ? 14 : 10), H - 31, WHITE);
      pb.px(cx + (isAlpha ? 18 : 13), H - 31, WHITE);
      pb.line(cx + 3, H - 38, cx + 1, H - 43, fur.dk, 2); // pointed ears
      pb.line(cx + 9, H - 38, cx + 8, H - 42, fur.dk, 2);
      pb.rect(cx + (isAlpha ? 9 : 7), H - 35, 3, 2, GL); // glowing scarlet eyes
      // Slashing clawed forelimbs
      pb.line(cx + 7, H - 22, cx + (isAlpha ? 20 : 15), H - 16 - pose * 5, fur.hi, isAlpha ? 5 : 3);
      pb.px(cx + (isAlpha ? 21 : 16), H - 17 - pose * 5, WHITE);
      pb.px(cx + (isAlpha ? 21 : 16), H - 15 - pose * 5, WHITE);
      pb.outline([14, 10, 14, 255]);
      return { pb, anchorY: H - 3 };
    }
    // Colossal Brown-Furred Great Ape (Oozaru) in Royal-Blue Saiyan Battle Armor!
    if (b === 'sai_great_ape') {
      const W = 52, H = 50;
      const pb = new PixelBuf(W, H);
      const fur = ramp('#5e3b24');
      const furDk = ramp('#362013');
      const armW = ramp('#e6eaf2');
      const armB = ramp('#1c3a85');
      // Orange-gold moon-aura spikes around shoulders
      pb.line(8, 34, 3, 18, GL, 2);
      pb.line(43, 34, 48, 18, GL, 2);
      pb.line(16, 12, 11, 2, GL, 1);
      pb.line(35, 12, 40, 2, GL, 1);
      // Giant muscular tail & heavy legs
      pb.line(12, 34, 3, 28, furDk.dk, 4);
      pb.rect(14 - st, 35, 8, 12, furDk.lo);
      pb.rect(28 + st, 35, 8, 12, fur.lo);
      // Towering furry torso + tattered blue/white battle armor breastplate
      pb.ellipse(25, 25, 13.5, 12.5, fur.mid, fur.hi, furDk.dk);
      pb.shadedBox(16, 17, 18, 14, armB);
      pb.rect(16, 19, 18, 6, armW.hi);
      pb.rect(15, 14, 6, 4, G.hi); pb.rect(30, 14, 6, 4, G.hi);
      // Great Ape brow, ferocious muzzle, gleaming fangs & glowing crimson eyes
      pb.ellipse(27, 11, 8.8, 7.2, fur.mid, fur.hi, furDk.dk);
      pb.ellipse(31, 13, 6.2, 4.2, fur.lo, fur.hi, furDk.dk);
      pb.px(25, 9, parseCol('#ff2b3b')); pb.px(26, 9, parseCol('#ff942e'));
      pb.px(31, 9, parseCol('#ff2b3b')); pb.px(32, 9, parseCol('#ff942e'));
      pb.rect(27, 15, 8, 2, parseCol('#240a0e'));
      pb.px(28, 15, WHITE); pb.px(33, 15, WHITE); // roaring fangs
      // Colossal smashing arm
      pb.line(35, 22, 45, 33 - pose * 9, fur.hi, 6);
      pb.disc(45, 33 - pose * 9, 4.2, fur.lo, fur.hi);
      pb.outline([16, 10, 8, 255]);
      return { pb, anchorY: H - 3 };
    }
    // Star-Ape / Saiyan Warrior, Super Saiyan & Golden Legend!
    const isSuper = b === 'sai_super' || b === 'sai_golden';
    const isGold = b === 'sai_golden';
    const pb = new PixelBuf(isGold ? 36 : 32, isGold ? 38 : 34);
    const ox = isGold ? 2 : 0, oy = isGold ? 3 : 0;
    const hair = parseCol(isSuper ? '#ffe64f' : '#1b1d26');
    const hairHi = parseCol(isSuper ? '#fff8ba' : '#3d4152');
    const aura = isSuper || def.role === 'legendary' || def.role === 'mage';
    if (aura) {
      // Crisp flickering golden ki flame spikes around shoulders & head (zero opaque oval backdrop!)
      pb.line(7 + ox, 25 + oy, 2 + ox, 13 + oy, GL, isGold ? 3 : 2);
      pb.line(23 + ox, 25 + oy, 28 + ox, 13 + oy, GL, isGold ? 3 : 2);
      pb.line(10 + ox, 12 + oy, 5 + ox, 3, WHITE, isGold ? 2 : 1);
      pb.line(20 + ox, 12 + oy, 25 + ox, 3, WHITE, isGold ? 2 : 1);
      if (isGold) {
        pb.line(15 + ox, 10 + oy, 15 + ox, 1, GL, 2);
        pb.disc(7 + ox, 18 + oy, 2.2, GL, WHITE);
      }
    }
    pb.rect(11 + ox - st, 22 + oy, 3, 9, parseCol('#1c2f66'));
    pb.rect(16 + ox + st, 22 + oy, 3, 9, parseCol('#1c2f66'));
    pb.rect(11 + ox - st, 29 + oy, 3, 2, WHITE);
    pb.rect(16 + ox + st, 29 + oy, 3, 2, WHITE);
    // White & royal-blue Saiyan battle armor + crimson sash (gold trim for Golden Legend!)
    pb.shadedBox(10 + ox, 12 + oy, 10, 10, ramp(isGold ? '#fff3c4' : '#e6eaf2'));
    pb.rect(10 + ox, 19 + oy, 10, 2, parseCol(isGold ? '#d98c1a' : '#c9342c'));
    pb.rect(9 + ox, 11 + oy, 4, 3, G.hi); pb.rect(17 + ox, 11 + oy, 4, 3, G.hi);
    // Head + iconic spiky hair!
    pb.disc(15 + ox, 9 + oy, 3.2, SK.mid, SK.hi);
    pb.px(16 + ox, 9 + oy, isSuper ? parseCol('#5ef5ff') : EYE_DARK); // glowing cyan/teal eyes when ascended!
    pb.line(12 + ox, 6 + oy, 9 + ox, 2 + oy, hair, 2);
    pb.line(14 + ox, 6 + oy, 14 + ox, Math.max(0, oy), hairHi, 2);
    pb.line(16 + ox, 6 + oy, 20 + ox, 1 + oy, hair, 2);
    pb.line(18 + ox, 7 + oy, 22 + ox, 5 + oy, hairHi, 2);
    // Blazing ki blast / charging fist
    pb.line(18 + ox, 16 + oy, 26 + ox, 15 + oy - pose * 3, WHITE, 2);
    pb.disc(26 + ox, 15 + oy - pose * 3, isGold ? 4.0 : (isSuper || pose ? 3.2 : 2.0), GL, WHITE);
    pb.outline([14, 14, 20, 255]);
    return { pb, anchorY: (isGold ? 35 : 31) };
  }

  /* ---- Master Sprite Dispatcher ---- */
  const ALT_FORMS = {
    alt_vamp_bat: { id: 'alt_vamp_bat', faction: 'vampires', role: 'flying', scale: 1.25, visual: { body: 'alt_vamp_bat', glow: '#ff3b5c' } },
    alt_vamp_horror: { id: 'alt_vamp_horror', faction: 'vampires', role: 'legendary', scale: 2.55, visual: { body: 'alt_vamp_horror', glow: '#ff3b5c' } },
    alt_jade_drake: { id: 'alt_jade_drake', faction: 'celestial', role: 'flying', scale: 1.65, visual: { body: 'dragon_small', armorStyle: 'scales_jade', glow: '#4ff5b4' } },
    alt_jade_dragon: { id: 'alt_jade_dragon', faction: 'celestial', role: 'legendary', scale: 3.3, visual: { body: 'dragon', armorStyle: 'scales_jade', glow: '#f0be4a' } },
    alt_werewolf: { id: 'alt_werewolf', faction: 'lycan', role: 'infantry', scale: 1.42, visual: { body: 'lyc_werewolf_alt', glow: '#ff4757' } },
    alt_alpha_lycan: { id: 'alt_alpha_lycan', faction: 'lycan', role: 'legendary', scale: 2.75, visual: { body: 'lyc_alpha_alt', glow: '#ff2b55' } },
    alt_super_saiyan: { id: 'alt_super_saiyan', faction: 'saiyans', role: 'infantry', scale: 1.24, visual: { body: 'sai_super', glow: '#ffe64f' } },
    alt_great_ape: { id: 'alt_great_ape', faction: 'saiyans', role: 'legendary', scale: 3.05, visual: { body: 'sai_great_ape', glow: '#ff942e' } },
    alt_golden_legend: { id: 'alt_golden_legend', faction: 'saiyans', role: 'legendary', scale: 1.38, visual: { body: 'sai_golden', glow: '#fff282' } }
  };

  function buildPixelSprite(def, fCol, pose, facing) {
    const v = def.visual || {};
    let res;
    const basePose = pose === 2 ? 1 : pose;
    if (v.body === 'ballista') res = paintBallista(fCol);
    else if (v.body === 'nap_bearskin' || v.body === 'ax_mg' || v.body === 'ax_faust') res = paintEraInfantry(def, fCol, basePose);
    else if (v.body === 'seraph') res = paintSeraph(fCol, basePose);
    else if (v.body === 'dragon' || v.body === 'dragon_small' || v.body === 'dragon_wyvern') res = paintDragon(def, basePose);
    else if (v.armorStyle === 'gorilla_kong' || (v.body && (v.body.indexOf('lyc_') === 0 || v.body === 'clk_automaton' || v.body.indexOf('sim_') === 0 || v.body.indexOf('sai_') === 0))) res = paintNewRealms(def, fCol, basePose);
    else if (v.body === 'treant' || v.body === 'colossus' || v.body === 'giant') res = paintGiant(def, basePose);
    else if (v.body === 'cavalry' || v.body === 'chariot') res = paintCavalry(def, fCol, basePose);
    else if (v.body && (v.body.indexOf('marine') === 0 || v.body === 'dreadnought')) res = paintMarine(def, fCol, basePose);
    else if (v.body && (v.body === 'drone' || v.body === 'spider_tank' || v.body === 'jet_mech' || v.body.indexOf('mech') === 0)) res = paintMech(def, fCol, basePose);
    else if (v.body && v.body.indexOf('xeno') === 0) res = paintXeno(def, basePose);
    else if (v.body && (v.body.indexOf('dwarf') === 0 || v.body === 'gyrocopter')) res = paintDwarf(def, fCol, basePose);
    else if (v.body && (v.body.indexOf('eld_') === 0 || v.body === 'shoggoth' || v.body === 'cultist')) res = paintEldritch(def, basePose);
    else if (v.body && (v.body.indexOf('samurai') === 0 || v.body === 'tengu' || v.body === 'onmyoji' || v.body === 'oni')) res = paintSamurai(def, fCol, basePose);
    else if (v.body && (v.body.indexOf('tercio') === 0 || v.body === 'cannon')) res = paintTercio(def, fCol, basePose);
    else if (v.body && v.body.indexOf('jedi') === 0) res = paintJedi(def, fCol, basePose);
    else if (v.body && (v.body === 'skink' || v.body.indexOf('saurus') === 0 || v.body === 'raptor_rider' || v.body === 'pterosaur' || v.body === 'carnosaur')) res = paintLizard(def, fCol, basePose);
    else if (v.body && v.body.indexOf('grail_') === 0) res = paintGrail(def, fCol, basePose);
    else if (v.body && (v.body.indexOf('vamp_') === 0 || v.body.indexOf('alt_vamp_') === 0)) res = paintVampire(def, fCol, basePose);
    else res = paintHumanoid(def, fCol, basePose);

    // Subtle pixel rim sheen along upper silhouette edges for richer 16-bit depth!
    const pb = res.pb;
    for (let y = 1; y < pb.h - 2; y++) {
      for (let x = 1; x < pb.w - 1; x++) {
        const i = (y * pb.w + x) * 4;
        if (pb.data[i + 3] < 220) continue;
        const upA = pb.data[((y - 1) * pb.w + x) * 4 + 3];
        if (upA < 100) {
          // Brighten interior pixel right beneath the top dark outline slightly
          const bi = ((y + 1) * pb.w + x) * 4;
          if (pb.data[bi + 3] >= 220 && (pb.data[bi] + pb.data[bi + 1] + pb.data[bi + 2]) > 90) {
            pb.data[bi] = Math.min(255, pb.data[bi] + 18);
            pb.data[bi + 1] = Math.min(255, pb.data[bi + 1] + 18);
            pb.data[bi + 2] = Math.min(255, pb.data[bi + 2] + 14);
          }
        }
      }
    }

    // 3rd Dramatic Action Frame (pose 2: strike lunge, gun recoil flare, cast burst, roar!)
    let rawCanvas = pb.toCanvas(facing);
    /* if (pose === 2) {
      const ac = document.createElement('canvas');
      ac.width = pb.w + 4;
      ac.height = pb.h + 2;
      const actx = ac.getContext('2d');
      actx.imageSmoothingEnabled = false;
      const isGun = def.projType === 'bolt_round' || def.projType === 'firebomb' || def.projType === 'plasma_bolt' || def.projType === 'laser_orb';
      const isMage = def.role === 'mage';
      const isRoar = def.traits && def.traits.indexOf('large') !== -1 && !isGun;
      const shiftX = isGun ? -facing * 1 : facing * 2;
      const shiftY = isMage ? 0 : 1;
      actx.drawImage(rawCanvas, 2 + shiftX, 1 + shiftY);
      const gHex = (v.glow || fCol.glow || '#ffe388');
      if (isGun) {
        // Crisp pixel muzzle star flash!
        const fx = facing >= 0 ? ac.width - 5 : 3;
        const fy = Math.round(ac.height * 0.52);
        actx.fillStyle = def.projType === 'plasma_bolt' || def.projType === 'laser_orb' ? '#5ef5ff' : '#ffae33';
        actx.fillRect(fx - 1, fy - 3, 3, 7);
        actx.fillRect(fx - 3, fy - 1, 7, 3);
        actx.fillStyle = '#ffffff';
        actx.fillRect(fx, fy - 1, 2, 2);
      } else if (isMage) {
        // Radiant cast halo pixels above head/staff!
        const cx = Math.round(ac.width * 0.5 + facing * 3);
        actx.fillStyle = gHex;
        actx.fillRect(cx - 4, 2, 2, 2);
        actx.fillRect(cx + 3, 2, 2, 2);
        actx.fillRect(cx, 0, 2, 2);
        actx.fillStyle = '#ffffff';
        actx.fillRect(cx, 2, 2, 2);
      } else if (isRoar) {
        // Aggressive roar / energy surge spark pixels!
        const rx = facing >= 0 ? ac.width - 6 : 4;
        const ry = Math.round(ac.height * 0.34);
        actx.fillStyle = gHex;
        actx.fillRect(rx, ry - 2, 2, 2);
        actx.fillRect(rx + facing * 2, ry + 1, 2, 2);
        actx.fillStyle = '#fff5cc';
        actx.fillRect(rx + facing * 1, ry - 1, 2, 2);
      } else {
        // Crisp melee weapon glint arc!
        const wx = facing >= 0 ? ac.width - 5 : 3;
        const wy = Math.round(ac.height * 0.36);
        actx.fillStyle = gHex;
        actx.fillRect(wx, wy, 2, 5);
        actx.fillRect(wx - facing * 1, wy - 2, 2, 2);
        actx.fillStyle = '#ffffff';
        actx.fillRect(wx, wy + 1, 2, 2);
      }
      rawCanvas = ac;
    } */

    if (pose === 2) {
      rawCanvas = applyPose2Fx(rawCanvas, def, fCol, facing);
    }


    const canvas = rawCanvas;
    // Realistic pixel-art world scaling (humanoids stay human-sized; Elder Dragon & Kaiju tower huge!)
    const BODY_PX_SCALE = {
      dragon: 3.15,          // Elder Fire Dragon: larger, unmistakable apex wyrm
      dragon_wyvern: 2.12,   // Ashwing Wyvern
      dragon_small: 1.78,    // Firebreath Drake
      carnosaur: 2.68,       // Apex Carnosaur T-Rex
      mech_titan: 2.68,      // Colossus Titan-X
      eld_sleeper: 2.66,     // The Deep Sleeper
      treant: 2.22,          // Ancient Treant
      dwarf_colossus: 2.18,  // Forge Colossus
      xeno_queen: 2.18,      // Hive Queen
      colossus: 2.12,        // Bone Colossus
      giant: 2.16,           // Rime Jotun Giant
      alt_vamp_horror: 2.08, // Transformed Dread Bat-Horror
      oni: 2.02,             // Shogun Oni Titan
      dreadnought: 1.86,     // Iron Dreadnought walker
      seraph: 1.48,          // Archangel Seraph
      grail_lord: 1.32,      // Sun-Grail Lord
      jedi_master: 1.04,     // Grandmaster Prime (humanoid Jedi): ~46×42 px (vs soldier 44×38)
      vamp_count: 0.98       // Crimson Count (humanoid vampire): ~45×45 px (grows hugely on transform!)
    };
    const pxScale = BODY_PX_SCALE[v.body] || (
      v.body === 'grail_pegasus' ? 1.48 :
      (v.body === 'ballista' || v.body === 'cannon' || v.body === 'cavalry' || v.body === 'chariot' || v.body === 'spider_tank' || v.body === 'jet_mech' || v.body === 'gyrocopter' || v.body === 'raptor_rider' || v.body === 'pterosaur' || v.body === 'grail_knight' || v.body === 'vamp_knight') ? 1.36 :
      def.scale > 1.15 ? 1.48 : 1.36
    );

    return {
      canvas,
      size: Math.round(canvas.width * pxScale),
      sizeW: Math.round(canvas.width * pxScale),
      sizeH: Math.round(canvas.height * pxScale),
      anchorY: Math.round((res.anchorY + (pose === 2 ? 1 : 0)) * pxScale)
    };
  }

  function getSprite(unitId, pose, facing) {
    const f = facing < 0 ? -1 : 1;
    const p = pose === 2 ? 2 : (pose ? 1 : 0);
    const key = unitId + '_' + p + '_' + f;
    let entry = cache.get(key);
    if (!entry) {
      const def = M.data.UNITS[unitId] || ALT_FORMS[unitId];
      const fCol = M.data.FACTIONS[def.faction].colors;
      entry = buildExternalSprite(unitId, def, fCol, p, f) || buildPixelSprite(def, fCol, p, f);
      cache.set(key, entry);
    }
    return entry;
  }


  function getShadowSprite() {
    if (shadowCanvas) return shadowCanvas;
    const pb = new PixelBuf(24, 10);
    pb.ellipse(12, 5, 10.5, 4.0, [0, 0, 0, 120]);
    pb.ellipse(12, 5, 7.0, 2.4, [0, 0, 0, 165]);
    shadowCanvas = pb.toCanvas(1);
    return shadowCanvas;
  }

  function getGlowSprite(color) {
    if (glowCache.has(color)) return glowCache.get(color);
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, rgba(color, 0.85));
    g.addColorStop(0.35, rgba(color, 0.36));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    glowCache.set(color, c);
    return c;
  }

    /* Merge auto-generated M.spriteManifest with any manual EXTERNAL_SPRITES overrides */
  function getExternalConfig(unitId) {
    const fromManifest = M.spriteManifest && M.spriteManifest[unitId];
    const manual = EXTERNAL_SPRITES[unitId];
    if (!fromManifest && !manual) return null;
    if (!fromManifest) return manual;
    if (!manual) return fromManifest;
    return {
      ...fromManifest,
      ...manual,
      poses: { ...(fromManifest.poses || {}), ...(manual.poses || {}) }
    };
  }


  function warmAllSprites() {
    cache.clear();
    const ids = [...Object.keys(M.data.UNITS), ...Object.keys(ALT_FORMS)];
    for (let i = 0; i < ids.length; i++) {
      getSprite(ids[i], 0, 1);
      getSprite(ids[i], 0, -1);
      getSprite(ids[i], 1, 1);
      getSprite(ids[i], 1, -1);
      getSprite(ids[i], 2, 1);
      getSprite(ids[i], 2, -1);
    }
    getShadowSprite();
  }

  /* ---- Per-Battle Dynamic WebGL Sprite Atlas (2px extruded padding, facing +1 only!) ---- */
  function _getPoseIndicesForUnit(unitId) {
    const ext = getExternalConfig(unitId);
    const set = new Set([0, 1, 2]);
    if (ext && ext.poses) {
      for (const k of Object.keys(ext.poses)) {
        const n = parseInt(k, 10);
        if (Number.isFinite(n) && n >= 0) set.add(n);
      }
    }
    const def = M.data.UNITS[unitId] || ALT_FORMS[unitId];
    if (def && def.poseCount > 3) {
      for (let p = 0; p < def.poseCount; p++) set.add(p);
    }
    return [...set].sort((a, b) => a - b);
  }

  function _drawExtrudedTile(ctx, src, dx, dy, pad) {
    const sw = src.width, sh = src.height;
    // Main image
    ctx.drawImage(src, dx, dy);
    // Extrude 4 cardinal edges by `pad` px to eliminate LinearFilter neighbor/alpha bleeding
    ctx.drawImage(src, 0, 0, sw, 1, dx, dy - pad, sw, pad); // top
    ctx.drawImage(src, 0, sh - 1, sw, 1, dx, dy + sh, sw, pad); // bottom
    ctx.drawImage(src, 0, 0, 1, sh, dx - pad, dy, pad, sh); // left
    ctx.drawImage(src, sw - 1, 0, 1, sh, dx + sw, dy, pad, sh); // right
    // Extrude 4 corners
    ctx.drawImage(src, 0, 0, 1, 1, dx - pad, dy - pad, pad, pad);
    ctx.drawImage(src, sw - 1, 0, 1, 1, dx + sw, dy - pad, pad, pad);
    ctx.drawImage(src, 0, sh - 1, 1, 1, dx - pad, dy + sh, pad, pad);
    ctx.drawImage(src, sw - 1, sh - 1, 1, 1, dx + sw, dy + sh, pad, pad);
  }

  function _collectUnitIdsWithAlts(unitIds) {
    const set = new Set();
    const add = (id) => {
      if (!id || set.has(id)) return;
      const def = M.data.UNITS[id] || ALT_FORMS[id];
      if (!def) return;
      set.add(id);
      if (def.transform && def.transform.formKey) add(def.transform.formKey);
    };
    if (unitIds) {
      for (const id of unitIds) add(id);
    }
    return set;
  }

  function buildBattleAtlas(unitIds, existingAtlas) {
    const pad = 2;
    const allIds = existingAtlas
      ? new Set([...existingAtlas.unitIds, ..._collectUnitIdsWithAlts(unitIds)])
      : _collectUnitIdsWithAlts(unitIds);

    // Collect sprite tile descriptors (facing +1 only; WebGL flips U for -1!)
    const tiles = [];
    for (const unitId of allIds) {
      const poses = _getPoseIndicesForUnit(unitId);
      for (const p of poses) {
        const sp = getSprite(unitId, p, 1);
        tiles.push({
          key: unitId + '_' + p,
          unitId,
          pose: p,
          sp,
          sw: sp.canvas.width,
          sh: sp.canvas.height
        });
      }
    }
    // Tallest first for tight shelf packing
    tiles.sort((a, b) => (b.sh - a.sh) || (b.sw - a.sw));

    const sizes = [[1024, 1024], [2048, 2048], [4096, 2048], [4096, 4096]];
    let chosenW = 1024, chosenH = 1024, placements = null;

    for (const [aw, ah] of sizes) {
      let cx = pad, cy = pad, rowH = 0;
      const list = [];
      let ok = true;
      for (const t of tiles) {
        const cellW = t.sw + pad * 2;
        const cellH = t.sh + pad * 2;
        if (cx + cellW > aw) {
          cx = pad;
          cy += rowH;
          rowH = 0;
        }
        if (cy + cellH > ah || cellW > aw) {
          ok = false;
          break;
        }
        list.push({ tile: t, dx: cx, dy: cy });
        cx += cellW;
        if (cellH > rowH) rowH = cellH;
      }
      if (ok) { chosenW = aw; chosenH = ah; placements = list; break; }
    }
    if (!placements) {
      chosenW = 4096; chosenH = 4096; placements = [];
    }

    const canvas = document.createElement('canvas');
    canvas.width = chosenW;
    canvas.height = chosenH;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, chosenW, chosenH);

    const entries = new Map();
    for (const pl of placements) {
      const t = pl.tile;
      _drawExtrudedTile(ctx, t.sp.canvas, pl.dx, pl.dy, pad);
      // Note WebGL flipY=false uses top-left v=0, bottom v=1 (matches canvas directly!)
      entries.set(t.key, {
        unitId: t.unitId,
        pose: t.pose,
        dx: pl.dx,
        dy: pl.dy,
        sw: t.sw,
        sh: t.sh,
        u0: pl.dx / chosenW,
        v0: pl.dy / chosenH,
        u1: (pl.dx + t.sw) / chosenW,
        v1: (pl.dy + t.sh) / chosenH,
        w: t.sp.sizeW || t.sp.size,
        h: t.sp.sizeH || t.sp.size,
        anchorY: t.sp.anchorY
      });
    }

    const atlas = {
      canvas,
      width: chosenW,
      height: chosenH,
      pad,
      entries,
      unitIds: allIds,
      version: (existingAtlas ? existingAtlas.version + 1 : 1),
      dirty: true,
      needsRebuild: false,
      getEntry(unitId, pose) {
        return this.entries.get(unitId + '_' + pose) || this.entries.get(unitId + '_0') || null;
      },
      patchUnit(unitId) {
        if (!this.unitIds.has(unitId)) return false;
        const poses = _getPoseIndicesForUnit(unitId);
        let patched = false;
        for (const p of poses) {
          const entry = this.entries.get(unitId + '_' + p);
          if (!entry) continue;
          const sp = getSprite(unitId, p, 1);
          if (sp.canvas.width !== entry.sw || sp.canvas.height !== entry.sh) {
            this.needsRebuild = true;
            return false;
          }
          ctx.clearRect(entry.dx - pad, entry.dy - pad, entry.sw + pad * 2, entry.sh + pad * 2);
          _drawExtrudedTile(ctx, sp.canvas, entry.dx, entry.dy, pad);
          entry.w = sp.sizeW || sp.size;
          entry.h = sp.sizeH || sp.size;
          entry.anchorY = sp.anchorY;
          patched = true;
        }
        if (patched) this.dirty = true;
        return patched;
      }
    };
    return atlas;
  }

  function preloadExternalManifest() {
    const manifestIds = M.spriteManifest ? Object.keys(M.spriteManifest) : [];
    const manualIds = Object.keys(EXTERNAL_SPRITES);
    const allIds = new Set([...manifestIds, ...manualIds]);
    for (const unitId of allIds) {
      const cfg = getExternalConfig(unitId);
      if (!cfg || !cfg.poses) continue;
      for (const k of Object.keys(cfg.poses)) {
        const url = cfg.poses[k];
        if (url) loadExternalImage(unitId, url);
      }
    }
  }

  M.sprites = {
    getSprite,
    getShadowSprite,
    getGlowSprite,
    warmAllSprites,
    preloadExternalManifest,
    buildBattleAtlas,
    onExternalLoaded
  };
})(window.StratRealm = window.StratRealm || {});
