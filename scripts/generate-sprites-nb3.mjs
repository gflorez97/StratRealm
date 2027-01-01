import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const API_KEY = process.env.GEMINI_API_KEY;
const OUT_DIR = path.resolve('assets/sprites');
const RAW_DIR = path.join(OUT_DIR, '_raw');
const SPEND_FILE = path.join(OUT_DIR, '_spend.json');
const FAIL_FILE = path.join(OUT_DIR, '_failures.json');

// Official Nano Banana 3 Standard API rates (USD per 1M tokens)
const PRICE_INPUT_PER_M = 1.50;
const PRICE_TEXT_THINK_PER_M = 7.50;
const PRICE_IMAGE_OUT_PER_M = 30.00;
const EST_CALL_COST = 0.047; // 1K image ($0.0336) + input refs + medium thinking

// CLI flags:
//   --list                       Print all 104 units, sizes, shapes, pose archetypes & progress
//   --pack-only                  Rebuild manifest.js & manifest.json from existing PNGs ($0)
//   --clean-only                 Re-run local post-processing on assets/sprites/_raw/ ($0)
//   --dry-run                    Estimate total cost & inspect exact ref counts ($0)
//   --faction=angels,mecha       Comma-separated faction IDs to target
//   --unit=elder_dragon          Comma-separated unit IDs to target
//   --poses=0,1,2                Poses to generate (recommended: --poses=0 first, then --poses=1,2)
//   --max-spend=14.50            Hard cumulative spend cap in USD (stops cleanly before exceeding)
//   --reset-spend                Reset cumulative spend counter in assets/sprites/_spend.json
//   --model=gemini-nano-banana-3 Model ID override
//   --thinking=MEDIUM            MINIMAL, MEDIUM (default), HIGH
//   --anchor-mode=none           none (default: no cross-realm image anchor) | archetype (grayscale shape ref)
//   --style-ref=path.png         Humanoid template fallback for --anchor-mode=archetype
//   --palette-mode=off           Post-process palette snap: off (default), soft, strict
//   --outline                    Enforce 1px dark exterior pixel outline during cleanup
//   --bg-tol=36                  Color tolerance if fallback opaque background flood-fill runs
//   --overwrite                  Regenerate PNGs even if they already exist
//   --delay=900                  Delay (ms) between API requests
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v === undefined ? true : v];
  })
);

const LIST_ONLY = Boolean(args.list);
const PACK_ONLY = Boolean(args['pack-only']);
const CLEAN_ONLY = Boolean(args['clean-only']);
const DRY_RUN = Boolean(args['dry-run']);
const RESET_SPEND = Boolean(args['reset-spend']);
const MODEL = args.model || 'gemini-nano-banana-3';
const THINKING = String(args.thinking || 'MEDIUM').toUpperCase();
const MAX_SPEND = args['max-spend'] !== undefined ? Number(args['max-spend']) : 14.50;
const PALETTE_MODE = args['palette-mode'] || 'off';
const ADD_OUTLINE = Boolean(args.outline);
const BG_TOL = args['bg-tol'] !== undefined ? Number(args['bg-tol']) : 36;
const ANCHOR_MODE = String(args['anchor-mode'] || 'none').toLowerCase();
const TEMPLATE_DIR = path.join(OUT_DIR, '_templates');
const HUMANOID_REF = args['style-ref']
  ? path.resolve(args['style-ref'])
  : path.join(OUT_DIR, '_style_anchor.png');
const OVERWRITE = Boolean(args.overwrite);
const REQUEST_DELAY = args.delay !== undefined ? Number(args.delay) : 900;

const TARGET_POSES = args.poses
  ? String(args.poses).split(',').map((s) => Number(s.trim())).filter((n) => n === 0 || n === 1 || n === 2)
  : [0, 1, 2];

const FILTER_FACTIONS = args.faction ? new Set(String(args.faction).split(',').map((s) => s.trim())) : null;
const FILTER_UNITS = args.unit ? new Set(String(args.unit).split(',').map((s) => s.trim())) : null;

if (!LIST_ONLY && !PACK_ONLY && !CLEAN_ONLY && !DRY_RUN && !API_KEY) {
  console.error('Missing GEMINI_API_KEY. In bash run: export GEMINI_API_KEY="AIza..."');
  process.exit(1);
}

/* ---- 1. Load StratRealm factions.js, units.js & ALT_FORMS ---- */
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
  },
  alt_jade_drake: {
    id: 'alt_jade_drake',
    name: 'Jade River Drake',
    faction: 'celestial',
    role: 'flying',
    scale: 1.55,
    visual: { body: 'dragon_small', glow: '#4ff5b4' }
  },
  alt_jade_dragon: {
    id: 'alt_jade_dragon',
    name: 'Celestial Lung Dragon',
    faction: 'celestial',
    role: 'legendary',
    scale: 3.15,
    visual: { body: 'dragon', glow: '#4ff5b4' }
  },
  alt_werewolf: {
    id: 'alt_werewolf',
    name: 'Bloodmoon Dire Werewolf',
    faction: 'lycan',
    role: 'infantry',
    scale: 1.42,
    visual: { body: 'lyc_werewolf', glow: '#ff5e5e' }
  },
  alt_alpha_lycan: {
    id: 'alt_alpha_lycan',
    name: 'Dread Fenrir Alpha',
    faction: 'lycan',
    role: 'legendary',
    scale: 2.75,
    visual: { body: 'alt_vamp_horror', glow: '#ff2b55' }
  },
  alt_super_saiyan: {
    id: 'alt_super_saiyan',
    name: 'Super Saiyan',
    faction: 'saiyans',
    role: 'infantry',
    scale: 1.24,
    visual: { body: 'sai_super', glow: '#ffe64f' }
  },
  alt_great_ape: {
    id: 'alt_great_ape',
    name: 'Great Ape (Oozaru)',
    faction: 'saiyans',
    role: 'legendary',
    scale: 3.05,
    visual: { body: 'giant', glow: '#ff942e' }
  },
  alt_golden_legend: {
    id: 'alt_golden_legend',
    name: 'Golden Legend',
    faction: 'saiyans',
    role: 'legendary',
    scale: 1.38,
    visual: { body: 'sai_super', glow: '#fff282' }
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

/* ---- 2. Spend Ledger & Exact Token Cost Accounting ---- */
function loadSpend() {
  if (RESET_SPEND || !fs.existsSync(SPEND_FILE)) return { totalUsd: 0, calls: 0 };
  try { return JSON.parse(fs.readFileSync(SPEND_FILE, 'utf8')); } catch { return { totalUsd: 0, calls: 0 }; }
}

function saveSpend(ledger) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(SPEND_FILE, JSON.stringify(ledger, null, 2));
}

