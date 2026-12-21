import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const PORT = Number(process.env.PORT || 4173);
const ROOT_DIR = process.cwd();
const OUT_DIR = path.resolve('assets/sprites');
const FLAGS_FILE = path.join(OUT_DIR, '_flagged.json');
const REGEN_SCRIPT = path.resolve('scripts/regen-flagged.sh');
const EST_COST_PER_SPRITE = 0.047; // Matches EST_CALL_COST in generate-sprites-nb3.mjs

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

function getTargetSize(def) {
  const body = def.visual?.body;
  if (body && BODY_SIZES[body]) return BODY_SIZES[body];
  if (def.scale >= 1.5) return 96;
  if (def.scale >= 1.15) return 64;
  return 48;
}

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

function loadFlags() {
  if (!fs.existsSync(FLAGS_FILE)) return {};
  try {
    return JSON.parse(fs.readFileSync(FLAGS_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function saveFlags(flags) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(FLAGS_FILE, JSON.stringify(flags, null, 2));
}

function buildRosterPayload() {
  const data = loadStratRealmData();
  const flags = loadFlags();
  const stamp = Date.now();

  const factions = Object.entries(data.FACTIONS).map(([id, f]) => ({
    id,
    name: f.name || id,
    colors: f.colors || {}
  }));

  const units = Object.entries(data.ALL_UNITS)
    .map(([id, def]) => {
      const f = data.FACTIONS[def.faction] || {};
      const exists = {};
      const urls = {};
      for (const p of [0, 1, 2]) {
        const abs = path.join(OUT_DIR, def.faction, `${id}_${p}.png`);
        exists[p] = fs.existsSync(abs);
        urls[p] = exists[p] ? `/assets/sprites/${def.faction}/${id}_${p}.png?t=${stamp}` : null;
      }
      return {
        id,
        name: def.name || id,
        faction: def.faction,
        factionName: f.name || def.faction,
        colors: f.colors || {},
        role: def.role || '',
        body: def.visual?.body || 'humanoid',
        size: getTargetSize(def),
        exists,
        urls
      };
    })
    .sort((a, b) => a.faction.localeCompare(b.faction) || a.size - b.size || a.id.localeCompare(b.id));

  return { factions, units, flags, estCostPerSprite: EST_COST_PER_SPRITE };
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

const HTML_PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>StratRealm Sprite Reviewer</title>
<style>
  :root {
    --bg: #11131a;
    --panel: #1a1e29;
    --panel-2: #222838;
    --border: #31394d;
    --text: #e8ecf5;
    --muted: #94a0b8;
    --accent: #52a8ff;
    --danger: #ff5468;
    --warn: #ffb84d;
    --ok: #46d98a;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
    background: var(--bg);
    color: var(--text);
  }
  header {
    position: sticky;
    top: 0;
    z-index: 20;
    background: rgba(17, 19, 26, 0.96);
    backdrop-filter: blur(8px);
    border-bottom: 1px solid var(--border);
    padding: 12px 18px;
    display: flex;
    flex-wrap: wrap;
    gap: 10px 14px;
    align-items: center;
    justify-content: space-between;
  }
  .row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  h1 { margin: 0; font-size: 17px; letter-spacing: 0.3px; }
  .stats { font-size: 13px; color: var(--muted); }
  .stats strong { color: var(--text); }
  select, input[type="search"], button {
    background: var(--panel-2);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 6px 10px;
    font-size: 13px;
  }
  button { cursor: pointer; transition: 0.12s; }
  button:hover { border-color: var(--accent); }
  button.primary { background: #1e4b8a; border-color: var(--accent); font-weight: 600; }
  button.warn { background: #5a3a14; border-color: var(--warn); }
  button.danger { background: #641e2a; border-color: var(--danger); }
  main { padding: 16px 18px 80px; max-width: 1600px; margin: 0 auto; }
  .realm-header {
    margin: 22px 0 10px;
    padding: 8px 12px;
    background: var(--panel);
    border: 1px solid var(--border);
    border-left: 5px solid var(--accent);
    border-radius: 6px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
  }
  .realm-title { font-size: 15px; font-weight: 700; display: flex; align-items: center; gap: 8px; }
  .swatch { width: 12px; height: 12px; border-radius: 3px; border: 1px solid rgba(255,255,255,0.25); display: inline-block; }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(460px, 1fr));
    gap: 12px;
  }
  .card {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .card.has-flag { border-color: var(--danger); box-shadow: 0 0 0 1px rgba(255, 84, 104, 0.35); }
  .card.has-missing { border-color: var(--warn); }
  .card-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }
  .unit-name { font-weight: 700; font-size: 14px; }
  .unit-meta { font-size: 12px; color: var(--muted); }
  .poses {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
  }
  .pose-box {
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 6px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    user-select: none;
    transition: 0.12s;
  }
  .pose-box:hover { border-color: var(--accent); }
  .pose-box.flagged { border-color: var(--danger); background: rgba(255, 84, 104, 0.14); }
  .pose-box.missing { border-style: dashed; border-color: var(--warn); }
  .pose-box.preview { cursor: default; border-color: #2f4b42; }
  .stage {
    width: 100%;
    min-height: 104px;
    border-radius: 5px;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    position: relative;
  }
  .bg-dark .stage { background: #1e2436; }
  .bg-grass .stage { background: #3b5e36; }
  .bg-sand .stage { background: #b59d70; }
  .bg-checker .stage {
    background-image: linear-gradient(45deg, #2b3040 25%, transparent 25%),
      linear-gradient(-45deg, #2b3040 25%, transparent 25%),
      linear-gradient(45deg, transparent 75%, #2b3040 75%),
      linear-gradient(-45deg, transparent 75%, #2b3040 75%);
    background-size: 16px 16px;
    background-position: 0 0, 0 8px, 8px -8px, -8px 0;
    background-color: #1c202b;
  }
  .stage img {
    image-rendering: pixelated;
    image-rendering: crisp-edges;
    display: block;
    max-width: none;
  }
  .missing-tag { font-size: 11px; color: var(--warn); font-weight: 700; letter-spacing: 0.5px; }
  .pose-label {
    font-size: 11px;
    color: var(--muted);
    display: flex;
    justify-content: space-between;
    width: 100%;
    align-items: center;
  }
  .badge {
    font-size: 10px;
    font-weight: 700;
    padding: 1px 5px;
    border-radius: 4px;
    text-transform: uppercase;
  }
  .badge-flag { background: var(--danger); color: #fff; }
  .badge-ok { background: rgba(70, 217, 138, 0.16); color: var(--ok); }
  .badge-miss { background: rgba(255, 184, 77, 0.2); color: var(--warn); }
  .card-bottom { display: flex; gap: 6px; align-items: center; }
  .note-input {
    flex: 1;
    background: var(--bg);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 5px;
    padding: 4px 8px;
    font-size: 12px;
  }
  .modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.72);
    display: none;
    align-items: center;
    justify-content: center;
    z-index: 50;
    padding: 20px;
  }
  .modal-backdrop.open { display: flex; }
  .modal {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 10px;
    width: min(920px, 100%);
    max-height: 85vh;
    display: flex;
    flex-direction: column;
    padding: 16px;
    gap: 12px;
  }
  .modal textarea {
    width: 100%;
    min-height: 280px;
    background: #0d0f15;
    color: #9be7ff;
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 12px;
    font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
    font-size: 12px;
    resize: vertical;
  }
  .toast {
    position: fixed;
    bottom: 18px;
    right: 18px;
    background: #1f2b3d;
    border: 1px solid var(--accent);
    color: var(--text);
    padding: 8px 14px;
    border-radius: 6px;
    font-size: 13px;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.2s;
    z-index: 60;
  }
  .toast.show { opacity: 1; }
</style>
</head>
<body class="bg-dark">
<header>
  <div class="row">
    <h1>StratRealm Sprite Reviewer</h1>
    <div id="stats" class="stats">Loading...</div>
  </div>
  <div class="row">
    <select id="factionFilter"><option value="">All Realms</option></select>
    <select id="statusFilter">
      <option value="all">All Units</option>
      <option value="flagged">Flagged Only</option>
      <option value="missing">Missing Poses Only</option>
      <option value="clean">Unflagged & Complete</option>
    </select>
    <input id="searchInput" type="search" placeholder="Search unit ID or name..." />
    <select id="zoomSelect" title="Sprite zoom">
      <option value="1">1x Native</option>
      <option value="2" selected>2x Pixel</option>
      <option value="3">3x Pixel</option>
    </select>
    <select id="bgSelect" title="Stage background">
      <option value="bg-dark" selected>BG: Dark Map</option>
      <option value="bg-grass">BG: Grass</option>
      <option value="bg-sand">BG: Sand</option>
      <option value="bg-checker">BG: Checker</option>
    </select>
    <select id="animMode" title="Live preview animation">
      <option value="cycle" selected>Anim: Walk+Atk</option>
      <option value="walk">Anim: Walk (0-1)</option>
      <option value="attack">Anim: Atk (0-2)</option>
      <option value="off">Anim: Off</option>
    </select>
    <button id="flagMissingBtn" class="warn">Flag All Missing</button>
    <button id="clearFlagsBtn" class="danger">Clear Flags</button>
    <button id="exportBtn" class="primary">Export Regen Commands</button>
  </div>
</header>

<main id="app"></main>

<div id="exportModal" class="modal-backdrop">
  <div class="modal">
    <div class="row" style="justify-content:space-between;">
      <strong id="exportTitle">Regeneration Commands</strong>
      <div class="row">
        <label style="font-size:12px;color:var(--muted);">
          <input type="checkbox" id="optOutline" checked /> --outline
        </label>
        <label style="font-size:12px;color:var(--muted);">
          <input type="checkbox" id="optSoftPal" checked /> --palette-mode=soft
        </label>
        <button id="copyCmdBtn" class="primary">Copy Bash</button>
        <button id="saveScriptBtn">Save scripts/regen-flagged.sh</button>
        <button id="closeModalBtn">Close</button>
      </div>
    </div>
    <textarea id="exportText" readonly></textarea>
  </div>
</div>

<div id="toast" class="toast"></div>

<script>
  var state = { factions: [], units: [], flags: {}, estCost: 0.047 };
  var animTick = 0;

  function toast(msg) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  function getFlaggedPoses(unitId) {
    var entry = state.flags[unitId];
    return entry && Array.isArray(entry.poses) ? entry.poses.slice().sort() : [];
  }

  function getFlagNote(unitId) {
    var entry = state.flags[unitId];
    return entry && entry.note ? entry.note : '';
  }

  function persistFlags() {
    fetch('/api/flags', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state.flags)
    }).catch(function () { toast('Failed to save _flagged.json'); });
  }

  function setUnitFlags(unitId, poses, note) {
    var unique = Array.from(new Set(poses)).filter(function (p) { return p === 0 || p === 1 || p === 2; }).sort();
    var cleanNote = (note !== undefined ? note : getFlagNote(unitId)).trim();
    if (unique.length === 0 && !cleanNote) {
      delete state.flags[unitId];
    } else {
      state.flags[unitId] = { poses: unique, note: cleanNote };
    }
    persistFlags();
    updateStats();
  }

  function togglePose(unitId, pose) {
    var cur = getFlaggedPoses(unitId);
    var idx = cur.indexOf(pose);
    if (idx >= 0) cur.splice(idx, 1);
    else cur.push(pose);
    setUnitFlags(unitId, cur);
    render();
  }

  function toggleAllUnitPoses(unitId) {
    var cur = getFlaggedPoses(unitId);
    if (cur.length === 3) setUnitFlags(unitId, []);
    else setUnitFlags(unitId, [0, 1, 2]);
    render();
  }

  function countStats() {
    var totalSprites = state.units.length * 3;
    var missingSprites = 0;
    var flaggedSprites = 0;
    var flaggedUnits = 0;
    for (var i = 0; i < state.units.length; i++) {
      var u = state.units[i];
      for (var p = 0; p < 3; p++) {
        if (!u.exists[p]) missingSprites++;
      }
      var fp = getFlaggedPoses(u.id);
      if (fp.length > 0) {
        flaggedUnits++;
        flaggedSprites += fp.length;
      }
    }
    return { totalSprites: totalSprites, missingSprites: missingSprites, flaggedSprites: flaggedSprites, flaggedUnits: flaggedUnits };
  }

  function updateStats() {
    var s = countStats();
    var est = (s.flaggedSprites * state.estCost).toFixed(2);
    document.getElementById('stats').innerHTML =
      'Units: <strong>' + state.units.length + '</strong> | ' +
      'Missing poses: <strong style="color:var(--warn)">' + s.missingSprites + '</strong> | ' +
      'Flagged: <strong style="color:var(--danger)">' + s.flaggedSprites + '</strong> sprites (' + s.flaggedUnits + ' units, ~$' + est + ')';
  }

  function getDisplayPx(unitSize) {
    var z = Number(document.getElementById('zoomSelect').value || 2);
    // Keep colossal 128px sprites readable without blowing out the card width
    var cap = z === 1 ? 128 : (z === 2 ? 140 : 180);
    return Math.min(unitSize * z, cap);
  }

  function render() {
    updateStats();
    var facFilter = document.getElementById('factionFilter').value;
    var statusFilter = document.getElementById('statusFilter').value;
    var q = document.getElementById('searchInput').value.trim().toLowerCase();

    var filtered = state.units.filter(function (u) {
      if (facFilter && u.faction !== facFilter) return false;
      if (q && u.id.toLowerCase().indexOf(q) === -1 && u.name.toLowerCase().indexOf(q) === -1) return false;
      var fp = getFlaggedPoses(u.id);
      var hasMissing = !u.exists[0] || !u.exists[1] || !u.exists[2];
      if (statusFilter === 'flagged') return fp.length > 0;
      if (statusFilter === 'missing') return hasMissing;
      if (statusFilter === 'clean') return fp.length === 0 && !hasMissing;
      return true;
    });

    var app = document.getElementById('app');
    app.innerHTML = '';

    var byFaction = {};
    for (var i = 0; i < filtered.length; i++) {
      var u = filtered[i];
      if (!byFaction[u.faction]) byFaction[u.faction] = [];
      byFaction[u.faction].push(u);
    }

    var factionIds = Object.keys(byFaction).sort();
    if (factionIds.length === 0) {
      app.innerHTML = '<p style="color:var(--muted);padding:24px;">No units match the current filter.</p>';
      return;
    }

    for (var fi = 0; fi < factionIds.length; fi++) {
      var fid = factionIds[fi];
      var list = byFaction[fid];
      var first = list[0];

      var hdr = document.createElement('div');
      hdr.className = 'realm-header';
      if (first.colors && first.colors.primary) hdr.style.borderLeftColor = first.colors.primary;
      hdr.innerHTML =
        '<div class="realm-title">' +
          '<span class="swatch" style="background:' + (first.colors.primary || '#52a8ff') + '"></span>' +
          '<span class="swatch" style="background:' + (first.colors.secondary || '#ccc') + '"></span>' +
          '<span>' + first.factionName + ' (' + fid + ')</span>' +
          '<span style="font-weight:400;color:var(--muted);font-size:12px;">' + list.length + ' unit(s)</span>' +
        '</div>';
      app.appendChild(hdr);

      var grid = document.createElement('div');
      grid.className = 'grid';

      for (var ui = 0; ui < list.length; ui++) {
        grid.appendChild(buildUnitCard(list[ui]));
      }
      app.appendChild(grid);
    }
    stepAnimations();
  }

  function buildUnitCard(u) {
    var flagged = getFlaggedPoses(u.id);
    var hasMissing = !u.exists[0] || !u.exists[1] || !u.exists[2];
    var px = getDisplayPx(u.size);

    var card = document.createElement('div');
    card.className = 'card' + (flagged.length ? ' has-flag' : '') + (!flagged.length && hasMissing ? ' has-missing' : '');

    var top = document.createElement('div');
    top.className = 'card-top';
    top.innerHTML =
      '<div>' +
        '<div class="unit-name">' + u.name + '</div>' +
        '<div class="unit-meta">' + u.id + ' &middot; ' + u.size + 'x' + u.size + ' &middot; ' + u.body + '</div>' +
      '</div>';

    var allBtn = document.createElement('button');
    allBtn.textContent = flagged.length === 3 ? 'Unflag All' : 'Flag All 3';
    if (flagged.length === 3) allBtn.className = 'danger';
    allBtn.onclick = function () { toggleAllUnitPoses(u.id); };
    top.appendChild(allBtn);
    card.appendChild(top);

    var posesWrap = document.createElement('div');
    posesWrap.className = 'poses';
    var labels = ['Pose 0 (Idle)', 'Pose 1 (Move)', 'Pose 2 (Atk)'];

    for (var p = 0; p < 3; p++) {
      (function (poseNum) {
        var isFlagged = flagged.indexOf(poseNum) >= 0;
        var isMissing = !u.exists[poseNum];
        var box = document.createElement('div');
        box.className = 'pose-box' + (isFlagged ? ' flagged' : '') + (isMissing ? ' missing' : '');
        box.title = 'Click to flag/unflag ' + u.id + '_' + poseNum;
        box.onclick = function () { togglePose(u.id, poseNum); };

        var stage = document.createElement('div');
        stage.className = 'stage';
        if (u.urls[poseNum]) {
          var img = document.createElement('img');
          img.src = u.urls[poseNum];
          img.style.width = px + 'px';
          img.style.height = px + 'px';
          img.alt = u.id + '_' + poseNum;
          stage.appendChild(img);
        } else {
          stage.innerHTML = '<span class="missing-tag">MISSING</span>';
        }
        box.appendChild(stage);

        var lbl = document.createElement('div');
        lbl.className = 'pose-label';
        var badgeHtml = isFlagged
          ? '<span class="badge badge-flag">Redo</span>'
          : (isMissing ? '<span class="badge badge-miss">Miss</span>' : '<span class="badge badge-ok">OK</span>');
        lbl.innerHTML = '<span>' + labels[poseNum] + '</span>' + badgeHtml;
        box.appendChild(lbl);

        posesWrap.appendChild(box);
      })(p);
    }

    // 4th slot: Live animated preview cycling the loaded poses
    var prevBox = document.createElement('div');
    prevBox.className = 'pose-box preview';
    var prevStage = document.createElement('div');
    prevStage.className = 'stage';
    var prevImg = document.createElement('img');
    prevImg.className = 'anim-preview';
    prevImg.dataset.u0 = u.urls[0] || '';
    prevImg.dataset.u1 = u.urls[1] || '';
    prevImg.dataset.u2 = u.urls[2] || '';
    prevImg.style.width = px + 'px';
    prevImg.style.height = px + 'px';
    if (u.urls[0]) prevImg.src = u.urls[0];
    else prevImg.style.display = 'none';
    prevStage.appendChild(prevImg);
    prevBox.appendChild(prevStage);

    var prevLbl = document.createElement('div');
    prevLbl.className = 'pose-label';
    prevLbl.innerHTML = '<span>Live Anim</span><span class="anim-frame-tag">P0</span>';
    prevBox.appendChild(prevLbl);
    posesWrap.appendChild(prevBox);

    card.appendChild(posesWrap);

    var bottom = document.createElement('div');
    bottom.className = 'card-bottom';
    var note = document.createElement('input');
    note.className = 'note-input';
    note.placeholder = 'Optional note (e.g. sword clipped, pose 1 too static)...';
    note.value = getFlagNote(u.id);
    note.onchange = function () { setUnitFlags(u.id, getFlaggedPoses(u.id), note.value); };
    bottom.appendChild(note);
    card.appendChild(bottom);

    return card;
  }

  function stepAnimations() {
    var mode = document.getElementById('animMode').value;
    var seq = mode === 'walk' ? [0, 1] : (mode === 'attack' ? [0, 2] : (mode === 'off' ? [0] : [0, 1, 0, 2]));
    var frame = seq[animTick % seq.length];
    var imgs = document.querySelectorAll('img.anim-preview');
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i];
      var src = img.dataset['u' + frame] || img.dataset.u0;
      if (src) {
        img.style.display = 'block';
        if (img.getAttribute('src') !== src) img.src = src;
        var tag = img.closest('.pose-box').querySelector('.anim-frame-tag');
        if (tag) tag.textContent = 'P' + (img.dataset['u' + frame] ? frame : 0);
      }
    }
  }

  function buildRegenBash() {
    var optOutline = document.getElementById('optOutline').checked;
    var optSoft = document.getElementById('optSoftPal').checked;
    var buckets = {}; // poseKey -> unitId[]
    var allAffectedUnits = [];
    var totalSprites = 0;

    for (var i = 0; i < state.units.length; i++) {
      var u = state.units[i];
      var fp = getFlaggedPoses(u.id);
      if (fp.length === 0) continue;
      totalSprites += fp.length;
      allAffectedUnits.push(u.id);
      var key = fp.join(',');
      if (!buckets[key]) buckets[key] = [];
      buckets[key].push(u.id);
    }

    if (totalSprites === 0) {
      return { text: '# No sprites flagged yet! Click poses in the reviewer or press "Flag All Missing".', totalSprites: 0 };
    }

    // Run buckets containing pose 0 first, then pose 1/2 buckets
    var keys = Object.keys(buckets).sort(function (a, b) {
      var a0 = a.indexOf('0') !== -1 ? 0 : 1;
      var b0 = b.indexOf('0') !== -1 ? 0 : 1;
      return a0 - b0 || a.localeCompare(b);
    });

    var est = (totalSprites * state.estCost).toFixed(2);
    var lines = [
      '#!/usr/bin/env bash',
      'set -euo pipefail',
      '# Flagged sprites: ' + totalSprites + ' across ' + allAffectedUnits.length + ' unit(s) (est ~$' + est + ')',
      '# Make sure GEMINI_API_KEY is exported and --max-spend covers your remaining budget!',
      ''
    ];

    for (var k = 0; k < keys.length; k++) {
      var poseKey = keys[k];
      var unitList = buckets[poseKey].join(',');
      lines.push('# Regenerate pose(s) ' + poseKey + ' (' + buckets[poseKey].length + ' unit(s))');
      lines.push('node scripts/generate-sprites-nb3.mjs --unit=' + unitList + ' --poses=' + poseKey + ' --overwrite --max-spend=25.00');
      lines.push('');
    }

    var cleanFlags = '--clean-only --unit=' + allAffectedUnits.join(',') + ' --poses=0,1,2';
    if (optOutline) cleanFlags += ' --outline';
    if (optSoft) cleanFlags += ' --palette-mode=soft';
    lines.push('# Post-process regenerated units & rebuild manifest.js ($0)');
    lines.push('node scripts/generate-sprites-nb3.mjs ' + cleanFlags + ' && node scripts/generate-sprites-nb3.mjs --pack-only');

    return { text: lines.join('\\n'), totalSprites: totalSprites, est: est };
  }

  function openExportModal() {
    var out = buildRegenBash();
    document.getElementById('exportTitle').textContent =
      out.totalSprites ? ('Regeneration Commands (' + out.totalSprites + ' sprites, ~$' + out.est + ')') : 'Regeneration Commands';
    document.getElementById('exportText').value = out.text;
    document.getElementById('exportModal').classList.add('open');
  }

  document.getElementById('factionFilter').onchange = render;
  document.getElementById('statusFilter').onchange = render;
  document.getElementById('searchInput').oninput = render;
  document.getElementById('zoomSelect').onchange = render;
  document.getElementById('bgSelect').onchange = function (e) {
    document.body.className = e.target.value;
  };
  document.getElementById('animMode').onchange = stepAnimations;

  document.getElementById('flagMissingBtn').onclick = function () {
    var added = 0;
    for (var i = 0; i < state.units.length; i++) {
      var u = state.units[i];
      var cur = getFlaggedPoses(u.id);
      var changed = false;
      for (var p = 0; p < 3; p++) {
        if (!u.exists[p] && cur.indexOf(p) === -1) {
          cur.push(p);
          added++;
          changed = true;
        }
      }
      if (changed) setUnitFlags(u.id, cur);
    }
    render();
    toast(added ? ('Flagged ' + added + ' missing pose(s)') : 'All missing poses are already flagged');
  };

  document.getElementById('clearFlagsBtn').onclick = function () {
    if (!confirm('Clear all saved sprite flags?')) return;
    state.flags = {};
    persistFlags();
    render();
    toast('Cleared all flags');
  };

  document.getElementById('exportBtn').onclick = openExportModal;
  document.getElementById('optOutline').onchange = openExportModal;
  document.getElementById('optSoftPal').onchange = openExportModal;
  document.getElementById('closeModalBtn').onclick = function () {
    document.getElementById('exportModal').classList.remove('open');
  };
  document.getElementById('copyCmdBtn').onclick = function () {
    navigator.clipboard.writeText(document.getElementById('exportText').value)
      .then(function () { toast('Copied bash commands!'); });
  };
  document.getElementById('saveScriptBtn').onclick = function () {
    fetch('/api/export-script', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ script: document.getElementById('exportText').value })
    })
      .then(function (r) { return r.json(); })
      .then(function (d) { toast('Saved ' + d.file); })
      .catch(function () { toast('Failed to save script'); });
  };

  setInterval(function () {
    animTick++;
    stepAnimations();
  }, 420);

  fetch('/api/data')
    .then(function (r) { return r.json(); })
    .then(function (data) {
      state.factions = data.factions;
      state.units = data.units;
      state.flags = data.flags || {};
      state.estCost = data.estCostPerSprite || 0.047;

      var sel = document.getElementById('factionFilter');
      for (var i = 0; i < state.factions.length; i++) {
        var opt = document.createElement('option');
        opt.value = state.factions[i].id;
        opt.textContent = state.factions[i].name + ' (' + state.factions[i].id + ')';
        sel.appendChild(opt);
      }
      render();
    });
</script>
</body>
</html>`;

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = decodeURIComponent(urlObj.pathname);

  try {
    if (req.method === 'GET' && pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(HTML_PAGE);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/data') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(buildRosterPayload()));
      return;
    }

    if (req.method === 'POST' && pathname === '/api/flags') {
      const body = await readJsonBody(req);
      saveFlags(body);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === 'POST' && pathname === '/api/export-script') {
      const body = await readJsonBody(req);
      fs.writeFileSync(REGEN_SCRIPT, String(body.script || '') + '\n', 'utf8');
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, file: 'scripts/regen-flagged.sh' }));
      return;
    }

    if (req.method === 'GET' && pathname.startsWith('/assets/sprites/')) {
      const target = path.resolve(ROOT_DIR, pathname.slice(1));
      if (!target.startsWith(OUT_DIR) || !fs.existsSync(target) || !fs.statSync(target).isFile()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'no-store' });
      fs.createReadStream(target).pipe(res);
      return;
    }

    res.writeHead(404);
    res.end('Not found');
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: err.message }));
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Sprite reviewer running at http://localhost:${PORT}`);
  console.log(`Flags auto-save to: ${path.relative(ROOT_DIR, FLAGS_FILE)}`);
  console.log('Press Ctrl+C to stop.');
});
