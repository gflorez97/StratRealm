/* ============================================================
   StratRealm — High-FPS Layered Canvas Renderer
   Terrain, persistent decals (corpses/craters/frost/arrows),
   shadow pass, Y-sorted miniature sprites, spells & weather.
   ============================================================ */
(function (M) {
  'use strict';

  const { rgba, clamp } = M.utils;

  class BattleRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.viewW = 1280;
      this.viewH = 720;
      this.dpr = 1;

      // Persistent ground decal canvas (corpses, blood, craters, frost, arrows)
      this.decalCanvas = document.createElement('canvas');
      this.decalCanvas.width = M.const.WORLD_W;
      this.decalCanvas.height = M.const.WORLD_H;
      this.decalCtx = this.decalCanvas.getContext('2d');

      // Reusable sorted array to avoid GC churn each frame
      this._sortedUnits = [];

      // Ambient weather motes in screen-space
      this.weatherMotes = [];
      for (let i = 0; i < 90; i++) {
        this.weatherMotes.push({
          x: Math.random(),
          y: Math.random(),
          s: 1.5 + Math.random() * 2.8,
          v: 0.4 + Math.random() * 0.9,
          p: Math.random() * Math.PI * 2
        });
      }

      this.resize();
    }

    resize() {
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      this.viewW = window.innerWidth;
      this.viewH = window.innerHeight;
      this.canvas.width = Math.floor(this.viewW * this.dpr);
      this.canvas.height = Math.floor(this.viewH * this.dpr);
      this.canvas.style.width = this.viewW + 'px';
      this.canvas.style.height = this.viewH + 'px';
    }

    clearDecals() {
      this.decalCtx.clearRect(0, 0, this.decalCanvas.width, this.decalCanvas.height);
    }

    flushDecals(sim) {
      const q = sim.decalQueue;
      if (q.length === 0) return;
      const ctx = this.decalCtx;
      for (let i = 0; i < q.length; i++) {
        const d = q[i];
        ctx.save();
        ctx.translate(d.x, d.y);
        if (d.type === 'corpse') {
          ctx.rotate(d.angle || 0);
          // Organic dark arterial blood / acid / ichor splatter (compact, gritty, never huge red pills!)
          const br = Math.min(20, d.r * 0.72);
          ctx.fillStyle = rgba(d.bloodCol || '#5c0d12', 0.58);
          ctx.beginPath(); ctx.ellipse(br * 0.15, 0, br * 1.05, br * 0.62, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = rgba(d.bloodCol || '#731117', 0.48);
          ctx.fillRect(Math.round(br * 0.55), Math.round(-br * 0.3), 3, 2);
          ctx.fillRect(Math.round(br * 0.8), Math.round(br * 0.12), 2, 2);
          ctx.fillRect(Math.round(-br * 0.5), Math.round(br * 0.35), 3, 2);
          ctx.fillStyle = rgba(d.color || '#662222', 0.72);
          ctx.beginPath(); ctx.ellipse(0, 0, Math.min(14, d.r * 0.58), Math.min(7, d.r * 0.28), 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(22,16,15,0.48)';
          ctx.fillRect(-Math.min(12, d.r * 0.65), -1.2, Math.min(24, d.r * 1.3), 2.2);
        } else if (d.type === 'bones') {
          ctx.rotate(d.angle || 0);
          ctx.fillStyle = 'rgba(220, 212, 188, 0.58)';
          ctx.fillRect(-d.r * 0.6, -1.8, d.r * 1.2, 3.2);
          ctx.rotate(1.1);
          ctx.fillRect(-d.r * 0.45, -1.4, d.r * 0.9, 2.6);
          ctx.beginPath(); ctx.arc(d.r * 0.35, 0, 2.8, 0, Math.PI * 2); ctx.fill();
        } else if (d.type === 'ash') {
          const g = ctx.createRadialGradient(0, 0, 1, 0, 0, d.r * 1.2);
          g.addColorStop(0, 'rgba(35,16,12,0.72)');
          g.addColorStop(0.5, 'rgba(220,85,20,0.22)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(0, 0, d.r * 1.2, 0, Math.PI * 2); ctx.fill();
        } else if (d.type === 'rubble') {
          ctx.fillStyle = 'rgba(130, 140, 165, 0.6)';
          ctx.fillRect(-d.r * 0.4, -d.r * 0.3, d.r * 0.8, d.r * 0.55);
          ctx.fillStyle = 'rgba(110, 220, 255, 0.25)';
          ctx.beginPath(); ctx.arc(0, 0, d.r * 0.55, 0, Math.PI * 2); ctx.fill();
        } else if (d.type === 'crater') {
          const g = ctx.createRadialGradient(0, 0, d.r * 0.1, 0, 0, d.r);
          g.addColorStop(0, 'rgba(18, 12, 10, 0.85)');
          g.addColorStop(0.45, 'rgba(42, 22, 14, 0.62)');
          g.addColorStop(0.75, 'rgba(255, 110, 25, 0.22)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(0, 0, d.r, 0, Math.PI * 2); ctx.fill();
        } else if (d.type === 'scorch' || d.type === 'scorch_gold' || d.type === 'scorch_arcane') {
          const tint = d.type === 'scorch_gold' ? 'rgba(255, 200, 60, 0.24)' :
                       d.type === 'scorch_arcane' ? 'rgba(170, 95, 255, 0.24)' :
                       'rgba(22, 14, 12, 0.42)';
          const g = ctx.createRadialGradient(0, 0, 2, 0, 0, d.r);
          g.addColorStop(0, tint);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(0, 0, d.r, 0, Math.PI * 2); ctx.fill();
        } else if (d.type === 'frost') {
          const g = ctx.createRadialGradient(0, 0, 4, 0, 0, d.r);
          g.addColorStop(0, 'rgba(220, 248, 255, 0.48)');
          g.addColorStop(0.6, 'rgba(130, 215, 250, 0.22)');
          g.addColorStop(1, 'rgba(200, 240, 255, 0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(0, 0, d.r, 0, Math.PI * 2); ctx.fill();
        } else if (d.type === 'poison') {
          const g = ctx.createRadialGradient(0, 0, 3, 0, 0, d.r);
          g.addColorStop(0, 'rgba(95, 195, 65, 0.36)');
          g.addColorStop(1, 'rgba(60, 140, 40, 0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(0, 0, d.r, 0, Math.PI * 2); ctx.fill();
        } else if (d.type === 'clutter') {
          ctx.rotate(d.angle || 0);
          if (d.kind === 'spear') {
            ctx.fillStyle = '#5c4128';
            ctx.fillRect(-8, -1, 16, 2);
            ctx.fillStyle = '#c8d0dc';
            ctx.fillRect(6, -1.5, 4, 3);
          } else if (d.kind === 'shield') {
            ctx.fillStyle = rgba(d.color || '#6e5638', 0.82);
            ctx.fillRect(-5, -4, 10, 8);
            ctx.strokeStyle = rgba(d.trim || '#e3b856', 0.78);
            ctx.lineWidth = 1.2;
            ctx.strokeRect(-5, -4, 10, 8);
          } else {
            // Torn fallen pennant
            ctx.fillStyle = '#4a3520';
            ctx.fillRect(-10, -1, 18, 2);
            ctx.fillStyle = rgba(d.color || '#9e1c24', 0.75);
            ctx.fillRect(1, -5, 8, 5);
            ctx.fillStyle = rgba(d.trim || '#e3b856', 0.8);
            ctx.fillRect(3, -3, 3, 2);
          }
        } else if (d.type === 'arrow') {
          ctx.rotate(d.angle || 0);
          ctx.strokeStyle = 'rgba(72, 54, 34, 0.55)';
          ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(5, 0); ctx.stroke();
        }
        ctx.restore();
      }
      q.length = 0;
    }

    render(sim, cam, state) {
      const ctx = this.ctx;
      const vw = this.viewW;
      const vh = this.viewH;
      const dpr = this.dpr;

      this.flushDecals(sim);

      ctx.save();
      ctx.scale(dpr, dpr);

      // Deep border backdrop outside world
      const biome = sim.terrain ? sim.terrain.biome : M.data.BIOMES.steppe;
      ctx.fillStyle = biome.groundDark || '#15181c';
      ctx.fillRect(0, 0, vw, vh);

      // Camera world transform
      ctx.save();
      ctx.translate(vw * 0.5 + cam.shakeX, vh * 0.5 + cam.shakeY);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);

      // 1. Terrain base (terraced hills, roads, shallow fords, mud/rubble/ice & tactical barricades)
      if (sim.terrain) ctx.drawImage(sim.terrain.canvas, 0, 0);

      // 2. Persistent corpses, scorch craters, frost & stuck arrows
      ctx.drawImage(this.decalCanvas, 0, 0);

      // 3. Deployment zones & draggable squad boxes in setup mode
      if (sim.phase === 'setup' && state.showSetupOverlay) {
        this._drawDeploymentOverlay(ctx, sim, state.selectedSquadUid);
      }

      // 4. Ongoing ground magic zones (blizzards, plagues, gravity wells)
      this._drawZones(ctx, sim);

      // 5. Incoming meteor ground target rings
      this._drawMeteorShadows(ctx, sim);

      // 6. Gather living units & sort by Y for rich 2.5D overlap
      const sorted = this._sortedUnits;
      sorted.length = 0;
      const halfW = (vw * 0.5) / cam.zoom + 120;
      const halfH = (vh * 0.5) / cam.zoom + 120;
      const minX = cam.x - halfW, maxX = cam.x + halfW;
      const minY = cam.y - halfH, maxY = cam.y + halfH;
      const units = sim.units;
      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        if (!u.alive) continue;
        if (u.x < minX || u.x > maxX || u.y < minY || u.y > maxY) continue;
        sorted.push(u);
      }
      sorted.sort((a, b) => (a.flying === b.flying ? a.y - b.y : a.flying ? 1 : -1));

      // 7. Batched pixel oval shadow pass
      ctx.imageSmoothingEnabled = false;
      const shadowImg = M.sprites.getShadowSprite();
      for (let i = 0; i < sorted.length; i++) {
        const u = sorted[i];
        const r = (u.radius || u.def.radius) * 2.4;
        const air = u.airZ || 0;
        const sScale = Math.max(0.55, 1 - air * 0.008);
        const flyOff = u.flying ? 18 : 0;
        ctx.drawImage(shadowImg, u.x - r * 0.5 * sScale, u.y - r * 0.22 * sScale + flyOff * 0.65, r * sScale, r * 0.48 * sScale);
      }

      // 8. Chanting mage rune circles
      const tNow = performance.now() * 0.001;
      for (let i = 0; i < sorted.length; i++) {
        const u = sorted[i];
        if (!u.casting) continue;
        const sp = u.casting.spell;
        ctx.save();
        ctx.translate(u.x, u.y + 2);
        ctx.rotate(tNow * 2.5);
        ctx.strokeStyle = rgba(sp.color || '#ffd966', 0.85);
        ctx.lineWidth = 2.0;
        ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      // 9. Unit miniature sprites!
      const selectedId = state.selectedUnitId;
      for (let i = 0; i < sorted.length; i++) {
        const u = sorted[i];
        const pose = (u.attackPoseTimer > 0 || u.casting) ? 2 : ((Math.floor(u.animTime * 4.5) % 2) === 0 ? 0 : 1);
        const speed = Math.hypot(u.vx, u.vy);
        const isMoving = speed > 6;
        const bob = (u.flying
          ? Math.sin(u.animTime * 5.2) * 5.5 - 16
          : isMoving
            ? Math.abs(Math.sin(u.animTime * 8.5)) * -3.5
            : Math.sin(u.animTime * 2.1) * -0.9) - (u.airZ || 0);

        const sp = M.sprites.getSprite((u.transformed && u.altSpriteKey) ? u.altSpriteKey : u.unitId, pose, u.facing);
        const uR = u.radius || u.def.radius;
        const uIsLarge = Boolean((u.def.traits && u.def.traits.indexOf('large') !== -1) || (u.extraTraits && u.extraTraits.indexOf('large') !== -1));

        // Selected unit halo ring
        if (u.id === selectedId) {
          ctx.strokeStyle = '#ffe57f';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.ellipse(u.x, u.y + 2, uR + 9, (uR + 9) * 0.55, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Buff / Energy Shield shimmer ring around unit
        if (u.shieldHitFlash > 0 || (u.energyShield > 0 && (uIsLarge || u.def.role === 'legendary' || u.def.role === 'unique'))) {
          const alpha = u.shieldHitFlash > 0 ? Math.min(0.95, 0.45 + u.shieldHitFlash * 2.2) : 0.22;
          ctx.strokeStyle = 'rgba(84, 232, 255, ' + alpha + ')';
          ctx.lineWidth = u.shieldHitFlash > 0 ? 2.6 : 1.4;
          ctx.beginPath();
          ctx.arc(u.x, u.y - Math.max(8, uR * 0.6) + bob, uR + 7, 0, Math.PI * 2);
          ctx.stroke();
        }
        if (u.shieldTimer > 0 || u.armorTimer > 0) {
          ctx.strokeStyle = u.shieldTimer > 0 ? 'rgba(255, 224, 110, 0.7)' : 'rgba(115, 226, 255, 0.7)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(u.x, u.y - 6 + bob, uR + 5, 0, Math.PI * 2);
          ctx.stroke();
        }
        if ((u.transformFlash || 0) > 0) {
          ctx.strokeStyle = rgba('#ff3b5c', Math.min(0.95, u.transformFlash * 2.5));
          ctx.lineWidth = 3.0;
          ctx.beginPath();
          ctx.arc(u.x, u.y - 8 + bob, uR + 10, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Soft glowing aura behind legendaries, large monsters, mages & flyers
        if (u.def.visual && u.def.visual.glow && (u.def.role === 'legendary' || u.def.role === 'unique' || uIsLarge || u.def.role === 'mage' || u.def.role === 'flying')) {
          const glowImg = M.sprites.getGlowSprite(u.def.visual.glow);
          const prestige = u.def.role === 'legendary' || u.def.role === 'unique';
          const gs = prestige && !uIsLarge ? uR * 4.4 : uR * 3.1;
          ctx.globalAlpha = prestige && !uIsLarge ? 0.56 : ((uIsLarge || prestige) ? 0.40 : 0.28);
          ctx.drawImage(glowImg, u.x - gs * 0.5, u.y - gs * 0.5 - 10 + bob, gs, gs);
          ctx.globalAlpha = 1;
        }
        // Subtle aristocratic rotating ground crest ring so regular-sized Legendaries pop in dense crowds!
        if (u.def.role === 'legendary' || u.def.role === 'unique') {
          const legCol = (u.def.visual && u.def.visual.glow) || '#ffe48a';
          const rx = uR + (uIsLarge ? 12 : 10);
          ctx.save();
          ctx.translate(u.x, u.y + 2);
          ctx.strokeStyle = rgba(legCol, 0.72);
          ctx.lineWidth = uIsLarge ? 2.0 : 1.8;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, rx * 0.52, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([5, 4]);
          ctx.lineDashOffset = -tNow * 18;
          ctx.strokeStyle = 'rgba(255, 244, 184, 0.85)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx + 3, (rx + 3) * 0.52, 0, 0, Math.PI * 2);
          ctx.stroke();
          if (u.def.role === 'unique') {
            for (let gem = 0; gem < 3; gem++) {
              const phase = tNow * 1.8 + gem * Math.PI * 2 / 3;
              const gx = Math.cos(phase) * (rx + 3);
              const gy = Math.sin(phase) * (rx + 3) * 0.52;
              ctx.fillStyle = gem === 0 ? '#65dfff' : gem === 1 ? '#ff65d4' : '#fff08a';
              ctx.fillRect(Math.round(gx - 1), Math.round(gy - 1), 3, 3);
            }
          }
          ctx.restore();
        }

        // Draw crisp pixel-art miniature (exact aspect ratio, nearest-neighbor; tilts when hurled mid-air!)
        ctx.imageSmoothingEnabled = false;
        const sw = sp.sizeW || sp.size;
        const sh = sp.sizeH || sp.size;
        const drawX = Math.round(u.x - sw * 0.5);
        const drawY = Math.round(u.y - sp.anchorY + bob);
        if (u.airZ > 2 && u.airTilt) {
          ctx.save();
          ctx.translate(u.x, u.y - sp.anchorY * 0.5 + bob);
          ctx.rotate(clamp(Math.sin(u.airTilt) * 0.65, -0.75, 0.75));
          ctx.drawImage(sp.canvas, Math.round(-sw * 0.5), Math.round(-sp.anchorY * 0.5), sw, sh);
          ctx.restore();
        } else {
          ctx.drawImage(sp.canvas, drawX, drawY, sw, sh);
        }

        // Live battle blood / acid-ichor / soot splatter specks on the unit sprite!
        const stainCol = u.stainColor || u.bloodColor;
        if (u.bloodLevel > 0.12 && stainCol) {
          const flecks = Math.min(8, Math.floor(u.bloodLevel * (uIsLarge ? 9 : 6)));
          ctx.fillStyle = rgba(stainCol, Math.min(0.86, 0.45 + u.bloodLevel * 0.45));
          const spanX = Math.max(8, uR * 1.35);
          const spanY = Math.max(10, sp.anchorY * 0.62);
          for (let f = 0; f < flecks; f++) {
            const h1 = ((u.id * 37 + f * 73) % 100) / 100 - 0.5;
            const h2 = ((u.id * 53 + f * 41) % 100) / 100;
            const px = Math.round(u.x + h1 * spanX);
            const py = Math.round(u.y - sp.anchorY * 0.18 - h2 * spanY + bob);
            const pw = (uIsLarge || f === 0) ? 3 : 2;
            ctx.fillRect(px, py, pw, 2);
          }
        } else if (u.bloodLevel > 0.25 && !stainCol && u.def.traits && u.def.traits.indexOf('construct') !== -1) {
          // Dark scorch / oil wear on damaged constructs & war-machines (no red blood!)
          const marks = Math.min(5, Math.floor(u.bloodLevel * 5));
          ctx.fillStyle = 'rgba(24, 20, 22, 0.68)';
          for (let f = 0; f < marks; f++) {
            const h1 = ((u.id * 29 + f * 61) % 100) / 100 - 0.5;
            const h2 = ((u.id * 47 + f * 31) % 100) / 100;
            ctx.fillRect(Math.round(u.x + h1 * u.def.radius * 1.2), Math.round(u.y - sp.anchorY * 0.2 - h2 * sp.anchorY * 0.55 + bob), 3, 2);
          }
        }

        // Crisp kinetic speed streaks behind momentum-charging units!
        if ((u.chargeMeter || 0) >= 0.45 && speed > 28) {
          const intense = u.chargeMeter >= 0.8 ? 0.72 : 0.45;
          ctx.fillStyle = (u.weight || u.def.mass || 1) >= 2.8
            ? ('rgba(255, 224, 130, ' + intense + ')')
            : ('rgba(255, 248, 220, ' + intense + ')');
          const bx = u.x - u.facing * (u.def.radius + 3);
          const len = (u.weight || 1) >= 3 ? 11 : 7;
          ctx.fillRect(Math.round(bx), Math.round(u.y - 12 + bob), -u.facing * len, 2);
          ctx.fillRect(Math.round(bx + u.facing * 2), Math.round(u.y - 6 + bob), -u.facing * (len - 2), 2);
        }

        // Subtle crisp hit flash glow (avoids hard white bubble over large dragons/titans)
        if (u.hitFlash > 0) {
          const hitGlow = M.sprites.getGlowSprite('#fff4d6');
          const hs = Math.max(16, u.def.radius * 1.85);
          ctx.globalAlpha = Math.min(0.45, u.hitFlash * 2.8);
          ctx.drawImage(hitGlow, u.x - hs * 0.5, u.y - hs * 0.5 - u.def.radius * 0.65 + bob, hs, hs);
          ctx.globalAlpha = 1;
        }

        // Active status overlays: burning flames, frost crystals, poison bubbles, dizzy stars!
        if (u.burnTimer > 0) {
          const flick = ((Math.floor(tNow * 14 + u.id) % 2) === 0) ? 0 : 2;
          ctx.fillStyle = '#ff6a1a';
          ctx.fillRect(Math.round(u.x - 4), Math.round(u.y - 15 - flick + bob), 3, 5 + flick);
          ctx.fillRect(Math.round(u.x + 2), Math.round(u.y - 12 + bob), 3, 4);
          ctx.fillStyle = '#ffe378';
          ctx.fillRect(Math.round(u.x - 3), Math.round(u.y - 13 - flick + bob), 2, 3);
        }
        if (u.slowTimer > 0) {
          ctx.fillStyle = 'rgba(130, 235, 255, 0.78)';
          ctx.fillRect(Math.round(u.x - u.def.radius * 0.6), Math.round(u.y - 3 + bob), 3, 3);
          ctx.fillRect(Math.round(u.x + u.def.radius * 0.4), Math.round(u.y - 7 + bob), 3, 3);
        }
        if (u.poisonTimer > 0 && ((Math.floor(tNow * 6 + u.id) % 2) === 0)) {
          ctx.fillStyle = '#8aff47';
          ctx.fillRect(Math.round(u.x + Math.sin(tNow * 5 + u.id) * 5), Math.round(u.y - 18 + bob), 2, 2);
        }
        if (u.blindTimer > 0) {
          ctx.fillStyle = '#ffe680';
          const sx = Math.cos(tNow * 8 + u.id) * 7;
          ctx.fillRect(Math.round(u.x + sx), Math.round(u.y - sp.anchorY - 3 + bob), 2, 2);
          ctx.fillRect(Math.round(u.x - sx), Math.round(u.y - sp.anchorY - 5 + bob), 2, 2);
        }

        // Root vines overlay
        if (u.rootTimer > 0) {
          ctx.strokeStyle = '#58c94e';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(u.x, u.y + 1, u.def.radius * 0.95, 0.2, Math.PI * 1.9);
          ctx.stroke();
        }

        // Routing white pennant indicator
        if (u.routing) {
          ctx.fillStyle = '#f5f5f5';
          ctx.strokeStyle = '#222';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(u.x, u.y - 26 + bob);
          ctx.lineTo(u.x + 9, u.y - 22 + bob);
          ctx.lineTo(u.x, u.y - 18 + bob);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        // Hero / Veteran warm golden ground halo & dramatic low-HP crimson warning pulse!
        if ((u.vetRank || 0) >= 1) {
          ctx.strokeStyle = u.vetRank >= 2 ? 'rgba(255, 224, 96, 0.78)' : 'rgba(255, 212, 110, 0.45)';
          ctx.lineWidth = u.vetRank >= 2 ? 2.2 : 1.5;
          ctx.beginPath();
          ctx.ellipse(u.x, u.y + 1, u.def.radius + 6, (u.def.radius + 6) * 0.5, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        if ((u.def.role === 'legendary' || u.def.role === 'unique' || (u.vetRank || 0) >= 2) && u.hp < u.maxHp * 0.30) {
          const pulse = 0.4 + 0.45 * Math.sin(tNow * 9 + u.id);
          ctx.strokeStyle = 'rgba(255, 68, 52, ' + pulse.toFixed(2) + ')';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.ellipse(u.x, u.y + 2, uR + 11, (uR + 11) * 0.52, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Rising subtle twinkling pixel sparks around regular-sized Legendary heroes
        if ((u.def.role === 'legendary' || u.def.role === 'unique') && !uIsLarge) {
          const sCol = (u.def.visual && u.def.visual.glow) || '#ffe48a';
          for (let m = 0; m < 3; m++) {
            const ph = (tNow * 1.1 + u.id * 0.37 + m * 0.33) % 1;
            const ang = tNow * 1.8 + m * 2.09 + u.id;
            const mx = Math.round(u.x + Math.cos(ang) * (uR + 7));
            const my = Math.round(u.y - 6 - ph * 34 + bob);
            ctx.fillStyle = m === 0 ? '#fffdf0' : sCol;
            ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.9;
            ctx.fillRect(mx, my, 2, 2);
          }
          ctx.globalAlpha = 1;
        }

        // Clean mini HP bars for Legendaries, Heroes, or Selected Unit
        if (u.id === selectedId || u.def.role === 'legendary' || u.def.role === 'unique' || (u.vetRank || 0) >= 2) {
          const bw = uIsLarge ? 60 : (u.def.role === 'legendary' || u.def.role === 'unique' ? 40 : 34);
          const by = u.y - sp.anchorY - 6 + bob;
          const pct = clamp(u.hp / u.maxHp, 0, 1);
          ctx.fillStyle = 'rgba(0,0,0,0.68)';
          ctx.fillRect(u.x - bw * 0.5, by, bw, 5);
          ctx.fillStyle = u.side === 0 ? '#ffd05c' : '#ff5e47';
          ctx.fillRect(u.x - bw * 0.5 + 1, by + 1, (bw - 2) * pct, 3);
          if (u.def.role === 'legendary' || u.def.role === 'unique') {
            const cx = Math.round(u.x - bw * 0.5 - 9);
            const cy = Math.round(by - 1);
            if (u.def.role === 'unique') {
              ctx.fillStyle = '#21143e';
              ctx.fillRect(cx + 1, cy - 1, 7, 9);
              ctx.fillStyle = '#59dfff';
              ctx.fillRect(cx + 4, cy - 2, 2, 12);
              ctx.fillRect(cx + 1, cy + 2, 8, 2);
              ctx.fillStyle = '#ff62d6';
              ctx.fillRect(cx + 2, cy + 1, 5, 5);
              ctx.fillStyle = '#fff3ff';
              ctx.fillRect(cx + 4, cy, 2, 2);
            } else {
              ctx.fillStyle = '#191004';
              ctx.fillRect(cx - 1, cy + 1, 9, 6);
              ctx.fillRect(cx - 1, cy, 2, 2);
              ctx.fillRect(cx + 2, cy - 1, 3, 3);
              ctx.fillRect(cx + 6, cy, 2, 2);
              ctx.fillStyle = '#f5b82e';
              ctx.fillRect(cx, cy + 4, 7, 2);
              ctx.fillRect(cx, cy + 2, 2, 2);
              ctx.fillRect(cx + 2, cy + 1, 3, 3);
              ctx.fillRect(cx + 5, cy + 2, 2, 2);
              ctx.fillStyle = '#fff5b8';
              ctx.fillRect(cx, cy + 1, 1, 1);
            }
            ctx.fillRect(cx + 3, cy, 1, 1);
            ctx.fillRect(cx + 6, cy + 1, 1, 1);
            ctx.fillStyle = '#ff4b5c';
            ctx.fillRect(cx + 3, cy + 3, 1, 1);
          }
        }

        // Golden pixel Veteran / Hero star badge above head!
        if ((u.vetRank || 0) >= 1) {
          ctx.fillStyle = '#ffe670';
          ctx.strokeStyle = '#191004';
          ctx.lineWidth = 2;
          ctx.font = 'bold 9px Silkscreen, "Courier New", monospace';
          ctx.textAlign = 'center';
          const starTxt = u.vetRank >= 2 ? '★★' : '★';
          const sy = u.y - sp.anchorY - ((u.id === selectedId || u.def.role === 'legendary' || u.def.role === 'unique' || u.vetRank >= 2) ? 10 : 4) + bob;
          ctx.strokeText(starTxt, u.x, sy);
          ctx.fillText(starTxt, u.x, sy);
        }
      }

      // 10. Crisp squad standard flags when zoomed out
      if (cam.zoom < 0.95 && sim.phase === 'running') {
        this._drawSquadStandards(ctx, sim);
      }

      // 11. Melee crescent weapon swing arcs
      ctx.imageSmoothingEnabled = true;
      this._drawSlashes(ctx, sim);

      // 12. Arched projectiles & volleys
      this._drawProjectiles(ctx, sim);

      // 13a. Opaque solid particles (blood droplets, acid splashes, bone chips, dust, cannon smoke!)
      this._drawParticles(ctx, sim, true);

      // 13b. Additive spell spectacle layer (ground light pools, beams, lightning, shockwaves, glowing energy particles)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      this._drawLightPools(ctx, sim, tNow);
      this._drawBeams(ctx, sim);
      this._drawChains(ctx, sim);
      this._drawShockwaves(ctx, sim);
      this._drawParticles(ctx, sim, false);
      ctx.restore();

      // Solid falling meteor rock heads
      this._drawMeteors(ctx, sim);

      // 13c. Crisp floating pixel combat callouts (CHARGE!, SKEWER!, BLOCK, Titan crits!)
      this._drawFloatingTexts(ctx, sim);

      ctx.restore(); // end camera transform

      // 15. Dynamic escalating weather + battle mood shift as deaths mount!
      const esc = clamp((sim.stats.totalKills || 0) / 220, 0, 1);
      this._drawWeather(ctx, biome, vw, vh, tNow * (1 + esc * 0.65));

      // 15b. Screen-space additive impact flash (Meteors, Titan deaths, Warhorn!)
      if (sim.flashAlpha > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = rgba(sim.flashColor || '#fff2cc', Math.min(0.45, sim.flashAlpha));
        ctx.fillRect(0, 0, vw, vh);
        ctx.restore();
      }

      // 16. Ambient biome tint + dynamic dusk/carnage mood escalation + vignette
      if (biome.ambientTint) {
        ctx.fillStyle = biome.ambientTint;
        ctx.fillRect(0, 0, vw, vh);
      }
      if (esc > 0.05) {
        ctx.fillStyle = (sim.biomeId === 'megacity' || sim.biomeId === 'orbital')
          ? 'rgba(30, 16, 56, ' + (esc * 0.14).toFixed(3) + ')'
          : 'rgba(65, 22, 12, ' + (esc * 0.16).toFixed(3) + ')';
        ctx.fillRect(0, 0, vw, vh);
      }
      const vg = ctx.createRadialGradient(vw * 0.5, vh * 0.5, Math.min(vw, vh) * 0.34, vw * 0.5, vh * 0.5, Math.max(vw, vh) * 0.72);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, biome.vignette || 'rgba(0,0,0,0.45)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, vw, vh);

      if (state.showTerrainOverlay && sim.terrain) {
        this._drawTerrainOverlay(ctx, sim.terrain, vw, vh, !!state.cbGrid);
      }

      // 17. Crisp tactical minimap (hidden during title attract screen if desired)
      if (state.showMinimap) {
        this._drawMinimap(ctx, sim, cam, vw, vh);
      }

      ctx.restore();
    }

    _drawTerrainOverlay(ctx, terrain, vw, vh, cbMode) {
      const C = M.const;
      const tCell = terrain.tCell || 24;
      const step = 2;
      const sz = tCell * step;
      ctx.save();
      for (let gy = 0; gy < terrain.tRows; gy += step) {
        for (let gx = 0; gx < terrain.tCols; gx += step) {
          const gi = gy * terrain.tCols + gx;
          const t = terrain.terrainGrid[gi];
          const elev = terrain.elevLevelGrid ? terrain.elevLevelGrid[gi] : 0;
          const cov = terrain.coverGrid ? terrain.coverGrid[gi] : 0;
          let col = null;
          if (t === C.TERRAIN.WATER || t === C.TERRAIN.LAVA) col = cbMode ? 'rgba(213, 94, 0, 0.34)' : 'rgba(255, 72, 72, 0.30)';
          else if (t === C.TERRAIN.BLOCKED) col = cbMode ? 'rgba(204, 121, 167, 0.40)' : 'rgba(255, 110, 64, 0.36)';
          else if (t === C.TERRAIN.SHALLOW) col = cbMode ? 'rgba(86, 180, 233, 0.32)' : 'rgba(84, 224, 255, 0.28)';
          else if (t === C.TERRAIN.MUD) col = cbMode ? 'rgba(153, 112, 40, 0.32)' : 'rgba(176, 122, 62, 0.30)';
          else if (t === C.TERRAIN.ROAD) col = cbMode ? 'rgba(240, 228, 66, 0.20)' : 'rgba(255, 240, 178, 0.20)';
          else if (cov >= 12 || t === C.TERRAIN.FOREST || t === C.TERRAIN.RUBBLE) col = cbMode ? 'rgba(0, 158, 115, 0.30)' : 'rgba(92, 238, 128, 0.24)';
          else if (elev >= 2) col = cbMode ? 'rgba(230, 159, 0, 0.26)' : 'rgba(255, 212, 82, 0.22)';
          if (!col) continue;
          ctx.fillStyle = col;
          ctx.fillRect(gx * tCell, gy * tCell, sz, sz);
        }
      }
      ctx.restore();
    }

    _drawDeploymentOverlay(ctx, sim, selectedSquadUid) {
      const C = M.const;
      // Left & right translucent deployment borders
      ctx.save();
      ctx.fillStyle = 'rgba(232, 185, 73, 0.06)';
      ctx.strokeStyle = 'rgba(232, 185, 73, 0.35)';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]);
      ctx.fillRect(C.DEPLOY_MARGIN_X - 24, C.DEPLOY_MARGIN_Y - 24, C.DEPLOY_ZONE_W + 48, C.WORLD_H - (C.DEPLOY_MARGIN_Y - 24) * 2);
      ctx.strokeRect(C.DEPLOY_MARGIN_X - 24, C.DEPLOY_MARGIN_Y - 24, C.DEPLOY_ZONE_W + 48, C.WORLD_H - (C.DEPLOY_MARGIN_Y - 24) * 2);

      const rx = C.WORLD_W - C.DEPLOY_MARGIN_X - C.DEPLOY_ZONE_W - 24;
      ctx.fillStyle = 'rgba(255, 95, 65, 0.06)';
      ctx.strokeStyle = 'rgba(255, 95, 65, 0.35)';
      ctx.fillRect(rx, C.DEPLOY_MARGIN_Y - 24, C.DEPLOY_ZONE_W + 48, C.WORLD_H - (C.DEPLOY_MARGIN_Y - 24) * 2);
      ctx.strokeRect(rx, C.DEPLOY_MARGIN_Y - 24, C.DEPLOY_ZONE_W + 48, C.WORLD_H - (C.DEPLOY_MARGIN_Y - 24) * 2);
      ctx.setLineDash([]);

      // Squad tags & order indicators
      for (const sq of sim.squads) {
        const def = M.data.UNITS[sq.unitId];
        const fac = M.data.FACTIONS[sq.factionId];
        const isSel = sq.uid === selectedSquadUid;
        ctx.save();
        ctx.translate(sq.anchorX, sq.anchorY);
        ctx.strokeStyle = isSel ? '#fff1a6' : rgba(fac.colors.secondary, 0.65);
        ctx.lineWidth = isSel ? 3.5 : 2;
        ctx.beginPath();
        ctx.arc(0, 0, isSel ? 34 : 26, 0, Math.PI * 2);
        ctx.stroke();

        // Compact arrow hinting order direction
        const dir = sq.side === 0 ? 1 : -1;
        let ax = dir * 48, ay = 0;
        if (sq.order === 'flankN') { ax = dir * 38; ay = -34; }
        else if (sq.order === 'flankS') { ax = dir * 38; ay = 34; }
        else if (sq.order === 'hold' || sq.order === 'cast') { ax = 0; ay = 0; }
        if (ax !== 0 || ay !== 0) {
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ax, ay); ctx.stroke();
        }

        // Crisp pixel label box (full label on selected squad so formations stay clean!)
        const label = isSel ? (def.name + ' ×' + sq.targetCount) : ('×' + sq.targetCount);
        ctx.font = isSel ? 'bold 12px Silkscreen, "Courier New", monospace' : 'bold 10px Silkscreen, "Courier New", monospace';
        const tw = Math.ceil(ctx.measureText(label).width + (isSel ? 14 : 10));
        const th = isSel ? 20 : 16;
        const ty = isSel ? -48 : -39;
        ctx.fillStyle = isSel ? 'rgba(30,24,14,0.95)' : 'rgba(14,16,22,0.82)';
        ctx.fillRect(-tw * 0.5, ty, tw, th);
        ctx.strokeStyle = isSel ? '#ffe282' : 'rgba(214,174,88,0.45)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-tw * 0.5, ty, tw, th);
        ctx.fillStyle = isSel ? '#ffe282' : '#f1ede3';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 0, ty + th * 0.5 + 0.5);
        ctx.restore();
      }
      ctx.restore();
    }

    _drawSquadStandards(ctx, sim) {
      const t = performance.now() * 0.005;
      for (const sq of sim.squads) {
        if (sq.aliveCount <= 0) continue;
        let bearer = (sim._idMap && sq.bearerId >= 0) ? sim._idMap.get(sq.bearerId) : null;
        if (!bearer || !bearer.alive || bearer.routing || bearer.squadUid !== sq.uid) {
          bearer = null;
          for (let i = 0; i < sim.units.length; i++) {
            const u = sim.units[i];
            if (u.alive && !u.routing && u.squadUid === sq.uid) { bearer = u; break; }
          }
        }
        if (!bearer) continue;
        const fac = M.data.FACTIONS[sq.factionId];
        const shape = fac.bannerShape || 'swallowtail';
        const wave = Math.sin(t + sq.anchorY * 0.02) * 2.2;
        const dir = sq.side === 0 ? 1 : -1;
        const spd = Math.hypot(bearer.vx, bearer.vy);
        const bob = (bearer.flying
          ? Math.sin(bearer.animTime * 5.2) * 5.5 - 16
          : spd > 6
            ? Math.abs(Math.sin(bearer.animTime * 8.5)) * -3.5
            : Math.sin(bearer.animTime * 2.1) * -0.9) - (bearer.airZ || 0);
        const sp = M.sprites.getSprite((bearer.transformed && bearer.altSpriteKey) ? bearer.altSpriteKey : bearer.unitId, 0, bearer.facing);
        const topY = sp ? Math.max(28, sp.anchorY + 10) : 32;
        ctx.save();
        ctx.translate(bearer.x, bearer.y - topY + bob);
        // Flagpole + faction-matched finial
        ctx.strokeStyle = 'rgba(18,14,10,0.85)';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(0, 15); ctx.lineTo(0, -13); ctx.stroke();
        ctx.fillStyle = fac.colors.secondary || '#ffd05c';
        ctx.strokeStyle = '#090a0e';
        ctx.lineWidth = 0.9;
        if (shape === 'gonfalon') {
          ctx.beginPath(); ctx.arc(0, -13.5, 2.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(dir * 16, -12); ctx.stroke();
          ctx.fillStyle = fac.colors.primary;
          ctx.strokeStyle = fac.colors.secondary;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(dir * 2, -12);
          ctx.lineTo(dir * 16, -12);
          ctx.lineTo(dir * 16 + wave * 0.4, 3);
          ctx.lineTo(dir * 12 + wave * 0.5, 0);
          ctx.lineTo(dir * 9 + wave * 0.4, 4.5);
          ctx.lineTo(dir * 5.5 + wave * 0.4, 0);
          ctx.lineTo(dir * 2 + wave * 0.3, 3);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
        } else if (shape === 'tattered') {
          ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(2.4, -12.5); ctx.lineTo(-2.4, -12.5); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = fac.colors.primary;
          ctx.strokeStyle = fac.colors.secondary;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, -13);
          ctx.lineTo(dir * 11, -12.5 + wave * 0.4);
          ctx.lineTo(dir * 22, -13.5 + wave);
          ctx.lineTo(dir * 16, -8.5 + wave * 0.7);
          ctx.lineTo(dir * 24, -6 + wave * 1.1);
          ctx.lineTo(dir * 14, -2.5 + wave * 0.6);
          ctx.lineTo(dir * 20, 1.5 + wave * 0.9);
          ctx.lineTo(dir * 8, 0.5 + wave * 0.4);
          ctx.lineTo(0, 1);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
        } else if (shape === 'guidon') {
          ctx.beginPath(); ctx.moveTo(0, -16.5); ctx.lineTo(2.5, -13); ctx.lineTo(0, -9.5); ctx.lineTo(-2.5, -13); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = fac.colors.primary;
          ctx.strokeStyle = fac.colors.secondary;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, -12.5);
          ctx.lineTo(dir * 18, -11.5 + wave * 0.7);
          ctx.lineTo(dir * 23, -6 + wave * 0.9);
          ctx.lineTo(dir * 18, -0.5 + wave * 0.7);
          ctx.lineTo(0, 0.5);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
        } else if (shape === 'holo') {
          ctx.fillStyle = fac.colors.glow || '#5ceeff';
          ctx.fillRect(-2, -14.5, 4, 3);
          ctx.save();
          ctx.globalAlpha = 0.80 + Math.sin(t * 2.4 + sq.anchorY) * 0.14;
          ctx.fillStyle = fac.colors.primary;
          ctx.strokeStyle = fac.colors.glow || fac.colors.secondary;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(dir * 2, -13);
          ctx.lineTo(dir * 21, -13 + wave * 0.2);
          ctx.lineTo(dir * 24, -7 + wave * 0.25);
          ctx.lineTo(dir * 19, -1 + wave * 0.2);
          ctx.lineTo(dir * 2, -1);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.restore();
        } else {
          ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(2, -12.5); ctx.lineTo(-2, -12.5); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = fac.colors.primary;
          ctx.strokeStyle = fac.colors.secondary;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, -13);
          ctx.lineTo(dir * 12, -13 + wave * 0.5);
          ctx.lineTo(dir * 22, -11 + wave);
          ctx.lineTo(dir * 17, -6 + wave * 0.6);
          ctx.lineTo(dir * 22, wave);
          ctx.lineTo(dir * 11, wave * 0.4);
          ctx.lineTo(0, 0);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
        }
        // Compact squad count badge with colorblind side pip
        ctx.fillStyle = 'rgba(10, 11, 17, 0.86)';
        ctx.fillRect(-13, -24, 26, 11);
        ctx.strokeStyle = sq.side === 0 ? '#ffd05c' : '#ff5e47';
        ctx.lineWidth = 1.3;
        ctx.strokeRect(-13, -24, 26, 11);
        ctx.fillStyle = sq.side === 0 ? '#ffd05c' : '#ff5e47';
        ctx.beginPath();
        if (sq.side === 0) {
          ctx.arc(-9, -18.5, 2.2, 0, Math.PI * 2);
        } else {
          ctx.moveTo(-9, -21); ctx.lineTo(-6.5, -18.5); ctx.lineTo(-9, -16); ctx.lineTo(-11.5, -18.5); ctx.closePath();
        }
        ctx.fill();
        ctx.fillStyle = fac.colors.trim || '#fff';
        ctx.font = 'bold 8.5px Silkscreen, "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sq.aliveCount, 2.5, -18);
        ctx.restore();
      }
    }

    _drawZones(ctx, sim) {
      const t = performance.now() * 0.002;
      for (const z of sim.zones) {
        const sp = z.spell;
        const fade = clamp(z.life / Math.min(1, z.maxLife), 0, 1);
        ctx.save();
        ctx.translate(z.x, z.y);
        const g = ctx.createRadialGradient(0, 0, 8, 0, 0, z.radius);
        if (sp.type === 'gravity') {
          g.addColorStop(0, rgba('#1b0d38', 0.72 * fade));
          g.addColorStop(0.55, rgba(sp.color, 0.34 * fade));
          g.addColorStop(1, rgba(sp.color, 0));
        } else {
          g.addColorStop(0, rgba(sp.color, 0.32 * fade));
          g.addColorStop(1, rgba(sp.color, 0));
        }
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, z.radius, 0, Math.PI * 2); ctx.fill();

        ctx.rotate(t * (sp.type === 'gravity' ? -2.2 : 1.4));
        ctx.strokeStyle = rgba(sp.secondary || sp.color, 0.5 * fade);
        ctx.lineWidth = 2.4;
        ctx.setLineDash([18, 14]);
        ctx.beginPath(); ctx.arc(0, 0, z.radius * 0.85, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }

    _drawMeteorShadows(ctx, sim) {
      const t = performance.now() * 0.004;
      for (const m of sim.meteors) {
        const sp = m.spell;
        const prog = clamp(m.t, 0, 1);
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.fillStyle = rgba(sp.color, 0.14 + prog * 0.28);
        ctx.beginPath(); ctx.arc(0, 0, sp.radius * prog, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = rgba(sp.secondary || sp.color, 0.9);
        ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.arc(0, 0, sp.radius, 0, Math.PI * 2); ctx.stroke();
        // Rotating target rune crosshair so players anticipate the huge blast!
        ctx.rotate(t);
        ctx.strokeStyle = rgba(sp.secondary || sp.color, 0.55 + prog * 0.35);
        ctx.lineWidth = 2;
        ctx.setLineDash([12, 10]);
        ctx.beginPath(); ctx.arc(0, 0, sp.radius * 0.65, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(-sp.radius * 0.88, 0); ctx.lineTo(sp.radius * 0.88, 0);
        ctx.moveTo(0, -sp.radius * 0.88); ctx.lineTo(0, sp.radius * 0.88);
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawMeteors(ctx, sim) {
      for (const m of sim.meteors) {
        const p = clamp(m.t, 0, 1);
        const cx = m.startX + (m.x - m.startX) * p;
        const cy = m.startY + (m.y - m.startY) * p;
        const sp = m.spell;

        // Fiery tail
        const g = ctx.createLinearGradient(cx, cy, cx - (m.x - m.startX) * 0.35, cy - (m.y - m.startY) * 0.35);
        g.addColorStop(0, sp.secondary || '#fff');
        g.addColorStop(0.4, sp.color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = 22;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx - (m.x - m.startX) * 0.32, cy - (m.y - m.startY) * 0.32);
        ctx.stroke();

        // Core molten boulder / star
        ctx.fillStyle = sp.secondary || '#fff5c0';
        ctx.strokeStyle = sp.color;
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(cx, cy, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }

    _drawSlashes(ctx, sim) {
      for (const s of sim.slashes) {
        const alpha = s.life / s.maxLife;
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);
        ctx.lineCap = 'round';
        // Outer colored weapon energy trail
        ctx.strokeStyle = rgba(s.color, alpha * 0.72);
        ctx.lineWidth = 6.2 * alpha + 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, s.radius * 0.66, -1.0, 1.0);
        ctx.stroke();
        // Crisp bright inner steel/plasma razor arc!
        ctx.strokeStyle = rgba('#ffffff', alpha * 0.92);
        ctx.lineWidth = 2.2 * alpha + 0.6;
        ctx.beginPath();
        ctx.arc(0, 0, s.radius * 0.68, -0.82, 0.82);
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawLightPools(ctx, sim, tNow) {
      // Soft ground radiance cast by shockwaves, beams & active smouldering craters!
      for (let i = 0; i < sim.shockwaves.length; i++) {
        const s = sim.shockwaves[i];
        const a = (s.life / s.maxLife) * 0.22;
        if (a < 0.02 || s.maxR < 26) continue;
        const g = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, s.r * 1.15);
        g.addColorStop(0, rgba(s.color, a));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 1.15, 0, Math.PI * 2); ctx.fill();
      }
      if (sim.smoulders) {
        for (let i = 0; i < sim.smoulders.length; i++) {
          const sm = sim.smoulders[i];
          const fade = clamp(sm.life / sm.maxLife, 0, 1);
          const pulse = 0.85 + 0.15 * Math.sin(tNow * 6 + i * 2.3);
          const g = ctx.createRadialGradient(sm.x, sm.y, 2, sm.x, sm.y, sm.r * 1.6);
          g.addColorStop(0, rgba(sm.color || '#ff6a1a', 0.22 * fade * pulse));
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(sm.x, sm.y, sm.r * 1.6, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    _drawFloatingTexts(ctx, sim) {
      const list = sim.floatingTexts;
      if (!list || list.length === 0) return;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 10px Silkscreen, "Courier New", monospace';
      for (let i = 0; i < list.length; i++) {
        const ft = list[i];
        const a = clamp((ft.life / ft.maxLife) * 1.5, 0, 1);
        ctx.globalAlpha = a;
        ctx.strokeStyle = '#0d0904';
        ctx.lineWidth = 3;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.restore();
    }

    _drawProjectiles(ctx, sim) {
      for (const p of sim.projectiles) {
        const z = Math.sin(p.t * Math.PI) * p.arcH;
        const px = p.x;
        const py = p.y - z;
        const dx = p.tx - p.sx;
        const dy = p.ty - p.sy;
        const dz = Math.cos(p.t * Math.PI) * Math.PI * p.arcH / p.duration * 0.08;
        const ang = Math.atan2(dy - dz * 14, dx);

        // Compute parabolic motion streak tail!
        const tTail = Math.max(0, p.t - (p.type === 'missile' || p.type === 'plasma_bolt' || p.type === 'bolt_round' || p.type === 'laser_orb' ? 0.16 : 0.11));
        const tx0 = p.sx + dx * tTail;
        const ty0 = p.sy + dy * tTail - Math.sin(tTail * Math.PI) * p.arcH;

        // Ground shadow for high lobbed shots & giant bolts
        if (p.type === 'boulder_lava' || p.type === 'firebomb' || p.type === 'ballista_bolt') {
          ctx.fillStyle = 'rgba(0,0,0,0.34)';
          ctx.beginPath(); ctx.ellipse(p.x, p.y, p.type === 'ballista_bolt' ? 9 : 11, 4.5, 0, 0, Math.PI * 2); ctx.fill();
        }

        // Crisp fading motion streak along the true parabolic arc
        if (p.t > 0.03) {
          const streakCol =
            p.type === 'plasma_bolt' || p.type === 'laser_orb' || p.type === 'orb_cyan' ? 'rgba(79, 242, 255, 0.55)' :
            p.type === 'bolt_round' ? 'rgba(255, 224, 125, 0.58)' :
            p.type === 'firebomb' || p.type === 'boulder_lava' || p.type === 'orb_fire' ? 'rgba(255, 130, 38, 0.52)' :
            p.type === 'missile' ? 'rgba(220, 228, 240, 0.52)' :
            p.type === 'frost_arrow' || p.type === 'orb_ice' ? 'rgba(130, 232, 255, 0.50)' :
            p.type === 'poison_arrow' || p.type === 'orb_green' ? 'rgba(140, 255, 95, 0.45)' :
            p.type === 'arrow_red' ? 'rgba(255, 92, 92, 0.45)' :
            p.type === 'orb_gold' ? 'rgba(255, 224, 105, 0.55)' :
            p.type === 'orb_jade' ? 'rgba(59, 240, 180, 0.52)' :
            p.type === 'orb_arcane' ? 'rgba(196, 115, 255, 0.55)' :
            'rgba(240, 232, 208, 0.34)';
          ctx.strokeStyle = streakCol;
          ctx.lineWidth = p.type === 'firebomb' || p.type === 'boulder_lava' ? 5.5 : p.type === 'ballista_bolt' || p.type === 'missile' ? 3.5 : 2.0;
          ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(tx0, ty0); ctx.lineTo(px, py); ctx.stroke();
        }

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang);

        if (p.type === 'boulder_lava') {
          ctx.fillStyle = 'rgba(255, 110, 30, 0.35)';
          ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ff6e1f';
          ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffe57f';
          ctx.beginPath(); ctx.arc(2, -2, 4.8, 0, Math.PI * 2); ctx.fill();
        } else if (p.type === 'missile') {
          // Detailed exhaust flare + warhead + fins
          ctx.fillStyle = 'rgba(255, 170, 50, 0.55)';
          ctx.beginPath(); ctx.ellipse(-12, 0, 7, 3.2, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#eef4fa';
          ctx.fillRect(-7, -2.5, 13, 5);
          ctx.fillStyle = '#e03e3e';
          ctx.beginPath(); ctx.moveTo(6, -2.5); ctx.lineTo(12, 0); ctx.lineTo(6, 2.5); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#ffcf48';
          ctx.fillRect(-11, -1.5, 4, 3);
        } else if (p.type === 'plasma_bolt') {
          ctx.fillStyle = 'rgba(79, 242, 255, 0.34)';
          ctx.beginPath(); ctx.ellipse(0, 0, 14, 7.5, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#4ff2ff';
          ctx.beginPath(); ctx.ellipse(0, 0, 9, 4.4, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.ellipse(2, 0, 4.5, 2.2, 0, 0, Math.PI * 2); ctx.fill();
        } else if (p.type === 'bolt_round') {
          ctx.fillStyle = 'rgba(255, 200, 65, 0.42)';
          ctx.fillRect(-10, -2.6, 17, 5.2);
          ctx.fillStyle = '#ffe37a';
          ctx.fillRect(-8, -1.5, 14, 3);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(3, -1.0, 4, 2.0);
        } else if (p.type === 'laser_orb') {
          ctx.strokeStyle = 'rgba(79, 242, 255, 0.4)';
          ctx.lineWidth = 6;
          ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(9, 0); ctx.stroke();
          ctx.strokeStyle = '#4ff2ff';
          ctx.lineWidth = 2.8;
          ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(9, 0); ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(9, 0); ctx.stroke();
        } else if (p.type === 'ballista_bolt') {
          // Giant torsion bolt with wooden shaft, cross-fletching & steel broadhead!
          ctx.strokeStyle = '#4f331b';
          ctx.lineWidth = 3.8;
          ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(13, 0); ctx.stroke();
          ctx.strokeStyle = '#dfd4bc';
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(-22, -4); ctx.lineTo(-16, 0); ctx.lineTo(-22, 4); ctx.stroke();
          ctx.fillStyle = '#eef3fa';
          ctx.beginPath(); ctx.moveTo(10, -4.5); ctx.lineTo(22, 0); ctx.lineTo(10, 4.5); ctx.closePath(); ctx.fill();
        } else if (p.type === 'firebomb') {
          ctx.fillStyle = 'rgba(255, 110, 24, 0.42)';
          ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#261f1e';
          ctx.beginPath(); ctx.arc(0, 0, 5.8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ff9824';
          ctx.beginPath(); ctx.arc(1.5, -1.5, 3.8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff19a';
          ctx.beginPath(); ctx.arc(2, -2, 1.8, 0, Math.PI * 2); ctx.fill();
        } else if (p.type === 'arc_bolt') {
          ctx.strokeStyle = '#9bf0ff';
          ctx.lineWidth = 3.4;
          ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(10, 0); ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.stroke();
        } else if (p.type && p.type.indexOf('orb_') === 0) {
          const col = p.type === 'orb_gold' ? '#ffd966' :
                      p.type === 'orb_ice' ? '#7ce6ff' :
                      p.type === 'orb_cyan' ? '#4ff2ff' :
                      p.type === 'orb_jade' ? '#3bf0b4' :
                      p.type === 'orb_green' ? '#88ff7a' :
                      p.type === 'orb_fire' ? '#ff6e24' : '#c085ff';
          ctx.fillStyle = rgba(col, 0.34);
          ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI * 2); ctx.fill();
        } else {
          // Crisp arrow / javelin with steel triangular head & colored twin-fletching!
          const fletch = p.type === 'frost_arrow' ? '#75e4ff' :
                         p.type === 'poison_arrow' ? '#7be05c' :
                         p.type === 'arrow_red' ? '#ff5252' :
                         p.type === 'arrow_green' ? '#b0ff8c' : '#f0e6cc';
          const len = p.type === 'javelin' ? 15 : 11;
          ctx.strokeStyle = p.type === 'javelin' ? '#6b4728' : '#3a2a1b';
          ctx.lineWidth = p.type === 'javelin' ? 2.4 : 1.8;
          ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(len * 0.55, 0); ctx.stroke();
          // Metallic arrowhead
          ctx.fillStyle = p.type === 'javelin' ? '#e0b868' : p.type === 'frost_arrow' ? '#b8f5ff' : p.type === 'poison_arrow' ? '#a6ff78' : '#e6ecf5';
          ctx.beginPath();
          ctx.moveTo(len * 0.45, -2.6);
          ctx.lineTo(len * 0.95, 0);
          ctx.lineTo(len * 0.45, 2.6);
          ctx.closePath();
          ctx.fill();
          // Fletching feathers
          ctx.strokeStyle = fletch;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(-len - 1, -2.2); ctx.lineTo(-len + 4, 0);
          ctx.moveTo(-len - 1, 2.2); ctx.lineTo(-len + 4, 0);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    _drawBeams(ctx, sim) {
      for (const b of sim.beams) {
        const a = b.life / b.maxLife;
        ctx.lineCap = 'round';
        // Triple-pass additive beam glow!
        ctx.strokeStyle = rgba(b.color, a * 0.34);
        ctx.lineWidth = b.width * 1.9 * a;
        ctx.beginPath(); ctx.moveTo(b.sx, b.sy); ctx.lineTo(b.ex, b.ey); ctx.stroke();
        ctx.strokeStyle = rgba(b.color, a * 0.88);
        ctx.lineWidth = b.width * a;
        ctx.beginPath(); ctx.moveTo(b.sx, b.sy); ctx.lineTo(b.ex, b.ey); ctx.stroke();
        ctx.strokeStyle = rgba('#ffffff', a);
        ctx.lineWidth = b.width * 0.38 * a;
        ctx.beginPath(); ctx.moveTo(b.sx, b.sy); ctx.lineTo(b.ex, b.ey); ctx.stroke();
        // Muzzle & end flare orbs
        ctx.fillStyle = rgba('#ffffff', a * 0.85);
        ctx.beginPath(); ctx.arc(b.sx, b.sy, b.width * 0.55 * a, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(b.ex, b.ey, b.width * 0.72 * a, 0, Math.PI * 2); ctx.fill();
      }
    }

    _drawChains(ctx, sim) {
      for (const ch of sim.chains) {
        const a = ch.life / ch.maxLife;
        for (let pass = 0; pass < 3; pass++) {
          ctx.strokeStyle = pass === 0 ? rgba(ch.secondary, a * 0.42) : pass === 1 ? rgba(ch.color, a * 0.92) : rgba('#ffffff', a);
          ctx.lineWidth = pass === 0 ? 12 * a : pass === 1 ? 5.5 * a : 2.0 * a;
          ctx.beginPath();
          for (let i = 0; i < ch.pts.length - 1; i++) {
            const p0 = ch.pts[i], p1 = ch.pts[i + 1];
            ctx.moveTo(p0.x, p0.y);
            const segs = 4;
            for (let s = 1; s < segs; s++) {
              const t = s / segs;
              const jx = (Math.random() - 0.5) * 24;
              const jy = (Math.random() - 0.5) * 24;
              const mx = p0.x + (p1.x - p0.x) * t + jx;
              const my = p0.y + (p1.y - p0.y) * t + jy;
              ctx.lineTo(mx, my);
              // Tiny crackling fork branch on outer pass!
              if (pass === 1 && s === 2 && Math.random() < 0.65) {
                ctx.moveTo(mx, my);
                ctx.lineTo(mx + (Math.random() - 0.5) * 34, my + (Math.random() - 0.5) * 34);
                ctx.moveTo(mx, my);
              }
            }
            ctx.lineTo(p1.x, p1.y);
          }
          ctx.stroke();
        }
      }
    }

    _drawShockwaves(ctx, sim) {
      for (const s of sim.shockwaves) {
        const a = s.life / s.maxLife;
        ctx.strokeStyle = rgba(s.color, a * 0.9);
        ctx.lineWidth = 5.5 * a + 1.2;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.stroke();
        // Crisp white leading edge ring!
        ctx.strokeStyle = rgba('#ffffff', a * 0.55);
        ctx.lineWidth = 1.8 * a + 0.5;
        ctx.beginPath();
        ctx.arc(s.x, s.y, Math.max(1, s.r - 2), 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    _drawParticles(ctx, sim, solidPass) {
      for (let i = 0; i < sim.particles.length; i++) {
        const p = sim.particles[i];
        if (!!p.solid !== !!solidPass) continue;
        const a = p.life / p.maxLife;
        const sz = p.size * (solidPass ? (0.55 + 0.45 * a) : (0.4 + 0.6 * a));
        ctx.fillStyle = rgba(p.color, solidPass ? Math.min(0.95, a * 1.15) : a * 0.9);
        if (solidPass) {
          // Crisp retro pixel droplets for blood, acid, bone chips & dust/smoke!
          ctx.fillRect(Math.round(p.x - sz * 0.5), Math.round(p.y - sz * 0.5), Math.max(2, Math.round(sz)), Math.max(2, Math.round(sz)));
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, sz, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    _drawWeather(ctx, biome, vw, vh, t) {
      const wType = biome.weather;
      if (!wType) return;
      ctx.save();
      for (const m of this.weatherMotes) {
        let sx, sy, col;
        if (wType === 'snow') {
          sx = ((m.x + t * 0.075 * m.v + Math.sin(t * 1.4 + m.p) * 0.015) % 1) * vw;
          sy = ((m.y + t * 0.13 * m.v) % 1) * vh;
          col = m.p > 4.2 ? 'rgba(225, 244, 255, 0.72)' : 'rgba(240, 250, 255, 0.52)';
        } else if (wType === 'embers') {
          sx = ((m.x + Math.sin(t + m.p) * 0.02 + t * 0.02) % 1) * vw;
          sy = ((1 - ((m.y + t * 0.08 * m.v) % 1))) * vh;
          col = 'rgba(255, 130, 40, 0.65)';
        } else if (wType === 'sand') {
          sx = ((m.x + t * 0.22 * m.v) % 1) * vw;
          sy = ((m.y + Math.sin(t * 2 + m.p) * 0.01) % 1) * vh;
          if (m.p > 4.5) {
            ctx.fillStyle = 'rgba(232, 200, 135, 0.18)';
            ctx.fillRect(sx, sy, 26, 2);
            continue;
          }
          col = 'rgba(232, 200, 135, 0.36)';
        } else if (wType === 'fireflies') {
          sx = ((m.x + Math.sin(t * 0.5 + m.p) * 0.04 + 1) % 1) * vw;
          sy = ((m.y + Math.cos(t * 0.4 + m.p) * 0.04 + 1) % 1) * vh;
          col = 'rgba(175, 255, 120, ' + (0.25 + 0.45 * Math.abs(Math.sin(t * 2 + m.p))) + ')';
        } else if (wType === 'stars') {
          sx = m.x * vw;
          sy = m.y * vh;
          col = 'rgba(195, 215, 255, ' + (0.2 + 0.5 * Math.abs(Math.sin(t * 1.5 + m.p))) + ')';
        } else if (wType === 'neon_rain') {
          sx = ((m.x + t * 0.08 * m.v) % 1) * vw;
          sy = ((m.y + t * 0.42 * m.v) % 1) * vh;
          col = m.p > 3.1 ? 'rgba(62, 240, 255, 0.42)' : 'rgba(255, 79, 216, 0.35)';
          ctx.fillStyle = col;
          ctx.fillRect(sx, sy, 2, 12);
          continue;
        } else if (wType === 'sparks') {
          sx = ((m.x + Math.sin(t * 1.4 + m.p) * 0.03 + t * 0.04) % 1) * vw;
          sy = ((m.y + t * 0.14 * m.v) % 1) * vh;
          col = m.p > 2.5 ? 'rgba(79, 242, 255, 0.6)' : 'rgba(255, 200, 90, 0.55)';
        } else if (wType === 'petals') {
          sx = ((m.x + t * 0.065 * m.v + Math.sin(t * 1.6 + m.p) * 0.025 + 1) % 1) * vw;
          sy = ((m.y + t * 0.075 * m.v) % 1) * vh;
          col = m.p > 3.1 ? 'rgba(255, 192, 212, 0.72)' : 'rgba(255, 232, 240, 0.65)';
          ctx.fillStyle = col;
          ctx.fillRect(sx, sy, Math.max(2, m.s * 1.4), Math.max(2, m.s * 0.9));
          continue;
        } else if (wType === 'gunpowder') {
          sx = ((m.x + t * 0.07 * m.v) % 1) * vw;
          sy = ((m.y + Math.sin(t * 0.9 + m.p) * 0.02 + 1) % 1) * vh;
          col = m.p > 4.2 ? 'rgba(255, 175, 95, 0.36)' : 'rgba(195, 188, 178, 0.24)';
        } else if (wType === 'steam') {
          sx = ((m.x + Math.sin(t * 0.7 + m.p) * 0.03 + 1) % 1) * vw;
          sy = ((1 - ((m.y + t * 0.055 * m.v) % 1))) * vh;
          col = 'rgba(218, 228, 235, 0.26)';
        } else if (wType === 'heat_motes') {
          sx = ((m.x + Math.sin(t * 1.1 + m.p) * 0.02 + 1) % 1) * vw;
          sy = ((1 - ((m.y + t * 0.065 * m.v) % 1))) * vh;
          col = 'rgba(255, 210, 95, ' + (0.28 + 0.35 * Math.abs(Math.sin(t * 2 + m.p))) + ')';
        } else if (wType === 'aurora') {
          sx = ((m.x + Math.sin(t * 0.6 + m.p) * 0.05 + t * 0.02 + 1) % 1) * vw;
          sy = ((m.y + Math.cos(t * 0.4 + m.p) * 0.03 + 1) % 1) * vh;
          col = m.p > 3.2 ? 'rgba(98, 238, 255, 0.50)' : 'rgba(162, 130, 255, 0.45)';
        } else if (wType === 'blood_mist') {
          sx = ((m.x + t * 0.04 * m.v) % 1) * vw;
          sy = ((m.y + Math.sin(t * 0.8 + m.p) * 0.025 + 1) % 1) * vh;
          col = m.p > 3.6 ? 'rgba(255, 68, 98, 0.42)' : 'rgba(165, 32, 58, 0.34)';
        } else if (wType === 'void_motes') {
          sx = ((m.x + Math.sin(t * 0.7 + m.p) * 0.04 + 1) % 1) * vw;
          sy = ((1 - ((m.y + t * 0.045 * m.v) % 1))) * vh;
          col = m.p > 3.1 ? 'rgba(196, 108, 255, 0.55)' : 'rgba(96, 240, 214, 0.42)';
        } else if (wType === 'chronal_sparks') {
          sx = ((m.x + Math.cos(t * 1.4 + m.p) * 0.03 + t * 0.035 + 1) % 1) * vw;
          sy = ((m.y + Math.sin(t * 1.2 + m.p) * 0.04 + 1) % 1) * vh;
          col = m.p > 4.0 ? 'rgba(255, 98, 212, 0.60)' : (m.p > 2.0 ? 'rgba(101, 220, 255, 0.62)' : 'rgba(255, 240, 138, 0.55)');
        } else {
          // pollen
          sx = ((m.x + t * 0.025 * m.v) % 1) * vw;
          sy = ((m.y + Math.sin(t + m.p) * 0.02 + 1) % 1) * vh;
          col = 'rgba(255, 244, 184, 0.42)';
        }
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(sx, sy, m.s * (wType === 'sand' ? 0.8 : 1), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    getMinimapRect(vw, vh) {
      if (vw <= 768) {
        const mw = Math.min(126, Math.round(vw * 0.32));
        const mh = Math.round(mw * (M.const.WORLD_H / M.const.WORLD_W));
        return { x: vw - mw - 10, y: 88, w: mw, h: mh };
      }
      const mw = 206;
      const mh = Math.round(mw * (M.const.WORLD_H / M.const.WORLD_W));
      const bottomPad = vw < 1140 ? 80 : 18;
      return { x: vw - mw - 18, y: vh - mh - bottomPad, w: mw, h: mh };
    }

    _drawMinimap(ctx, sim, cam, vw, vh) {
      const r = this.getMinimapRect(vw, vh);
      const sx = r.w / M.const.WORLD_W;
      const sy = r.h / M.const.WORLD_H;

      ctx.save();
      ctx.translate(r.x, r.y);
      // Crisp pixel frame
      ctx.fillStyle = 'rgba(10, 11, 17, 0.90)';
      ctx.fillRect(-3, -3, r.w + 6, r.h + 6);
      ctx.strokeStyle = '#07080c';
      ctx.lineWidth = 2;
      ctx.strokeRect(-3, -3, r.w + 6, r.h + 6);
      ctx.strokeStyle = 'rgba(218, 178, 92, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-1, -1, r.w + 2, r.h + 2);

      // Clip contents strictly inside minimap frame so camera rect never overflows!
      ctx.beginPath();
      ctx.rect(0, 0, r.w, r.h);
      ctx.clip();

      if (sim.terrain) {
        ctx.globalAlpha = 0.72;
        ctx.drawImage(sim.terrain.canvas, 0, 0, r.w, r.h);
        ctx.globalAlpha = 1;
      }

      // Plot all living units as crisp team pips!
      const c0 = M.data.FACTIONS[sim.leftFaction].colors.glow;
      const c1 = M.data.FACTIONS[sim.rightFaction].colors.glow;
      for (let i = 0; i < sim.units.length; i++) {
        const u = sim.units[i];
        if (!u.alive) continue;
        ctx.fillStyle = u.side === 0 ? c0 : c1;
        const ps = (u.def.traits && u.def.traits.indexOf('large') !== -1) || (u.extraTraits && u.extraTraits.indexOf('large') !== -1) ? 4 : (u.def.role === 'legendary' || u.def.role === 'unique' ? 3 : 2);
        ctx.fillRect(u.x * sx - ps * 0.5, u.y * sy - ps * 0.5, ps, ps);
      }

      // Current viewport camera frame
      const cw = (vw / cam.zoom) * sx;
      const ch = (vh / cam.zoom) * sy;
      const cx = cam.x * sx - cw * 0.5;
      const cy = cam.y * sy - ch * 0.5;
      ctx.strokeStyle = 'rgba(255, 245, 210, 0.85)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(cx, cy, cw, ch);

      ctx.restore();
    }
  }

  M.BattleRenderer = BattleRenderer;
})(window.StratRealm = window.StratRealm || {});
