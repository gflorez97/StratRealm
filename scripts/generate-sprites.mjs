import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';

const API_BASE = 'https://api.retrodiffusion.ai/v2';
const API_KEY = process.env.RD_API_KEY;
const OUT_DIR = path.resolve('assets/sprites');

// CLI flags:
//   --list                   List all 104 units, factions, sizes, pose archetypes & on-disk progress
//   --pack-only              Rebuild manifest.js & manifest.json from existing PNGs (no API key needed)
//   --dry-run                Check exact live USD cost & remaining balance via Retro Diffusion ($0 spent)
//   --faction=angels,mecha   Comma-separated faction IDs to target
//   --unit=elder_dragon      Comma-separated unit IDs to target
//   --poses=0,1,2            Which poses to generate (tip: run --poses=0 first to approve designs!)
//   --style=rd_core__default Retro Diffusion style (rd_lite__default, rd_core__default, rd_pro__default)
//   --style-ref=path.png     Override global style anchor (default: assets/sprites/_style_anchor.png)
//   --no-global-anchor       Skip _style_anchor.png if a realm picks up unwanted bronze/crimson bleed
//   --no-palette             Disable strict input_palette PNG locking
//   --overwrite              Regenerate PNGs even if they already exist on disk
//   --fresh                  Bypass cached idempotency keys when retrying a failed task
//   --seed=4242              Base seed offset (deterministic per unitId across all 3 poses)
//   --delay=500              Delay (ms) between API requests
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v === undefined ? true : v];
  })
);

const LIST_ONLY = Boolean(args.list);
const PACK_ONLY = Boolean(args['pack-only']);
const DRY_RUN = Boolean(args['dry-run']);
const STYLE = args.style || 'rd_core__default';
const USE_PALETTE = !args['no-palette'];
const USE_GLOBAL_ANCHOR = !args['no-global-anchor'];
const OVERWRITE = Boolean(args.overwrite);
const FRESH = Boolean(args.fresh);
const BASE_SEED = args.seed ? Number(args.seed) : 4242;
const REQUEST_DELAY = args.delay !== undefined ? Number(args.delay) : 500;
const GLOBAL_STYLE_REF = args['style-ref']
  ? path.resolve(args['style-ref'])
  : path.join(OUT_DIR, '_style_anchor.png');

const TARGET_POSES = args.poses
  ? String(args.poses).split(',').map((s) => Number(s.trim())).filter((n) => n === 0 || n === 1 || n === 2)
  : [0, 1, 2];

const FILTER_FACTIONS = args.faction ? new Set(String(args.faction).split(',').map((s) => s.trim())) : null;
const FILTER_UNITS = args.unit ? new Set(String(args.unit).split(',').map((s) => s.trim())) : null;

if (!LIST_ONLY && !PACK_ONLY && !API_KEY) {
  console.error('Missing RD_API_KEY. In bash run: export RD_API_KEY="rdpk-your-key"');
  process.exit(1);
}

/* ---- 1. Load StratRealm factions.js, units.js & ALT_FORMS from sprites.js ---- */
const ALT_FORMS = {
  alt_vamp_bat: {
    id: 'alt_vamp_bat',
    name: 'Shadow Bat Swarm',
    faction: 'vampires',
    role: 'flying',
    scale: 1.25,
    visual: { body: 'alt_vamp_bat', glow: '#ff3b5c' }
  },
  alt_vamp_horror: {
    id: 'alt_vamp_horror',
    name: 'Dread Bat-Horror',
    faction: 'vampires',
    role: 'legendary',
    scale: 2.55,
    visual: { body: 'alt_vamp_horror', glow: '#ff3b5c' }
  }
};

function loadStratRealmData() {
  const sandbox = { window: {} };
  sandbox.window.StratRealm = {};
  vm.createContext(sandbox);

  for (const rel of ['js/data/factions.js', 'js/data/units.js']) {
    const code = fs.readFileSync(path.resolve(rel), 'utf8');
    vm.runInContext(code, sandbox, { filename: rel });
  }
  const data = sandbox.window.StratRealm.data;
  data.ALL_UNITS = { ...data.UNITS, ...ALT_FORMS };
  return data;
}

