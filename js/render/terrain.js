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

    // Offscreen terrain canvas (painted at 0.5x scale for silky fast noise + crisp vector props on top at 1x)
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Low-res terrain classification grid for fast O(1) unit physics checks (30px cells)
    const tCell = 24;
    const tCols = Math.ceil(W / tCell);
    const tRows = Math.ceil(H / tCell);
    const terrainGrid = new Uint8Array(tCols * tRows);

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
      for (let x = 0; x < lw; x++) {
        const n = fbm2D(x * 0.045, y * 0.045, seed, 4);
        const detail = fbm2D(x * 0.14, y * 0.14, seed + 555, 2);
        const h = n * 0.78 + detail * 0.22;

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

        // subtle ridge hillshading
        const n2 = fbm2D((x + 1.2) * 0.045, (y + 1.2) * 0.045, seed, 3);
        const slope = (n - n2) * 80;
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

    // Subtle dirt battle road/causeway through center so lines feel grounded
    ctx.save();
    ctx.strokeStyle = rgba(biome.roadColor, 0.28);
    ctx.lineWidth = 110;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-40, H * 0.5 + (rand() - 0.5) * 90);
    ctx.bezierCurveTo(W * 0.3, H * 0.45, W * 0.7, H * 0.55, W + 40, H * 0.5 + (rand() - 0.5) * 90);
    ctx.stroke();
    ctx.restore();

    // River / Magma stream / Frozen sheet down the center with ford crossings!
    const riverPts = [];
    const fords = [];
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

      // Paint 3 stone crossing fords / bridges so battles naturally funnel & clash spectacularly!
      const fordYs = [H * 0.24, H * 0.50, H * 0.76];
      const fordHalfH = 74;
      for (const fy of fordYs) {
        const rp = riverPts.find(p => p.y >= fy) || riverPts[Math.floor(riverPts.length / 2)];
        fords.push({ x: rp.x, y: fy, halfH: fordHalfH, halfW: width * 0.78 });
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

      // Write river cells to terrainGrid
      for (let ry = 0; ry < tRows; ry++) {
        const wy = ry * tCell + tCell * 0.5;
        const onFord = fordYs.some(fy => Math.abs(wy - fy) < fordHalfH - 6);
        if (onFord) continue;
        const rp = riverPts.find(p => p.y >= wy) || riverPts[riverPts.length - 1];
        for (let rx = 0; rx < tCols; rx++) {
          const wx = rx * tCell + tCell * 0.5;
          if (Math.abs(wx - rp.x) < rp.w * 0.48) {
            terrainGrid[ry * tCols + rx] =
              biome.riverType === 'lava' ? C.TERRAIN.LAVA :
              biome.riverType === 'ice' ? C.TERRAIN.ICE :
              biome.riverType === 'plasma' ? C.TERRAIN.WATER :
              C.TERRAIN.WATER;
          }
        }
      }
    }

    // Desert oasis pool
    if (biome.oasis) {
      const ox = W * 0.5 + (rand() - 0.5) * 160;
      const oy = H * 0.5 + (rand() - 0.5) * 120;
      ctx.fillStyle = '#4e7c44';
      ctx.beginPath(); ctx.ellipse(ox, oy, 118, 74, 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = biome.waterEdge;
      ctx.beginPath(); ctx.ellipse(ox, oy, 94, 56, 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = biome.waterColor;
      ctx.beginPath(); ctx.ellipse(ox, oy, 76, 42, 0.15, 0, Math.PI * 2); ctx.fill();
      // Stamp oasis pool into terrainGrid so non-flying units go around it!
      for (let ry = 0; ry < tRows; ry++) {
        const wy = ry * tCell + tCell * 0.5;
        for (let rx = 0; rx < tCols; rx++) {
          const wx = rx * tCell + tCell * 0.5;
          const nx = (wx - ox) / 74;
          const ny = (wy - oy) / 40;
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

    // Scenic perimeter & battlefield props (kept out of spawn lines & river center)
    const props = [];
    const propCount = biome.propType === 'deep_forest' ? 56 : 36;
    for (let i = 0; i < propCount; i++) {
      // Cluster heavily near top/bottom flanks to frame the epic clash cleanly!
      const isEdge = i < propCount * 0.65;
      const px = 80 + rand() * (W - 160);
      const py = isEdge
        ? (rand() < 0.5 ? 40 + rand() * 190 : H - 230 + rand() * 190)
        : 260 + rand() * (H - 520);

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

    // Draw props & stamp obstacle/forest cover into terrainGrid!
    props.sort((a, b) => a.y - b.y);
    for (const p of props) {
      drawProp(ctx, p, biome, rand);
      const isTree = p.type === 'deep_forest' || p.type === 'ice_pines' || p.type === 'ruins_trees';
      const cellR = isTree ? p.size * 0.95 : p.size * 0.56;
      const cellType = isTree ? C.TERRAIN.FOREST : C.TERRAIN.BLOCKED;
      const gx0 = Math.max(0, Math.floor((p.x - cellR) / tCell));
      const gx1 = Math.min(tCols - 1, Math.floor((p.x + cellR) / tCell));
      const gy0 = Math.max(0, Math.floor((p.y - cellR) / tCell));
      const gy1 = Math.min(tRows - 1, Math.floor((p.y + cellR) / tCell));
      for (let gy = gy0; gy <= gy1; gy++) {
        for (let gx = gx0; gx <= gx1; gx++) {
          const wx = gx * tCell + tCell * 0.5;
          const wy = gy * tCell + tCell * 0.5;
          if (Math.hypot(wx - p.x, wy - p.y) <= cellR && terrainGrid[gy * tCols + gx] === C.TERRAIN.OPEN) {
            terrainGrid[gy * tCols + gx] = cellType;
          }
        }
      }
    }

    // Subtle map frame border
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 18;
    ctx.strokeRect(0, 0, W, H);

    const getTerrainAt = (x, y) => {
      const cx = Math.max(0, Math.min(tCols - 1, (x / tCell) | 0));
      const cy = Math.max(0, Math.min(tRows - 1, (y / tCell) | 0));
      return terrainGrid[cy * tCols + cx];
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
      terrainGrid,
      fords,
      tCell,
      tCols,
      tRows,
      getTerrainAt,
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
