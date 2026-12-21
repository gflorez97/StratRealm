import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';

const API_BASE = 'https://api.retrodiffusion.ai/v2';
const API_KEY = process.env.RD_API_KEY;
const OUT_DIR = path.resolve('assets/sprites');

// CLI flags:
//   --list                   Print all 104 units (IDs, names, factions, sizes) with no API call
//   --dry-run                Check exact USD cost via Retro Diffusion without spending balance
//   --unit=elder_dragon      Generate/list only one unit ID
//   --faction=angels         Generate/list only one realm
//   --style=rd_core__default Retro Diffusion style (rd_lite__default, rd_core__default, rd_pro__default)
//   --style-ref=path.png     Global style anchor image used across ALL realms
//   --no-palette             Disable strict input_palette locking
//   --seed=4242              Base seed for reproducible results
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v === undefined ? true : v];
  })
);

const LIST_ONLY = Boolean(args.list);
const DRY_RUN = Boolean(args['dry-run']);
const STYLE = args.style || 'rd_core__default';
const USE_PALETTE = !args['no-palette'];
const BASE_SEED = args.seed ? Number(args.seed) : 4242;
const GLOBAL_STYLE_REF = args['style-ref']
  ? path.resolve(args['style-ref'])
  : path.join(OUT_DIR, '_style_anchor.png');

if (!LIST_ONLY && !API_KEY) {
  console.error('Missing RD_API_KEY. In PowerShell run: $env:RD_API_KEY = "rdpk-your-key"');
  process.exit(1);
}

/* ---- 1. Load StratRealm's factions.js, units.js & ALT_FORMS from sprites.js ---- */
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