/* ---- 2. Zero-Dependency PNG Palette Builder & Foot Anchor Detector ---- */
function hexToRgb(hex) {
  if (!hex || typeof hex !== 'string') return null;
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  if (Number.isNaN(n)) return null;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function makeRamp(hex, stops = [1.32, 1.0, 0.72, 0.44]) {
  const c = hexToRgb(hex);
  if (!c) return [];
  return stops.map((m) => c.map((ch) => Math.max(0, Math.min(255, Math.round(ch * m)))));
}

const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function buildFactionPaletteBase64(faction, def) {
  const fc = faction?.colors || {};
  const v = def?.visual || {};
  // Minimal shared outline/shadow/highlight + pure faction colors (avoid forcing skin/steel when unused)
  const swatches = [
    [18, 14, 18], [46, 40, 48], [130, 134, 146], [255, 253, 245],
    ...makeRamp(fc.primary),
    ...makeRamp(fc.secondary),
    ...(fc.steel ? makeRamp(fc.steel, [1.22, 1.0, 0.65]) : []),
    ...(fc.skin ? makeRamp(fc.skin, [1.2, 1.0, 0.72]) : []),
    ...(fc.glow ? makeRamp(fc.glow, [1.2, 1.0, 0.7]) : []),
    ...(v.glow && v.glow !== fc.glow ? makeRamp(v.glow, [1.2, 1.0]) : []),
    ...(v.saber ? makeRamp(v.saber, [1.25, 1.0]) : [])
  ];

  const unique = [];
  const seen = new Set();
  for (const rgb of swatches) {
    const k = rgb.join(',');
    if (!seen.has(k)) { seen.add(k); unique.push(rgb); }
  }

  const w = unique.length;
  const raw = Buffer.alloc(1 + w * 4);
  raw[0] = 0;
  unique.forEach(([r, g, b], i) => {
    raw[1 + i * 4] = r;
    raw[2 + i * 4] = g;
    raw[3 + i * 4] = b;
    raw[4 + i * 4] = 255;
  });

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(1, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
  return png.toString('base64');
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/** Reads PNG width/height and detects lowest opaque row as anchorY (supports 8-bit non-interlaced RGBA / Gray+A) */
function detectPngMeta(buf) {
  const fallback = { width: 48, height: 48, anchorY: 45 };
  if (buf.length < 24 || buf[0] !== 137 || buf[1] !== 80 || buf[2] !== 78 || buf[3] !== 71) {
    return fallback;
  }
  let width = 0, height = 0, bitDepth = 0, colorType = 0, interlace = 0;
  const idatParts = [];
  let off = 8;
  while (off + 8 <= buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    if (off + 12 + len > buf.length) break;
    const chunk = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR' && chunk.length >= 13) {
      width = chunk.readUInt32BE(0);
      height = chunk.readUInt32BE(4);
      bitDepth = chunk[8];
      colorType = chunk[9];
      interlace = chunk[12];
    } else if (type === 'IDAT') {
      idatParts.push(chunk);
    } else if (type === 'IEND') {
      break;
    }
    off += 12 + len;
  }

  const defaultAnchor = Math.max(0, height - 3);
  if (!width || !height || bitDepth !== 8 || interlace !== 0 || (colorType !== 6 && colorType !== 4)) {
    return { width: width || 48, height: height || 48, anchorY: defaultAnchor };
  }

  try {
    const raw = zlib.inflateSync(Buffer.concat(idatParts));
    const bpp = colorType === 6 ? 4 : 2;
    const alphaOff = bpp - 1;
    const stride = width * bpp;
    const rowBytes = 1 + stride;
    if (raw.length < height * rowBytes) return { width, height, anchorY: defaultAnchor };

    const prev = new Uint8Array(stride);
    const cur = new Uint8Array(stride);
    let maxYSolid = -1;
    let maxYFaint = -1;

    for (let y = 0; y < height; y++) {
      const f = raw[y * rowBytes];
      const base = y * rowBytes + 1;
      for (let x = 0; x < stride; x++) {
        const v = raw[base + x];
        const left = x >= bpp ? cur[x - bpp] : 0;
        const up = prev[x];
        const upLeft = x >= bpp ? prev[x - bpp] : 0;
        if (f === 0) cur[x] = v;
        else if (f === 1) cur[x] = (v + left) & 255;
        else if (f === 2) cur[x] = (v + up) & 255;
        else if (f === 3) cur[x] = (v + ((left + up) >> 1)) & 255;
        else if (f === 4) cur[x] = (v + paeth(left, up, upLeft)) & 255;
        else return { width, height, anchorY: defaultAnchor };
      }
      for (let px = 0; px < width; px++) {
        const a = cur[px * bpp + alphaOff];
        if (a >= 128) maxYSolid = y;
        else if (a >= 24) maxYFaint = y;
      }
      prev.set(cur);
    }

    const anchorY = maxYSolid >= 0 ? maxYSolid : (maxYFaint >= 0 ? maxYFaint : defaultAnchor);
    return { width, height, anchorY };
  } catch {
    return { width, height, anchorY: defaultAnchor };
  }
}

/* ---- 3. Native Pixel-Art Dimensions (Consistent 1:1 Density, Zero Mixels) ---- */
const BODY_SIZES = {
  // Colossal apex titans (128x128)
  dragon: 128, eld_sleeper: 128, carnosaur: 128, mech_titan: 128, alt_vamp_horror: 128, xeno_queen: 128,
  // Large giants, walkers, drakes & archangels (96x96)
  treant: 96, dwarf_colossus: 96, colossus: 96, giant: 96, oni: 96, dreadnought: 96, seraph: 96,
  dragon_wyvern: 96, dragon_small: 96,
  // Cavalry, vehicles, flyers & heroic commanders (64x64)
  grail_lord: 64, grail_pegasus: 64, grail_knight: 64, vamp_knight: 64, vamp_count: 64, jedi_master: 64,
  cavalry: 64, chariot: 64, ballista: 64, cannon: 64, spider_tank: 64, jet_mech: 64, gyrocopter: 64,
  raptor_rider: 64, pterosaur: 64, tengu: 64, shoggoth: 64, xeno_stalker: 64, xeno_flyer: 64,
  alt_vamp_bat: 64, mech_cmd: 64,
  // Standard infantry & drones (48x48)
  drone: 48
};

function getTargetSize(def) {
  const body = def.visual?.body;
  if (body && BODY_SIZES[body]) return BODY_SIZES[body];
  if (def.scale >= 1.5) return 96;
  if (def.scale >= 1.15) return 64;
  return 48;
}

/* ---- 4. Body-Specific Visual Hints & Role-Aware Pose Prompts ---- */
const BODY_HINTS = {
  ballista: 'wooden siege torsion ballista with iron-tipped bolt and spoked wheel, bronze-crested engineer beside it',
  cannon: 'ornate bronze royal culverin siege cannon on wooden gun carriage with spoked wheel and cannonballs',
  seraph: 'towering six-winged archangel with radiant golden sunburst halo, white-gold robes, crimson sash, flaming sun greatsword',
  dragon: 'colossal elder winged fire dragon with curved golden horns, dorsal spikes, molten belly plates, clawed legs, barbed tail',
  dragon_wyvern: 'fierce winged wyvern with horned skull, scaly hide, barbed tail',
  dragon_small: 'fierce firebreath drake with leathery bat wings, molten belly scales, horned head',
  treant: 'towering gnarled ancient tree ent with root legs, twisted bark torso, hollow glowing spirit eyes, leafy crown antlers',
  colossus: 'towering obsidian and gold ushabti colossus with striped pharaoh nemes hood, glowing jade rib core, curved giant khopesh',
  giant: 'massive muscular frost giant with wild braided white beard, shaggy fur mantle, glacial ice spikes, jagged ice club',
  dreadnought: 'heavy armored war-walker dreadnought with back heraldic banner, twin exhaust stacks, rotary gatling cannon, glowing hydraulic siege claw',
  marine_scout: 'armored sci-fi scout trooper with compact rifle, light visor helm',
  marine_jump: 'heavy sci-fi power-armor assault trooper with roaring jump-pack thrusters and chain sword',
  marine_plasma: 'heavy sci-fi power-armor trooper wielding glowing cyan plasma gun, bulky shoulder pauldrons',
  marine_chaplain: 'dark-armored skull-helm sci-fi chaplain with glowing power staff',
  drone: 'hovering sleek sci-fi combat drone with glowing cyan sensor eye',
  spider_tank: 'four-legged armored mechanical spider tank walker with missile launcher rack',
  jet_mech: 'sleek swept-wing mecha fighter jet with glowing cyan cockpit canopy and thruster plumes',
  mech_titan: 'colossal angular heroic giant robot mecha with golden V-fin antenna, winged thruster backpack, reactor core, glowing cyan beam saber',
  mech_cmd: 'angular heroic commander mecha suit with shoulder armor, golden V-fin, pulse rifle',
  xeno_queen: 'towering bio-mechanical alien hive queen with huge flared ribbed crest crown, dorsal bio-chimneys, mantis scythe arms, scorpion whip tail, dripping acid',
  xeno_stalker: 'quadruped sleek bio-chitin alien stalker with elongated glossy skull and barbed tail',
  xeno_flyer: 'winged bio-chitin alien predator with leathery acid-veined wings',
  xeno_spitter: 'hunched bio-chitin alien drone with glowing acid lime sac and elongated dome skull',
  xeno_matriarch: 'crested bio-chitin alien brood matriarch with elongated dome skull and acid glow',
  gyrocopter: 'riveted brass steampunk dwarf gyrocopter with overhead rotor blades, tail fin, gondola hull',
  dwarf_colossus: 'riveted brass steampunk forge golem walker with twin smokestacks, glowing molten furnace grate belly, shoulder mortars, giant steam piston hammer',
  dwarf_rifle: 'stout armored brass steampunk dwarf with long braided beard, goggles helm, rifle',
  dwarf_flamer: 'stout brass steampunk dwarf with fuel backpack tank, goggles helm, flamethrower nozzle',
  dwarf_rune: 'stout brass steampunk dwarf runesmith with braided beard and glowing rune staff',
  eld_sleeper: 'colossal cosmic horror sea-god with indigo bat wings, glowing arcane rift halo behind head, tentacle-faced skull, clawed arms',
  eld_eye: 'floating eldritch giant eyeball monster with trailing dangling tentacles and glowing iris',
  shoggoth: 'writhing protoplasmic eldritch horror mass studded with glowing blinking eyes',
  eld_gaunt: 'winged dark indigo eldritch nightmare creature with jagged talons',
  cultist: 'hooded void cultist in dark arcane robes with glowing eyes',
  oni: 'towering crimson horned demon ogre shogun with wild white mane, gold curved horns, tiger-pelt loincloth, glowing body fissures, spiked flaming iron kanabo club',
  tengu: 'winged crow demon swordsman with red long-nosed tengu mask, pillbox cap, curved katana',
  onmyoji: 'Japanese spirit mystic in pale court robes, tall black eboshi hat, spirit gohei talisman staff',
  samurai_yari: 'armored ashigaru warrior with conical jingasa hat and long yari spear',
  samurai_bow: 'armored Japanese archer wielding tall asymmetrical yumi bow',
  tercio_pike: 'Spanish renaissance soldier in steel breastplate, crimson sash, white lace ruff, swept-brim morion helmet, extra-long pike',
  tercio_gun: 'Spanish renaissance arquebusier in steel breastplate, crimson sash, lace ruff, morion helmet, matchlock arquebus',
  jedi_master: 'ornate hooded starlight grandmaster in ivory-gold robes, billowing cloak, glowing plasma saber blade, radiant aura ring',
  jedi_dual: 'robed starlight knight dual-wielding two glowing plasma blades',
  jedi_jump: 'agile leaping starlight knight with billowing cloak and glowing plasma blade',
  jedi_sage: 'wise robed starlight sage with glowing plasma blade and floating arcane orb',
  jedi_robe: 'robed starlight mystic channeling glowing energy orb with plasma blade',
  carnosaur: 'colossal bipedal T-Rex apex dinosaur with crimson dorsal ridge, golden Mayan temple harness, toothy roaring jaws, yellow predator eye',
  raptor_rider: 'crested reptilian lizardman warrior with gold spear riding a feathered crimson raptor',
  pterosaur: 'wide-winged leathery pterosaur mounted by a crested reptilian skink rider',
  skink: 'agile small crested lizardman skirmisher with tail and blowgun pipe',
  saurus_mage: 'crested reptilian lizardman priest wearing golden sun feathers and holding a solar staff',
  grail_lord: 'crowned Arthurian high king in gilded plate astride a golden-barded white warhorse with swallowtail war banner and blazing sun blade',
  grail_pegasus: 'soaring white winged pegasus ridden by a cobalt-and-gold armored knight with jousting lance and kite shield',
  grail_knight: 'cobalt-and-gold armored knight with lance pennant astride a heavy barded white warhorse',
  grail_archer: 'cobalt-and-gold hooded longbowman with drawn longbow',
  grail_paladin: 'gilded royal paladin with cape, crown helm, flaming sword, kite shield',
  alt_vamp_bat: 'swooping midnight shadow bat swarm form with crimson-veined spread bat wings and glowing red eyes',
  alt_vamp_horror: 'colossal winged dread vampire bat-horror gargoyle with massive bat wings, glowing heart core, hooked claws, horned fanged skull',
  vamp_count: 'regal aristocratic vampire count with flared crimson-lined Dracula high collar, horned gold coronet, pale skin, glowing red eyes, runic claymore',
  vamp_knight: 'crimson-armored blood knight with lance and kite shield astride an armored black nightmare steed',
  vamp_crossbow: 'dark hooded vampire dusk arbalest aiming a sleek crossbow',
  vamp_noble: 'aristocratic vampire duelist in dark cloak wielding a crimson energy saber',
  vamp_matron: 'gothic vampire sorceress in crimson gown holding a glowing blood-ruby staff'
};

function getPoseArchetype(def) {
  const b = def.visual?.body || '';
  const w = def.visual?.weapon || '';
  if (b === 'ballista' || b === 'cannon' || b === 'spider_tank') return 'siege';
  if (def.role === 'flying' || ['seraph', 'dragon', 'dragon_wyvern', 'dragon_small', 'drone', 'jet_mech', 'xeno_flyer', 'gyrocopter', 'eld_eye', 'eld_gaunt', 'tengu', 'pterosaur', 'grail_pegasus', 'alt_vamp_bat', 'marine_jump', 'jedi_jump'].includes(b)) return 'flying';
  if (['cavalry', 'chariot', 'raptor_rider', 'grail_lord', 'grail_knight', 'vamp_knight'].includes(b)) return 'mounted';
  if (['treant', 'colossus', 'giant', 'dreadnought', 'mech_titan', 'xeno_queen', 'dwarf_colossus', 'eld_sleeper', 'oni', 'carnosaur', 'alt_vamp_horror'].includes(b)) return 'kaiju';
  if (['bolt_round', 'firebomb', 'plasma_bolt', 'laser_orb'].includes(def.projType) || ['marine_scout', 'marine_plasma', 'dwarf_rifle', 'dwarf_flamer', 'tercio_gun'].includes(b)) return 'gun';
  if (['bow', 'longbow'].includes(w) || ['samurai_bow', 'grail_archer', 'vamp_crossbow', 'skink', 'xeno_spitter'].includes(b)) return 'bow';
  if (def.role === 'mage' || ['onmyoji', 'dwarf_rune', 'jedi_sage', 'jedi_robe', 'saurus_mage', 'vamp_matron', 'marine_chaplain'].includes(b)) return 'mage';
  return 'melee';
}

const POSE_CLAUSES = {
  melee: {
    0: 'idle combat stance with feet planted wide and weapon ready',
    1: 'mid-stride marching step forward, legs passing closer together, rear heel lifted off ground, cape or hair billowing slightly backward, weapon held slightly higher',
    2: 'aggressive forward attack lunge to the right, body leaning sharply forward, wide back leg extended, weapon thrust or slashed forward horizontally with room inside right edge so weapon tip is not clipped'
  },
  gun: {
    0: 'ready standing firing stance holding ranged weapon forward toward right',
    1: 'tactical advancing stride forward, rear foot lifted, weapon carried braced at chest level',
    2: 'firing recoil pose braced firmly, slight lean backward, bright crisp pixel muzzle flash bursting at barrel tip inside right canvas border'
  },
  bow: {
    0: 'alert standing archer stance with bow or ranged weapon lowered slightly forward',
    1: 'light stalking step forward with rear heel lifted, aiming weapon slightly upward',
    2: 'full-draw firing pose, bowstring pulled tight or weapon aimed straight right with bright glowing arrow tip ready to release'
  },
  mage: {
    0: 'composed mystical stance holding staff or focus upright, robes draped cleanly',
    1: 'hovering or stepping forward gracefully, robes fluttering slightly, arcane gem softly lit',
    2: 'spellcasting pose leaning forward with staff or hand thrust high and right, crisp glowing pixel energy burst radiating near focus tip'
  },
  flying: {
    0: 'airborne hovering stance with wings raised high on upbeat, legs trailing cleanly below',
    1: 'airborne wing-downbeat glide pose with wings swept downward and forward momentum',
    2: 'aggressive swooping dive or breath/strike pose leaning right, wings flared back, roaring jaw or weapon striking forward'
  },
  mounted: {
    0: 'balanced heroic mounted stance astride steed, legs planted cleanly, lance or weapon angled ready',
    1: 'dynamic mid-gallop stride, front legs raised and rear legs pushing off, cape and banners streaming back',
    2: 'charging attack lunge leaning low over mount, lance leveled horizontally forward or sword raised high swinging right, leave room inside right border'
  },
  siege: {
    0: 'grounded stationary ready pose facing right, projectile or barrel loaded',
    1: 'subtle forward rolling shift, spoked wheels or mechanical legs slightly stepped, gearing taut',
    2: 'firing recoil pose jolted slightly left, crisp bright pixel muzzle blast or bolt launch flash at front right edge'
  },
  kaiju: {
    0: 'towering grounded intimidating stance facing right, full silhouette clearly framed',
    1: 'heavy stomping stride forward with one massive leg lifted slightly, tail/wings/banners shifting dynamically',
    2: 'ferocious roaring attack slam pose, body leaning aggressively right, jaws wide open or giant weapon/claw smashing forward with crisp energy sparks'
  }
};

const GLOBAL_STYLE_HEADER =
  '2D side-view fantasy strategy game unit sprite, facing right, crisp 1px dark pixel outline, consistent 16-bit top-left lighting, high-contrast shading, clean readable silhouette, grounded dark outline, no text, no drop shadow ellipse, transparent background';

function buildPrompt(unitId, def, faction, pose, usingCrossRealmAnchor) {
  const v = def.visual || {};
  const arch = getPoseArchetype(def);
  const fc = faction?.colors || {};
  const colorDesc = [
    fc.primary ? `dominant primary ${fc.primary}` : '',
    fc.secondary ? `secondary trim ${fc.secondary}` : '',
    fc.steel ? `metal ${fc.steel}` : '',
    fc.glow || v.glow ? `energy/glow ${v.glow || fc.glow}` : '',
    v.saber ? `blade glow ${v.saber}` : ''
  ].filter(Boolean).join(', ');

  if (pose === 1 || pose === 2) {
    return [
      GLOBAL_STYLE_HEADER,
      'same exact unit design, armor, proportions, silhouette, and exact colors as the reference image',
      pose === 2 ? 'position body slightly left of center so extended attack tip stays inside the canvas' : 'keep grounded feet aligned on the exact same bottom row (2-3px margin) as reference image',
      `${def.name || unitId}: ${POSE_CLAUSES[arch][pose]}`
    ].join(', ');
  }

  const bodyHint = v.body && BODY_HINTS[v.body] ? BODY_HINTS[v.body] : '';
  const extraParts = [
    !bodyHint && v.armorStyle ? `${v.armorStyle.replace(/_/g, ' ')} armor` : '',
    !bodyHint && v.helm ? `${v.helm.replace(/_/g, ' ')} helmet` : '',
    !bodyHint && v.weapon ? `wielding ${v.weapon.replace(/_/g, ' ')}` : '',
    !bodyHint && v.shield && v.shield !== 'none' ? `holding ${v.shield} shield` : '',
    !bodyHint && v.wings ? `${v.wings} wings` : '',
    !bodyHint && v.mount ? `mounted on ${v.mount.replace(/_/g, ' ')}` : '',
    v.cape ? 'with cape' : ''
  ].filter(Boolean).join(', ');

  const crossRealmGuard = usingCrossRealmAnchor
    ? 'match ONLY the pixel density, outline thickness, shading contrast, and proportions of the global style reference; do NOT copy its bronze armor, crimson cape, shield, or Greek helmet — make this realm immediately distinguishable'
    : '';

  return [
    GLOBAL_STYLE_HEADER,
    crossRealmGuard,
    'full body centered with feet 2-3px above bottom edge',
    `${def.name || unitId} (${faction?.name || def.faction}${faction?.tagline ? ` — ${faction.tagline}` : ''})`,
    bodyHint,
    extraParts,
    colorDesc ? `strict realm palette: ${colorDesc}` : '',
    POSE_CLAUSES[arch][0]
  ].filter(Boolean).join(', ');
}

/* ---- 5. Deterministic Seed & Retro Diffusion v2 Helpers ---- */
function unitSeed(unitId, base) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < unitId.length; i++) {
    h ^= unitId.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return ((h + base) >>> 0) % 2147483647;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function rdFetch(endpoint, options = {}, retries = 3) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'X-RD-Token': API_KEY,
        ...(options.headers || {})
      }
    });
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch { json = { raw: text }; }

    if (res.ok) return json;
    if ((res.status === 429 || res.status >= 500) && attempt < retries) {
      const wait = 3000 * (2 ** attempt);
      console.warn(`⚠️  HTTP ${res.status} — retrying in ${wait / 1000}s...`);
      await sleep(wait);
      continue;
    }
    throw new Error(`Retro Diffusion HTTP ${res.status}: ${JSON.stringify(json)}`);
  }
}

