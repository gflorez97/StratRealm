/* ============================================================
   PANTHEON: Clash of Realms — Constants & Enums
   ============================================================ */
(function (M) {
  'use strict';

  const WORLD_W = 2400;
  const WORLD_H = 1400;
  const GRID_CELL = 68;
  const DEPLOY_MARGIN_X = 110;
  const DEPLOY_ZONE_W = 680; // each side's deployment zone width
  const DEPLOY_MARGIN_Y = 90;

  const DAMAGE_TYPES = [
    'slash',
    'pierce',
    'blunt',
    'fire',
    'frost',
    'lightning',
    'sacred',
    'poison',
    'arcane'
  ];

  const DAMAGE_META = {
    slash:     { label: 'Slash',     color: '#d9dfe6' },
    pierce:    { label: 'Pierce',    color: '#cbd5e1' },
    blunt:     { label: 'Blunt',     color: '#a89f91' },
    fire:      { label: 'Fire',      color: '#ff6a2a' },
    frost:     { label: 'Frost',     color: '#63d6ff' },
    lightning: { label: 'Lightning', color: '#a78bfa' },
    sacred:    { label: 'Sacred',    color: '#ffd966' },
    poison:    { label: 'Poison',    color: '#7ed957' },
    arcane:    { label: 'Arcane',    color: '#d96bff' }
  };

  const BATTLE_SCALES = {
    skirmish:  { id: 'skirmish',  label: 'Skirmish (2,500 pts)', budget: 2500 },
    standard:  { id: 'standard',  label: 'Grand (5,000 pts)',    budget: 5000 },
    epic:      { id: 'epic',      label: 'Epic (9,000 pts)',     budget: 9000 },
    legendary: { id: 'legendary', label: 'Mythic (14,000 pts)',  budget: 14000 }
  };

  const FORMATIONS = {
    line:   { id: 'line',   label: 'Line' },
    box:    { id: 'box',    label: 'Phalanx' },
    wedge:  { id: 'wedge',  label: 'Wedge' },
    loose:  { id: 'loose',  label: 'Skirmish' }
  };

  const ORDERS = {
    advance:  { id: 'advance',  label: 'Advance' },
    charge:   { id: 'charge',   label: 'Charge!' },
    hold:     { id: 'hold',     label: 'Hold Line' },
    flankN:   { id: 'flankN',   label: 'Flank North' },
    flankS:   { id: 'flankS',   label: 'Flank South' },
    skirmish: { id: 'skirmish', label: 'Skirmish' },
    guard:    { id: 'guard',    label: 'Guard Back' },
    cast:     { id: 'cast',     label: 'Artillery / Cast' }
  };

  const TERRAIN = {
    OPEN: 0,
    WATER: 1,
    LAVA: 2,
    ICE: 3,
    FOREST: 4,
    BLOCKED: 5
  };

  M.const = {
    WORLD_W,
    WORLD_H,
    GRID_CELL,
    DEPLOY_MARGIN_X,
    DEPLOY_ZONE_W,
    DEPLOY_MARGIN_Y,
    DAMAGE_TYPES,
    DAMAGE_META,
    BATTLE_SCALES,
    FORMATIONS,
    ORDERS,
    TERRAIN,
    MAX_UNITS: 4200,
    SIM_DT: 1 / 60
  };
})(window.Mythos = window.Mythos || {});
