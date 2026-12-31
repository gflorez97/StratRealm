/* ============================================================
   StratRealm — Automated Tournament Cup Engine
   8- or 16-realm single-elimination bracket with live watchable
   matches, quick auto-sim, and localStorage champion history.
   ============================================================ */
(function (M) {
  'use strict';

  const HISTORY_KEY = 'stratrealm_tournament_history_v1';

  function loadHistory() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.slice(0, 16) : [];
    } catch (_) {
      return [];
    }
  }

  function saveChampion(entry) {
    try {
      const list = loadHistory();
      list.unshift(entry);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 16)));
    } catch (_) {}
  }

  function shuffle(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    return out;
  }

  class TournamentCup {
    constructor() {
      this.size = 8;
      this.rounds = [];
      this.champion = null;
      this.runnerUp = null;
      this.activeRef = null;
      this.lastRef = null;
      this.scale = 'skirmish';
      this.history = loadHistory();
    }

    start(size, scale) {
      this.size = size === 16 ? 16 : 8;
      this.scale = (scale && M.const.BATTLE_SCALES[scale]) ? scale : 'skirmish';
      this.champion = null;
      this.runnerUp = null;
      this.activeRef = null;
      this.lastRef = null;
      const D = M.data;
      const pool = shuffle(D.FACTION_ORDER.filter(f => f !== 'temporal')).slice(0, this.size);
      const biomes = D.BIOME_ORDER || ['steppe'];
      const r0 = [];
      for (let i = 0; i < this.size; i += 2) {
        r0.push({
          f0: pool[i],
          f1: pool[i + 1],
          biomeId: biomes[Math.floor(Math.random() * biomes.length)],
          seed: Math.floor(1000 + Math.random() * 98000),
          winner: null, // 0 | 1
          winnerId: null,
          score: ''
        });
      }
      this.rounds = [r0];
      let cnt = r0.length;
      while (cnt > 1) {
        cnt = cnt >> 1;
        const nextR = [];
        for (let i = 0; i < cnt; i++) {
          nextR.push({
            f0: null,
            f1: null,
            biomeId: biomes[Math.floor(Math.random() * biomes.length)],
            seed: Math.floor(1000 + Math.random() * 98000),
            winner: null,
            winnerId: null,
            score: ''
          });
        }
        this.rounds.push(nextR);
      }
    }

    getRoundLabel(roundIdx) {
      const rem = this.rounds.length - roundIdx;
      if (rem === 1) return 'GRAND FINAL';
      if (rem === 2) return 'SEMIFINALS';
      if (rem === 3) return 'QUARTERFINALS';
      return 'ROUND OF 16';
    }

    getCurrentMatch() {
      for (let r = 0; r < this.rounds.length; r++) {
        const round = this.rounds[r];
        for (let m = 0; m < round.length; m++) {
          const match = round[m];
          if (match.f0 && match.f1 && match.winner === null) {
            return { roundIdx: r, matchIdx: m, match };
          }
        }
      }
      return null;
    }

    buildMatchConfig(roundIdx, matchIdx) {
      const round = this.rounds[roundIdx];
      const match = round && round[matchIdx];
      if (!match || !match.f0 || !match.f1) return null;
      return {
        biomeId: match.biomeId,
        lighting: '',
        scale: this.scale,
        leftFaction: match.f0,
        rightFaction: match.f1,
        seed: match.seed,
        squads: [
          ...M.data.buildDefaultArmy(match.f0, 0, this.scale),
          ...M.data.buildDefaultArmy(match.f1, 1, this.scale)
        ]
      };
    }

    recordWinner(roundIdx, matchIdx, winnerSide, scoreText) {
      const round = this.rounds[roundIdx];
      const match = round && round[matchIdx];
      if (!match || match.winner !== null) return;
      const side = winnerSide === 1 ? 1 : 0;
      match.winner = side;
      match.winnerId = side === 0 ? match.f0 : match.f1;
      match.score = scoreText || '';
      const loserId = side === 0 ? match.f1 : match.f0;

      if (roundIdx + 1 < this.rounds.length) {
        const nextMatch = this.rounds[roundIdx + 1][matchIdx >> 1];
        if ((matchIdx & 1) === 0) nextMatch.f0 = match.winnerId;
        else nextMatch.f1 = match.winnerId;
      } else {
        this.champion = match.winnerId;
        this.runnerUp = loserId;
        const entry = {
          date: new Date().toISOString().slice(0, 10),
          size: this.size,
          scale: this.scale,
          championId: this.champion,
          runnerUpId: this.runnerUp
        };
        saveChampion(entry);
        this.history = loadHistory();
      }
      this.activeRef = null;
    }

    autoSimMatch(roundIdx, matchIdx) {
      const cfg = this.buildMatchConfig(roundIdx, matchIdx);
      if (!cfg) return null;
      const sim = new M.BattleSimulation();
      sim.loadSetup(cfg);
      sim.startBattle();
      for (let t = 0; t < 1500 && sim.phase !== 'ended'; t++) {
        sim.step(1 / 30);
      }
      let wSide = sim.winner;
      const s0 = sim.stats.sides[0], s1 = sim.stats.sides[1];
      if (wSide !== 0 && wSide !== 1) {
        const p0 = s0.alivePower / Math.max(1, s0.startPower);
        const p1 = s1.alivePower / Math.max(1, s1.startPower);
        wSide = p1 > p0 ? 1 : 0;
      }
      const score = s0.alive + '–' + s1.alive;
      this.recordWinner(roundIdx, matchIdx, wSide, score);
      return this.rounds[roundIdx][matchIdx];
    }
  }

  M.tournament = {
    TournamentCup,
    loadHistory
  };
})(window.StratRealm = window.StratRealm || {});