async function callGenerate({ unitId, def, faction, pose, refs, paletteB64, usingCrossRealmAnchor }) {
  const size = getTargetSize(def);
  const prompt = buildPrompt(unitId, def, faction, pose, usingCrossRealmAnchor);
  const maxRefs = STYLE.startsWith('rd_lite') ? 1 : 3;

  const payload = {
    prompt,
    prompt_style: STYLE,
    width: size,
    height: size,
    num_images: 1,
    remove_bg: true,
    seed: unitSeed(unitId, BASE_SEED),
    ...(refs.length ? { reference_images: refs.slice(0, maxRefs) } : {}),
    ...(USE_PALETTE && paletteB64 ? { input_palette: paletteB64 } : {}),
    ...(DRY_RUN ? { check_cost: true } : {})
  };

  const idempKey = `stratrealm-v3-${unitId}-p${pose}-${size}-${STYLE}${FRESH ? '-' + Date.now() : ''}`;
  const submitted = await rdFetch('/inferences', {
    method: 'POST',
    headers: DRY_RUN ? {} : { 'Idempotency-Key': idempKey },
    body: JSON.stringify(payload)
  });

  if (DRY_RUN) {
    return {
      size,
      cost: Number(submitted.balance_cost || 0),
      remaining: submitted.remaining_balance
    };
  }

  const taskId = submitted.task_id;
  for (let poll = 0; poll < 48; poll++) {
    await sleep(2500);
    const task = await rdFetch(`/inferences/tasks/${taskId}`);
    if (task.status === 'pending' || task.status === 'running') continue;
    if (task.status !== 'succeeded') {
      throw new Error(`Task ${taskId} failed: ${JSON.stringify(task.error)}`);
    }

    const result = task.result || {};
    let imgBuffer;
    if (result.base64_images?.length) {
      imgBuffer = Buffer.from(result.base64_images[0], 'base64');
    } else if (result.output_urls?.length) {
      const imgRes = await fetch(result.output_urls[0]);
      imgBuffer = Buffer.from(await imgRes.arrayBuffer());
    } else {
      throw new Error(`No image returned for ${unitId} pose ${pose}`);
    }

    return {
      size,
      buffer: imgBuffer,
      cost: Number(result.balance_cost || 0),
      remaining: result.remaining_balance
    };
  }
  throw new Error(`Task ${taskId} timed out for ${unitId} pose ${pose}`);
}

