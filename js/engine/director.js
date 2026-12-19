/* ============================================================
   StratRealm — Camera & Cinematic Director
   Handles smooth pan/zoom, screen shake, unit follow, and
   auto-director tracking the fiercest mythic clashes.
   ============================================================ */
(function (M) {
  'use strict';

  const { clamp } = M.utils;

  class Camera {
    constructor() {
      const C = M.const;
      this.x = C.WORLD_W * 0.5;
      this.y = C.WORLD_H * 0.5;
      this.zoom = 0.62;
      this.targetX = this.x;
      this.targetY = this.y;
      this.targetZoom = this.zoom;
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
      this.cinematic = false;
      this.followUnitId = -1;
      this.cinematicTimer = 0;
      this.minZoom = 0.28;
    }

    _computeMinZoom(viewW, viewH) {
      const C = M.const;
      return clamp(Math.min(viewW / (C.WORLD_W + 40), viewH / (C.WORLD_H + 40)), 0.13, 0.34);
    }

    fitWorld(viewW, viewH) {
      const C = M.const;
      this.minZoom = this._computeMinZoom(viewW, viewH);
      const zx = viewW / (C.WORLD_W + 40);
      const zy = viewH / (C.WORLD_H + 40);
      this.targetX = C.WORLD_W * 0.5;
      this.targetY = C.WORLD_H * 0.5;
      this.targetZoom = clamp(Math.min(zx, zy), this.minZoom, 1.15);
      this.x = this.targetX;
      this.y = this.targetY;
      this.zoom = this.targetZoom;
    }

    addShake(mag) {
      this.shakeMag = Math.min(20, Math.max(this.shakeMag, mag));
    }

    panBy(dxScreen, dyScreen) {
      this.cinematic = false;
      this.followUnitId = -1;
      this.targetX -= dxScreen / this.zoom;
      this.targetY -= dyScreen / this.zoom;
      this._clampTargets();
    }

    zoomAt(factor, screenX, screenY, viewW, viewH) {
      this.minZoom = this._computeMinZoom(viewW, viewH);
      const prevZoom = this.targetZoom;
      const nextZoom = clamp(prevZoom * factor, this.minZoom, 2.35);
      // Anchor zoom toward cursor position
      const wx = this.targetX + (screenX - viewW * 0.5) / prevZoom;
      const wy = this.targetY + (screenY - viewH * 0.5) / prevZoom;
      this.targetZoom = nextZoom;
      this.targetX = wx - (screenX - viewW * 0.5) / nextZoom;
      this.targetY = wy - (screenY - viewH * 0.5) / nextZoom;
      this._clampTargets();
    }

    _clampTargets() {
      const C = M.const;
      this.targetX = clamp(this.targetX, 120, C.WORLD_W - 120);
      this.targetY = clamp(this.targetY, 100, C.WORLD_H - 100);
    }

    screenToWorld(sx, sy, viewW, viewH) {
      return {
        x: this.x + (sx - viewW * 0.5) / this.zoom,
        y: this.y + (sy - viewH * 0.5) / this.zoom
      };
    }

    update(dt, sim, viewW, viewH) {
      // Follow selected unit if active
      if (this.followUnitId !== -1) {
        const u = sim.units.find(x => x.id === this.followUnitId && x.alive);
        if (u) {
          this.targetX = u.x;
          this.targetY = u.y;
          this.targetZoom = Math.max(this.targetZoom, 1.05);
        } else {
          this.followUnitId = -1;
        }
      } else if (this.cinematic && sim.phase === 'running') {
        this.cinematicTimer += dt;
        // Gently orbit/zoom between battle hotspot and sweeping mid-shot
        const wave = Math.sin(this.cinematicTimer * 0.22);
        this.targetX = sim.hotspot.x + Math.sin(this.cinematicTimer * 0.31) * 140;
        this.targetY = sim.hotspot.y + Math.cos(this.cinematicTimer * 0.27) * 70;
        const baseZ = this._computeMinZoom(viewW, viewH);
        this.targetZoom = clamp(baseZ * (1.28 + wave * 0.36 + sim.hotspot.intensity * 0.22), Math.max(0.18, baseZ * 1.1), 1.25);
        this._clampTargets();
      }

      const smooth = 1 - Math.exp(-8.5 * dt);
      this.x += (this.targetX - this.x) * smooth;
      this.y += (this.targetY - this.y) * smooth;
      this.zoom += (this.targetZoom - this.zoom) * smooth;

      if (this.shakeMag > 0.1) {
        this.shakeX = (Math.random() - 0.5) * 2 * this.shakeMag;
        this.shakeY = (Math.random() - 0.5) * 2 * this.shakeMag;
        this.shakeMag *= Math.exp(-9 * dt);
      } else {
        this.shakeMag = 0;
        this.shakeX = 0;
        this.shakeY = 0;
      }
    }
  }

  M.Camera = Camera;
})(window.StratRealm = window.StratRealm || {});
