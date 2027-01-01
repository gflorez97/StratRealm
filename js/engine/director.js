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
      this.pitchDeg = (C.RENDER_3D && C.RENDER_3D.DEFAULT_PITCH_DEG) || 46;
      this.anglePreset = 1; // 0 = Top-Down (68°), 1 = Diorama (46°), 2 = Heroic (32°)
      this.fov = (C.RENDER_3D && C.RENDER_3D.FOV) || 36;
      this.groundProjector = null;
      this.reducedMotion = false;
      this.eventFocus = null; // { x, y, zoomMult, timer, priority }
    }

    setAnglePreset(idx) {
      const presets = [68, 46, 32];
      this.anglePreset = ((idx | 0) + 3) % 3;
      this.pitchDeg = presets[this.anglePreset];
      return this.pitchDeg;
    }

    cycleAnglePreset() {
      return this.setAnglePreset(this.anglePreset + 1);
    }

    getAngleLabel() {
      return this.anglePreset === 0 ? 'F1 68°' : this.anglePreset === 2 ? 'F3 32°' : 'F2 46°';
    }

    notifyEvent(ev) {
      if (!this.cinematic || !ev || ev.x === undefined || ev.y === undefined) return;
      let priority = 0, duration = 0, zoomMult = 1.85;
      if (ev.type === 'bridge_collapse') { priority = 4; duration = 3.2; zoomMult = 1.75; }
      else if (ev.type === 'boss_phase2') { priority = 4; duration = 3.0; zoomMult = 2.05; }
      else if (ev.type === 'transform') { priority = 3; duration = 2.6; zoomMult = 2.15; }
      else if (ev.type === 'heavy_slam') { priority = 2; duration = 1.6; zoomMult = 1.95; }
      if (!priority) return;
      if (this.eventFocus && this.eventFocus.timer > 0 && this.eventFocus.priority > priority) return;
      this.eventFocus = { x: ev.x, y: ev.y, timer: duration, priority, zoomMult };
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
      if (this.reducedMotion) return;
      this.shakeMag = Math.min(20, Math.max(this.shakeMag, mag));
    }

    setCinematic(enabled) {
      this.cinematic = !!enabled;
      this.followUnitId = -1;
      if (enabled) this.cinematicTimer = 0;
    }

    panBy(dxScreen, dyScreen, viewW, viewH) {
      this.cinematic = false;
      this.followUnitId = -1;
      this.targetX -= dxScreen / this.zoom;
      this.targetY -= dyScreen / this.zoom;
      if (viewW && viewH) this._clampTargets(viewW, viewH);
      else this._clampTargets();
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
      this._clampTargets(viewW, viewH);
    }

    _clampTargets(viewW, viewH) {
      const C = M.const;
      if (viewW && viewH) {
        const halfViewW = (viewW * 0.5) / this.targetZoom;
        const halfViewH = (viewH * 0.5) / this.targetZoom;
        const minX = Math.min(C.WORLD_W * 0.5, halfViewW);
        const maxX = Math.max(C.WORLD_W * 0.5, C.WORLD_W - halfViewW);
        const minY = Math.min(C.WORLD_H * 0.5, halfViewH);
        const maxY = Math.max(C.WORLD_H * 0.5, C.WORLD_H - halfViewH);
        this.targetX = clamp(this.targetX, minX, maxX);
        this.targetY = clamp(this.targetY, minY, maxY);
      } else {
        this.targetX = clamp(this.targetX, 120, C.WORLD_W - 120);
        this.targetY = clamp(this.targetY, 100, C.WORLD_H - 100);
      }
    }

    screenToWorld(sx, sy, viewW, viewH) {
      if (this.groundProjector) {
        const hit = this.groundProjector(sx, sy, viewW, viewH);
        if (hit) return hit;
      }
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
          this.targetZoom = clamp(Math.max(this.targetZoom, 0.82), Math.max(0.18, this._computeMinZoom(viewW, viewH)), 1.35);
          this._clampTargets(viewW, viewH);
        } else {
          this.followUnitId = -1;
        }
      } else if (this.cinematic && sim.phase === 'running') {
        this.cinematicTimer += dt;
        const baseZ = this._computeMinZoom(viewW, viewH);
        if (this.eventFocus && this.eventFocus.timer > 0) {
          this.eventFocus.timer -= dt;
          this.targetX = this.eventFocus.x;
          this.targetY = this.eventFocus.y;
          this.targetZoom = clamp(baseZ * this.eventFocus.zoomMult, Math.max(0.22, baseZ * 1.25), 1.32);
          if (this.eventFocus.timer <= 0) this.eventFocus = null;
        } else {
          // Track the hottest clash, with a slow restrained drift instead of
          // orbiting a stale or empty battlefield point.
          const driftX = Math.sin(this.cinematicTimer * 0.22) * 38;
          const driftY = Math.cos(this.cinematicTimer * 0.18) * 24;
          this.targetX = sim.hotspot.x + driftX;
          this.targetY = sim.hotspot.y + driftY;
          this.targetZoom = clamp(baseZ * (1.55 + sim.hotspot.intensity * 0.34), Math.max(0.18, baseZ * 1.15), 1.18);
        }
        this._clampTargets(viewW, viewH);
      }

      const followSmoothing = this.followUnitId !== -1 ? 5.2 : 8.5;
      const smooth = 1 - Math.exp(-followSmoothing * dt);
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