/* ---- 6. Build Browser-Safe manifest.js + manifest.json From Disk ---- */
function rebuildManifest() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const units = {};
  const entries = fs.readdirSync(OUT_DIR, { withFileTypes: true });

  for (const ent of entries) {
    if (!ent.isDirectory() || ent.name.startsWith('_')) continue;
    const factionFolder = ent.name;
    const dir = path.join(OUT_DIR, factionFolder);
    for (const file of fs.readdirSync(dir)) {
      const m = file.match(/^(.+)_([012])\.png$/);
      if (!m) continue;
      const [, unitId, poseStr] = m;
      const pose = Number(poseStr);
      const absPath = path.join(dir, file);
      const webPath = `assets/sprites/${factionFolder}/${file}`;

      if (!units[unitId]) units[unitId] = { scale: 1.0, poses: {}, _meta: null };
      units[unitId].poses[pose] = webPath;

      if (pose === 0 || !units[unitId]._meta) {
        units[unitId]._meta = detectPngMeta(fs.readFileSync(absPath));
      }
    }
  }

  const clean = {};
  for (const unitId of Object.keys(units).sort()) {
    const u = units[unitId];
    const meta = u._meta || { width: 48, height: 48, anchorY: 45 };
    clean[unitId] = {
      scale: u.scale,
      width: meta.width,
      height: meta.height,
      anchorY: meta.anchorY,
      poses: u.poses
    };
  }

  const jsonPath = path.join(OUT_DIR, 'manifest.json');
  const jsPath = path.join(OUT_DIR, 'manifest.js');
  fs.writeFileSync(jsonPath, JSON.stringify(clean, null, 2));
  fs.writeFileSync(
    jsPath,
    `/* Auto-generated by scripts/generate-sprites.mjs — do not edit by hand */\n(function (M) {\n  M.spriteManifest = ${JSON.stringify(clean, null, 2)};\n})(window.StratRealm = window.StratRealm || {});\n`
  );
  return clean;
}