function computeCallCost(usage) {
  if (!usage) return EST_CALL_COST;
  const promptTokens = Number(usage.promptTokenCount || 0);
  const thoughtsTokens = Number(usage.thoughtsTokenCount || 0);
  const details = Array.isArray(usage.candidatesTokensDetails) ? usage.candidatesTokensDetails : [];

  let imageOutTokens = 0;
  let textOutTokens = 0;
  for (const d of details) {
    const cnt = Number(d.tokenCount || 0);
    if (String(d.modality || '').toUpperCase() === 'IMAGE') imageOutTokens += cnt;
    else textOutTokens += cnt;
  }
  if (imageOutTokens === 0) {
    // Fallback when modality breakdown is omitted: 1K output is fixed at 1,120 image tokens
    imageOutTokens = 1120;
    const totalCand = Number(usage.candidatesTokenCount || 0);
    textOutTokens = Math.max(0, totalCand - imageOutTokens);
  }

  return (
    (promptTokens * PRICE_INPUT_PER_M) +
    ((thoughtsTokens + textOutTokens) * PRICE_TEXT_THINK_PER_M) +
    (imageOutTokens * PRICE_IMAGE_OUT_PER_M)
  ) / 1_000_000;
}

/* ---- 3. Pure-JS PNG Codec (Decode RGB/RGBA/Indexed/Gray + Encode RGBA) ---- */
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

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function isPngBuffer(buf) {
  return buf.length >= 24 && buf[0] === 137 && buf[1] === 80 && buf[2] === 78 && buf[3] === 71;
}

function decodePng(buf) {
  if (!isPngBuffer(buf)) throw new Error('Expected PNG buffer (magic header mismatch)');
  let width = 0, height = 0, bitDepth = 0, colorType = 0, interlace = 0;
  let plte = null, trns = null;
  const idatParts = [];
  let off = 8;

  while (off + 8 <= buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    if (off + 12 + len > buf.length) break;
    const chunk = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      width = chunk.readUInt32BE(0);
      height = chunk.readUInt32BE(4);
      bitDepth = chunk[8];
      colorType = chunk[9];
      interlace = chunk[12];
    } else if (type === 'PLTE') plte = chunk;
    else if (type === 'tRNS') trns = chunk;
    else if (type === 'IDAT') idatParts.push(chunk);
    else if (type === 'IEND') break;
    off += 12 + len;
  }

  if (bitDepth !== 8 || interlace !== 0) {
    throw new Error(`Unsupported PNG format (bitDepth=${bitDepth}, interlace=${interlace})`);
  }

  const bppMap = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
  const bpp = bppMap[colorType];
  if (!bpp) throw new Error(`Unsupported PNG colorType=${colorType}`);

  const raw = zlib.inflateSync(Buffer.concat(idatParts));
  const stride = width * bpp;
  const rowBytes = 1 + stride;
  const prev = new Uint8Array(stride);
  const cur = new Uint8Array(stride);
  const rgba = new Uint8Array(width * height * 4);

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
      else throw new Error(`Invalid PNG filter ${f}`);
    }

    for (let px = 0; px < width; px++) {
      const di = (y * width + px) * 4;
      if (colorType === 6) {
        const si = px * 4;
        rgba[di] = cur[si]; rgba[di + 1] = cur[si + 1]; rgba[di + 2] = cur[si + 2]; rgba[di + 3] = cur[si + 3];
      } else if (colorType === 2) {
        const si = px * 3;
        const r = cur[si], g = cur[si + 1], b = cur[si + 2];
        const isKey = trns && trns.length >= 6 && r === trns.readUInt16BE(0) && g === trns.readUInt16BE(2) && b === trns.readUInt16BE(4);
        rgba[di] = r; rgba[di + 1] = g; rgba[di + 2] = b; rgba[di + 3] = isKey ? 0 : 255;
      } else if (colorType === 3) {
        const idx = cur[px];
        rgba[di] = plte ? plte[idx * 3] : 0;
        rgba[di + 1] = plte ? plte[idx * 3 + 1] : 0;
        rgba[di + 2] = plte ? plte[idx * 3 + 2] : 0;
        rgba[di + 3] = trns && idx < trns.length ? trns[idx] : 255;
      } else if (colorType === 4) {
        const si = px * 2;
        rgba[di] = rgba[di + 1] = rgba[di + 2] = cur[si];
        rgba[di + 3] = cur[si + 1];
      } else {
        const g = cur[px];
        const isKey = trns && trns.length >= 2 && g === trns.readUInt16BE(0);
        rgba[di] = rgba[di + 1] = rgba[di + 2] = g;
        rgba[di + 3] = isKey ? 0 : 255;
      }
    }
    prev.set(cur);
  }
  return { width, height, rgba };
}

