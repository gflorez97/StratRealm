/* ============================================================
   PANTHEON: Clash of Realms — 6 Battle Environments (Biomes)
   ============================================================ */
(function (M) {
  'use strict';

  const BIOMES = {
    steppe: {
      id: 'steppe',
      name: 'Sunlit Steppe',
      subtitle: 'Golden plains split by a winding ford & fallen marble',
      groundBase: '#6b7e42',
      groundAlt: '#82944a',
      groundDark: '#4f6030',
      groundHighlight: '#a5ab63',
      roadColor: '#9e9271',
      waterColor: '#3a728a',
      waterEdge: '#7ea28f',
      propType: 'ruins_trees',
      weather: 'pollen',
      cloudTint: 'rgba(20, 32, 14, 0.14)',
      ambientTint: 'rgba(255, 232, 175, 0.05)',
      vignette: 'rgba(14, 22, 10, 0.42)',
      hasRiver: true,
      riverType: 'water',
      corpseTint: '#596337',
      uiAccent: '#e2c06b'
    },
    caldera: {
      id: 'caldera',
      name: 'Ashen Caldera',
      subtitle: 'Basalt wastes carved by searing molten rivers',
      groundBase: '#30292b',
      groundAlt: '#3f3436',
      groundDark: '#1e191b',
      groundHighlight: '#5e453e',
      roadColor: '#453838',
      waterColor: '#e85016',
      waterEdge: '#ffaa2c',
      propType: 'obsidian',
      weather: 'embers',
      cloudTint: 'rgba(10, 5, 5, 0.22)',
      ambientTint: 'rgba(255, 100, 35, 0.06)',
      vignette: 'rgba(20, 6, 4, 0.55)',
      hasRiver: true,
      riverType: 'lava',
      corpseTint: '#2b2020',
      uiAccent: '#ff7a33'
    },
    tundra: {
      id: 'tundra',
      name: 'Glacial Tundra',
      subtitle: 'Sweeping snowfields & cracked ice sheets in a whiteout',
      groundBase: '#b8cddb',
      groundAlt: '#d4e4ee',
      groundDark: '#87a1b5',
      groundHighlight: '#eef7fc',
      roadColor: '#9eb6c7',
      waterColor: '#5a94b8',
      waterEdge: '#cbe7f5',
      propType: 'ice_pines',
      weather: 'snow',
      cloudTint: 'rgba(38, 62, 88, 0.14)',
      ambientTint: 'rgba(180, 228, 255, 0.06)',
      vignette: 'rgba(18, 32, 48, 0.36)',
      hasRiver: true,
      riverType: 'ice',
      corpseTint: '#7a95a8',
      uiAccent: '#7ad8ff'
    },
    desert: {
      id: 'desert',
      name: 'Cursed Dunes',
      subtitle: 'Sun-bleached sandstone, sunken obelisks & a shimmering oasis',
      groundBase: '#be985e',
      groundAlt: '#d4b074',
      groundDark: '#8f6e40',
      groundHighlight: '#e8cc97',
      roadColor: '#a8844c',
      waterColor: '#2d8285',
      waterEdge: '#c8b47c',
      propType: 'obelisks',
      weather: 'sand',
      cloudTint: 'rgba(65, 42, 16, 0.12)',
      ambientTint: 'rgba(255, 206, 128, 0.07)',
      vignette: 'rgba(42, 26, 8, 0.42)',
      hasRiver: false,
      oasis: true,
      corpseTint: '#8c6e42',
      uiAccent: '#e6b865'
    },
    deepwood: {
      id: 'deepwood',
      name: 'Whispering Deepwood',
      subtitle: 'Moss-draped ancient clearings & druidic standing stones',
      groundBase: '#334d30',
      groundAlt: '#436339',
      groundDark: '#20331e',
      groundHighlight: '#67854b',
      roadColor: '#5c523b',
      waterColor: '#2f5f5c',
      waterEdge: '#507558',
      propType: 'deep_forest',
      weather: 'fireflies',
      cloudTint: 'rgba(8, 20, 12, 0.20)',
      ambientTint: 'rgba(140, 255, 160, 0.04)',
      vignette: 'rgba(6, 18, 9, 0.56)',
      hasRiver: true,
      riverType: 'water',
      corpseTint: '#2b3d26',
      uiAccent: '#7ce374'
    },
    astral: {
      id: 'astral',
      name: 'Astral Citadel',
      subtitle: 'Starlit celestial marble carved with pulsing arcane rings',
      groundBase: '#272947',
      groundAlt: '#33365e',
      groundDark: '#16172b',
      groundHighlight: '#4e5285',
      roadColor: '#3f4270',
      waterColor: '#482873',
      waterEdge: '#80e0ff',
      propType: 'astral_pillars',
      weather: 'stars',
      cloudTint: 'rgba(60, 40, 110, 0.14)',
      ambientTint: 'rgba(155, 120, 255, 0.05)',
      vignette: 'rgba(10, 8, 24, 0.58)',
      hasRiver: false,
      astralRings: true,
      corpseTint: '#1f203b',
      uiAccent: '#b08aff'
    }
  };

  const BIOME_ORDER = ['steppe', 'caldera', 'tundra', 'desert', 'deepwood', 'astral'];

  M.data = M.data || {};
  M.data.BIOMES = BIOMES;
  M.data.BIOME_ORDER = BIOME_ORDER;
})(window.Mythos = window.Mythos || {});
