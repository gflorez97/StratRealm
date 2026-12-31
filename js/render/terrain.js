/* ============================================================
   StratRealm — Procedural Biome Terrain Painter
   Generates rich painted battlefield backdrops with elevation
   contours, rivers/lava/ice, props, shadows & terrain lookup.
   ============================================================ */
(function (M) {
  'use strict';

  const { createRNG, fbm2D, mixColor, shadeColor, rgba } = M.utils;

  function buildTerrain(biomeId, seed) {
    const C = M.const;
    const W = C.WORLD_W;
    const H = C.WORLD_H;
    const biome = M.data.BIOMES[biomeId] || M.data.BIOMES.steppe;
    const rand = createRNG(seed || 1337);

    // Offscreen 2D fallback canvas (W x H) + clean 3D albedo canvas (half-res 1200x700 without flat hill rings/props)
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const albedoW = W >> 1;
    const albedoH = H >> 1;
    const albedoCanvas = document.createElement('canvas');
    albedoCanvas.width = albedoW;
    albedoCanvas.height = albedoH;
    const aCtx = albedoCanvas.getContext('2d');

    const R3 = C.RENDER_3D || { ELEV_SCALE: 132, WATER_Y: -10, RIVER_BED_Y: -36 };
    const elevScale = R3.ELEV_SCALE;
    const waterY = R3.WATER_Y;
    const riverBedY = R3.RIVER_BED_Y;

    // Low-res terrain, elevation, height (world Y) & cover grids for fast O(1) queries (24px cells)
    const tCell = 24;
    const tCols = Math.ceil(W / tCell);
    const tRows = Math.ceil(H / tCell);
    const terrainGrid = new Uint8Array(tCols * tRows);
    const elevationGrid = new Float32Array(tCols * tRows);
    const elevLevelGrid = new Uint8Array(tCols * tRows);
    const coverGrid = new Uint8Array(tCols * tRows);
    const worldHeightGrid = new Float32Array(tCols * tRows);

    // Pre-generate 2–3 balanced tactical hills / plateaus (avoid center river trench & extreme spawn edges)
    const hills = [];
    if (!biome.orbitalPlating) {
      const hillCount = (biomeId === 'steppe' || biomeId === 'grail_lands' || biomeId === 'hoplite_acropolis' || biomeId === 'tercio_bastion' || biomeId === 'cherry_citadel') ? 3 : 2;
      // Place mirrored/flank high ground ridges so both West & East can contest tactical elevation
      const westY = H * (rand() < 0.5 ? 0.28 : 0.72) + (rand() - 0.5) * 60;
      const eastY = H - westY + (rand() - 0.5) * 60;
      hills.push({ x: W * (0.28 + rand() * 0.08), y: westY, rx: 220 + rand() * 70, ry: 145 + rand() * 45, h: 0.90 });
      hills.push({ x: W * (0.64 + rand() * 0.08), y: eastY, rx: 220 + rand() * 70, ry: 145 + rand() * 45, h: 0.90 });
      if (hillCount >= 3 && !biome.hasRiver) {
        hills.push({ x: W * 0.5 + (rand() - 0.5) * 140, y: H * (0.24 + rand() * 0.52), rx: 190 + rand() * 55, ry: 135 + rand() * 40, h: 0.95 });
      } else if (hillCount >= 3) {
        hills.push({ x: W * 0.34 + rand() * W * 0.32, y: H * (rand() < 0.5 ? 0.16 : 0.84), rx: 195 + rand() * 50, ry: 110 + rand() * 30, h: 0.85 });
      }
    }

    const sampleElevRaw = (wx, wy) => {
      let e = fbm2D((wx / W) * 6.5, (wy / H) * 4.2, seed + 17, 3) * 0.38;
      for (let hi = 0; hi < hills.length; hi++) {
        const hl = hills[hi];
        const nx = (wx - hl.x) / hl.rx;
        const ny = (wy - hl.y) / hl.ry;
        const d2 = nx * nx + ny * ny;
        if (d2 < 1.35) {
          const bump = Math.max(0, 1 - d2 / 1.35);
          e = Math.max(e, e * 0.35 + bump * bump * hl.h);
        }
      }
      // Subtle lower basin near center river so bridges sit naturally between ridges
      if (biome.hasRiver) {
        const distC = Math.abs(wx - W * 0.5) / 280;
        if (distC < 1) e *= 0.32 + distC * 0.68;
      }
      return Math.max(0, Math.min(1, e));
    };

    for (let ry = 0; ry < tRows; ry++) {
      const wy = ry * tCell + tCell * 0.5;
      for (let rx = 0; rx < tCols; rx++) {
        const wx = rx * tCell + tCell * 0.5;
        const e = sampleElevRaw(wx, wy);
        const gi = ry * tCols + rx;
        elevationGrid[gi] = e;
        elevLevelGrid[gi] = e >= 0.68 ? 2 : e >= 0.42 ? 1 : 0;
      }
    }

    // Base textured layer via low-res pixel image scaled cleanly with smoothing
    const lw = 240;
    const lh = 140;
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = lw;
    bgCanvas.height = lh;
    const bgCtx = bgCanvas.getContext('2d');
    const img = bgCtx.createImageData(lw, lh);
    const data = img.data;

    const cBase = M.utils.hexToRgb(biome.groundBase);
    const cAlt = M.utils.hexToRgb(biome.groundAlt);
    const cDark = M.utils.hexToRgb(biome.groundDark);
    const cHi = M.utils.hexToRgb(biome.groundHighlight);

    for (let y = 0; y < lh; y++) {
      const wy = (y / lh) * H;
      for (let x = 0; x < lw; x++) {
        const wx = (x / lw) * W;
        const n = fbm2D(x * 0.045, y * 0.045, seed, 4);
        const detail = fbm2D(x * 0.14, y * 0.14, seed + 555, 2);
        const elev = sampleElevRaw(wx, wy);
        const h = Math.max(0, Math.min(1, n * 0.48 + detail * 0.16 + elev * 0.42));

        let r, g, b;
        if (h < 0.38) {
          const t = h / 0.38;
          r = cDark.r + (cBase.r - cDark.r) * t;
          g = cDark.g + (cBase.g - cDark.g) * t;
          b = cDark.b + (cBase.b - cDark.b) * t;
        } else if (h < 0.68) {
          const t = (h - 0.38) / 0.30;
          r = cBase.r + (cAlt.r - cBase.r) * t;
          g = cBase.g + (cAlt.g - cBase.g) * t;
          b = cBase.b + (cAlt.b - cBase.b) * t;
        } else {
          const t = (h - 0.68) / 0.32;
          r = cAlt.r + (cHi.r - cAlt.r) * t;
          g = cAlt.g + (cHi.g - cAlt.g) * t;
          b = cAlt.b + (cHi.b - cAlt.b) * t;
        }

        // Crisp directional hillshading from top-left sunlight using real elevation slope!
        const eDiag = sampleElevRaw(wx + 24, wy + 24);
        const eSlope = (elev - eDiag) * 95;
        const n2 = fbm2D((x + 1.2) * 0.045, (y + 1.2) * 0.045, seed, 3);
        const slope = (n - n2) * 42 + eSlope;
        const idx = (y * lw + x) * 4;
        data[idx]     = Math.max(0, Math.min(255, r + slope));
        data[idx + 1] = Math.max(0, Math.min(255, g + slope));
        data[idx + 2] = Math.max(0, Math.min(255, b + slope));
        data[idx + 3] = 255;
      }
    }
    bgCtx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(bgCanvas, 0, 0, W, H);

    // Defer 2D-only hill ellipse contour rings until after the clean 3D albedo snapshot!
    const drawHillRings = () => {
      if (hills.length === 0) return;
      ctx.save();
      for (const hl of hills) {
        // Mid ridge contour ring
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.20)';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.ellipse(hl.x + 3, hl.y + 4, hl.rx * 0.78, hl.ry * 0.78, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = rgba(biome.groundHighlight, 0.34);
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(hl.x, hl.y, hl.rx * 0.78, hl.ry * 0.78, 0, 0, Math.PI * 2); ctx.stroke();
        // High-ground plateau cap (elev level 2)
        ctx.fillStyle = rgba(biome.groundHighlight, 0.14);
        ctx.beginPath(); ctx.ellipse(hl.x, hl.y, hl.rx * 0.46, hl.ry * 0.46, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.24)';
        ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.ellipse(hl.x + 2, hl.y + 3, hl.rx * 0.46, hl.ry * 0.46, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = rgba(biome.groundHighlight, 0.48);
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(hl.x, hl.y, hl.rx * 0.46, hl.ry * 0.46, 0, 0, Math.PI * 2); ctx.stroke();
        // Subtle tiny elevation chevron marker on summit so High Ground reads cleanly at a glance
        ctx.strokeStyle = rgba(biome.groundHighlight, 0.45);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(hl.x - 10, hl.y + 3);
        ctx.lineTo(hl.x, hl.y - 6);
        ctx.lineTo(hl.x + 10, hl.y + 3);
        ctx.stroke();
      }
      ctx.restore();
    };

    // Crisp battle road/causeway through center (+14% march speed!)
    const roadStartY = H * 0.5 + (rand() - 0.5) * 60;
    const roadEndY = H * 0.5 + (rand() - 0.5) * 60;
    const roadCp1Y = H * 0.46;
    const roadCp2Y = H * 0.54;
    const roadYAt = (t) => {
      const it = 1 - t;
      return it*it*it*roadStartY + 3*it*it*t*roadCp1Y + 3*it*t*t*roadCp2Y + t*t*t*roadEndY;
    };
    ctx.save();
    ctx.strokeStyle = rgba(biome.roadColor, 0.42);
    ctx.lineWidth = 96;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-40, roadStartY);
    ctx.bezierCurveTo(W * 0.3, roadCp1Y, W * 0.7, roadCp2Y, W + 40, roadEndY);
    ctx.stroke();
    // Subtle cobbled shoulder edge lines
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.moveTo(-40, roadStartY - 46);
    ctx.bezierCurveTo(W * 0.3, roadCp1Y - 46, W * 0.7, roadCp2Y - 46, W + 40, roadEndY - 46);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-40, roadStartY + 46);
    ctx.bezierCurveTo(W * 0.3, roadCp1Y + 46, W * 0.7, roadCp2Y + 46, W + 40, roadEndY + 46);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    // Stamp road cells (speed bonus!)
    for (let ry = 0; ry < tRows; ry++) {
      const wy = ry * tCell + tCell * 0.5;
      for (let rx = 0; rx < tCols; rx++) {
        const wx = rx * tCell + tCell * 0.5;
        const t = Math.max(0, Math.min(1, (wx + 40) / (W + 80)));
        if (Math.abs(wy - roadYAt(t)) < 46) {
          terrainGrid[ry * tCols + rx] = C.TERRAIN.ROAD;
        }
      }
    }

    // River / Magma stream / Frozen sheet down the center with ford crossings!
    const riverPts = [];
    const fords = [];
    const bridges = [];
    const patches = [];
    let oasis = null;
    if (biome.hasRiver) {
      const centerBase = W * 0.5 + (rand() - 0.5) * 140;
      const amp = 75 + rand() * 70;
      const freq = 0.0032 + rand() * 0.0014;
      const phase = rand() * Math.PI * 2;
      const width = biome.riverType === 'lava' ? 68 : biome.riverType === 'ice' ? 120 : 84;

      for (let y = -20; y <= H + 20; y += 20) {
        const x = centerBase + Math.sin(y * freq + phase) * amp;
        riverPts.push({ x, y, w: width + Math.sin(y * 0.011) * 16 });
      }

      // Riverbank / scorch edge
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(riverPts[0].x, riverPts[0].y);
      for (let i = 1; i < riverPts.length; i++) ctx.lineTo(riverPts[i].x, riverPts[i].y);
      ctx.strokeStyle = biome.riverType === 'lava' ? '#ff7c24' : biome.waterEdge;
      ctx.lineWidth = width + 22;
      ctx.stroke();

      ctx.strokeStyle = biome.waterColor;
      ctx.lineWidth = width;
      ctx.stroke();

      if (biome.riverType === 'lava') {
        ctx.strokeStyle = '#ffd24d';
        ctx.lineWidth = width * 0.34;
        ctx.globalAlpha = 0.6;
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (biome.riverType === 'plasma') {
        ctx.strokeStyle = '#b8fcff';
        ctx.lineWidth = width * 0.30;
        ctx.globalAlpha = 0.65;
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (biome.riverType === 'water') {
        ctx.strokeStyle = 'rgba(200, 235, 255, 0.25)';
        ctx.lineWidth = width * 0.28;
        ctx.stroke();
      } else if (biome.riverType === 'ice') {
        // ice cracks
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 26; i++) {
          const p = riverPts[Math.floor(rand() * riverPts.length)];
          ctx.beginPath();
          ctx.moveTo(p.x - rand() * 35, p.y - rand() * 20);
          ctx.lineTo(p.x + rand() * 35, p.y + rand() * 20);
          ctx.stroke();
        }
      }

      // Snapshot clean base ground + road BEFORE flat 2D hill rings, water fill, bridges & props!
      // Wait: draw 2D hill rings later on ctx after albedo snapshot is finalized.
      // (albedoCanvas snapshot is captured right after scatter & ground patches below.)
      const fordYs = [H * 0.24, H * 0.50, H * 0.76];
      const fordHalfH = 74;
      for (let bi = 0; bi < fordYs.length; bi++) {
        const fy = fordYs[bi];
        const rp = riverPts.find(p => p.y >= fy) || riverPts[Math.floor(riverPts.length / 2)];
        const halfW = width * 0.78;
        fords.push({ x: rp.x, y: fy, halfH: fordHalfH, halfW });
        bridges.push({
          id: 'bridge_' + bi,
          x: rp.x,
          y: fy,
          halfW,
          halfH: fordHalfH,
          startX: rp.x - halfW,
          endX: rp.x + halfW,
          deckY: 16,
          deckType: biome.riverType === 'plasma' ? 'steel' : biome.riverType === 'lava' ? 'basalt' : 'stone'
        });
        ctx.fillStyle = biome.riverType === 'lava' ? '#4a3d3c' : biome.riverType === 'plasma' ? '#4a5361' : '#9c927d';
        ctx.strokeStyle = '#24201c';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(rp.x - width * 0.78, fy - fordHalfH, width * 1.56, fordHalfH * 2, 18);
        ctx.fill();
        ctx.stroke();
        if (biome.riverType === 'plasma') {
          // glowing safety strips along metal deck bridges
          ctx.fillStyle = '#e8b949';
          ctx.fillRect(rp.x - width * 0.72, fy - fordHalfH + 6, width * 1.44, 5);
          ctx.fillRect(rp.x - width * 0.72, fy + fordHalfH - 11, width * 1.44, 5);
        }
        // cobble lines
        ctx.strokeStyle = 'rgba(0,0,0,0.22)';
        ctx.lineWidth = 2;
        for (let k = -fordHalfH + 22; k < fordHalfH; k += 24) {
          ctx.beginPath();
          ctx.moveTo(rp.x - width * 0.7, fy + k);
          ctx.lineTo(rp.x + width * 0.7, fy + k);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Write river cells to terrainGrid + add 2 walkable shallow gravel fords on water rivers!
      const shallowYs = biome.riverType === 'water' ? [H * 0.37, H * 0.63] : [];
      const shallowHalfH = 38;
      if (shallowYs.length > 0) {
        ctx.save();
        for (const sy of shallowYs) {
          const rp = riverPts[Math.max(0, Math.min(riverPts.length - 1, Math.round((sy + 20) / 20)))];
          fords.push({ x: rp.x, y: sy, halfH: shallowHalfH, halfW: width * 0.58, shallow: true });
          // Pale turquoise shallow bar & stepping stones
          ctx.fillStyle = 'rgba(138, 212, 224, 0.45)';
          ctx.beginPath();
          ctx.ellipse(rp.x, sy, rp.w * 0.62, shallowHalfH, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(186, 178, 152, 0.72)';
          for (let st = -2; st <= 2; st++) {
            ctx.beginPath();
            ctx.ellipse(rp.x + st * (rp.w * 0.19), sy + Math.sin(st * 1.9) * 14, 12, 8, st * 0.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.strokeStyle = 'rgba(230, 250, 255, 0.42)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(rp.x - rp.w * 0.44, sy - 20); ctx.lineTo(rp.x + rp.w * 0.44, sy - 20);
          ctx.moveTo(rp.x - rp.w * 0.44, sy + 20); ctx.lineTo(rp.x + rp.w * 0.44, sy + 20);
          ctx.stroke();
        }
        ctx.restore();
      }
      for (let ry = 0; ry < tRows; ry++) {
        const wy = ry * tCell + tCell * 0.5;
        const hitBridge = bridges.find(br => Math.abs(wy - br.y) <= br.halfH + 4);
        const onShallow = !hitBridge && shallowYs.some(sy => Math.abs(wy - sy) < shallowHalfH - 2);
        const rp = riverPts[Math.max(0, Math.min(riverPts.length - 1, Math.round((wy + 20) / 20)))];
        for (let rx = 0; rx < tCols; rx++) {
          const wx = rx * tCell + tCell * 0.5;
          const gi = ry * tCols + rx;
          if (hitBridge && Math.abs(wx - hitBridge.x) <= hitBridge.halfW + 12) {
            terrainGrid[gi] = C.TERRAIN.ROAD;
            elevationGrid[gi] = Math.max(elevationGrid[gi], 0.28);
          } else if (Math.abs(wx - rp.x) < rp.w * 0.52) {
            if (onShallow) {
              terrainGrid[gi] = C.TERRAIN.SHALLOW;
              elevationGrid[gi] = 0.06;
              elevLevelGrid[gi] = 0;
            } else {
              terrainGrid[gi] =
                biome.riverType === 'lava' ? C.TERRAIN.LAVA :
                biome.riverType === 'ice' ? C.TERRAIN.ICE :
                C.TERRAIN.WATER;
              elevationGrid[gi] = 0.0;
              elevLevelGrid[gi] = 0;
            }
          }
        }
      }
    }

    // Desert oasis pool
    if (biome.oasis) {
      const ox = W * 0.5 + (rand() - 0.5) * 160;
      const oy = H * 0.5 + (rand() - 0.5) * 120;
      oasis = { x: ox, y: oy, rx: 76, ry: 42, edgeRx: 94, edgeRy: 56 };
      ctx.fillStyle = '#4e7c44';
      ctx.beginPath(); ctx.ellipse(ox, oy, 118, 74, 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = biome.waterEdge;
      ctx.beginPath(); ctx.ellipse(ox, oy, 94, 56, 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = biome.waterColor;
      ctx.beginPath(); ctx.ellipse(ox, oy, 76, 42, 0.15, 0, Math.PI * 2); ctx.fill();
      // Stamp oasis pool slightly generously so no dry OPEN shoreline cell sits submerged under water!
      for (let ry = 0; ry < tRows; ry++) {
        const wy = ry * tCell + tCell * 0.5;
        for (let rx = 0; rx < tCols; rx++) {
          const wx = rx * tCell + tCell * 0.5;
          const nx = (wx - ox) / 86;
          const ny = (wy - oy) / 50;
          if (nx * nx + ny * ny <= 1.0) terrainGrid[ry * tCols + rx] = C.TERRAIN.WATER;
        }
      }
    }

    // Neon Megacity Ruins — asphalt gridlines, crosswalks & cyan/magenta neon glow!
    if (biome.neonGrid) {
      ctx.save();
      ctx.strokeStyle = 'rgba(62, 240, 255, 0.14)';
      ctx.lineWidth = 2;
      for (let gx = 160; gx < W; gx += 220) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 68, 210, 0.14)';
      for (let gy = 140; gy < H; gy += 220) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
      }
      // bright dashed center boulevard stripes
      ctx.strokeStyle = 'rgba(232, 200, 95, 0.34)';
      ctx.lineWidth = 4;
      ctx.setLineDash([28, 24]);
      ctx.beginPath(); ctx.moveTo(0, H * 0.5); ctx.lineTo(W, H * 0.5); ctx.stroke();
      ctx.setLineDash([]);
      // glowing intersection circles
      for (let gx = 380; gx < W - 200; gx += 440) {
        ctx.strokeStyle = 'rgba(62, 240, 255, 0.25)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(gx, H * 0.5, 62, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }

    // Steel Orbital Deck — riveted metallic deck panel seams & hazard lanes
    if (biome.orbitalPlating) {
      ctx.save();
      ctx.strokeStyle = 'rgba(15, 19, 25, 0.45)';
      ctx.lineWidth = 3;
      for (let px = 0; px < W; px += 160) {
        ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, H); ctx.stroke();
      }
      for (let py = 0; py < H; py += 140) {
        ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(W, py); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(79, 242, 255, 0.28)';
      for (let px = 160; px < W; px += 320) {
        ctx.fillRect(px - 6, 120, 12, H - 240);
      }
      ctx.restore();
    }

    // Astral Citadel carved glowing geometric rings
    if (biome.astralRings) {
      ctx.save();
      ctx.translate(W * 0.5, H * 0.5);
      for (const r of [140, 260, 410, 580]) {
        ctx.strokeStyle = 'rgba(138, 175, 255, 0.22)';
        ctx.lineWidth = r === 260 ? 5 : 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(176, 138, 255, 0.18)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 140, Math.sin(a) * 140);
        ctx.lineTo(Math.cos(a) * 580, Math.sin(a) * 580);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Fine surface scatter (grass tufts, pebbles, ash cracks, snowdrifts, runes)
    for (let i = 0; i < 420; i++) {
      const px = rand() * W;
      const py = rand() * H;
      if (biomeId === 'steppe' || biomeId === 'deepwood') {
        ctx.fillStyle = rand() > 0.35 ? rgba(biome.groundDark, 0.32) : 'rgba(232,216,120,0.35)';
        ctx.beginPath();
        ctx.arc(px, py, 2 + rand() * 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (biomeId === 'desert') {
        ctx.strokeStyle = rgba(biome.groundHighlight, 0.26);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(px + 25, py - 6, px + 52, py + 2);
        ctx.stroke();
      } else if (biomeId === 'tundra') {
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.ellipse(px, py, 14 + rand() * 20, 4 + rand() * 5, rand() * 0.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (biomeId === 'caldera') {
        ctx.strokeStyle = rand() > 0.88 ? 'rgba(255,110,30,0.35)' : 'rgba(0,0,0,0.28)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + (rand() - 0.5) * 32, py + (rand() - 0.5) * 26);
        ctx.stroke();
      } else if (biomeId === 'astral') {
        ctx.fillStyle = rand() > 0.6 ? 'rgba(130, 225, 255, 0.32)' : 'rgba(190, 145, 255, 0.28)';
        ctx.beginPath();
        ctx.arc(px, py, 1.5 + rand() * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Tactical terrain patches: Mud/Marsh (slows units), Scree Rubble (slows + 12% cover), Ice Ponds (slick!)
    const isMarshy = biomeId === 'steppe' || biomeId === 'deepwood' || biomeId === 'grail_lands' || biomeId === 'sun_temple' || biomeId === 'cherry_citadel';
    const isIcy = biomeId === 'tundra';
    const isRocky = !isMarshy && !isIcy && !biome.orbitalPlating;
    const patchCount = biome.orbitalPlating ? 0 : 4;
    for (let pi = 0; pi < patchCount; pi++) {
      const px = W * (0.28 + rand() * 0.44);
      const py = H * (pi % 2 === 0 ? (0.18 + rand() * 0.20) : (0.62 + rand() * 0.20));
      if (riverPts.length > 0) {
        const rp = riverPts[Math.max(0, Math.min(riverPts.length - 1, Math.round((py + 20) / 20)))];
        if (Math.abs(px - rp.x) < rp.w * 1.1 + 95) continue;
      }
      const rxP = 78 + rand() * 52;
      const ryP = 46 + rand() * 34;
      const rot = (rand() - 0.5) * 0.6;
      const pType = isIcy ? C.TERRAIN.ICE : isMarshy ? C.TERRAIN.MUD : C.TERRAIN.RUBBLE;
      patches.push({ x: px, y: py, rx: rxP, ry: ryP, rot, type: pType });

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      if (isMarshy) {
        ctx.fillStyle = 'rgba(58, 44, 28, 0.46)';
        ctx.beginPath(); ctx.ellipse(0, 0, rxP, ryP, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(72, 92, 62, 0.34)';
        ctx.beginPath(); ctx.ellipse(-rxP * 0.16, ryP * 0.08, rxP * 0.62, ryP * 0.55, 0.1, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(130, 162, 92, 0.48)';
        ctx.lineWidth = 1.6;
        for (let r = 0; r < 10; r++) {
          const bx = (rand() - 0.5) * rxP * 1.2;
          const by = (rand() - 0.5) * ryP * 1.1;
          ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + (rand() - 0.5) * 6, by - 9); ctx.stroke();
        }
      } else if (isIcy) {
        ctx.fillStyle = 'rgba(150, 218, 248, 0.48)';
        ctx.strokeStyle = 'rgba(235, 250, 255, 0.62)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(0, 0, rxP, ryP, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-rxP * 0.45, -8); ctx.lineTo(rxP * 0.25, 10); ctx.stroke();
      } else if (isRocky) {
        ctx.fillStyle = 'rgba(30, 28, 32, 0.16)';
        ctx.beginPath(); ctx.ellipse(0, 0, rxP, ryP, 0, 0, Math.PI * 2); ctx.fill();
        for (let r = 0; r < 30; r++) {
          const a = rand() * Math.PI * 2;
          const rr = Math.sqrt(rand()) * 0.84;
          const bx = Math.cos(a) * rxP * rr;
          const by = Math.sin(a) * ryP * rr;
          const rs = 4 + rand() * 8;
          ctx.fillStyle = r % 2 === 0 ? rgba(biome.groundHighlight, 0.44) : rgba(biome.groundDark, 0.50);
          ctx.fillRect(bx - rs * 0.5, by - rs * 0.35, rs, rs * 0.7);
        }
      }
      ctx.restore();

      const cosR = Math.cos(-rot), sinR = Math.sin(-rot);
      for (let ry = 0; ry < tRows; ry++) {
        const wy = ry * tCell + tCell * 0.5;
        for (let rx = 0; rx < tCols; rx++) {
          const wx = rx * tCell + tCell * 0.5;
          const dx = wx - px, dy = wy - py;
          const lx = (dx * cosR - dy * sinR) / rxP;
          const ly = (dx * sinR + dy * cosR) / ryP;
          if (lx * lx + ly * ly <= 0.92) {
            const gi = ry * tCols + rx;
            if (terrainGrid[gi] === C.TERRAIN.OPEN) {
              terrainGrid[gi] = pType;
              if (pType === C.TERRAIN.RUBBLE) coverGrid[gi] = Math.max(coverGrid[gi], 12);
            }
          }
        }
      }
    }

    // Snapshot clean 3D albedo texture (half-res, NO flat hill ellipses, NO flat 2D props/barricades!)
    aCtx.imageSmoothingEnabled = true;
    aCtx.drawImage(canvas, 0, 0, albedoW, albedoH);
    // Now paint 2D-only hill contour rings onto the fallback canvas
    drawHillRings();

    // Low tactical barricades / cover walls framing approach flanks (hard blocker + 20% cover aura!)
    const theme3d = (M.data.getBiomeTheme3D ? M.data.getBiomeTheme3D(biome) : (biome.theme3d || {}));
    const barricades = [];
    const barSpots = [
      { x: W * 0.36, y: H * 0.32, ang: 0.16 },
      { x: W * 0.64, y: H * 0.32, ang: -0.16 },
      { x: W * 0.36, y: H * 0.68, ang: -0.16 },
      { x: W * 0.64, y: H * 0.68, ang: 0.16 }
    ];
    for (let bIdx = 0; bIdx < barSpots.length; bIdx++) {
      const bs = barSpots[bIdx];
      if (riverPts.length > 0) {
        const rp = riverPts[Math.max(0, Math.min(riverPts.length - 1, Math.round((bs.y + 20) / 20)))];
        if (Math.abs(bs.x - rp.x) < rp.w * 1.1 + 70) continue;
      }
      const bx = bs.x + (rand() - 0.5) * 40;
      const by = bs.y + (rand() - 0.5) * 32;
      const gx = Math.min(tCols - 1, Math.max(0, (bx / tCell) | 0));
      const gy = Math.min(tRows - 1, Math.max(0, (by / tCell) | 0));
      if (terrainGrid[gy * tCols + gx] !== C.TERRAIN.OPEN && terrainGrid[gy * tCols + gx] !== C.TERRAIN.RUBBLE) continue;
      barricades.push({
        id: 'barricade_' + bIdx,
        x: bx,
        y: by,
        len: 74,
        ang: bs.ang,
        height: 20,
        archetype: theme3d.barricadeArchetype || 'barricade_wood'
      });
    }
    for (const b of barricades) {
      // Soft emerald-tinted ground cover cue behind both sides of the low wall (also baked on 3D albedo!)
      const drawBarCover = (c, sc) => {
        c.save();
        c.scale(sc, sc);
        c.translate(b.x, b.y);
        c.rotate(b.ang + Math.PI * 0.5);
        c.fillStyle = 'rgba(110, 215, 145, 0.12)';
        c.strokeStyle = 'rgba(130, 232, 165, 0.28)';
        c.lineWidth = 1.6;
        c.setLineDash([6, 5]);
        c.beginPath();
        c.roundRect(-b.len * 0.56, -26, b.len * 1.12, 52, 8);
        c.fill();
        c.stroke();
        c.setLineDash([]);
        c.restore();
      };
      drawBarCover(aCtx, 0.5);
      drawBarCover(ctx, 1.0);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.ang + Math.PI * 0.5);
      // Drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(-b.len * 0.5 + 4, -5, b.len, 16);
      // Biome-themed low barricade body
      const wCol = biome.neonGrid || biome.orbitalPlating ? '#425066' : (biomeId === 'tundra' ? '#95b9cc' : (biomeId === 'deepwood' || biomeId === 'steppe' || biomeId === 'grail_lands' ? '#7a5a38' : '#7a7365'));
      const wHi = biome.neonGrid || biome.orbitalPlating ? '#5ee8ff' : (biomeId === 'tundra' ? '#eaf6fc' : '#b8aa90');
      ctx.fillStyle = wCol;
      ctx.strokeStyle = '#181412';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-b.len * 0.5, -8, b.len, 16, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = wHi;
      ctx.fillRect(-b.len * 0.46, -6, b.len * 0.92, 3);
      for (let s = -b.len * 0.35; s <= b.len * 0.35; s += 18) {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(s, -6, 2, 12);
      }
      ctx.restore();
      // Stamp rotated obstacle spine as BLOCKED + adjacent ring as 20% COVER (matches visual wall rotation!)
      const bCos = Math.cos(-(b.ang + Math.PI * 0.5));
      const bSin = Math.sin(-(b.ang + Math.PI * 0.5));
      const gcx = Math.max(0, Math.min(tCols - 1, (b.x / tCell) | 0));
      const gcy = Math.max(0, Math.min(tRows - 1, (b.y / tCell) | 0));
      for (let gy = Math.max(0, gcy - 3); gy <= Math.min(tRows - 1, gcy + 3); gy++) {
        for (let gx = Math.max(0, gcx - 3); gx <= Math.min(tCols - 1, gcx + 3); gx++) {
          const wx = gx * tCell + tCell * 0.5;
          const wy = gy * tCell + tCell * 0.5;
          const dx = wx - b.x, dy = wy - b.y;
          const lx = dx * bCos - dy * bSin;
          const ly = dx * bSin + dy * bCos;
          const gi = gy * tCols + gx;
          if (Math.abs(lx) < b.len * 0.48 && Math.abs(ly) < 11) {
            terrainGrid[gi] = C.TERRAIN.BLOCKED;
          } else if (Math.abs(lx) < b.len * 0.65 && Math.abs(ly) < 34 && terrainGrid[gi] !== C.TERRAIN.WATER && terrainGrid[gi] !== C.TERRAIN.LAVA) {
            coverGrid[gi] = Math.max(coverGrid[gi], 20);
          }
        }
      }
    }

    // Scenic perimeter & battlefield props (kept out of spawn lines & river center)
    const props = [];
    const propCount = biome.propType === 'deep_forest' ? 56 : 36;
    for (let i = 0; i < propCount; i++) {
      // Cluster heavily near top/bottom flanks; keep interior props in the contested midfield (clear of spawn zones!)
      const isEdge = i < propCount * 0.65;
      const px = isEdge
        ? (80 + rand() * (W - 160))
        : (W * 0.34 + rand() * (W * 0.32));
      const py = isEdge
        ? (rand() < 0.5 ? 36 + rand() * 110 : H - 146 + rand() * 110)
        : 220 + rand() * (H - 440);

      // Don't block middle lane, rivers, or stone bridges with props!
      if (!isEdge && Math.abs(py - H * 0.5) < 160) continue;
      if (riverPts.length > 0) {
        const rp = riverPts[Math.max(0, Math.min(riverPts.length - 1, Math.round((py + 20) / 20)))];
        if (Math.abs(px - rp.x) < rp.w * 1.15 + 48) continue;
      }
      const gx = Math.min(tCols - 1, Math.max(0, (px / tCell) | 0));
      const gy = Math.min(tRows - 1, Math.max(0, (py / tCell) | 0));
      if (terrainGrid[gy * tCols + gx] !== 0) continue;

      const sz = 16 + rand() * 18;
      props.push({ x: px, y: py, size: sz, type: biome.propType, rot: rand() * Math.PI * 2, shade: 0.8 + rand() * 0.35 });
    }

    // Draw props & stamp obstacle/forest cover into terrainGrid & coverGrid!
    const PROP_ARCHETYPES = {
      ruins_trees: 'tree_broadleaf',
      deep_forest: 'tree_broadleaf',
      ice_pines: 'tree_pine',
      obsidian: 'crystal_spire',
      obelisks: 'obelisk',
      city_ruins: 'ruin_tower',
      hangar_pylons: 'pylon',
      astral_pillars: 'pillar',
      marble_acropolis: 'pillar',
      cherry_torii: 'torii',
      tercio_rampart: 'bastion',
      brassforge: 'forge',
      sun_temple: 'temple',
      starlight_obelisk: 'obelisk',
      grail_pavilions: 'pavilion',
      vampire_crypt: 'crypt',
      eldritch_monolith: 'monolith',
      temporal_machine: 'machine'
    };
    props.sort((a, b) => a.y - b.y);
    for (const p of props) {
      const isTree = p.type === 'deep_forest' || p.type === 'ice_pines' || p.type === 'ruins_trees';
      const variantRoll = rand();
      if (p.type === 'ruins_trees' && variantRoll < 0.38) {
        p.archetype = 'ruin_arch';
        p.isTree = false;
      } else if (p.type === 'ice_pines' && variantRoll < 0.45) {
        p.archetype = 'crystal_spire';
        p.isTree = false;
      } else if (p.type === 'cherry_torii' && variantRoll < 0.56) {
        // Mix iconic pink sakura cherry blossom trees alongside crimson Torii gates!
        p.archetype = 'tree_cherry';
        p.isTree = true;
      } else {
        p.archetype = PROP_ARCHETYPES[p.type] || 'pillar';
        p.isTree = isTree;
      }
      if (p.isTree) {
        // Subtle mossy/blossom cover base ring under woodland (also on 3D albedo so cover zones read clearly!)
        const drawWoodPad = (c, sc) => {
          c.save();
          c.scale(sc, sc);
          c.fillStyle = p.archetype === 'tree_cherry' ? 'rgba(255, 168, 196, 0.16)' : 'rgba(84, 178, 96, 0.15)';
          c.beginPath(); c.ellipse(p.x, p.y + 4, p.size * 1.18, p.size * 0.78, 0, 0, Math.PI * 2); c.fill();
          c.restore();
        };
        drawWoodPad(aCtx, 0.5);
        drawWoodPad(ctx, 1.0);
      } else {
        // Subtle crisp dashed emerald cover rim around pillars/monuments (16% cover zone!)
        const drawPillarCover = (c, sc) => {
          c.save();
          c.scale(sc, sc);
          c.strokeStyle = 'rgba(130, 232, 165, 0.24)';
          c.lineWidth = 1.4;
          c.setLineDash([5, 5]);
          c.beginPath(); c.ellipse(p.x, p.y + 2, p.size * 0.56 + 22, (p.size * 0.56 + 22) * 0.85, 0, 0, Math.PI * 2); c.stroke();
          c.setLineDash([]);
          c.restore();
        };
        drawPillarCover(aCtx, 0.5);
        drawPillarCover(ctx, 1.0);
      }
      drawProp(ctx, p, biome, rand);
      const cellR = p.isTree ? p.size * 1.05 : p.size * 0.56;
      const cellType = p.isTree ? C.TERRAIN.FOREST : C.TERRAIN.BLOCKED;
      const gx0 = Math.max(0, Math.floor((p.x - cellR) / tCell));
      const gx1 = Math.min(tCols - 1, Math.floor((p.x + cellR) / tCell));
      const gy0 = Math.max(0, Math.floor((p.y - cellR) / tCell));
      const gy1 = Math.min(tRows - 1, Math.floor((p.y + cellR) / tCell));
      for (let gy = gy0; gy <= gy1; gy++) {
        for (let gx = gx0; gx <= gx1; gx++) {
          const wx = gx * tCell + tCell * 0.5;
          const wy = gy * tCell + tCell * 0.5;
          const gi = gy * tCols + gx;
          if (Math.hypot(wx - p.x, wy - p.y) <= cellR && (terrainGrid[gi] === C.TERRAIN.OPEN || terrainGrid[gi] === C.TERRAIN.RUBBLE)) {
            terrainGrid[gi] = cellType;
            if (p.isTree) coverGrid[gi] = Math.max(coverGrid[gi], 18);
          } else if (!p.isTree && Math.hypot(wx - p.x, wy - p.y) <= cellR + 28 && terrainGrid[gi] !== C.TERRAIN.BLOCKED) {
            // Standing beside stone pillars / pylons / ruins grants 16% directional cover!
            coverGrid[gi] = Math.max(coverGrid[gi], 16);
          }
        }
      }
    }

    // Subtle map frame border
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 18;
    ctx.strokeRect(0, 0, W, H);

    // Build smooth worldHeightGrid (Three.js Y) with ~40px soft riverbank slopes & carved oasis/riverbed!
    const smoothstep = (e0, e1, x) => {
      const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    };
    for (let ry = 0; ry < tRows; ry++) {
      const wy = ry * tCell + tCell * 0.5;
      const rp = riverPts.length > 0 ? riverPts[Math.max(0, Math.min(riverPts.length - 1, Math.round((wy + 20) / 20)))] : null;
      for (let rx = 0; rx < tCols; rx++) {
        const wx = rx * tCell + tCell * 0.5;
        const gi = ry * tCols + rx;
        // Dry open terrain always sits cleanly above WATER_Y!
        let hy = Math.max(waterY + 12, elevationGrid[gi] * elevScale + 6);
        if (rp) {
          const hw = rp.w * 0.48;
          const d = Math.abs(wx - rp.x);
          const onShallow = fords.some(f => f.shallow && Math.abs(wy - f.y) < f.halfH + 10);
          if (biome.riverType === 'ice') {
            const blend = smoothstep(hw * 0.85, hw + 28, d);
            hy = (waterY + 7) * (1 - blend) + hy * blend;
          } else if (onShallow) {
            // Exposed gravel shoal rising right to water level so crossing path reads unmistakably!
            const blend = smoothstep(hw * 0.72, hw + 10, d);
            hy = (waterY + 1.8) * (1 - blend) + hy * blend;
          } else {
            const blend = smoothstep(hw * 0.36, hw * 0.94, d);
            hy = riverBedY * (1 - blend) + hy * blend;
          }
        }
        if (oasis) {
          const nd = Math.hypot((wx - oasis.x) / oasis.rx, (wy - oasis.y) / oasis.ry);
          if (nd < 1.24) {
            const blend = smoothstep(0.68, 1.24, nd);
            hy = (riverBedY + 4) * (1 - blend) + hy * blend;
          }
        }
        const cellT = terrainGrid[gi];
        if (cellT !== C.TERRAIN.WATER && cellT !== C.TERRAIN.LAVA && cellT !== C.TERRAIN.ICE && cellT !== C.TERRAIN.SHALLOW) {
          hy = Math.max(hy, waterY + 2.5);
        }
        worldHeightGrid[gi] = hy;
      }
    }

    const bilinear = (grid, wx, wy) => {
      const fx = Math.max(0, Math.min(tCols - 1.001, wx / tCell - 0.5));
      const fy = Math.max(0, Math.min(tRows - 1.001, wy / tCell - 0.5));
      const x0 = fx | 0, y0 = fy | 0;
      const x1 = Math.min(tCols - 1, x0 + 1);
      const y1 = Math.min(tRows - 1, y0 + 1);
      const tx = fx - x0, ty = fy - y0;
      const a = grid[y0 * tCols + x0], b = grid[y0 * tCols + x1];
      const c = grid[y1 * tCols + x0], d = grid[y1 * tCols + x1];
      return (a + (b - a) * tx) + ((c + (d - c) * tx) - (a + (b - a) * tx)) * ty;
    };

    const getTerrainAt = (x, y) => {
      const cx = Math.max(0, Math.min(tCols - 1, (x / tCell) | 0));
      const cy = Math.max(0, Math.min(tRows - 1, (y / tCell) | 0));
      return terrainGrid[cy * tCols + cx];
    };

    const getElevationAt = (x, y) => {
      const cx = Math.max(0, Math.min(tCols - 1, (x / tCell) | 0));
      const cy = Math.max(0, Math.min(tRows - 1, (y / tCell) | 0));
      return elevationGrid[cy * tCols + cx];
    };

    const getSmoothElevationAt = (x, y) => bilinear(elevationGrid, x, y);

    const getWorldHeightAt = (x, y) => bilinear(worldHeightGrid, x, y);

    // Finalize bridge endpoint bank heights sampling the FULL span width so hillsides never poke through bridge corners!
    for (const br of bridges) {
      let maxL = waterY + 12;
      let maxR = waterY + 12;
      for (const fy of [-1, -0.5, 0, 0.5, 1]) {
        const sy = br.y + fy * br.halfH;
        maxL = Math.max(maxL, getWorldHeightAt(br.startX - 18, sy), getWorldHeightAt(br.startX, sy));
        maxR = Math.max(maxR, getWorldHeightAt(br.endX + 18, sy), getWorldHeightAt(br.endX, sy));
      }
      br.startY = maxL;
      br.endY = maxR;
      br.deckY = Math.max(br.startY, br.endY, waterY + 18) + 4;
    }

    // Walkable height for units, shadows, decals, projectiles & AoE rings (lifts cleanly onto bridge decks!)
    const getWalkHeightAt = (x, y) => {
      let h = bilinear(worldHeightGrid, x, y);
      for (let i = 0; i < bridges.length; i++) {
        const br = bridges[i];
        if (Math.abs(y - br.y) <= br.halfH + 4) {
          const dx = Math.abs(x - br.x);
          if (dx <= br.halfW + 4) {
            return Math.max(h, br.deckY);
          } else if (dx <= br.halfW + 40) {
            const t = 1 - smoothstep(br.halfW + 4, br.halfW + 40, dx);
            h = Math.max(h, h * (1 - t) + br.deckY * t);
          }
        }
      }
      return h;
    };

    const getElevLevelAt = (x, y) => {
      const cx = Math.max(0, Math.min(tCols - 1, (x / tCell) | 0));
      const cy = Math.max(0, Math.min(tRows - 1, (y / tCell) | 0));
      return elevLevelGrid[cy * tCols + cx];
    };

    const getCoverAt = (x, y) => {
      const cx = Math.max(0, Math.min(tCols - 1, (x / tCell) | 0));
      const cy = Math.max(0, Math.min(tRows - 1, (y / tCell) | 0));
      return coverGrid[cy * tCols + cx];
    };

    const getRiverXAt = (y) => {
      if (riverPts.length === 0) return null;
      const idx = Math.max(0, Math.min(riverPts.length - 1, Math.round((y + 20) / 20)));
      return riverPts[idx].x;
    };

    const isBlocked = (x, y) => {
      const t = getTerrainAt(x, y);
      return t === C.TERRAIN.WATER || t === C.TERRAIN.LAVA || t === C.TERRAIN.BLOCKED;
    };

    const getNearestFord = (x, y) => {
      if (fords.length === 0) return null;
      let best = fords[0], bestD = Infinity;
      for (const f of fords) {
        const d = Math.hypot(x - f.x, y - f.y);
        if (d < bestD) { bestD = d; best = f; }
      }
      return best;
    };

    return {
      biome,
      canvas,
      albedoCanvas,
      terrainGrid,
      elevationGrid,
      elevLevelGrid,
      worldHeightGrid,
      coverGrid,
      hills,
      barricades,
      fords,
      bridges,
      props,
      riverPts,
      oasis,
      patches,
      tCell,
      tCols,
      tRows,
      getTerrainAt,
      getElevationAt,
      getSmoothElevationAt,
      getWorldHeightAt,
      getWalkHeightAt,
      getElevLevelAt,
      getCoverAt,
      getRiverXAt,
      isBlocked,
      getNearestFord
    };
  }

  function drawProp(ctx, p, biome, rand) {
    ctx.save();
    ctx.translate(p.x, p.y);
    const s = p.size;

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(6, 5, s * 1.15, s * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();

    if (p.type === 'ruins_trees' || p.type === 'deep_forest') {
      if (p.type === 'ruins_trees' && rand() < 0.38) {
        // Broken marble pillar / arch
        ctx.fillStyle = '#d4ccb8';
        ctx.strokeStyle = '#3b352c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-s * 0.45, -s * 1.1, s * 0.9, s * 1.3, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#b5ab96';
        ctx.beginPath();
        ctx.ellipse(0, -s * 1.1, s * 0.45, s * 0.18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // Layered painted tree canopy
        const leaf = p.type === 'deep_forest' ? '#244d2a' : '#4a6e2d';
        ctx.fillStyle = shadeColor(leaf, p.shade * 0.85);
        ctx.strokeStyle = '#142111';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, -s * 0.35, s * 1.05, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = shadeColor(leaf, p.shade * 1.25);
        ctx.beginPath();
        ctx.arc(-s * 0.25, -s * 0.62, s * 0.68, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (p.type === 'obsidian') {
      // Jagged basalt spire with magma base glow
      ctx.fillStyle = '#241c1e';
      ctx.strokeStyle = '#120d0e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-s * 0.7, 6);
      ctx.lineTo(-s * 0.2, -s * 1.5);
      ctx.lineTo(s * 0.35, -s * 1.1);
      ctx.lineTo(s * 0.75, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,105,30,0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-s * 0.15, -s * 0.4);
      ctx.lineTo(s * 0.15, -s * 1.05);
      ctx.stroke();
    } else if (p.type === 'ice_pines') {
      if (rand() < 0.45) {
        // Translucent ice shard pillar
        ctx.fillStyle = '#8ad8f5';
        ctx.strokeStyle = '#366580';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-s * 0.6, 5);
        ctx.lineTo(-s * 0.15, -s * 1.45);
        ctx.lineTo(s * 0.55, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.moveTo(-s * 0.15, -s * 1.4);
        ctx.lineTo(s * 0.1, 4);
        ctx.lineTo(-s * 0.3, 4);
        ctx.closePath();
        ctx.fill();
      } else {
        // Snow-dusted pine
        ctx.fillStyle = '#2d524c';
        ctx.beginPath(); ctx.arc(0, -s * 0.25, s * 0.9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#eaf5fc';
        ctx.beginPath(); ctx.arc(-s * 0.15, -s * 0.55, s * 0.58, 0, Math.PI * 2); ctx.fill();
      }
    } else if (p.type === 'obelisks') {
      ctx.fillStyle = '#c9ad77';
      ctx.strokeStyle = '#5e4a28';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-s * 0.45, 6);
      ctx.lineTo(-s * 0.3, -s * 1.4);
      ctx.lineTo(0, -s * 1.75);
      ctx.lineTo(s * 0.3, -s * 1.4);
      ctx.lineTo(s * 0.45, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#3bf0b4';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.1); ctx.lineTo(0, -s * 0.3);
      ctx.stroke();
    } else if (p.type === 'city_ruins') {
      // Broken glass skyscraper stump with glowing neon window strip!
      ctx.fillStyle = '#252c3b';
      ctx.strokeStyle = '#0e121a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-s * 0.72, -s * 1.15, s * 1.44, s * 1.5, 4);
      ctx.fill(); ctx.stroke();
      const neon = rand() < 0.5 ? '#3ef0ff' : '#ff4fd8';
      ctx.fillStyle = neon;
      ctx.fillRect(-s * 0.55, -s * 0.92, s * 1.1, 4);
      ctx.fillStyle = 'rgba(190,235,255,0.22)';
      ctx.fillRect(-s * 0.45, -s * 0.58, s * 0.32, s * 0.36);
      ctx.fillRect(s * 0.12, -s * 0.58, s * 0.32, s * 0.36);
    } else if (p.type === 'hangar_pylons') {
      // Riveted sci-fi steel pylon with blinking cyan conduit
      ctx.fillStyle = '#475161';
      ctx.strokeStyle = '#181d24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-s * 0.52, -s * 1.25, s * 1.04, s * 1.45, 5);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e8b949';
      ctx.fillRect(-s * 0.48, -s * 0.25, s * 0.96, 5);
      ctx.fillStyle = '#4ff2ff';
      ctx.fillRect(-4, -s * 1.05, 8, s * 0.55);
    } else if (p.type === 'astral_pillars') {
      ctx.fillStyle = '#3f4273';
      ctx.strokeStyle = '#181a36';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-s * 0.42, -s * 1.2, s * 0.84, s * 1.35, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#8ef0ff';
      ctx.beginPath();
      ctx.arc(0, -s * 1.25, s * 0.28, 0, Math.PI * 2);
      ctx.fill();
    } else if (
      p.type === 'marble_acropolis' ||
      p.type === 'cherry_torii' ||
      p.type === 'tercio_rampart' ||
      p.type === 'brassforge' ||
      p.type === 'sun_temple' ||
      p.type === 'starlight_obelisk' ||
      p.type === 'grail_pavilions' ||
      p.type === 'vampire_crypt' ||
      p.type === 'eldritch_monolith' ||
      p.type === 'temporal_machine'
    ) {
      const palette = p.type === 'cherry_torii'
        ? ['#8d1f28', '#d4b1a1', '#ffb0bd']
        : p.type === 'brassforge'
          ? ['#5c5140', '#c18b35', '#74e4ff']
          : p.type === 'vampire_crypt'
            ? ['#241b24', '#7d2638', '#ff5577']
            : p.type === 'eldritch_monolith'
              ? ['#21172e', '#68458b', '#c46cff']
              : p.type === 'temporal_machine'
                ? ['#263841', '#6d888b', '#65dcff']
                : p.type === 'starlight_obelisk'
                  ? ['#5f7180', '#d8e8ee', '#62ddff']
                  : p.type === 'sun_temple'
                    ? ['#536347', '#d3c56b', '#75d78c']
                    : p.type === 'grail_pavilions'
                      ? ['#35518a', '#d2b45d', '#fff2a8']
                      : p.type === 'tercio_rampart'
                        ? ['#665a48', '#9b4b45', '#d2aa58']
                        : ['#b7ad91', '#6d684f', '#dcb85d'];
      ctx.fillStyle = palette[0];
      ctx.strokeStyle = '#16131b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-s * 0.55, -s * 1.15, s * 1.1, s * 1.35, p.type === 'temporal_machine' ? 8 : 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = palette[1];
      ctx.fillRect(-s * 0.48, -s * 0.55, s * 0.96, Math.max(3, s * 0.12));
      ctx.fillStyle = palette[2];
      ctx.beginPath();
      ctx.arc(0, -s * 1.15, s * 0.18, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  M.terrain = { buildTerrain };
})(window.StratRealm = window.StratRealm || {});