/* ---- 7. Main Runner ---- */
async function main() {
  if (PACK_ONLY) {
    const manifest = rebuildManifest();
    console.log(`📦 Rebuilt manifest.js & manifest.json with ${Object.keys(manifest).length} unit(s).`);
    return;
  }

  const data = loadStratRealmData();
  let units = Object.entries(data.ALL_UNITS).filter(([id, def]) => {
    if (FILTER_UNITS && !FILTER_UNITS.has(id)) return false;
    if (FILTER_FACTIONS && !FILTER_FACTIONS.has(def.faction)) return false;
    return true;
  });

  // Group by faction & generate smaller representative infantry FIRST so realmRefs[0] is clean
  units.sort(([, a], [, b]) => {
    if (a.faction !== b.faction) return a.faction.localeCompare(b.faction);
    return getTargetSize(a) - getTargetSize(b);
  });

  if (LIST_ONLY) {
    console.table(units.map(([id, def]) => {
      const done = [0, 1, 2].filter((p) => fs.existsSync(path.join(OUT_DIR, def.faction, `${id}_${p}.png`))).length;
      return {
        id,
        name: def.name || id,
        faction: def.faction,
        body: def.visual?.body || 'humanoid',
        arch: getPoseArchetype(def),
        size: `${getTargetSize(def)}x${getTargetSize(def)}`,
        posesOnDisk: `${done}/3`
      };
    }));
    console.log(`Total matched: ${units.length} unit(s)`);
    return;
  }

  // Load global style anchor if present
  let globalRefB64 = null;
  let globalRefBytes = null;
  if (USE_GLOBAL_ANCHOR && fs.existsSync(GLOBAL_STYLE_REF)) {
    globalRefBytes = fs.readFileSync(GLOBAL_STYLE_REF);
    globalRefB64 = globalRefBytes.toString('base64');
    console.log(`🎨 Global style anchor: ${path.relative(process.cwd(), GLOBAL_STYLE_REF)}`);
  } else {
    console.log('ℹ️  Running without global style anchor.');
  }

  // Pre-seed per-realm pose-0 references from existing PNGs on disk (prefer smallest units)
  const realmRefs = new Map();
  for (const [id, def] of Object.entries(data.ALL_UNITS).sort(([, a], [, b]) => getTargetSize(a) - getTargetSize(b))) {
    const p0 = path.join(OUT_DIR, def.faction, `${id}_0.png`);
    if (!fs.existsSync(p0)) continue;
    if (!realmRefs.has(def.faction)) realmRefs.set(def.faction, []);
    if (realmRefs.get(def.faction).length < 2) {
      realmRefs.get(def.faction).push(fs.readFileSync(p0).toString('base64'));
    }
  }

  console.log(`Units: ${units.length} | Poses: ${TARGET_POSES.join(',')} | Style: ${STYLE} | Palette Lock: ${USE_PALETTE} | Mode: ${DRY_RUN ? 'DRY RUN' : 'GENERATE'}`);

  let totalCost = 0;
  let lastRemaining = null;
  let generatedCount = 0;

  for (const [unitId, def] of units) {
    const faction = data.FACTIONS[def.faction];
    const factionDir = path.join(OUT_DIR, def.faction);
    const paletteB64 = buildFactionPaletteBase64(faction, def);
    const p0Path = path.join(factionDir, `${unitId}_0.png`);

    if (!realmRefs.has(def.faction)) realmRefs.set(def.faction, []);

    for (const pose of TARGET_POSES) {
      const outFile = path.join(factionDir, `${unitId}_${pose}.png`);

      if (!OVERWRITE && fs.existsSync(outFile)) {
        console.log(`⏭️  Skip ${unitId}_${pose} (exists)`);
        continue;
      }

      // Build reference image list (deduplicated)
      let refs = [];
      let usingCrossRealmAnchor = false;
      let simulatedRef = false;
      if (pose === 0) {
        const rawRefs = [
          ...realmRefs.get(def.faction), // Realm's own sprites FIRST for tight color/armor cohesion
          ...(globalRefB64 ? [globalRefB64] : [])
        ];
        refs = [...new Set(rawRefs)];
        usingCrossRealmAnchor = Boolean(globalRefB64 && def.faction !== 'hoplites');
      } else {
        // Pose 1 & 2 MUST anchor directly to this exact unit's pose 0
        if (fs.existsSync(p0Path)) {
          refs = [fs.readFileSync(p0Path).toString('base64')];
        } else if (DRY_RUN) {
          // Stand-in ref so --dry-run mirrors the real payload before pose 0 exists on disk
          if (globalRefB64) {
            refs = [globalRefB64];
            simulatedRef = true;
          }
        } else {
          console.warn(`⚠️  Skipping ${unitId}_${pose}: generate pose 0 first!`);
          continue;
        }
      }

      const res = await callGenerate({ unitId, def, faction, pose, refs, paletteB64, usingCrossRealmAnchor });
      totalCost += res.cost;
      if (res.remaining !== undefined) lastRemaining = res.remaining;

      const remStr = typeof res.remaining === 'number' ? `$${res.remaining.toFixed(2)}` : '?';
      if (DRY_RUN) {
        const refLabel = simulatedRef ? `${refs.length} (est)` : String(refs.length);
        console.log(`💲 ${unitId}_${pose} (${def.faction}, ${res.size}px, refs:${refLabel}): ~$${res.cost.toFixed(3)} | Bal: ${remStr}`);
      }
      else {
        fs.mkdirSync(factionDir, { recursive: true });
        fs.writeFileSync(outFile, res.buffer);
        generatedCount++;

        if (pose === 0 && realmRefs.get(def.faction).length < 2) {
          realmRefs.get(def.faction).push(res.buffer.toString('base64'));
        }
        rebuildManifest();
        console.log(`✅ ${unitId}_${pose} (${res.size}px, refs:${refs.length}) | Cost: $${res.cost.toFixed(3)} | Bal: ${remStr}`);
        if (REQUEST_DELAY > 0) await sleep(REQUEST_DELAY);
      }
    }
  }

  if (!DRY_RUN) rebuildManifest();
  console.log(`\nDone! ${DRY_RUN ? 'Estimated' : 'Total'} cost: $${totalCost.toFixed(2)}${typeof lastRemaining === 'number' ? ` | Remaining balance: $${lastRemaining.toFixed(2)}` : ''}${!DRY_RUN ? ` | Generated: ${generatedCount}` : ''}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
