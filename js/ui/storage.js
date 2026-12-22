/* ============================================================
   StratRealm — Saveable Army Presets (localStorage)
   Save, load, list, and delete custom army builds locally.
   ============================================================ */
(function (M) {
  'use strict';

  const KEY = 'stratrealm_saved_armies_v1';

  function loadAll() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.filter(x => {
        if (!x || typeof x.id !== 'string' || typeof x.name !== 'string' || !Array.isArray(x.squads)) return false;
        return x.squads.every(s =>
          s && typeof s.unitId === 'string' &&
          M.data.UNITS[s.unitId] &&
          Number.isFinite(Number(s.count)) &&
          Number(s.count) > 0
          ) && x.squads.filter(s => M.data.UNITS[s.unitId] && (M.data.UNITS[s.unitId].unique || M.data.UNITS[s.unitId].role === 'unique')).length ===
            new Set(x.squads.filter(s => M.data.UNITS[s.unitId] && (M.data.UNITS[s.unitId].unique || M.data.UNITS[s.unitId].role === 'unique')).map(s => s.unitId)).size;
      }).slice(0, 24) : [];
    } catch (_) {
      return [];
    }
  }

  function persist(list) {
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
      return true;
    } catch (_) {
      return false;
    }
  }

  function saveArmy(name, factionId, squads) {
    const cleanName = String(name || '').trim().slice(0, 32) || 'Custom Army';
    const D = M.data;
    const savedUniqueIds = new Set();
    const validSquads = (squads || []).filter(s => D.UNITS[s.unitId] && s.count > 0).filter(s => {
      const unit = D.UNITS[s.unitId];
      if (unit.unique || unit.role === 'unique') {
        if (savedUniqueIds.has(unit.id)) return false;
        savedUniqueIds.add(unit.id);
      }
      return true;
    }).map(s => ({
      factionId: s.factionId || factionId,
      unitId: s.unitId,
      count: (D.UNITS[s.unitId].unique || D.UNITS[s.unitId].role === 'unique') ? 1 : Math.max(1, Math.min(240, s.count | 0)),
      // Save normalized horizontal offset (0..1 from own rear) so loading onto EITHER West or East mirrors cleanly!
      relX: s.side === 0
        ? (s.x - M.const.DEPLOY_MARGIN_X) / M.const.DEPLOY_ZONE_W
        : (M.const.WORLD_W - M.const.DEPLOY_MARGIN_X - s.x) / M.const.DEPLOY_ZONE_W,
      relY: (s.y - M.const.DEPLOY_MARGIN_Y) / (M.const.WORLD_H - M.const.DEPLOY_MARGIN_Y * 2),
      formation: s.formation || 'line',
      order: s.order || 'advance'
    }));
    const entry = {
      id: 'sa_' + Date.now() + '_' + Math.floor(Math.random() * 9999),
      name: cleanName,
      factionId,
      createdAt: Date.now(),
      squads: validSquads
    };
    const list = loadAll();
    list.unshift(entry);
    persist(list.slice(0, 24));
    return entry;
  }

  function deleteArmy(id) {
    const list = loadAll().filter(x => x.id !== id);
    persist(list);
    return list;
  }

  function instantiateOnSide(entry, side) {
    const C = M.const;
    const D = M.data;
    const uniqueIds = new Set();
    return (entry.squads || []).filter(s => D.UNITS[s.unitId]).filter(s => {
      const unit = D.UNITS[s.unitId];
      if (unit.unique || unit.role === 'unique') {
        if (uniqueIds.has(unit.id)) return false;
        uniqueIds.add(unit.id);
      }
      return true;
    }).map((s, idx) => {
      const unit = D.UNITS[s.unitId];
      const formation = C.FORMATIONS[s.formation] ? s.formation : 'line';
      const order = C.ORDERS[s.order] ? s.order : (unit.role === 'mage' ? 'cast' : unit.role === 'ranged' ? 'skirmish' : 'advance');
      const rawRx = Number(s.relX);
      const rawRy = Number(s.relY);
      const rx = Number.isFinite(rawRx) ? Math.max(0.05, Math.min(0.95, rawRx)) : 0.55;
      const ry = Number.isFinite(rawRy) ? Math.max(0.05, Math.min(0.95, rawRy)) : 0.5;
      const xLeft = C.DEPLOY_MARGIN_X + rx * C.DEPLOY_ZONE_W;
      return {
        uid: side + '_sv_' + Date.now() + '_' + idx + '_' + Math.floor(Math.random() * 999),
        side,
        factionId: s.factionId || entry.factionId,
        unitId: s.unitId,
        count: (unit.unique || unit.role === 'unique') ? 1 : Math.max(1, Math.min(240, s.count | 0)),
        x: side === 0 ? xLeft : C.WORLD_W - xLeft,
        y: C.DEPLOY_MARGIN_Y + ry * (C.WORLD_H - C.DEPLOY_MARGIN_Y * 2),
        formation,
        order
      };
    });
  }

  function summarize(entry) {
    const U = M.data.UNITS;
    let units = 0, pts = 0;
    for (const s of (entry.squads || [])) {
      if (!U[s.unitId]) continue;
      units += s.count;
      pts += s.count * U[s.unitId].cost;
    }
    return { units, pts, squads: (entry.squads || []).length };
  }

  M.storage = {
    loadAll,
    saveArmy,
    deleteArmy,
    instantiateOnSide,
    summarize
  };
})(window.StratRealm = window.StratRealm || {});
