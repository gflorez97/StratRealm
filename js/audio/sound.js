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
      this.ambNodes = null;
      this.ambKey = null;
      this._intensity = 0;
      this._drumTimer = 0;
    }

    _out(node, pan) {
      const ctx = this.ctx;
      if (ctx && typeof ctx.createStereoPanner === 'function' && Number.isFinite(pan) && Math.abs(pan) > 0.02) {
        const sp = ctx.createStereoPanner();
        sp.pan.value = Math.max(-0.85, Math.min(0.85, pan));
        node.connect(sp);
        sp.connect(ctx.destination);
      } else if (ctx) {
        node.connect(ctx.destination);
      }
    }

    setBattleIntensity(level, dt) {
      this._intensity = Math.max(0, Math.min(1, level || 0));
      if (this.ambNodes && this.ambNodes.droneGain && this.ctx) {
        const target = this.muted ? 0 : (0.34 + this._intensity * 0.42);
        this.ambNodes.droneGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.4);
      }
      if (this.muted || !this.ctx || this.ctx.state !== 'running' || this._intensity < 0.25) return;
      this._drumTimer = (this._drumTimer || 0) - (dt || 0.016);
      if (this._drumTimer <= 0) {
        this._drumTimer = 1.15 - this._intensity * 0.36;
        const ctx = this.ctx, t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(76 + this._intensity * 10, t);
        osc.frequency.exponentialRampToValueAtTime(38, t + 0.18);
        const amp = (0.045 + this._intensity * 0.04) * this.volume;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(amp, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.26);
      }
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
      if (this.ambNodes && this.ambNodes.master && this.ctx) {
        this.ambNodes.master.gain.setTargetAtTime(this.muted ? 0 : 0.045 * this.volume, this.ctx.currentTime, 0.12);
      }
      return this.muted;
    }

    stopAmbient() {
      if (!this.ambNodes) return;
      try {
        for (const n of this.ambNodes.stops || []) {
          try { n.stop(); } catch (_) {}
          try { n.disconnect(); } catch (_) {}
        }
        if (this.ambNodes.master) this.ambNodes.master.disconnect();
      } catch (_) {}
      this.ambNodes = null;
      this.ambKey = null;
      this._intensity = 0;
      this._drumTimer = 0;
    }

    _out(node, pan) {
      const ctx = this.ctx;
      if (ctx && typeof ctx.createStereoPanner === 'function' && Number.isFinite(pan) && Math.abs(pan) > 0.02) {
        const sp = ctx.createStereoPanner();
        sp.pan.value = Math.max(-0.85, Math.min(0.85, pan));
        node.connect(sp);
        sp.connect(ctx.destination);
      } else if (ctx) {
        node.connect(ctx.destination);
      }
    }

    setBattleIntensity(level, dt) {
      this._intensity = Math.max(0, Math.min(1, level || 0));
      if (this.ambNodes && this.ambNodes.droneGain && this.ctx) {
        const target = this.muted ? 0 : (0.34 + this._intensity * 0.42);
        this.ambNodes.droneGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.4);
      }
      if (this.muted || !this.ctx || this.ctx.state !== 'running' || this._intensity < 0.25) return;
      this._drumTimer = (this._drumTimer || 0) - (dt || 0.016);
      if (this._drumTimer <= 0) {
        this._drumTimer = 1.15 - this._intensity * 0.36;
        const ctx = this.ctx, t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(76 + this._intensity * 10, t);
        osc.frequency.exponentialRampToValueAtTime(38, t + 0.18);
        const amp = (0.045 + this._intensity * 0.04) * this.volume;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(amp, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.26);
      }
    }

    setAmbient(biomeId, lighting) {
      const key = (biomeId || 'steppe') + '|' + (lighting || 'default');
      if (this.ambKey === key && this.ambNodes) {
        if (this.ctx && this.ambNodes.master) {
          this.ambNodes.master.gain.setTargetAtTime(this.muted ? 0 : 0.045 * this.volume, this.ctx.currentTime, 0.25);
        }
        return;
      }
      this.stopAmbient();
      if (!this.ctx || !this.noiseBuf || this.ctx.state !== 'running') return;
      const biome = (M.data && M.data.BIOMES && M.data.BIOMES[biomeId]) || null;
      const w = (biome && biome.weather) || 'pollen';
      const ctx = this.ctx;
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      master.gain.linearRampToValueAtTime(this.muted ? 0.0001 : 0.045 * this.volume, ctx.currentTime + 1.0);
      master.connect(ctx.destination);

      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuf;
      noise.loop = true;
      const filt = ctx.createBiquadFilter();
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      if (w === 'embers' || w === 'steam') {
        filt.type = 'lowpass'; filt.frequency.value = 180; lfo.frequency.value = 0.22; lfoG.gain.value = 60;
      } else if (w === 'neon_rain') {
        filt.type = 'highpass'; filt.frequency.value = 2100; lfo.frequency.value = 0.35; lfoG.gain.value = 350;
      } else if (w === 'snow' || w === 'sand' || w === 'gunpowder') {
        filt.type = 'bandpass'; filt.frequency.value = w === 'sand' ? 420 : 680; filt.Q.value = 2.2;
        lfo.frequency.value = 0.16; lfoG.gain.value = 180;
      } else {
        filt.type = 'bandpass'; filt.frequency.value = 320; filt.Q.value = 0.9;
        lfo.frequency.value = 0.12; lfoG.gain.value = 95;
      }
      lfo.connect(lfoG);
      lfoG.connect(filt.frequency);
      noise.connect(filt);
      filt.connect(master);
      noise.start();
      lfo.start();
      const stops = [noise, lfo];

      // Subtle atmospheric harmonic drone for mystical / night / blood_moon / eclipse battles
      let droneGain = null;
      if (w === 'stars' || w === 'aurora' || w === 'void_motes' || w === 'blood_mist' || w === 'chronal_sparks' || lighting === 'night' || lighting === 'blood_moon' || lighting === 'eclipse') {
        const dr = ctx.createOscillator();
        const dg = ctx.createGain();
        dr.type = 'sine';
        dr.frequency.value = lighting === 'blood_moon' || w === 'blood_mist' ? 58 : lighting === 'eclipse' || w === 'void_motes' ? 52 : 73;
        dg.gain.value = 0.42;
        dr.connect(dg);
        dg.connect(master);
        dr.start();
        stops.push(dr);
        droneGain = dg;
      }
      this.ambNodes = { master, stops, droneGain };
      this.ambKey = key;
    }

    playEvent(ev, pan) {
      if (!ev) return;
      if (ev.type === 'horn') this.playWarhorn();
      else if (ev.type === 'victory') this.playVictory(ev.winner, ev.factionId);
      else if (ev.type === 'clash') this.playClash(pan);
      else if (ev.type === 'clang') this.playClang(pan);
      else if (ev.type === 'bow') this.playBow(pan);
      else if (ev.type === 'gunshot') this.playGunshot(pan);
      else if (ev.type === 'volley') this.playVolley(pan);
      else if (ev.type === 'mg_burst') this.playMgBurst(pan);
      else if (ev.type === 'dive_whistle') this.playDiveWhistle(pan);
      else if (ev.type === 'gong') this.playGong(pan);
      else if (ev.type === 'cannon') this.playCannon(pan);
      else if (ev.type === 'saber') this.playSaber(pan);
      else if (ev.type === 'roar') this.playRoar(pan);
      else if (ev.type === 'veteran') this.playVeteran(pan);
      else if (ev.type === 'zap') this.playZap(pan);
      else if (ev.type === 'boom' || ev.type === 'meteor') this.playExplosion(ev.type === 'meteor' ? 1.0 : 0.55, pan);
      else if (ev.type === 'stomp' || ev.type === 'titan_fall') this.playExplosion(0.75, pan);
      else if (ev.type === 'spell') this.playSpell(ev.sound, pan);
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

    playVictory(winnerSide, factionId) {
      if (!this._canPlay('victory', 2000)) return;
      const ctx = this.ctx, t = ctx.currentTime;
      // Subtle faction-tuned victory chord flourish!
      const dark = factionId === 'undead' || factionId === 'vampires' || factionId === 'eldritch' || factionId === 'xenos';
      const brass = factionId === 'marines' || factionId === 'mechs' || factionId === 'dwarves' || factionId === 'tercios';
      const notes = dark ? [196.0, 233.1, 293.7, 392.0] : brass ? [220.0, 277.2, 329.6, 440.0] : [261.6, 329.6, 392.0, 523.2];
      notes.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = brass ? 'sawtooth' : 'triangle';
        const out = brass ? ctx.createBiquadFilter() : null;
        if (out) { out.type = 'lowpass'; out.frequency.setValueAtTime(1400, t + i * 0.14); }
        osc.frequency.setValueAtTime(f, t + i * 0.14);
        gain.gain.setValueAtTime(0.001, t + i * 0.14);
        gain.gain.linearRampToValueAtTime((brass ? 0.06 : 0.11) * this.volume, t + i * 0.14 + 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.14 + 1.45);
        if (out) { osc.connect(out); out.connect(gain); } else { osc.connect(gain); }
        gain.connect(ctx.destination);
        osc.start(t + i * 0.14); osc.stop(t + i * 0.14 + 1.55);
      });
    }

    playClash(pan) {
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
      src.connect(bp); bp.connect(gain); this._out(gain, pan);
      src.start(t); src.stop(t + 0.1);
    }

    playClang(pan) {
      if (!this._canPlay('clang', 120)) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1100 + Math.random() * 500, t);
      osc.frequency.exponentialRampToValueAtTime(520, t + 0.08);
      gain.gain.setValueAtTime(0.03 * this.volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(gain); this._out(gain, pan);
      osc.start(t); osc.stop(t + 0.1);
    }

    playBow(pan) {
      if (!this._canPlay('bow', 110)) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280 + Math.random() * 70, t);
      osc.frequency.exponentialRampToValueAtTime(95, t + 0.06);
      gain.gain.setValueAtTime(0.045 * this.volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      osc.connect(gain); this._out(gain, pan);
      osc.start(t); osc.stop(t + 0.08);
    }

    playGunshot(pan) {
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
      src.connect(bp); bp.connect(gain); this._out(gain, pan);
      src.start(t); src.stop(t + 0.095);
    }

    playVolley(pan) {
      if (!this._canPlay('volley', 260) || !this.noiseBuf) return;
      const ctx = this.ctx, t = ctx.currentTime;
      for (let i = 0; i < 3; i++) {
        const dt = i * 0.028 + Math.random() * 0.014;
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(780 + Math.random() * 340, t + dt);
        bp.Q.value = 1.4;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.08 * this.volume, t + dt);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.14);
        src.connect(bp); bp.connect(gain); this._out(gain, pan);
        src.start(t + dt); src.stop(t + dt + 0.16);
      }
    }

    playMgBurst(pan) {
      if (!this._canPlay('mg', 180) || !this.noiseBuf) return;
      const ctx = this.ctx, t = ctx.currentTime;
      for (let i = 0; i < 3; i++) {
        const dt = i * 0.055;
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1250 + Math.random() * 200, t + dt);
        bp.Q.value = 2.4;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.065 * this.volume, t + dt);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.042);
        src.connect(bp); bp.connect(gain); this._out(gain, pan);
        src.start(t + dt); src.stop(t + dt + 0.05);
      }
    }

    playDiveWhistle(pan) {
      if (!this._canPlay('whistle', 1800)) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1180, t);
      osc.frequency.exponentialRampToValueAtTime(460, t + 0.65);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.05 * this.volume, t + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.68);
      osc.connect(gain); this._out(gain, pan);
      osc.start(t); osc.stop(t + 0.72);
    }

    playGong(pan) {
      if (!this._canPlay('gong', 1400)) return;
      const ctx = this.ctx, t = ctx.currentTime;
      for (const [f, amp] of [[116, 0.14], [174, 0.08], [248, 0.05]]) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 0.96, t + 1.5);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(amp * this.volume, t + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 1.65);
        osc.connect(gain); this._out(gain, pan);
        osc.start(t); osc.stop(t + 1.75);
      }
    }

    playCannon(pan) {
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
      src.connect(lp); lp.connect(gain); this._out(gain, pan);
      src.start(t); src.stop(t + 0.48);
    }

    playSaber(pan) {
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
      osc.connect(bp); bp.connect(gain); this._out(gain, pan);
      osc.start(t); osc.stop(t + 0.16);
    }

    playRoar(pan) {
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
      osc.connect(lp); lp.connect(gain); this._out(gain, pan);
      osc.start(t); osc.stop(t + 0.48);
    }

    playVeteran(pan) {
      if (!this._canPlay('vet', 260)) return;
      const ctx = this.ctx, t = ctx.currentTime;
      [523.2, 659.2, 783.9].forEach((f, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t + i * 0.06);
        gain.gain.setValueAtTime(0.06 * this.volume, t + i * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.06 + 0.25);
        osc.connect(gain); this._out(gain, pan);
        osc.start(t + i * 0.06); osc.stop(t + i * 0.06 + 0.28);
      });
    }

    playZap(pan) {
      if (!this._canPlay('zap', 120)) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1600, t);
      osc.frequency.exponentialRampToValueAtTime(220, t + 0.12);
      gain.gain.setValueAtTime(0.05 * this.volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(gain); this._out(gain, pan);
      osc.start(t); osc.stop(t + 0.14);
    }

    playExplosion(strength, pan) {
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
      src.connect(lp); lp.connect(gain); this._out(gain, pan);
      src.start(t); src.stop(t + 0.65);
    }

    playSpell(kind, pan) {
      if (!this._canPlay('spell_' + (kind || 'x'), 150)) return;
      if (kind === 'meteor' || kind === 'explosion' || kind === 'arcane_boom') {
        this.playExplosion(0.8, pan);
        return;
      }
      if (kind === 'lightning') {
        this.playZap(pan);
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
      osc.connect(gain); this._out(gain, pan);
      osc.start(t); osc.stop(t + 0.45);
    }
  }

  M.SoundEngine = SoundEngine;
})(window.StratRealm = window.StratRealm || {});