function encodePng(width, height, rgba) {
  const rowBytes = 1 + width * 4;
  const raw = Buffer.alloc(height * rowBytes);
  for (let y = 0; y < height; y++) {
    raw[y * rowBytes] = 0;
    const srcOff = y * width * 4;
    raw.set(rgba.subarray(srcOff, srcOff + width * 4), y * rowBytes + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

/** Integer nearest-neighbor upscale tiny sprites (>= 512px) with optional grayscale strip */
function prepareRefBase64(pngBuf, { grayscale = false } = {}) {
  const { width, height, rgba } = decodePng(pngBuf);
  const src = new Uint8Array(rgba);

  if (grayscale) {
    for (let i = 0; i < src.length; i += 4) {
      if (src[i + 3] < 16) continue;
      const lum = Math.round(0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2]);
      src[i] = src[i + 1] = src[i + 2] = lum;
    }
  }

  const maxDim = Math.max(width, height);
  const factor = maxDim >= 512 ? 1 : Math.max(2, Math.ceil(512 / maxDim));
  if (factor === 1 && !grayscale) return pngBuf.toString('base64');

  const nw = width * factor;
  const nh = height * factor;
  const out = new Uint8Array(nw * nh * 4);
  for (let y = 0; y < nh; y++) {
    const sy = Math.floor(y / factor);
    for (let x = 0; x < nw; x++) {
      const sx = Math.floor(x / factor);
      const si = (sy * width + sx) * 4;
      const di = (y * nw + x) * 4;
      out[di] = src[si]; out[di + 1] = src[si + 1]; out[di + 2] = src[si + 2]; out[di + 3] = src[si + 3];
    }
  }
  return encodePng(nw, nh, out).toString('base64');
}

/* ---- 4. Pixel-Art Cleanup (BG Fallback, Despeckle, Scale-Locked Mode Downsample, Palette, Outline) ---- */
function hexToRgb(hex) {
  if (!hex || typeof hex !== 'string') return null;
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  if (Number.isNaN(n)) return null;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function makeRamp(hex, stops = [1.35, 1.15, 1.0, 0.78, 0.55, 0.34]) {
  const c = hexToRgb(hex);
  if (!c) return [];
  return stops.map((m) => c.map((ch) => Math.max(0, Math.min(255, Math.round(ch * m)))));
}

function buildFactionPalette(faction, def) {
  const fc = faction?.colors || {};
  const v = def?.visual || {};
  return [
    [18, 14, 18], [36, 30, 38], [72, 66, 76], [136, 138, 148], [212, 214, 222], [255, 253, 245],
    ...makeRamp(fc.primary),
    ...makeRamp(fc.secondary),
    ...(fc.steel ? makeRamp(fc.steel) : []),
    ...(fc.skin ? makeRamp(fc.skin) : []),
    ...(fc.glow ? makeRamp(fc.glow, [1.3, 1.0, 0.7]) : []),
    ...(v.glow && v.glow !== fc.glow ? makeRamp(v.glow, [1.3, 1.0, 0.7]) : []),
    ...(v.saber ? makeRamp(v.saber, [1.3, 1.0]) : [])
  ];
}

function colorDistSq(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2, dg = g1 - g2, db = b1 - b2;
  return 2 * dr * dr + 4 * dg * dg + 3 * db * db;
}

/** Fallback flood-fill background remover if an opaque backdrop ever slips through */
function stripOpaqueBackdropIfNeeded(rgba, w, h, tol) {
  let borderTotal = 0, borderTransparent = 0;
  const bins = new Map();
  const addBorder = (x, y) => {
    borderTotal++;
    const i = (y * w + x) * 4;
    if (rgba[i + 3] < 32) { borderTransparent++; return; }
    const k = ((rgba[i] >> 3) << 10) | ((rgba[i + 1] >> 3) << 5) | (rgba[i + 2] >> 3);
    const e = bins.get(k) || { c: 0, r: 0, g: 0, b: 0 };
    e.c++; e.r += rgba[i]; e.g += rgba[i + 1]; e.b += rgba[i + 2];
    bins.set(k, e);
  };
  for (let x = 0; x < w; x++) { addBorder(x, 0); addBorder(x, h - 1); }
  for (let y = 1; y < h - 1; y++) { addBorder(0, y); addBorder(w - 1, y); }

  if (borderTransparent / borderTotal >= 0.15 || bins.size === 0) return false;

  let best = null;
  for (const e of bins.values()) if (!best || e.c > best.c) best = e;
  const br = best.r / best.c, bg = best.g / best.c, bb = best.b / best.c;
  const maxDistSq = tol * tol * 9;

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0, tail = 0;

  const tryPush = (x, y) => {
    const p = y * w + x;
    if (visited[p]) return;
    const i = p * 4;
    if (rgba[i + 3] < 32 || colorDistSq(rgba[i], rgba[i + 1], rgba[i + 2], br, bg, bb) <= maxDistSq) {
      visited[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < w; x++) { tryPush(x, 0); tryPush(x, h - 1); }
  for (let y = 1; y < h - 1; y++) { tryPush(0, y); tryPush(w - 1, y); }

  while (head < tail) {
    const p = queue[head++];
    rgba[p * 4 + 3] = 0;
    const x = p % w, y = (p / w) | 0;
    if (x > 0) tryPush(x - 1, y);
    if (x < w - 1) tryPush(x + 1, y);
    if (y > 0) tryPush(x, y - 1);
    if (y < h - 1) tryPush(x, y + 1);
  }
  return true;
}

/** Binarize alpha cleanly (preserving thin spears/outlines) and drop tiny detached dust specks */
function cleanAlphaAndDespeckle(rgba, w, h, targetSize) {
  for (let i = 0; i < w * h; i++) {
    rgba[i * 4 + 3] = rgba[i * 4 + 3] >= 48 ? 255 : 0;
  }

  const minIsland = w >= 256 ? Math.min(12, Math.max(4, Math.floor((w / targetSize) ** 2 * 0.12))) : 1;
  if (minIsland <= 1) return;

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  for (let start = 0; start < w * h; start++) {
    if (visited[start] || rgba[start * 4 + 3] === 0) continue;
    let head = 0, tail = 0;
    visited[start] = 1;
    queue[tail++] = start;
    while (head < tail) {
      const p = queue[head++];
      const x = p % w, y = (p / w) | 0;
      const push = (nx, ny) => {
        const np = ny * w + nx;
        if (!visited[np] && rgba[np * 4 + 3] > 0) { visited[np] = 1; queue[tail++] = np; }
      };
      if (x > 0) push(x - 1, y);
      if (x < w - 1) push(x + 1, y);
      if (y > 0) push(x, y - 1);
      if (y < h - 1) push(x, y + 1);
    }
    if (tail < minIsland) {
      for (let k = 0; k < tail; k++) rgba[queue[k] * 4 + 3] = 0;
    }
  }
}

function getOpaqueBounds(rgba, w, h) {
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (rgba[(y * w + x) * 4 + 3] >= 128) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX) return null;
  return { minX, minY, maxX, maxY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

function getDrawnHeightFromPng(pngBuf) {
  try {
    const { width, height, rgba } = decodePng(pngBuf);
    const b = getOpaqueBounds(rgba, width, height);
    return b ? b.h : null;
  } catch {
    return null;
  }
}

function getRawFitScale(rawPngBuf, targetSize, bgTol) {
  try {
    const { width: srcW, height: srcH, rgba } = decodePng(rawPngBuf);
    stripOpaqueBackdropIfNeeded(rgba, srcW, srcH, bgTol);
    cleanAlphaAndDespeckle(rgba, srcW, srcH, targetSize);
    const bounds = getOpaqueBounds(rgba, srcW, srcH);
    if (!bounds) return null;
    const maxSide = targetSize - 4;
    return Math.min(maxSide / bounds.w, maxSide / bounds.h);
  } catch {
    return null;
  }
}

function cleanAndDownsample(rawPngBuf, targetSize, { pose, isFlying, targetDrawH, refRawScale, palette, paletteMode, addOutline, bgTol }) {
  const { width: srcW, height: srcH, rgba } = decodePng(rawPngBuf);
  const usedFallbackBg = stripOpaqueBackdropIfNeeded(rgba, srcW, srcH, bgTol);
  cleanAlphaAndDespeckle(rgba, srcW, srcH, targetSize);

  const bounds = getOpaqueBounds(rgba, srcW, srcH);
  if (!bounds) throw new Error('Sprite became completely transparent after background cleanup');

  const marginY = 2;
  const marginX = pose === 2 ? 1 : 2;
  const maxW = targetSize - marginX * 2;
  const maxH = targetSize - marginY * 2;
  const maxFitScale = Math.min(maxW / bounds.w, maxH / bounds.h);

  // Preserve Pose 0's raw 1K pixel scale so crouches & downward wing flaps stay genuinely lower instead of zooming the torso up
  let scale = maxFitScale;
  if (pose !== 0) {
    if (refRawScale) {
      scale = Math.min(refRawScale, maxFitScale);
      if (targetDrawH && bounds.h * scale < targetDrawH * 0.72) {
        scale = Math.min((targetDrawH * 0.72) / bounds.h, maxFitScale);
      }
    } else if (targetDrawH && targetDrawH > 0) {
      scale = Math.min(targetDrawH / bounds.h, maxFitScale);
    }
  }

  const drawW = Math.max(1, Math.min(maxW, Math.round(bounds.w * scale)));
  const drawH = Math.max(1, Math.min(maxH, Math.round(bounds.h * scale)));
  const offsetX = Math.floor((targetSize - drawW) / 2);
  const hoverBob = isFlying && pose === 1 ? 2 : 0;
  const offsetY = isFlying
    ? Math.min(targetSize - marginY - drawH, Math.floor((targetSize - drawH) / 2) + hoverBob)
    : (targetSize - marginY - drawH);

  const out = new Uint8Array(targetSize * targetSize * 4);
  const SAMPLES = 5;

  // Majority-color (mode-bucket) cell sampling: razor-sharp pixel blocks, zero blurry mixels
  for (let ty = 0; ty < targetSize; ty++) {
    const ry0 = ty - offsetY;
    if (ry0 < 0 || ry0 >= drawH) continue;
    const sy0 = bounds.minY + (ry0 / scale);
    const sy1 = bounds.minY + ((ry0 + 1) / scale);

    for (let tx = 0; tx < targetSize; tx++) {
      const rx0 = tx - offsetX;
      if (rx0 < 0 || rx0 >= drawW) continue;
      const sx0 = bounds.minX + (rx0 / scale);
      const sx1 = bounds.minX + ((rx0 + 1) / scale);

      let opaque = 0;
      const buckets = new Map();

      for (let iy = 0; iy < SAMPLES; iy++) {
        const fy = 0.12 + (iy / (SAMPLES - 1)) * 0.76;
        const sy = Math.min(srcH - 1, Math.max(0, Math.floor(sy0 + (sy1 - sy0) * fy)));
        for (let ix = 0; ix < SAMPLES; ix++) {
          const fx = 0.12 + (ix / (SAMPLES - 1)) * 0.76;
          const sx = Math.min(srcW - 1, Math.max(0, Math.floor(sx0 + (sx1 - sx0) * fx)));
          const si = (sy * srcW + sx) * 4;
          if (rgba[si + 3] < 128) continue;
          opaque++;
          const r = rgba[si], g = rgba[si + 1], b = rgba[si + 2];
          // Quantize into 16-step buckets so slight AI noise inside one pixel block merges cleanly
          const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
          const entry = buckets.get(key) || { c: 0, r: 0, g: 0, b: 0 };
          entry.c++; entry.r += r; entry.g += g; entry.b += b;
          buckets.set(key, entry);
        }
      }

      if (opaque < Math.ceil(SAMPLES * SAMPLES * 0.34)) continue;

      let best = null;
      for (const b of buckets.values()) if (!best || b.c > best.c) best = b;
      let r = Math.round(best.r / best.c);
      let g = Math.round(best.g / best.c);
      let b = Math.round(best.b / best.c);

      if (palette && palette.length && (paletteMode === 'strict' || paletteMode === 'soft')) {
        let nearest = palette[0], minD = Infinity;
        for (let k = 0; k < palette.length; k++) {
          const d = colorDistSq(r, g, b, palette[k][0], palette[k][1], palette[k][2]);
          if (d < minD) { minD = d; nearest = palette[k]; }
        }
        if (paletteMode === 'strict') {
          [r, g, b] = nearest;
        } else {
          r = Math.round(r * 0.72 + nearest[0] * 0.28);
          g = Math.round(g * 0.72 + nearest[1] * 0.28);
          b = Math.round(b * 0.72 + nearest[2] * 0.28);
        }
      }

      const di = (ty * targetSize + tx) * 4;
      out[di] = r; out[di + 1] = g; out[di + 2] = b; out[di + 3] = 255;
    }
  }

  if (addOutline) {
    const copy = new Uint8Array(out);
    const isSolid = (x, y) => x >= 0 && x < targetSize && y >= 0 && y < targetSize && copy[(y * targetSize + x) * 4 + 3] >= 180;
    for (let y = 0; y < targetSize; y++) {
      for (let x = 0; x < targetSize; x++) {
        const i = (y * targetSize + x) * 4;
        if (copy[i + 3] >= 180) continue;
        if (isSolid(x - 1, y) || isSolid(x + 1, y) || isSolid(x, y - 1) || isSolid(x, y + 1)) {
          out[i] = 18; out[i + 1] = 14; out[i + 2] = 18; out[i + 3] = 255;
        }
      }
    }
  }

  const finalBounds = getOpaqueBounds(out, targetSize, targetSize);
  const anchorY = finalBounds ? finalBounds.maxY : targetSize - 3;
  return {
    pngBuffer: encodePng(targetSize, targetSize, out),
    width: targetSize,
    height: targetSize,
    anchorY,
    drawH: finalBounds ? finalBounds.h : drawH,
    usedFallbackBg
  };
}

/* ---- 5. Unit Sizes, Shape Archetypes, Visual Hints & Role-Aware Prompts ---- */
const BODY_SIZES = {
  dragon: 128, eld_sleeper: 128, carnosaur: 128, mech_titan: 128, alt_vamp_horror: 128, xeno_queen: 128,
  treant: 96, dwarf_colossus: 96, colossus: 96, giant: 96, oni: 96, dreadnought: 96, seraph: 96,
  dragon_wyvern: 96, dragon_small: 96,
  grail_lord: 64, grail_pegasus: 64, grail_knight: 64, vamp_knight: 64, vamp_count: 64, jedi_master: 64,
  cavalry: 64, chariot: 64, ballista: 64, cannon: 64, spider_tank: 64, jet_mech: 64, gyrocopter: 64,
  raptor_rider: 64, pterosaur: 64, tengu: 64, shoggoth: 64, xeno_stalker: 64, xeno_flyer: 64,
  alt_vamp_bat: 64, mech_cmd: 64,
  drone: 48
};

const NON_CORE_REF_BODIES = new Set([
  'drone', 'eld_eye', 'shoggoth', 'ballista', 'cannon', 'gyrocopter', 'alt_vamp_bat'
]);

const UNIT_SIZE_OVERRIDES = {
  ax_tiger: 96,
  alt_jade_dragon: 128,
  hel_dragonmage: 128,
  cyb_smashborg: 96,
  ax_stuka: 64,
  cyb_mantis: 48
};

function getTargetSize(def) {
  if (def.id && UNIT_SIZE_OVERRIDES[def.id]) return UNIT_SIZE_OVERRIDES[def.id];
  const body = def.visual?.body;
  if (body && BODY_SIZES[body]) return BODY_SIZES[body];
  if (def.scale >= 1.5) return 96;
  if (def.scale >= 1.15) return 64;
  return 48;
}

function refSortPriority(def) {
  const b = def.visual?.body || '';
  return (NON_CORE_REF_BODIES.has(b) ? 1000 : 0) + getTargetSize(def);
}

function getShapeArchetype(def) {
  const b = def.visual?.body || '';
  if (['dwarf_rifle', 'dwarf_flamer', 'dwarf_rune'].includes(b) || (def.faction === 'dwarves' && b !== 'gyrocopter' && b !== 'dwarf_colossus')) return 'stout';
  if (['ballista', 'cannon', 'spider_tank', 'gyrocopter', 'jet_mech', 'drone'].includes(b)) return 'siege';
  if (['cavalry', 'chariot', 'raptor_rider', 'grail_lord', 'grail_knight', 'grail_pegasus', 'vamp_knight', 'pterosaur'].includes(b)) return 'mounted';
  if (['dreadnought', 'mech_titan', 'mech_cmd', 'dwarf_colossus'].includes(b)) return 'mech';
  if (['dragon', 'dragon_wyvern', 'dragon_small', 'xeno_flyer', 'eld_gaunt', 'alt_vamp_bat', 'alt_vamp_horror', 'eld_sleeper'].includes(b)) return 'flying_beast';
  if (['carnosaur', 'xeno_queen', 'xeno_stalker', 'xeno_spitter', 'xeno_matriarch', 'treant', 'colossus', 'giant', 'oni'].includes(b)) return 'beast';
  if (['eld_eye', 'shoggoth'].includes(b)) return 'amorphous';
  if (b === 'seraph' || b === 'tengu' || def.visual?.wings === 'angel' || def.faction === 'angels') return 'winged_humanoid';
  return 'humanoid';
}

const SHAPE_PROPORTIONS = {
  humanoid: 'heroic 16-bit tactical infantry proportions: head is ~25% of total body height, broad sturdy torso, chunky readable limbs, wide grounded combat stance',
  winged_humanoid: 'heroic 16-bit tactical proportions: humanoid body has ~25% head-to-body ratio with large dramatic feathered wings framing the upper back',
  stout: 'stocky stout dwarf proportions: wide armored torso, oversized helmet and beard, short heavy legs (~20% of height)',
  mounted: 'balanced 16-bit cavalry proportions: muscular steed occupying lower 65% of sprite with heroic rider seated upright in upper-center',
  mech: 'heavy boxy/angular war-mech proportions: wide armored chest and oversized pauldrons, thick mechanical piston legs, compact head/visor',
  beast: 'imposing monstrous kaiju proportions: heavy muscular silhouette, bold expressive head/jaws, massive limbs filling the canvas cleanly',
  flying_beast: 'dramatic winged creature proportions: wide sweeping bat/leathery wings spanning upper half, sleek powerful body and tail balanced below',
  siege: 'compact readable war-machine proportions: bold geometric hull/chassis, clear wheels/legs/rotors, oversized recognizable weapon barrel',
  amorphous: 'distinct alien cosmic silhouette: bold central mass with crisp trailing tentacles and high-contrast glowing eyes'
};

function getArchetypeTemplateBuffer(shape) {
  if (ANCHOR_MODE !== 'archetype') return null;
  const specific = path.join(TEMPLATE_DIR, `${shape}.png`);
  if (fs.existsSync(specific)) return fs.readFileSync(specific);
  // Only fall back to _style_anchor.png (hop_hoplite_0) for matching humanoid archetypes
  if ((shape === 'humanoid' || shape === 'winged_humanoid') && fs.existsSync(HUMANOID_REF)) {
    return fs.readFileSync(HUMANOID_REF);
  }
  return null;
}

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
    0: 'planted ready stance with feet spread wide apart, weapon held LOW and angled back/down, if shield, shield held close to chest',
    1: 'DRAMATICALLY DIFFERENT forward sprint/march keyframe: torso leaning sharply forward 20 degrees, front knee raised high and back leg pushing off hard on tiptoes (completely opposite leg silhouette from reference), weapon arm raised HIGH overhead or angled steeply upward, if shield, shield thrust forward, cape or sash streaming sharply back',
    2: 'EXTREME full-body attack lunge to the right: low aggressive forward crouch, back leg stretched straight behind, weapon arm fully extended forward in a wide slash or thrust with a bold bright 16-bit pixel slash arc at the weapon tip'
  },
  gun: {
    0: 'standing braced aiming stance with feet wide and gun held steady horizontally',
    1: 'DRAMATICALLY DIFFERENT fast advancing run stride: torso hunched forward, one knee lifted high mid-run, gun tilted sharply UPWARD across chest (clearly different angle from reference)',
    2: 'HEAVY firing recoil kickback: torso jolted backward, knees braced deep, gun kicked slightly upward with a large bright blocky pixel muzzle burst at the barrel tip'
  },
  bow: {
    0: 'relaxed alert stance with bow held low at waist level and legs planted wide',
    1: 'DRAMATICALLY DIFFERENT agile running leap/stride: front leg lunging forward, back foot kicked up off the ground, bow raised HIGH at shoulder height aiming upward',
    2: 'EXTREME full-draw shot release: upper body leaning back taut, bow arm extended straight right, bowstring pulled all the way back with a bright glowing pixel arrow burst at the tip'
  },
  mage: {
    0: 'upright composed stance holding staff vertically at side, robes hanging straight down',
    1: 'DRAMATICALLY DIFFERENT levitating/striding surge: body floating slightly off the ground or stepping wide with robes and cloak billowing dramatically backward, staff angled sharply DIAGONALLY forward with its gem flaring brighter',
    2: 'EXTREME spellcasting climax: torso arched forward, both arms/staff thrust HIGH and right with a bold radiant blocky pixel magic burst erupting from the staff tip'
  },
  flying: {
    0: 'airborne HIGH-WING UPSTROKE: wings raised high above head and shoulders in an upward V shape, legs dangling straight down',
    1: 'DRAMATICALLY DIFFERENT LOW-WING DOWNSTROKE: wings swept forcefully ALL THE WAY DOWNWARD below the waist and angled back (complete opposite of reference raised wings), knees tucked slightly up and torso pitching forward',
    2: 'EXTREME diving strike / breath attack: body pitching sharply forward to the right, wings swept tight backward like a diving hawk, weapon thrust straight forward or jaws wide open roaring with bright pixel energy sparks'
  },
  mounted: {
    0: 'grounded heroic stance with mount standing firmly on all four hooves/feet, rider upright and weapon angled up',
    1: 'DRAMATICALLY DIFFERENT full-gallop leap: mount rearing/bounding forward with front legs lifted high and hind legs fully extended backward, cape and banners streaming horizontally back, rider leaning forward',
    2: 'EXTREME full-charge impact strike: mount lunging low and stretched forward, rider leaning far forward over mount neck with lance leveled straight horizontally or sword swung all the way down/forward with a crisp pixel glint'
  },
  siege: {
    0: 'stationary loaded firing position, mechanism wound tight and level',
    1: 'DRAMATICALLY DIFFERENT forward rolling/cranking motion: spoked wheels rotated visibly, mechanical legs stepped forward, frame tilted slightly upward and crew/gears shifted',
    2: 'EXTREME firing recoil blast: entire chassis kicked noticeably backward to the left, barrel/arms recoiled, large bright blocky pixel blast or bolt launch flash erupting from the front right'
  },
  kaiju: {
    0: 'towering upright intimidating stance with massive chest high, arms/claws poised wide',
    1: 'DRAMATICALLY DIFFERENT heavy stomping lunge: one giant leg stomping forward while the opposite leg lifts heavily off the ground, head and shoulders hunched low forward, tail/wings/banners swung sharply to the opposite angle',
    2: 'EXTREME ferocious roaring slam: torso thrown forward to the right, jaws gaping wide open or massive weapon/claw smashing forcefully downward/forward with bright pixel impact sparks'
  }
};

function hasUnitWings(def) {
  const v = def.visual || {};
  const b = v.body || '';
  return Boolean(
    v.wings ||
    def.faction === 'angels' ||
    ['seraph', 'dragon', 'dragon_wyvern', 'dragon_small', 'xeno_flyer', 'eld_gaunt', 'eld_sleeper', 'tengu', 'pterosaur', 'grail_pegasus', 'alt_vamp_bat', 'alt_vamp_horror'].includes(b)
  );
}

function buildPrompt(unitId, def, faction, pose, refMeta) {
  const size = getTargetSize(def);
  const v = def.visual || {};
  const arch = getPoseArchetype(def);
  const shape = getShapeArchetype(def);
  const fc = faction?.colors || {};
  const winged = hasUnitWings(def);

  const pixelRules = [
    `Isolated single 2D side-view strategy game unit sprite on a clean transparent background, facing strictly right.`,
    `Authentic 16-bit pixel art rendered on a strict uniform ${size}x${size} pixel grid with large sharp square pixels, hard crisp edges, bold top-left directional shading, and a crisp 1-pixel dark charcoal (#120E12) exterior silhouette outline.`,
    `Flat unblurred pixel clusters only, full body cleanly inside the square canvas with small empty margin on all four edges.`
  ].join(' ');

  if (pose === 1 || pose === 2) {
    const extras = [];
    if (winged && arch !== 'flying') {
      extras.push(
        pose === 1
          ? 'WINGS MUST MOVE DRAMATICALLY: sweep the wings forcefully DOWNWARD and backward below shoulder level (completely opposite of the raised wings in the reference image).'
          : 'WINGS MUST FLARE WIDE: throw the wings dramatically back behind the body in full attack thrust.'
      );
    }
    if (v.weapon) {
      extras.push(
        pose === 1
          ? `Clearly reposition the ${v.weapon.replace(/_/g, ' ')} to a visibly different angle than in the reference image.`
          : `Thrust or swing the ${v.weapon.replace(/_/g, ' ')} aggressively forward to the right.`
      );
    }
    if (v.cape) {
      extras.push('Billow the cape sharply backward into a completely different flowing curve.');
    }

    return [
      `CRITICAL ANIMATION INSTRUCTION: Do NOT copy or keep the reference image's pose, leg positions, arm angles, or wing positions. Redraw this SAME character ("${def.name || unitId}") in a DRAMATICALLY DIFFERENT, EXAGGERATED 16-bit game animation keyframe so toggling between the reference and this frame creates unmistakable, lively motion.`,
      `New action pose: ${POSE_CLAUSES[arch][pose]}.`,
      ...extras,
      pose === 2
        ? 'Shift the torso slightly left of center so the extended attack weapon and pixel slash/flash fit completely inside the canvas.'
        : 'Keep the same overall character head/torso scale as the reference, but change the limb/wing silhouette dramatically.',
      `Keep ONLY the character's identity, armor design, face/helmet, weapon type, and exact colors consistent with the attached reference.`,
      pixelRules
    ].join(' ');
  }

  const colorList = [
    fc.primary ? `dominant primary ${fc.primary}` : '',
    fc.secondary ? `secondary trim ${fc.secondary}` : '',
    fc.steel ? `metallic ${fc.steel}` : '',
    fc.glow || v.glow ? `energy accent ${v.glow || fc.glow}` : '',
    v.saber ? `blade color ${v.saber}` : ''
  ].filter(Boolean).join(', ');

  const bodyHint = v.body && BODY_HINTS[v.body] ? BODY_HINTS[v.body] : '';
  const unitLore = def.desc || def.description || '';
  const extraParts = [
    !bodyHint && v.body ? `${v.body.replace(/_/g, ' ')} build` : '',
    !bodyHint && v.armorStyle ? `${v.armorStyle.replace(/_/g, ' ')} armor` : '',
    !bodyHint && v.helm ? `${v.helm.replace(/_/g, ' ')} helmet` : '',
    !bodyHint && v.weapon ? `wielding ${v.weapon.replace(/_/g, ' ')}` : '',
    !bodyHint && v.shield && v.shield !== 'none' ? `holding ${v.shield} shield` : '',
    !bodyHint && v.wings ? `${v.wings} wings` : '',
    !bodyHint && v.mount ? `mounted on ${v.mount.replace(/_/g, ' ')}` : '',
    v.cape ? 'with cape' : ''
  ].filter(Boolean).join(', ');

  const refGuidance = [];
  if (refMeta.hasRealmRefs) {
    refGuidance.push(
      refMeta.sameShapeRealmRef
        ? `Match the exact pixel-art style, character proportions, outline weight, armor aesthetic, and faction color palette of the attached ${faction?.name || def.faction} realm unit sprite(s).`
        : `Use the attached ${faction?.name || def.faction} realm sprite(s) ONLY to match the faction's color palette, material finish, 16-bit pixel crispness, and 1px dark outline style—build the completely different ${shape.replace(/_/g, ' ')} silhouette described below.`
    );
  }
  if (refMeta.hasArchetypeRef) {
    refGuidance.push(
      'Use the attached GRAYSCALE silhouette reference STRICTLY as a sizing, head-to-body proportion, and 16-bit pixel-density guide. Ignore its clothing, helmet, shield, and grayscale shading completely—render the brand-new unit and realm colors described below.'
    );
  }

  return [
    pixelRules,
    ...refGuidance,
    `Subject: ${def.name || unitId} (${def.role || 'unit'}) from the ${faction?.name || def.faction} realm${faction?.tagline ? ` — ${faction.tagline}` : ''}.`,
    bodyHint ? `Design: ${bodyHint}.` : '',
    extraParts ? `Gear: ${extraParts}.` : '',
    unitLore ? `Theme cue: ${unitLore}.` : '',
    colorList ? `Strict realm HEX color palette: ${colorList}.` : '',
    `Proportions: ${SHAPE_PROPORTIONS[shape]}.`,
    `Pose: ${POSE_CLAUSES[arch][0]}.`
  ].filter(Boolean).join(' ');
}

/* ---- 6. Gemini Nano Banana 3 REST Client ---- */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function callNanoBanana3({ prompt, refItems }) {
  const parts = [];
  for (const item of refItems) {
    parts.push({
      inlineData: {
        mimeType: 'image/png',
        data: prepareRefBase64(item.buffer, { grayscale: Boolean(item.grayscale) })
      }
    });
  }
  parts.push({ text: prompt });

  // gemini-nano-banana-3 rejects temperature, topP, topK, seed; background=TRANSPARENT defaults to RGBA PNG
  const body = {
    contents: [{ role: 'user', parts }],
    generationConfig: {
      responseModalities: ['IMAGE'],
      thinkingConfig: {
        thinkingLevel: THINKING,
        includeThoughts: false
      },
      imageConfig: {
        aspectRatio: '1:1',
        imageSize: '1K',
        background: 'TRANSPARENT'
      }
    }
  };

  const url = `${API_BASE}/models/${MODEL}:generateContent`;
  for (let attempt = 0; attempt <= 3; attempt++) {
    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        signal: AbortSignal.timeout(90_000),
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': API_KEY
        },
        body: JSON.stringify(body)
      });
    } catch (netErr) {
      if (attempt < 3) {
        const wait = 4000 * (2 ** attempt);
        console.warn(`⚠️  Network/timeout (${netErr.message}) — retrying in ${wait / 1000}s...`);
        await sleep(wait);
        continue;
      }
      throw netErr;
    }

    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch { json = { raw: text }; }

    if (!res.ok) {
      if ((res.status === 429 || res.status >= 500) && attempt < 3) {
        const wait = 4000 * (2 ** attempt);
        console.warn(`⚠️  HTTP ${res.status} — retrying in ${wait / 1000}s...`);
        await sleep(wait);
        continue;
      }
      const err = new Error(`Gemini API HTTP ${res.status}: ${JSON.stringify(json)}`);
      err.fatal = res.status === 400 || res.status === 401 || res.status === 403;
      throw err;
    }

    const cand = json.candidates?.[0];
    const respParts = cand?.content?.parts || [];
    for (const p of respParts) {
      if (p.thought) continue;
      const inline = p.inlineData || p.inline_data;
      if (inline?.data) {
        const buf = Buffer.from(inline.data, 'base64');
        const mimeType = inline.mimeType || inline.mime_type || 'image/png';
        if (!isPngBuffer(buf)) {
          throw new Error(`API returned non-PNG (${mimeType}, ${buf.length} bytes)`);
        }
        return { buffer: buf, mimeType, usage: json.usageMetadata || null };
      }
    }

    throw new Error(`No image returned (finishReason=${cand?.finishReason || 'unknown'})`);
  }
}

