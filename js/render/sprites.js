/* ============================================================
   StratRealm — Handcrafted Pixel-Art Sprite Engine
   Renders crisp, outlined, multi-tone pixel-art miniatures for
   all 66 units across 11 realms with 2 animated poses
   and left/right mirrors. Zero external image dependencies!
   ============================================================ */
(function (M) {
  'use strict';

  const { clamp, hexToRgb, rgba } = M.utils;
  const cache = new Map();
  const glowCache = new Map();
  let shadowCanvas = null;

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

  function drawBatWingPx(pb, ox, oy, memHex, veinHex, flap, sc) {
    const mem = ramp(memHex);
    const vein = parseCol(veinHex);
    const up = flap ? 4 * sc : 0;
    const pts = [
      [ox, oy],
      [ox - 5 * sc, oy - 13 * sc + up],
      [ox - 16 * sc, oy - 9 * sc + up],
      [ox - 14 * sc, oy - 2 * sc + up * 0.5],
      [ox - 11 * sc, oy + 3 * sc],
      [ox - 6 * sc, oy + 1 * sc],
      [ox - 2 * sc, oy + 4 * sc]
    ];
    pb.poly(pts, mem.mid, mem.hi, mem.dk);
    pb.line(ox, oy, ox - 5 * sc, oy - 13 * sc + up, vein);
    pb.line(ox - 5 * sc, oy - 13 * sc + up, ox - 16 * sc, oy - 9 * sc + up, vein);
    pb.line(ox - 5 * sc, oy - 12 * sc + up, ox - 11 * sc, oy + 2 * sc, mem.dk);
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
      pb.line(cx - 4 + push, cy + 5, cx + 10 + push, cy - 9, WOOD.hi);
      pb.rect(cx + 8 + push, cy - 11, 4, 4, GOLD.hi);
      pb.px(cx + 11 + push, cy - 11, WHITE);
      pb.px(cx + 10 + push, cy - 7, GOLD.lo);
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
    const w = isElder ? 56 : 42;
    const h = isElder ? 48 : 36;
    const pb = new PixelBuf(w, h);
    const sc = isElder ? 1.0 : 0.72;
    const cx = w * 0.46, cy = h * 0.56;

    const scaleHex = v.armorStyle === 'scales_dark' ? '#473236' : '#ab1e1a';
    const wingMem = v.armorStyle === 'scales_dark' ? '#66281f' : '#7d1514';
    const bellyHex = v.armorStyle === 'scales_dark' ? '#e07b2d' : '#ffa133';
    const R = ramp(scaleHex);
    const B = ramp(bellyHex);

    // Massive Articulated Back Wing
    drawBatWingPx(pb, cx - 2 * sc, cy - 4 * sc, wingMem, '#ff9224', pose === 1, sc * 1.48);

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

  /* ---- 5. Six-Winged Archangel Seraph (50×48 grid) ---- */
  function paintSeraph(fCol, pose) {
    const pb = new PixelBuf(50, 48);
    const cx = 25, cy = 26;
    const P = ramp(fCol.primary);
    const G = GOLD;

    // Three magnificent pairs of feathered pixel wings (with crisp sky-gold separation!)
    const wingShd = parseCol('#9db1c9');
    drawAngelWingPx(pb, cx - 2, cy - 1, pose === 1, true, 1.38);
    pb.line(cx - 3, cy - 3, cx - 15, cy - 12 + (pose ? 5 : 0), wingShd);
    drawAngelWingPx(pb, cx - 4, cy + 7, pose === 0, true, 1.15);
    pb.line(cx - 5, cy + 5, cx - 15, cy - 2 + (pose ? 0 : 4), wingShd);
    drawAngelWingPx(pb, cx - 1, cy - 8, pose === 1, false, 1.05);
    // Right mirror wing accents
    pb.poly([[cx + 3, cy - 6], [cx + 12, cy - 16 + pose * 2], [cx + 16, cy - 9 + pose * 2], [cx + 6, cy - 1]], parseCol('#e8eff7'), WHITE, wingShd);
    pb.line(cx + 5, cy - 4, cx + 13, cy - 11 + pose * 2, GOLD.mid);

    // Radiant white-gold flowing robes & sculpted armor with internal fold shading
    pb.poly([[cx - 7, 16], [cx + 7, 16], [cx + 10, 40], [cx - 10, 40]], parseCol('#e3dfd5'), WHITE, parseCol('#a6b0bf'));
    // inner pleated robe shadow lines + gilded armor chestplate
    pb.line(cx - 5, 27, cx - 7, 39, parseCol('#9ea8b8'));
    pb.line(cx + 5, 27, cx + 7, 39, parseCol('#9ea8b8'));
    pb.shadedBox(cx - 5, 16, 10, 8, GOLD);
    pb.rect(cx - 2, 16, 4, 24, G.mid);
    pb.rect(cx - 1, 16, 2, 24, G.hi);
    // Shoulder plates & ornate azure tabard belt
    pb.disc(cx - 7, 18, 3.8, G.mid, G.hi);
    pb.disc(cx + 7, 18, 3.8, G.mid, G.hi);
    pb.rect(cx - 6, 24, 12, 3, parseCol('#1f5fa0'));
    pb.rect(cx - 2, 24, 4, 3, G.hi);

    // Flaming Golden Sun Greatsword!
    pb.line(cx + 8, 22, cx + 21, 9 + pose * 3, parseCol('#ffcf4a'), 3);
    pb.line(cx + 9, 21, cx + 21, 9 + pose * 3, WHITE, 1);
    pb.rect(cx + 5, 21, 6, 2, G.hi);

    // Head, Halo Ring & Sun Crown
    pb.ellipse(cx, 12, 4.4, 4.4, parseCol('#fff0d6'), WHITE, parseCol('#d9be9c'));
    pb.ellipse(cx, 6, 7.2, 2.2, G.hi);
    pb.ellipse(cx, 6, 4.6, 1.0, WHITE);
    pb.px(cx - 3, 7, G.hi); pb.px(cx, 4, WHITE); pb.px(cx + 3, 7, G.hi);

    pb.outline([36, 24, 12, 255]);
    return { pb, anchorY: 42 };
  }

  /* ---- 6. Giants: Rime Jotun, Ancient Treant, Bone Colossus (44×44) ---- */
  function paintGiant(def, pose) {
    const v = def.visual || {};
    const pb = new PixelBuf(44, 44);
    const cx = 22;

    if (v.body === 'treant') {
      const bk = BARK;
      // Gnarled root legs
      pb.rect(cx - 9, 30, 6, 11, bk.lo);
      pb.rect(cx + 3, 30, 6, 11, bk.mid);
      // Thick mossy bark trunk with vertical bark grain ridges
      pb.poly([[cx - 10, 14], [cx + 10, 14], [cx + 12, 32], [cx - 12, 32]], bk.mid, bk.hi, bk.dk);
      pb.line(cx - 6, 15, cx - 7, 30, bk.dk);
      pb.line(cx + 1, 16, cx + 1, 31, bk.dk);
      pb.line(cx + 6, 15, cx + 7, 30, bk.dk);
      pb.rect(cx - 9, 27, 4, 2, parseCol('#5ca63e'));
      pb.rect(cx + 5, 25, 3, 2, parseCol('#5ca63e'));
      // Glowing spirit eyes & bark runes
      pb.rect(cx - 4, 21, 2, 2, parseCol('#aaff7a'));
      pb.rect(cx + 2, 21, 2, 2, parseCol('#aaff7a'));
      // Lush 3-shade emerald leaf crown + hanging moss vines!
      const lf = ramp('#2f7d36');
      pb.disc(cx - 8, 13, 8.2, lf.mid, lf.hi);
      pb.disc(cx + 8, 14, 7.6, lf.lo, lf.mid);
      pb.disc(cx, 9, 9.6, lf.mid, parseCol('#8af569'));
      pb.px(cx - 4, 5, parseCol('#d9ff9e')); pb.px(cx + 3, 7, parseCol('#aaff7a'));
      pb.px(cx - 11, 14, parseCol('#8af569')); pb.px(cx + 6, 16, parseCol('#1c4d21'));
      pb.line(cx - 12, 18, cx - 12, 22, lf.mid);
      pb.line(cx + 11, 19, cx + 11, 23, lf.lo);
      // Branch club arm
      pb.line(cx + 9, 20, cx + 18, 28 - pose * 6, bk.mid, 3);
      pb.disc(cx + 18, 28 - pose * 6, 3.2, lf.hi);
    } else if (v.body === 'colossus') {
      const ob = OBSIDIAN;
      pb.rect(cx - 8, 30, 6, 11, ob.dk);
      pb.rect(cx + 2, 30, 6, 11, ob.mid);
      // gilded knee guards & lapis loincloth
      pb.rect(cx - 8, 33, 6, 2, GOLD.mid);
      pb.rect(cx + 2, 33, 6, 2, GOLD.hi);
      pb.shadedBox(cx - 10, 14, 20, 17, ob);
      pb.rect(cx - 3, 27, 6, 8, parseCol('#1f4d78'));
      pb.rect(cx - 1, 27, 2, 8, GOLD.hi);
      // Royal Gold Pectoral Collar & Jade Core Rune + shoulder plates
      pb.disc(cx - 10, 16, 3.6, GOLD.mid, GOLD.hi);
      pb.disc(cx + 10, 16, 3.6, GOLD.mid, GOLD.hi);
      pb.rect(cx - 8, 15, 16, 5, GOLD.mid);
      pb.rect(cx - 7, 17, 14, 1, parseCol('#1f4d78'));
      pb.rect(cx - 7, 19, 14, 1, GOLD.hi);
      pb.disc(cx, 23, 2.8, parseCol('#3bf0b4'), WHITE);
      pb.line(cx - 5, 23, cx - 3, 23, parseCol('#3bf0b4'));
      pb.line(cx + 3, 23, cx + 5, 23, parseCol('#3bf0b4'));
      // Ushabti Head + Blue-Gold Nemes Headdress
      pb.poly([[cx - 9, 14], [cx - 6, 4], [cx + 6, 4], [cx + 9, 14]], GOLD.mid, GOLD.hi, GOLD.lo);
      pb.rect(cx - 7, 8, 14, 2, parseCol('#1f4d78'));
      pb.ellipse(cx, 10, 4, 3.8, ob.mid);
      pb.rect(cx - 2, 9, 2, 1, parseCol('#3bf0b4'));
      pb.rect(cx + 1, 9, 2, 1, parseCol('#3bf0b4'));
      // Giant Gilded Khopesh Blade!
      pb.line(cx + 10, 22, cx + 19, 10 + pose * 8, GOLD.hi, 3);
      pb.px(cx + 20, 9 + pose * 8, WHITE);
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

  /* ---- 7. Space Marines (Cobalt Power Armor, Bolt Rifles, Jump-Packs & Dreadnought) ---- */
  function paintMarine(def, fCol, pose) {
    const v = def.visual || {};
    if (v.body === 'dreadnought') {
      // Towering boxy bipedal War-Walker (44×44)
      const pb = new PixelBuf(44, 44);
      const cx = 22;
      const B = ramp('#255299');
      const G = GOLD;
      const S = STEEL;
      const CY = parseCol('#5ce6ff');
      // Heavy piston legs & armored feet
      pb.shadedBox(cx - 10, 29, 7, 10, S);
      pb.shadedBox(cx + 3, 29, 7, 10, S);
      pb.rect(cx - 11, 38, 9, 3, B.lo);
      pb.rect(cx + 2, 38, 9, 3, B.lo);
      // Iconic bulky sarcophagus chassis!
      pb.shadedBox(cx - 11, 12, 22, 18, B);
      // Gold trim, chest aquila & missile rack on top
      pb.rect(cx - 9, 14, 18, 2, G.hi);
      pb.rect(cx - 9, 26, 18, 2, G.mid);
      pb.rect(cx - 7, 8, 14, 4, S.mid);
      pb.px(cx - 5, 9, parseCol('#ff6a24')); pb.px(cx - 2, 9, parseCol('#ff6a24'));
      pb.px(cx + 2, 9, parseCol('#ff6a24')); pb.px(cx + 5, 9, parseCol('#ff6a24'));
      // Glowing recessed visor slit
      pb.rect(cx - 5, 19, 10, 3, EYE_DARK);
      pb.rect(cx - 4, 20, 8, 1, CY);
      // Shoulder autocannon arm (right) + muzzle flash!
      pb.shadedBox(cx + 11, 14, 6, 10, B);
      pb.rect(cx + 17, 16, 6, 2, S.hi);
      pb.rect(cx + 17, 20, 6, 2, S.mid);
      if (pose) {
        pb.disc(cx + 23, 18, 2.2, parseCol('#ffaa33'), WHITE);
      }
      // Left hydraulic crushing claw
      pb.shadedBox(cx - 17, 14, 6, 11, B);
      pb.line(cx - 16, 25, cx - 19, 30, S.hi, 2);
      pb.line(cx - 13, 25, cx - 11, 30, S.hi, 2);
      pb.outline([14, 16, 24, 255]);
      return { pb, anchorY: 41 };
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
      // Winged flight/stabilizer backpack!
      pb.poly([[cx - 6, 15], [cx - 21, 5 - pose * 2], [cx - 23, 12], [cx - 9, 23]], W.mid, WHITE, S.lo);
      pb.line(cx - 10, 12, cx - 20, 7 - pose * 2, R.mid, 2);
      pb.poly([[cx + 6, 15], [cx + 20, 6 - pose * 2], [cx + 22, 13], [cx + 9, 22]], W.lo, W.mid, S.dk);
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
      // Towering crested Hive Queen (54×48)
      const pb = new PixelBuf(54, 48);
      const cx = 25;
      // Sweeping barbed whip tail
      pb.poly([[cx - 6, 30], [cx - 21, 37], [cx - 24, 24 + pose * 2], [cx - 18, 29], [cx - 8, 22]], CH.mid, SL.hi, CH.dk);
      pb.px(cx - 24, 23 + pose * 2, AC_HI);
      // Tall digitigrade hind legs
      pb.rect(cx - 8, 30, 5, 13, CH.lo);
      pb.rect(cx + 2, 30, 5, 13, CH.mid);
      // Ribbed chitin torso & twin dorsal spine pipes
      pb.ellipse(cx, 25, 10, 9, CH.mid, SL.hi, CH.dk);
      pb.line(cx - 6, 17, cx - 13, 9, SL.mid, 2);
      pb.line(cx - 2, 16, cx - 9, 7, SL.hi, 2);
      // Twin pairs of razor scythe arms!
      pb.line(cx + 7, 23, cx + 19, 14 + pose * 4, SL.hi, 2);
      pb.px(cx + 20, 13 + pose * 4, AC_HI);
      pb.line(cx + 7, 28, cx + 17, 30 - pose * 3, SL.mid, 2);
      // Iconic huge flared swept-back alien crest crown!
      pb.poly([[cx + 4, 13], [cx - 13, 3], [cx - 18, 9], [cx - 4, 17]], CH.mid, SL.hi, CH.dk);
      pb.line(cx - 13, 3, cx + 4, 13, AC);
      pb.ellipse(cx + 8, 12, 8.5, 4.2, CH.mid, SL.hi, CH.dk);
      // Glowing bio-acid snarling jaws
      pb.rect(cx + 12, 13, 7, 2, pose ? AC_HI : AC);
      pb.outline([12, 10, 16, 255]);
      return { pb, anchorY: 44 };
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
      // Riveted Brass Forge Colossus Steam-Walker (48×46)
      const pb = new PixelBuf(48, 46);
      const cx = 24;
      // Twin smokestacks puffing white steam!
      pb.rect(cx - 12, 6, 4, 10, S.mid);
      pb.rect(cx + 8, 6, 4, 10, S.mid);
      pb.disc(cx - 10, 4 - pose, 2.8, parseCol('#e8e4dc'), WHITE);
      pb.disc(cx + 10, 3, 2.5, parseCol('#dce3ed'));
      // Stout brass piston legs
      pb.shadedBox(cx - 10, 30, 8, 12, S);
      pb.shadedBox(cx + 2, 30, 8, 12, S);
      pb.rect(cx - 11, 39, 10, 3, BR.lo);
      pb.rect(cx + 1, 39, 10, 3, BR.lo);
      // Barrel-chested riveted brass boiler chassis!
      pb.shadedBox(cx - 12, 13, 24, 18, BR);
      pb.rect(cx - 10, 15, 20, 3, T.mid);
      // Glowing molten furnace grate belly!
      pb.rect(cx - 6, 20, 12, 7, EYE_DARK);
      pb.rect(cx - 5, 21, 10, 5, parseCol('#ff6a1f'));
      pb.line(cx - 2, 20, cx - 2, 27, BR.dk);
      pb.line(cx + 2, 20, cx + 2, 27, BR.dk);
      // Glowing dome visor head
      pb.ellipse(cx, 12, 5.2, 4.0, BR.mid, BR.hi);
      pb.rect(cx - 3, 11, 6, 2, GL);
      // Huge Piston Hammer Arm
      pb.shadedBox(cx + 12, 16, 6, 9, S);
      pb.rect(cx + 15, 19 + pose * 4, 9, 6, S.hi);
      pb.px(cx + 22, 20 + pose * 4, GL);
      pb.outline([20, 15, 12, 255]);
      return { pb, anchorY: 43 };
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
      // COLOSSAL WINGED TENTACLE-FACED DEEP SLEEPER (56×50!)
      const pb = new PixelBuf(56, 50);
      const cx = 28;
      // Massive Eldritch Indigo Bat Wings
      drawBatWingPx(pb, cx - 4, 21, '#261442', '#c442f5', pose === 1, 1.48);
      drawBatWingPx(pb, cx + 4, 21, '#1d0f33', '#5cf2d6', pose === 0, 1.25);
      // Towering muscular sea-god body
      pb.rect(cx - 10, 32, 7, 13, FL.lo);
      pb.rect(cx + 3, 32, 7, 13, FL.mid);
      pb.ellipse(cx, 25, 13, 11, FL.mid, FL.hi, FL.dk);
      // Glowing arcane star-glyph on chest
      pb.disc(cx, 24, 3.2, MG, TL);
      // Huge winged clawed arms
      pb.line(cx + 11, 22, cx + 22, 30 - pose * 4, FL.hi, 3);
      pb.line(cx - 11, 22, cx - 22, 28 + pose * 3, FL.mid, 3);
      // Iconic Bulbous Head + 6 Writhing Face Tentacles!!
      pb.ellipse(cx, 12, 7.5, 6.2, FL.mid, FL.hi, FL.dk);
      for (let t = -2; t <= 2; t++) {
        pb.line(cx + t * 2.2, 16, cx + t * 3.0 + (pose ? 1 : -1), 25 + Math.abs(t), FL.hi, 2);
      }
      // 3 blazing cyan/magenta cosmic eyes!
      pb.rect(cx - 4, 11, 2, 2, TL);
      pb.rect(cx + 2, 11, 2, 2, TL);
      pb.px(cx, 8, MG);
      pb.outline([14, 8, 22, 255]);
      return { pb, anchorY: 46 };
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
      // Towering crimson horned folklore Oni Titan swinging spiked kanabo (48×46)
      const pb = new PixelBuf(48, 46);
      const cx = 24;
      const ONI = ramp('#b8242c');
      const PELT = ramp('#e3a734');
      // Thick legs & tiger-pelt loincloth
      pb.rect(cx - 9, 31, 6, 12, ONI.lo);
      pb.rect(cx + 3, 31, 6, 12, ONI.mid);
      pb.shadedBox(cx - 10, 26, 20, 7, PELT);
      pb.px(cx - 6, 28, EYE_DARK); pb.px(cx - 1, 30, EYE_DARK); pb.px(cx + 5, 29, EYE_DARK);
      // Huge barrel torso & gold shoulder plates
      pb.ellipse(cx, 20, 11.5, 9.5, ONI.mid, ONI.hi, ONI.dk);
      pb.shadedBox(cx - 13, 14, 6, 6, P);
      pb.shadedBox(cx + 7, 14, 6, 6, P);
      // Fierce horned Oni head + tusks
      pb.ellipse(cx, 10, 6.2, 5.2, ONI.mid, ONI.hi, ONI.dk);
      pb.poly([[cx - 4, 6], [cx - 6, 0], [cx - 2, 5]], GOLD.hi, WHITE);
      pb.poly([[cx + 4, 6], [cx + 6, 0], [cx + 2, 5]], GOLD.hi, WHITE);
      pb.rect(cx - 3, 9, 2, 2, WHITE);
      pb.rect(cx + 1, 9, 2, 2, WHITE);
      pb.px(cx - 2, 13, WHITE); pb.px(cx + 2, 13, WHITE);
      // Massive spiked iron kanabo club!
      pb.line(cx + 10, 22, cx + 21, 8 + pose * 10, S.mid, 4);
      pb.line(cx + 13, 18, cx + 20, 9 + pose * 10, S.hi, 2);
      pb.px(cx + 18, 12 + pose * 8, GOLD.hi);
      pb.px(cx + 22, 10 + pose * 9, GL);
      pb.outline([22, 10, 12, 255]);
      return { pb, anchorY: 43 };
    }

    if (v.body === 'tengu') {
      const pb = new PixelBuf(34, 30);
      const cx = 17;
      // Dark crow-feathered Tengu wings
      drawBatWingPx(pb, cx - 2, 15, '#20222e', '#58627a', pose === 1, 1.05);
      drawBatWingPx(pb, cx + 3, 15, '#191a26', '#6cf2e0', pose === 0, 0.85);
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
      // Radiant hooded Grandmaster Prime (38×34)
      const pb = new PixelBuf(38, 34);
      const cx = 18;
      // Flowing twilight cloak
      pb.poly([[cx - 9, 12], [cx + 6, 12], [cx + 11, 31], [cx - 12, 31]], CLOAK.mid, CLOAK.hi, CLOAK.dk);
      // Warm tunic inside
      pb.poly([[cx - 4, 12], [cx + 4, 12], [cx + 5, 30], [cx - 5, 30]], ROBE.mid, ROBE.hi, ROBE.lo);
      pb.rect(cx - 5, 20, 10, 2, GOLD.mid);
      // Hood & glowing eyes
      pb.ellipse(cx, 9.2, 4.8, 4.5, CLOAK.mid, CLOAK.hi, CLOAK.dk);
      pb.rect(cx - 2, 8, 4, 3, SK.mid);
      pb.px(cx - 1, 9, parseCol(saberCol)); pb.px(cx + 1, 9, parseCol(saberCol));
      // Hilt + sweeping radiant plasma blade!
      pb.rect(cx + 4, 18, 3, 2, GOLD.hi);
      drawSaberPx(pb, cx + 6, 17, cx + 17, 4 + pose * 10, saberCol);
      pb.outline([12, 16, 26, 255]);
      return { pb, anchorY: 32 };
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
      // HUGE roaring T-Rex skull & toothy jaws!!
      pb.poly([[35, 11], [54, 10], [54, 18], [38, 20]], BODY.mid, CREST.hi, BODY.dk);
      pb.poly([[38, 21], [52, 21 + pose * 3], [50, 25 + pose * 3], [38, 24]], BODY.lo, BODY.mid);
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

  /* ---- Master Sprite Dispatcher ---- */
  function buildPixelSprite(def, fCol, pose, facing) {
    const v = def.visual || {};
    let res;
    const basePose = pose === 2 ? 1 : pose;
    if (v.body === 'ballista') res = paintBallista(fCol);
    else if (v.body === 'seraph') res = paintSeraph(fCol, basePose);
    else if (v.body === 'dragon' || v.body === 'dragon_small' || v.body === 'dragon_wyvern') res = paintDragon(def, basePose);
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
    if (pose === 2) {
      const ac = document.createElement('canvas');
      ac.width = pb.w + 4;
      ac.height = pb.h + 2;
      const actx = ac.getContext('2d');
      actx.imageSmoothingEnabled = false;
      const isGun = def.projType === 'bolt_round' || def.projType === 'firebomb' || def.projType === 'plasma_bolt' || def.projType === 'laser_orb';
      const isMage = def.role === 'mage';
      const isRoar = def.role === 'titan' && !isGun;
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
    }

    const canvas = rawCanvas;
    // Crisp integer pixel-art world scaling!
    const pxScale =
      def.role === 'titan' && (v.body === 'dragon' || v.body === 'mech_titan' || v.body === 'eld_sleeper' || v.body === 'xeno_queen' || v.body === 'carnosaur') ? 1.85 :
      def.role === 'titan' ? 1.72 :
      (v.body === 'dragon_small' || v.body === 'dragon_wyvern') ? 1.45 :
      (v.body === 'ballista' || v.body === 'cannon' || v.body === 'cavalry' || v.body === 'chariot' || v.body === 'spider_tank' || v.body === 'jet_mech' || v.body === 'gyrocopter' || v.body === 'raptor_rider' || v.body === 'pterosaur') ? 1.32 :
      def.scale > 1.15 ? 1.48 : 1.35;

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
      const def = M.data.UNITS[unitId];
      const fCol = M.data.FACTIONS[def.faction].colors;
      entry = buildPixelSprite(def, fCol, p, f);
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

  function warmAllSprites() {
    cache.clear();
    const ids = Object.keys(M.data.UNITS);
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

  M.sprites = {
    getSprite,
    getShadowSprite,
    getGlowSprite,
    warmAllSprites
  };
})(window.StratRealm = window.StratRealm || {});
