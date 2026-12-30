/* ============================================================
   StratRealm — Constants & Enums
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
    BLOCKED: 5,
    MUD: 6,
    ROAD: 7,
    SHALLOW: 8,
    RUBBLE: 9
  };

  const TERRAIN_META = {
    0: { key: 'open',    label: 'Open Ground',  short: 'OPEN',    speed: 1.00, cavSpeed: 1.00, cover: 0,  color: '#d4ccb8' },
    1: { key: 'water',   label: 'Deep Water',   short: 'WATER',   speed: 0.75, cavSpeed: 0.65, cover: 0,  color: '#63d6ff' },
    2: { key: 'lava',    label: 'Molten Lava',  short: 'LAVA',    speed: 0.72, cavSpeed: 0.64, cover: 0,  color: '#ff7a33' },
    3: { key: 'ice',     label: 'Slick Ice',    short: 'ICE',     speed: 1.24, cavSpeed: 1.18, cover: 0,  color: '#9ee8ff' },
    4: { key: 'forest',  label: 'Forest Cover', short: 'COVER',   speed: 0.86, cavSpeed: 0.68, cover: 18, color: '#7ce374' },
    5: { key: 'blocked', label: 'Obstacle',     short: 'WALL',    speed: 0.75, cavSpeed: 0.70, cover: 20, color: '#c4b8a6' },
    6: { key: 'mud',     label: 'Mud / Marsh',  short: 'MUD',     speed: 0.76, cavSpeed: 0.62, cover: 0,  color: '#b0895c' },
    7: { key: 'road',    label: 'Causeway Road',short: 'ROAD',    speed: 1.14, cavSpeed: 1.14, cover: 0,  color: '#ffe29c' },
    8: { key: 'shallow', label: 'Shallow Ford', short: 'FORD',    speed: 0.82, cavSpeed: 0.70, cover: 0,  color: '#7cd8e6' },
    9: { key: 'rubble',  label: 'Scree Rubble', short: 'RUBBLE',  speed: 0.88, cavSpeed: 0.75, cover: 12, color: '#c8cfd9' }
  };

  // Single source of truth for weather simulation, HUD pills & tooltips
  const WEATHER_EFFECTS = {
    pollen:         { id: 'pollen',         icon: '☀',  label: 'Clear',         speedMult: 1.00, rangeMult: 1.00, manaMult: 1.00, dmg: {},                              summary: 'Clear sightlines' },
    embers:         { id: 'embers',         icon: '🔥', label: 'Volcanic Ash',  speedMult: 0.98, rangeMult: 0.96, manaMult: 1.00, dmg: { fire: 1.10, frost: 0.92 },     summary: '+10% Fire · -8% Frost · -4% Rng' },
    snow:           { id: 'snow',           icon: '❄',  label: 'Blizzard',      speedMult: 0.93, rangeMult: 0.90, manaMult: 1.00, dmg: { frost: 1.10, fire: 0.90 },     summary: '-7% Spd · -10% Rng · +10% Frost' },
    sand:           { id: 'sand',           icon: '〰', label: 'Sandstorm',     speedMult: 0.94, rangeMult: 0.86, manaMult: 1.00, dmg: {},                              summary: '-6% Spd · -14% Rng haze' },
    fireflies:      { id: 'fireflies',      icon: '✦',  label: 'Calm Canopy',   speedMult: 1.00, rangeMult: 0.98, manaMult: 1.08, dmg: {},                              summary: '+8% Mana regen · -2% Rng' },
    stars:          { id: 'stars',          icon: '✧',  label: 'Starlight',     speedMult: 1.00, rangeMult: 1.04, manaMult: 1.12, dmg: { arcane: 1.06, sacred: 1.06 },  summary: '+4% Rng · +12% Mana · +6% Arcane/Sacred' },
    neon_rain:      { id: 'neon_rain',      icon: '🌧', label: 'Neon Rain',     speedMult: 0.96, rangeMult: 0.92, manaMult: 1.00, dmg: { fire: 0.88, lightning: 1.10 }, summary: '-4% Spd · -8% Rng · +10% Ltn / -12% Fire' },
    sparks:         { id: 'sparks',         icon: '⚡', label: 'Static Storm',  speedMult: 1.00, rangeMult: 0.98, manaMult: 1.06, dmg: { lightning: 1.10 },             summary: '+10% Lightning · +6% Mana' },
    petals:         { id: 'petals',         icon: '✿',  label: 'Blossom Gale',  speedMult: 1.03, rangeMult: 1.00, manaMult: 1.00, dmg: {},                              summary: 'Tailwind: +3% Spd' },
    gunpowder:      { id: 'gunpowder',      icon: '💨', label: 'Gunsmoke',      speedMult: 0.98, rangeMult: 0.90, manaMult: 1.00, dmg: {},                              summary: '-10% Rng in smoke · -2% Spd' },
    steam:          { id: 'steam',          icon: '♨',  label: 'Steam Vent',    speedMult: 0.96, rangeMult: 0.92, manaMult: 1.00, dmg: { fire: 0.90, lightning: 1.06 }, summary: '-8% Rng · -10% Fire · +6% Ltn' },
    heat_motes:     { id: 'heat_motes',     icon: '☀',  label: 'Sweltering',    speedMult: 0.96, rangeMult: 0.98, manaMult: 1.00, dmg: { fire: 1.08, frost: 0.92 },     summary: '+8% Fire · -8% Frost · -4% Spd' },
    aurora:         { id: 'aurora',         icon: '◈',  label: 'Aurora Surge',  speedMult: 1.00, rangeMult: 1.02, manaMult: 1.14, dmg: { sacred: 1.06, arcane: 1.06 },  summary: '+14% Mana · +6% Sacred/Arcane' },
    blood_mist:     { id: 'blood_mist',     icon: '☾',  label: 'Blood Mist',    speedMult: 1.00, rangeMult: 0.90, manaMult: 1.06, dmg: { arcane: 1.06 }, drainMult: 1.12, summary: '-10% Rng · +12% Drain · +6% Arcane' },
    void_motes:     { id: 'void_motes',     icon: '◉',  label: 'Void Rift',     speedMult: 0.98, rangeMult: 0.94, manaMult: 1.14, dmg: { arcane: 1.08 },                summary: '+14% Mana · +8% Arcane · -6% Rng' },
    chronal_sparks: { id: 'chronal_sparks', icon: '⧖',  label: 'Chronal Flux',  speedMult: 1.04, rangeMult: 1.00, manaMult: 1.10, dmg: {},                              summary: '+4% Spd · +10% Mana regen' }
  };

  const RENDER_3D = {
    ELEV_SCALE: 132,
    WATER_Y: -10,
    RIVER_BED_Y: -36,
    DEFAULT_PITCH_DEG: 46,
    FOV: 36,
    MESH_SEG_X: 120,
    MESH_SEG_Y: 70,
    DECAL_W: 1200,
    DECAL_H: 700,
    DECAL_UPLOAD_HZ: 10,
    MAX_SPELL_LIGHTS: 6,
    UNIT_SCALE: 0.56,
    HERO_SCALE: 0.66,
    LARGE_SCALE: 0.98,
    APEX_SCALE: 1.14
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
    TERRAIN_META,
    WEATHER_EFFECTS,
    RENDER_3D,
    MAX_UNITS: 4200,
    SIM_DT: 1 / 60
  };
})(window.StratRealm = window.StratRealm || {});