/* ---- 2. Zero-dependency PNG Palette Builder (for input_palette) ---- */
function hexToRgb(hex) {
  if (!hex || typeof hex !== 'string') return null;
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  if (Number.isNaN(n)) return null;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function makeRamp(hex) {
  const c = hexToRgb(hex);
  if (!c) return [];
  return [1.32, 1.0, 0.72, 0.44].map((m) =>
    c.map((ch) => Math.max(0, Math.min(255, Math.round(ch * m))))
  );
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

function buildFactionPaletteBase64(faction) {
  const fc = faction?.colors || {};
  const swatches = [
    [18, 14, 18], [42, 36, 44], [255, 253, 245],
    ...makeRamp(fc.primary),
    ...makeRamp(fc.secondary),
    ...makeRamp(fc.steel || '#b8c4d4'),
    ...makeRamp(fc.skin || '#d9b593'),
    ...makeRamp(fc.glow)
  ];

  const unique = [];
  const seen = new Set();
  for (const rgb of swatches) {
    const k = rgb.join(',');
    if (!seen.has(k)) { seen.add(k); unique.push(rgb); }
  }

  const w = unique.length;
  const h = 1;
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
  ihdr.writeUInt32BE(h, 4);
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

/* ---- 3. Native Pixel-Art Dimensions (Matched to sprites.js BODY_PX_SCALE) ---- */
const BODY_SIZES = {
  // Colossal apex titans (128x128)
  dragon: 128,
  eld_sleeper: 128,
  carnosaur: 128,
  mech_titan: 128,
  alt_vamp_horror: 128,
  xeno_queen: 128,

  // Large giants, walkers, dragons & bosses (96x96)
  treant: 96,
  dwarf_colossus: 96,
  colossus: 96,
  giant: 96,
  oni: 96,
  dreadnought: 96,
  seraph: 96,
  dragon_wyvern: 96,
  dragon_small: 96,

  // Cavalry, vehicles, flyers, beasts & mounted/heroic units (64x64)
  grail_lord: 64,
  grail_pegasus: 64,
  grail_knight: 64,
  vamp_knight: 64,
  vamp_count: 64,
  jedi_master: 64,
  cavalry: 64,
  chariot: 64,
  ballista: 64,
  cannon: 64,
  spider_tank: 64,
  jet_mech: 64,
  gyrocopter: 64,
  raptor_rider: 64,
  pterosaur: 64,
  tengu: 64,
  shoggoth: 64,
  xeno_stalker: 64,
  xeno_flyer: 64,
  alt_vamp_bat: 64,
  mech_cmd: 64,

  // Small / standard infantry & drones (48x48)
  drone: 48
};

function getTargetSize(def) {
  const body = def.visual?.body;
  if (body && BODY_SIZES[body]) return BODY_SIZES[body];
  if (def.scale >= 1.5) return 96;
  if (def.scale >= 1.15) return 64;
  return 48;
}

/* ---- 4. Global + Realm-Consistent Prompt Builder ---- */
const GLOBAL_STYLE_PROMPT =
  '2D side-view fantasy strategy game unit sprite, facing right, full body centered with feet near bottom, crisp 1px dark pixel outline, consistent 16-bit top-left lighting, high-contrast shading, clean silhouette, idle combat stance';

function buildPrompt(unitId, def, faction) {
  const v = def.visual || {};
  const realmStyle = faction
    ? `${faction.name} realm aesthetic${faction.tagline ? ` (${faction.tagline})` : ''}`
    : '';

  const details = [
    def.name || unitId.replace(/_/g, ' '),
    realmStyle,
    v.armorStyle ? `wearing ${v.armorStyle.replace(/_/g, ' ')} armor` : '',
    v.helm ? `with ${v.helm.replace(/_/g, ' ')} helmet` : '',
    v.weapon ? `wielding a ${v.weapon.replace(/_/g, ' ')}` : '',
    v.shield && v.shield !== 'none' ? `holding a ${v.shield} shield` : '',
    v.wings ? `with ${v.wings} wings` : '',
    v.mount ? `mounted on a ${v.mount.replace(/_/g, ' ')}` : '',
    faction?.colors
      ? `faction colors: primary ${faction.colors.primary}, secondary ${faction.colors.secondary}${faction.colors.glow ? `, glow ${faction.colors.glow}` : ''}`
      : ''
  ].filter(Boolean);

  return `${GLOBAL_STYLE_PROMPT}: ${details.join(', ')}`;
}

/* ---- 5. Retro Diffusion v2 API Helpers ---- */
async function rdFetch(endpoint, options = {}) {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-RD-Token': API_KEY,
      ...(options.headers || {})
    }
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`Retro Diffusion HTTP ${res.status}: ${JSON.stringify(json)}`);
  return json;
}

async function generateSprite(unitId, def, faction, refImagesBase64, paletteBase64, index) {
  const size = getTargetSize(def);
  const prompt = buildPrompt(unitId, def, faction);

  const maxRefs = STYLE.startsWith('rd_lite') ? 1 : 3;
  const refs = refImagesBase64.slice(0, maxRefs);

  const payload = {
    prompt,
    prompt_style: STYLE,
    width: size,
    height: size,
    num_images: 1,
    remove_bg: true,
    seed: BASE_SEED + index,
    ...(refs.length ? { reference_images: refs } : {}),
    ...(USE_PALETTE && paletteBase64 ? { input_palette: paletteBase64 } : {}),
    ...(DRY_RUN ? { check_cost: true } : {})
  };

  const submitted = await rdFetch('/inferences', {
    method: 'POST',
    headers: DRY_RUN ? {} : { 'Idempotency-Key': `stratrealm-v2-${unitId}-${size}-${STYLE}` },
    body: JSON.stringify(payload)
  });

  if (DRY_RUN) {
    return { size, cost: submitted.balance_cost, remaining: submitted.remaining_balance };
  }

  const taskId = submitted.task_id;
  while (true) {
    await new Promise((r) => setTimeout(r, 2500));
    const task = await rdFetch(`/inferences/tasks/${taskId}`);
    if (task.status === 'pending' || task.status === 'running') continue;
    if (task.status !== 'succeeded') {
      throw new Error(`Task ${taskId} failed: ${JSON.stringify(task.error)}`);
    }

    const result = task.result;
    let imgBuffer;
    if (result.base64_images?.length) {
      imgBuffer = Buffer.from(result.base64_images[0], 'base64');
    } else if (result.output_urls?.length) {
      const imgRes = await fetch(result.output_urls[0]);
      imgBuffer = Buffer.from(await imgRes.arrayBuffer());
    } else {
      throw new Error(`No image data returned for ${unitId}`);
    }

    return {
      size,
      buffer: imgBuffer,
      cost: result.balance_cost,
      remaining: result.remaining_balance
    };
  }
}

/* ---- 6. Main Runner ---- */
async function main() {
  const data = loadStratRealmData();
  const units = Object.entries(data.ALL_UNITS).filter(([id, def]) => {
    if (args.unit && id !== args.unit) return false;
    if (args.faction && def.faction !== args.faction) return false;
    return true;
  });

  if (LIST_ONLY) {
    console.table(
      units.map(([id, def]) => ({
        id,
        name: def.name || id,
        faction: def.faction,
        body: def.visual?.body || 'humanoid',
        scale: def.scale ?? 1,
        targetPx: `${getTargetSize(def)}x${getTargetSize(def)}`
      }))
    );
    console.log(`Total units matched: ${units.length}`);
    return;
  }

  let globalRefB64 = null;
  if (fs.existsSync(GLOBAL_STYLE_REF)) {
    globalRefB64 = fs.readFileSync(GLOBAL_STYLE_REF).toString('base64');
    console.log(`🎨 Global style anchor loaded: ${path.relative(process.cwd(), GLOBAL_STYLE_REF)}`);
  } else {
    console.log(`ℹ️  No global style anchor found yet (${path.relative(process.cwd(), GLOBAL_STYLE_REF)}).`);
  }

  console.log(`Found ${units.length} unit(s) | Style: ${STYLE} | Palette Lock: ${USE_PALETTE} | Mode: ${DRY_RUN ? 'DRY RUN' : 'GENERATE'}`);
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const manifestPath = path.join(OUT_DIR, 'manifest.json');
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};
  const realmRefs = new Map();
  let totalCost = 0;

  for (let i = 0; i < units.length; i++) {
    const [unitId, def] = units[i];
    const faction = data.FACTIONS[def.faction];
    const factionDir = path.join(OUT_DIR, def.faction);
    const outFile = path.join(factionDir, `${unitId}.png`);

    if (!realmRefs.has(def.faction)) realmRefs.set(def.faction, []);

    if (!DRY_RUN && fs.existsSync(outFile)) {
      if (realmRefs.get(def.faction).length < 2) {
        realmRefs.get(def.faction).push(fs.readFileSync(outFile).toString('base64'));
      }
      console.log(`⏭️  Skipping ${unitId} (already exists)`);
      continue;
    }

    const refs = [
      ...(globalRefB64 ? [globalRefB64] : []),
      ...realmRefs.get(def.faction)
    ];
    const paletteB64 = buildFactionPaletteBase64(faction);

    const res = await generateSprite(unitId, def, faction, refs, paletteB64, i);
    totalCost += res.cost || 0;

    if (DRY_RUN) {
      console.log(`💲 ${unitId} (${def.faction}, ${res.size}x${res.size}, refs:${refs.length}): $${res.cost.toFixed(3)}`);
    } else {
      fs.mkdirSync(factionDir, { recursive: true });
      fs.writeFileSync(outFile, res.buffer);

      if (realmRefs.get(def.faction).length < 2) {
        realmRefs.get(def.faction).push(res.buffer.toString('base64'));
      }

      manifest[unitId] = {
        path: `assets/sprites/${def.faction}/${unitId}.png`,
        width: res.size,
        height: res.size
      };
      fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
      console.log(`✅ Saved ${unitId} (${res.size}x${res.size}, refs:${refs.length}) | Cost: $${res.cost.toFixed(3)} | Balance: $${res.remaining.toFixed(2)}`);
    }
  }

  console.log(`\nDone! Total ${DRY_RUN ? 'estimated ' : ''}cost: $${totalCost.toFixed(2)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
