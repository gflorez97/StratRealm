/* ============================================================
   PANTHEON: Clash of Realms — Core Utilities & Spatial Grid
   ============================================================ */
(function (M) {
  'use strict';

  /** Fast deterministic PRNG (Mulberry32) */
  function createRNG(seed) {
    let s = seed >>> 0;
    return function rand() {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Hash 2D integer coords to [0,1) for procedural terrain noise */
  function hash2D(x, y, seed) {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed || 0, 1442695041);
    h = (h ^ (h >>> 13)) >>> 0;
    h = Math.imul(h, 1274126177) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  /** Smooth value noise in [0,1] */
  function valueNoise2D(x, y, seed) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash2D(ix, iy, seed);
    const b = hash2D(ix + 1, iy, seed);
    const c = hash2D(ix, iy + 1, seed);
    const d = hash2D(ix + 1, iy + 1, seed);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  /** Fractional Brownian Motion (multi-octave value noise) */
  function fbm2D(x, y, seed, octaves) {
    let val = 0;
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    const count = octaves || 4;
    for (let i = 0; i < count; i++) {
      val += valueNoise2D(x * freq, y * freq, (seed || 0) + i * 97) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2.02;
    }
    return val / norm;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function distSq(ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    return dx * dx + dy * dy;
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  function angleDiff(a, b) {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const n = parseInt(clean, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function shadeColor(hex, factor) {
    const c = hexToRgb(hex);
    const r = clamp(Math.round(c.r * factor), 0, 255);
    const g = clamp(Math.round(c.g * factor), 0, 255);
    const b = clamp(Math.round(c.b * factor), 0, 255);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function mixColor(hexA, hexB, t) {
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    const r = Math.round(lerp(a.r, b.r, t));
    const g = Math.round(lerp(a.g, b.g, t));
    const bl = Math.round(lerp(a.b, b.b, t));
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  function rgba(hex, alpha) {
    const c = hexToRgb(hex);
    return 'rgba(' + c.r + ',' + c.g + ',' + c.b + ',' + alpha + ')';
  }

  function formatNum(n) {
    return Math.round(n).toLocaleString('en-US');
  }

  /**
   * High-performance uniform spatial hash grid backed by flat Int32Arrays.
   * Zero allocations per rebuild when capacity fits all active units.
   */
  class SpatialGrid {
    constructor(worldW, worldH, cellSize) {
      this.cellSize = cellSize;
      this.cols = Math.ceil(worldW / cellSize);
      this.rows = Math.ceil(worldH / cellSize);
      this.numCells = this.cols * this.rows;
      this.head = new Int32Array(this.numCells);
      this.next = new Int32Array(4096);
      this.head.fill(-1);
    }

    ensureCapacity(count) {
      if (count > this.next.length) {
        let cap = this.next.length;
        while (cap < count) cap *= 2;
        this.next = new Int32Array(cap);
      }
    }

    clear() {
      this.head.fill(-1);
    }

    insert(index, x, y) {
      const cx = clamp((x / this.cellSize) | 0, 0, this.cols - 1);
      const cy = clamp((y / this.cellSize) | 0, 0, this.rows - 1);
      const cell = cy * this.cols + cx;
      this.next[index] = this.head[cell];
      this.head[cell] = index;
    }

    /** Calls fn(unitIndex) for every unit in cells intersecting radius around (x, y). */
    queryRadius(x, y, radius, fn) {
      const cs = this.cellSize;
      const minX = clamp(((x - radius) / cs) | 0, 0, this.cols - 1);
      const maxX = clamp(((x + radius) / cs) | 0, 0, this.cols - 1);
      const minY = clamp(((y - radius) / cs) | 0, 0, this.rows - 1);
      const maxY = clamp(((y + radius) / cs) | 0, 0, this.rows - 1);
      const head = this.head;
      const next = this.next;
      const cols = this.cols;

      for (let cy = minY; cy <= maxY; cy++) {
        const rowOff = cy * cols;
        for (let cx = minX; cx <= maxX; cx++) {
          let idx = head[rowOff + cx];
          while (idx !== -1) {
            fn(idx);
            idx = next[idx];
          }
        }
      }
    }
  }

  M.utils = {
    createRNG,
    hash2D,
    valueNoise2D,
    fbm2D,
    clamp,
    lerp,
    distSq,
    dist,
    angleDiff,
    hexToRgb,
    shadeColor,
    mixColor,
    rgba,
    formatNum,
    SpatialGrid
  };
})(window.Mythos = window.Mythos || {});