/* ---- 7. Rebuild manifest.js + manifest.json From assets/sprites/ ---- */
function rebuildManifest() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const units = {};
  for (const ent of fs.readdirSync(OUT_DIR, { withFileTypes: true })) {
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
        const { width, height, rgba } = decodePng(fs.readFileSync(absPath));
        const b = getOpaqueBounds(rgba, width, height);
        units[unitId]._meta = { width, height, anchorY: b ? b.maxY : height - 3 };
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

  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(clean, null, 2));
  fs.writeFileSync(
    path.join(OUT_DIR, 'manifest.js'),
    `/* Auto-generated by scripts/generate-sprites-nb3.mjs — do not edit by hand */\n(function (M) {\n  M.spriteManifest = ${JSON.stringify(clean, null, 2)};\n})(window.StratRealm = window.StratRealm || {});\n`
  );
  return clean;
}

/* ---- 8. Main Runner ---- */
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

  // Sort by realm, core infantry FIRST (ahead of drones/eyeballs/siege engines)
  units.sort(([, a], [, b]) => {
    if (a.faction !== b.faction) return a.faction.localeCompare(b.faction);
    return refSortPriority(a) - refSortPriority(b);
  });

  if (LIST_ONLY) {
    console.table(units.map(([id, def]) => {
      const done = [0, 1, 2].filter((p) => fs.existsSync(path.join(OUT_DIR, def.faction, `${id}_${p}.png`))).length;
      return {
        id,
        name: def.name || id,
        faction: def.faction,
        body: def.visual?.body || 'humanoid',
        shape: getShapeArchetype(def),
        poseArch: getPoseArchetype(def),
        size: `${getTargetSize(def)}x${getTargetSize(def)}`,
        posesOnDisk: `${done}/3`
      };
    }));
    console.log(`Total matched: ${units.length} unit(s)`);
    return;
  }

  // Free local re-cleaning from assets/sprites/_raw/
  if (CLEAN_ONLY) {
    let cleaned = 0;
    for (const [unitId, def] of units) {
      const faction = data.FACTIONS[def.faction];
      const targetSize = getTargetSize(def);
      const isFlying = getPoseArchetype(def) === 'flying';
      const palette = buildFactionPalette(faction, def);
      const rawFactionDir = path.join(RAW_DIR, def.faction);
      const p0Final = path.join(OUT_DIR, def.faction, `${unitId}_0.png`);
      const p0RawPath = path.join(rawFactionDir, `${unitId}_0.png`);

      let pose0DrawH = fs.existsSync(p0Final) ? getDrawnHeightFromPng(fs.readFileSync(p0Final)) : null;
      let pose0RawScale = fs.existsSync(p0RawPath) ? getRawFitScale(fs.readFileSync(p0RawPath), targetSize, BG_TOL) : null;

      for (const pose of [0, 1, 2]) {
        const rawPath = path.join(rawFactionDir, `${unitId}_${pose}.png`);
        if (!fs.existsSync(rawPath)) continue;
        const rawBuf = fs.readFileSync(rawPath);
        const result = cleanAndDownsample(rawBuf, targetSize, {
          pose,
          isFlying,
          targetDrawH: pose === 0 ? null : pose0DrawH,
          refRawScale: pose === 0 ? null : pose0RawScale,
          palette,
          paletteMode: PALETTE_MODE,
          addOutline: ADD_OUTLINE,
          bgTol: BG_TOL
        });
        if (pose === 0) {
          pose0DrawH = result.drawH;
          pose0RawScale = getRawFitScale(rawBuf, targetSize, BG_TOL);
        }
        if (!TARGET_POSES.includes(pose)) continue;
        const outDir = path.join(OUT_DIR, def.faction);
        fs.mkdirSync(outDir, { recursive: true });
        fs.writeFileSync(path.join(outDir, `${unitId}_${pose}.png`), result.pngBuffer);
        cleaned++;
        console.log(`🧼 Cleaned ${unitId}_${pose} -> ${targetSize}x${targetSize} (anchorY=${result.anchorY}, drawH=${result.drawH}${result.usedFallbackBg ? ', bg-floodfill' : ''})`);
      }
    }
    rebuildManifest();
    console.log(`\nRe-cleaned ${cleaned} sprite(s) & updated manifest.js.`);
    return;
  }

  // Pre-seed per-realm pose-0 references from existing core sprites on disk (skip oddball bodies)
  const realmRefs = new Map();
  for (const [id, def] of Object.entries(data.ALL_UNITS).sort(([, a], [, b]) => refSortPriority(a) - refSortPriority(b))) {
    if (NON_CORE_REF_BODIES.has(def.visual?.body || '')) continue;
    const p0 = path.join(OUT_DIR, def.faction, `${id}_0.png`);
    if (!fs.existsSync(p0)) continue;
    if (!realmRefs.has(def.faction)) realmRefs.set(def.faction, []);
    if (realmRefs.get(def.faction).length < 2) {
      realmRefs.get(def.faction).push({ buffer: fs.readFileSync(p0), shape: getShapeArchetype(def) });
    }
  }

  const spend = loadSpend();
  const failures = [];
  let sessionSpend = 0;
  let toGenerate = 0;
  let generated = 0;
  let stoppedForBudget = false;

  console.log(`Model: ${MODEL} | Thinking: ${THINKING} | Anchor: ${ANCHOR_MODE} | Units: ${units.length} | Poses: ${TARGET_POSES.join(',')} | Budget cap: $${MAX_SPEND.toFixed(2)} (spent: $${spend.totalUsd.toFixed(2)}) | Mode: ${DRY_RUN ? 'DRY RUN' : 'GENERATE'}`);

  outer:
  for (const [unitId, def] of units) {
    const faction = data.FACTIONS[def.faction];
    const factionDir = path.join(OUT_DIR, def.faction);
    const rawFactionDir = path.join(RAW_DIR, def.faction);
    const targetSize = getTargetSize(def);
    const isFlying = getPoseArchetype(def) === 'flying';
    const shape = getShapeArchetype(def);
    const palette = buildFactionPalette(faction, def);
    const p0Path = path.join(factionDir, `${unitId}_0.png`);
    const p0RawPath = path.join(rawFactionDir, `${unitId}_0.png`);

    if (!realmRefs.has(def.faction)) realmRefs.set(def.faction, []);

    let pose0DrawH = fs.existsSync(p0Path) ? getDrawnHeightFromPng(fs.readFileSync(p0Path)) : null;
    let pose0RawScale = fs.existsSync(p0RawPath) ? getRawFitScale(fs.readFileSync(p0RawPath), targetSize, BG_TOL) : null;

    for (const pose of TARGET_POSES) {
      const outFile = path.join(factionDir, `${unitId}_${pose}.png`);
      const rawFile = path.join(rawFactionDir, `${unitId}_${pose}.png`);

      if (!OVERWRITE && fs.existsSync(outFile)) {
        console.log(`⏭️  Skip ${unitId}_${pose} (exists)`);
        continue;
      }

      const refItems = [];
      let hasRealmRefs = false;
      let sameShapeRealmRef = false;
      let hasArchetypeRef = false;

      if (pose === 0) {
        const existingRealm = realmRefs.get(def.faction);
        for (const entry of existingRealm) {
          refItems.push({ buffer: entry.buffer, grayscale: false });
          hasRealmRefs = true;
          if (entry.shape === shape) sameShapeRealmRef = true;
        }
        // Only attach a grayscale archetype proportion guide when --anchor-mode=archetype and no same-shape realm ref exists yet
        if (!sameShapeRealmRef) {
          const archBuf = getArchetypeTemplateBuffer(shape);
          if (archBuf && !refItems.some((r) => r.buffer.equals(archBuf))) {
            refItems.push({ buffer: archBuf, grayscale: true });
            hasArchetypeRef = true;
          }
        }
      } else {
        if (fs.existsSync(p0Path)) {
          refItems.push({ buffer: fs.readFileSync(p0Path), grayscale: false });
        } else if (DRY_RUN) {
          // Will exist on disk once pose 0 runs
        } else {
          console.warn(`⚠️  Skipping ${unitId}_${pose}: generate pose 0 first!`);
          continue;
        }
      }

      toGenerate++;
      const prompt = buildPrompt(unitId, def, faction, pose, { hasRealmRefs, sameShapeRealmRef, hasArchetypeRef });

      if (DRY_RUN) {
        let refLabel = '1 (pose0)';
        if (pose === 0) {
          if (hasRealmRefs && hasArchetypeRef) refLabel = `${refItems.length} (realm+arch-gray)`;
          else if (hasRealmRefs) refLabel = `${refItems.length} (realm)`;
          else if (hasArchetypeRef) refLabel = `${refItems.length} (arch-gray)`;
          else refLabel = '0 (text-only)';
        }
        console.log(`💲 ${unitId}_${pose} (${def.faction}, ${shape}, ${targetSize}px, refs:${refLabel}): ~$${EST_CALL_COST.toFixed(3)}`);
        continue;
      }

      if (spend.totalUsd + EST_CALL_COST > MAX_SPEND) {
        console.warn(`\n🛑 Stopping cleanly: projected spend ($${(spend.totalUsd + EST_CALL_COST).toFixed(2)}) would exceed --max-spend=$${MAX_SPEND.toFixed(2)}.`);
        stoppedForBudget = true;
        break outer;
      }

      try {
        const apiRes = await callNanoBanana3({ prompt, refItems });
        const callCost = computeCallCost(apiRes.usage);
        spend.totalUsd += callCost;
        spend.calls += 1;
        sessionSpend += callCost;
        saveSpend(spend);

        fs.mkdirSync(rawFactionDir, { recursive: true });
        fs.writeFileSync(rawFile, apiRes.buffer);

        const cleaned = cleanAndDownsample(apiRes.buffer, targetSize, {
          pose,
          isFlying,
          targetDrawH: pose === 0 ? null : pose0DrawH,
          refRawScale: pose === 0 ? null : pose0RawScale,
          palette,
          paletteMode: PALETTE_MODE,
          addOutline: ADD_OUTLINE,
          bgTol: BG_TOL
        });
        if (pose === 0) {
          pose0DrawH = cleaned.drawH;
          pose0RawScale = getRawFitScale(apiRes.buffer, targetSize, BG_TOL);
        }

        fs.mkdirSync(factionDir, { recursive: true });
        fs.writeFileSync(outFile, cleaned.pngBuffer);
        generated++;

        if (pose === 0 && !NON_CORE_REF_BODIES.has(def.visual?.body || '') && realmRefs.get(def.faction).length < 2) {
          realmRefs.get(def.faction).push({ buffer: cleaned.pngBuffer, shape });
        }

        rebuildManifest();
        console.log(`✅ ${unitId}_${pose} (${targetSize}px, refs:${refItems.length}, anchorY=${cleaned.anchorY}${cleaned.usedFallbackBg ? ', bg-floodfill' : ''}) | $${callCost.toFixed(4)} | Total: $${spend.totalUsd.toFixed(2)}/$${MAX_SPEND.toFixed(2)}`);
      } catch (err) {
        console.error(`❌ Failed ${unitId}_${pose}: ${err.message}`);
        failures.push({ unitId, pose, error: err.message });
        fs.mkdirSync(OUT_DIR, { recursive: true });
        fs.writeFileSync(FAIL_FILE, JSON.stringify(failures, null, 2));
        if (err.fatal) {
          console.error('🛑 Fatal auth/billing/config error — stopping immediately.');
          break outer;
        }
      }

      if (REQUEST_DELAY > 0) await sleep(REQUEST_DELAY);
    }
  }

  if (!DRY_RUN) rebuildManifest();
  if (DRY_RUN) {
    console.log(`\nDry run: ${toGenerate} image(s) | Estimated real total: ~$${(toGenerate * EST_CALL_COST).toFixed(2)} (Standard 1K + refs + ${THINKING.toLowerCase()} thinking)`);
  } else {
    console.log(`\nDone! Generated: ${generated} | Session spend: $${sessionSpend.toFixed(2)} | Cumulative: $${spend.totalUsd.toFixed(2)}/$${MAX_SPEND.toFixed(2)}${failures.length ? ` | Failures: ${failures.length} (see assets/sprites/_failures.json)` : ''}${stoppedForBudget ? ' | Stopped at budget cap' : ''}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
