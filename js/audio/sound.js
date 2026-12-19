/* ============================================================
   StratRealm — Procedural Web Audio Engine
   Synthesizes warhorns, clashes, arrows, thunder, meteors,
   frost winds, healing chimes & victory fanfare with zero assets.
   ============================================================ */
(function (M) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.volume = 0.42;
      this.lastPlayed = {};
      this.noiseBuf = null;
    }

    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this._buildNoiseBuffer();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    _buildNoiseBuffer() {
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr * 1.2, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }

    _canPlay(key, minMs) {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return false;
      const now = performance.now();
      if (now - (this.lastPlayed[key] || 0) < minMs) return false;
      this.lastPlayed[key] = now;
      return true;
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    playEvent(ev) {
      if (!ev) return;
      if (ev.type === 'horn') this.playWarhorn();
      else if (ev.type === 'victory') this.playVictory();
      else if (ev.type === 'clash') this.playClash();
      else if (ev.type === 'clang') this.playClang();
      else if (ev.type === 'bow') this.playBow();
      else if (ev.type === 'gunshot') this.playGunshot();
      else if (ev.type === 'cannon') this.playCannon();
      else if (ev.type === 'saber') this.playSaber();
      else if (ev.type === 'roar') this.playRoar();
      else if (ev.type === 'veteran') this.playVeteran();
      else if (ev.type === 'zap') this.playZap();
      else if (ev.type === 'boom' || ev.type === 'meteor') this.playExplosion(ev.type === 'meteor' ? 1.0 : 0.55);
      else if (ev.type === 'stomp' || ev.type === 'titan_fall') this.playExplosion(0.75);
      else if (ev.type === 'spell') this.playSpell(ev.sound);
    }

    playWarhorn() {
      if (!this._canPlay('horn', 1200)) return;
      const ctx = this.ctx, t = ctx.currentTime;
      for (const freq of [110, 165, 220]) {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq * 0.96, t);
        osc.frequency.linearRampToValueAtTime(freq, t + 0.35);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(420, t);
        filter.frequency.exponentialRampToValueAtTime(900, t + 0.5);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.08 * this.volume, t + 0.25);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 1.9);
        osc.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
        osc.start(t); osc.stop(t + 2.0);
      }
    }

    playVictory() {
      if (!this._canPlay('victory', 2000)) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const notes = [261.6, 329.6, 392.0, 523.2];
      notes.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t + i * 0.16);
        gain.gain.setValueAtTime(0.001, t + i * 0.16);
        gain.gain.linearRampToValueAtTime(0.11 * this.volume, t + i * 0.16 + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.16 + 1.4);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(t + i * 0.16); osc.stop(t + i * 0.16 + 1.5);
      });
    }

    playClash() {
      if (!this._canPlay('clash', 85) || !this.noiseBuf) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1400 + Math.random() * 1400, t);
      bp.Q.value = 3.5;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.06 * this.volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      src.connect(bp); bp.connect(gain); gain.connect(ctx.destination);
      src.start(t); src.stop(t + 0.1);
    }

    playClang() {
      if (!this._canPlay('clang', 120)) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1100 + Math.random() * 500, t);
      osc.frequency.exponentialRampToValueAtTime(520, t + 0.08);
      gain.gain.setValueAtTime(0.03 * this.volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.1);
    }

    playBow() {
      if (!this._canPlay('bow', 110)) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280 + Math.random() * 70, t);
      osc.frequency.exponentialRampToValueAtTime(95, t + 0.06);
      gain.gain.setValueAtTime(0.045 * this.volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.08);
    }

    playGunshot() {
      if (!this._canPlay('gun', 90) || !this.noiseBuf) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(920 + Math.random() * 260, t);
      bp.Q.value = 1.6;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.095 * this.volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
      src.connect(bp); bp.connect(gain); gain.connect(ctx.destination);
      src.start(t); src.stop(t + 0.095);
    }

    playCannon() {
      if (!this._canPlay('cannon', 180) || !this.noiseBuf) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(240, t);
      lp.frequency.exponentialRampToValueAtTime(42, t + 0.42);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.28 * this.volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.46);
      src.connect(lp); lp.connect(gain); gain.connect(ctx.destination);
      src.start(t); src.stop(t + 0.48);
    }

    playSaber() {
      if (!this._canPlay('saber', 110)) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(195 + Math.random() * 55, t);
      osc.frequency.exponentialRampToValueAtTime(115, t + 0.14);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(480, t);
      bp.Q.value = 3.0;
      gain.gain.setValueAtTime(0.075 * this.volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(bp); bp.connect(gain); gain.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.16);
    }

    playRoar() {
      if (!this._canPlay('roar', 450)) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, t);
      osc.frequency.exponentialRampToValueAtTime(52, t + 0.42);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(460, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11 * this.volume, t + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(lp); lp.connect(gain); gain.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.48);
    }

    playVeteran() {
      if (!this._canPlay('vet', 260)) return;
      const ctx = this.ctx, t = ctx.currentTime;
      [523.2, 659.2, 783.9].forEach((f, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t + i * 0.06);
        gain.gain.setValueAtTime(0.06 * this.volume, t + i * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.06 + 0.25);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(t + i * 0.06); osc.stop(t + i * 0.06 + 0.28);
      });
    }

    playZap() {
      if (!this._canPlay('zap', 120)) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1600, t);
      osc.frequency.exponentialRampToValueAtTime(220, t + 0.12);
      gain.gain.setValueAtTime(0.05 * this.volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.14);
    }

    playExplosion(strength) {
      if (!this._canPlay('boom', 140) || !this.noiseBuf) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(340, t);
      lp.frequency.exponentialRampToValueAtTime(55, t + 0.55);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.24 * strength * this.volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
      src.connect(lp); lp.connect(gain); gain.connect(ctx.destination);
      src.start(t); src.stop(t + 0.65);
    }

    playSpell(kind) {
      if (!this._canPlay('spell_' + (kind || 'x'), 150)) return;
      if (kind === 'meteor' || kind === 'explosion' || kind === 'arcane_boom') {
        this.playExplosion(0.8);
        return;
      }
      if (kind === 'lightning') {
        this.playZap();
        return;
      }
      const ctx = this.ctx, t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'heal' || kind === 'buff' ? 'sine' : 'triangle';
      const f0 = kind === 'heal' ? 440 : kind === 'necro' ? 130 : kind === 'frost' ? 680 : 320;
      const f1 = kind === 'heal' ? 660 : kind === 'necro' ? 95 : kind === 'frost' ? 420 : 540;
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(f1, t + 0.35);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.07 * this.volume, t + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.45);
    }
  }

  M.SoundEngine = SoundEngine;
})(window.StratRealm = window.StratRealm || {});
