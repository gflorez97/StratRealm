/* ============================================================
   StratRealm — Dominions-Style WebGL 2 3D Battlefield Renderer
   Three.js r188 ESM module with:
   - Heightmap terrain mesh + slope cliff strata + half-res decals
   - Animated recessed water / lava / plasma / ice surfaces
   - Data-driven low-poly 3D props, bridges, fords & barricades
   - Zero-per-frame-cost baked static prop/wall shadows
   - Per-battle dynamic sprite atlas + unlit anti-shimmer billboards
   - 3D projectiles, beams, meteors, particles & 6-slot spell lights
   - Crisp 2D HUD overlay canvas (HP bars, crowns, banners, weather)
   ============================================================ */
import * as THREE from 'three';

const M = (window.StratRealm = window.StratRealm || {});

function hexToThree(hex, fallback = '#ffffff') {
  try {
    return new THREE.Color(hex || fallback);
  } catch {
    return new THREE.Color(fallback);
  }
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function rgba(hex, a) {
  return M.utils && M.utils.rgba ? M.utils.rgba(hex, a) : `rgba(255,255,255,${a})`;
}

const MAX_SPELL_LIGHTS = 6;

/* ---- Custom Terrain Shader (Albedo + Slope Cliff Strata + Half-Res Decals + Spell Lights) ---- */
const TERRAIN_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPosW;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vPosW = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const TERRAIN_FRAG = /* glsl */ `
  uniform sampler2D uAlbedo;
  uniform sampler2D uDecals;
  uniform vec3 uCliffColor;
  uniform vec3 uCliffAccent;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uSunIntensity;
  uniform vec3 uHemiSky;
  uniform vec3 uHemiGround;
  uniform vec3 uEdgeTint;
  uniform float uElevScale;
  uniform float uWaterY;
  uniform vec4 uSpellPos[6];   // xyz = world pos, w = radius
  uniform vec3 uSpellCol[6];   // rgb intensity

  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPosW;

  void main() {
    vec3 baseCol = texture2D(uAlbedo, vUv).rgb;
    vec3 n = normalize(vNormalW);

    // Slope-based cliff strata rock shading (steep faces show rock/earth layers, gentle hills stay silky smooth!)
    float slope = 1.0 - smoothstep(0.56, 0.82, n.y);
    float strata = 0.5 + 0.5 * sin(vPosW.y * 0.16 + sin(vPosW.x * 0.025) * 2.1 + cos(vPosW.z * 0.028) * 1.8);
    vec3 rockCol = mix(uCliffColor, uCliffAccent, strata * 0.28);
    vec3 col = mix(baseCol, rockCol, slope * 0.82);

    // Subtle elevation readability (warm crest highlight, wet shoreline rim & deeper riverbeds)
    float elevNorm = clamp(vPosW.y / max(uElevScale, 1.0), 0.0, 1.0);
    col *= (0.91 + elevNorm * 0.20);
    float wetBand = smoothstep(uWaterY + 12.0, uWaterY + 1.0, vPosW.y) * smoothstep(uWaterY - 6.0, uWaterY + 0.5, vPosW.y);
    col = mix(col, col * 0.72 + vec3(0.08, 0.11, 0.13), wetBand * 0.55);
    float subDepth = smoothstep(uWaterY + 2.0, uWaterY - 22.0, vPosW.y);
    col = mix(col, col * vec3(0.42, 0.48, 0.55), subDepth * 0.74);

    // Sculpted directional sun + hemisphere fill + subtle cool rim bounce!
    float hemi = n.y * 0.5 + 0.5;
    vec3 amb = mix(uHemiGround, uHemiSky, hemi) * 0.66;
    float ndl = max(dot(n, normalize(uSunDir)), 0.0);
    float rim = pow(clamp(1.0 - max(n.y, 0.0), 0.0, 1.0), 1.6) * max(dot(n, normalize(vec3(0.65, 0.35, 0.55))), 0.0);
    vec3 lit = col * (amb + uSunColor * ndl * uSunIntensity * 0.80) + col * uHemiSky * rim * 0.28;

    // Vivid dynamic pooled spell illumination across hillsides!
    for (int i = 0; i < 6; i++) {
      float rad = uSpellPos[i].w;
      if (rad > 1.0) {
        vec3 toL = uSpellPos[i].xyz - vPosW;
        float d = length(toL);
        if (d < rad) {
          float att = 1.0 - (d / rad);
          att *= att;
          float nds = max(dot(n, normalize(toL + vec3(0.0, 18.0, 0.0))), 0.28);
          lit += col * uSpellCol[i] * att * nds * 2.15;
        }
      }
    }

    // Drape persistent half-res decal layer (corpses, blood, craters, scorch, frost, poison, arrows)
    vec4 dec = texture2D(uDecals, vUv);
    if (dec.a > 0.004) {
      vec3 decLit = dec.rgb * (amb + uSunColor * (ndl * 0.55 + 0.35) * uSunIntensity * 0.65);
      lit = mix(lit, decLit, clamp(dec.a, 0.0, 1.0));
    }

    // Soft dark frame border near edges of tabletop slab
    float edgeX = min(vUv.x, 1.0 - vUv.x);
    float edgeY = min(vUv.y, 1.0 - vUv.y);
    float edge = smoothstep(0.0, 0.022, min(edgeX, edgeY));
    lit = mix(uEdgeTint, lit, 0.55 + edge * 0.45);

    gl_FragColor = vec4(lit, 1.0);
    #include <colorspace_fragment>
  }
`;

/* ---- Animated Water / Lava / Plasma / Ice Shader ---- */
const WATER_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vPosW;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vPosW = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WATER_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uWaterColor;
  uniform vec3 uEmissive;
  uniform float uOpacity;
  uniform int uMode; // 0 = water, 1 = lava, 2 = plasma, 3 = ice
  varying vec2 vUv;
  varying vec3 vPosW;

  void main() {
    vec2 p = vPosW.xz * 0.022;
    float wave = sin(p.x * 1.4 + uTime * 1.6 + sin(p.y * 0.9 - uTime * 0.7)) * 0.5 +
                 cos(p.y * 1.9 - uTime * 1.2 + p.x * 0.6) * 0.5;
    float shimmer = smoothstep(0.25, 0.95, wave * 0.5 + 0.5);
    vec3 col = uWaterColor;
    float alpha = uOpacity;

    if (uMode == 1) {
      // Glowing molten lava currents
      float crust = smoothstep(-0.35, 0.55, sin(p.x * 0.9 + p.y * 0.5 + uTime * 0.5) * cos(p.y * 1.1 - uTime * 0.4));
      col = mix(uWaterColor * 0.45, uEmissive * 1.25, crust * 0.78 + shimmer * 0.25);
      alpha = 0.98;
    } else if (uMode == 2) {
      // Pulsing plasma / astral river
      float scan = 0.5 + 0.5 * sin(vPosW.z * 0.045 - uTime * 3.0);
      col = mix(uWaterColor, uEmissive, shimmer * 0.42 + scan * 0.22);
      alpha = 0.92;
    } else if (uMode == 3) {
      // Specular frozen ice sheet with faint crack highlights
      float crack = smoothstep(0.92, 0.99, abs(sin(p.x * 2.2 + p.y * 1.7) * cos(p.x * 1.3 - p.y * 2.5)));
      col = mix(uWaterColor, vec3(0.92, 0.97, 1.0), crack * 0.65 + shimmer * 0.14);
      alpha = 0.95;
    } else {
      // Clear rippling river water with subtle shoreline foam gleam!
      float foam = smoothstep(0.65, 0.96, wave * 0.5 + 0.5) * 0.32;
      col = mix(uWaterColor * 0.86, uWaterColor * 1.32 + vec3(0.14, 0.20, 0.24), shimmer * 0.55) + vec3(foam * 0.35);
      alpha = uOpacity;
    }

    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

/* ---- Unlit Anti-Shimmer Pixel-Art Billboard Shader ---- */
const BILLBOARD_VERT = /* glsl */ `
  attribute vec4 aUvRect;    // u0, v0, u1, v1 (swap u0/u1 for horizontal mirror!)
  attribute vec4 aPlacement; // xyz = world feet pos, w = airTilt
  attribute vec4 aSizeAnc;   // x = width, y = height, z = anchorBottomFrac (0..1), w = seedId
  attribute vec4 aTint;      // rgb = stain/blood color, a = bloodLevel (0..1)
  attribute vec4 aFx;        // x = hitFlash, y = transformFlash, z = isConstruct, w = alphaMult

  uniform vec3 uCamRight;
  uniform vec3 uCamUp;
  uniform vec3 uCamFwd;
  uniform float uPitchComp;

  varying vec2 vAtlasUv;
  varying vec2 vLocalUv;
  varying vec4 vTint;
  varying vec4 vFx;
  varying vec3 vPosW;
  varying float vSeed;

  void main() {
    // Unit quad vertex position in [-0.5..0.5, 0..1]
    vec2 q = position.xy;
    float w = aSizeAnc.x;
    float h = aSizeAnc.y * uPitchComp;
    float anc = aSizeAnc.z;

    // Slight tilt when hurled mid-air
    float lx = q.x * w;
    float ly = (q.y - anc) * h;
    float tilt = aPlacement.w;
    if (abs(tilt) > 0.001) {
      float ct = cos(tilt), st = sin(tilt);
      float rx = lx * ct - ly * st;
      float ry = lx * st + ly * ct;
      lx = rx; ly = ry;
    }

    vec3 wp = aPlacement.xyz + uCamRight * lx + uCamUp * ly;
    vPosW = wp;

    vec4 mvPos = viewMatrix * vec4(wp, 1.0);
    // Tiny view-space Z bias toward camera so feet/weapons never clip into hillsides behind them!
    mvPos.z += 12.0;
    gl_Position = projectionMatrix * mvPos;

    // Flip V: canvas atlas has top-left origin, flipY=false puts v=0 at top!
    vLocalUv = vec2(uv.x, 1.0 - uv.y);
    vAtlasUv = mix(aUvRect.xy, aUvRect.zw, vLocalUv);
    vTint = aTint;
    vFx = aFx;
    vSeed = aSizeAnc.w;
  }
`;

const BILLBOARD_FRAG = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec2 uAtlasSize;
  uniform vec3 uAmbientTint;
  uniform vec4 uSpellPos[6];
  uniform vec3 uSpellCol[6];

  varying vec2 vAtlasUv;
  varying vec2 vLocalUv;
  varying vec4 vTint;
  varying vec4 vFx;
  varying vec3 vPosW;
  varying float vSeed;

  // fwidth() texel-snapped anti-shimmer pixel-art filter!
  vec4 samplePixelAA(sampler2D tex, vec2 uv, vec2 texSize) {
    vec2 p = uv * texSize;
    vec2 fw = max(fwidth(p), vec2(1e-4));
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 w = clamp((f - 0.5) / fw + 0.5, 0.0, 1.0);
    vec2 snappedUv = (i + w) / texSize;
    return texture2D(tex, snappedUv);
  }

  void main() {
    vec4 s = samplePixelAA(uAtlas, vAtlasUv, uAtlasSize);
    if (s.a < 0.5) discard;

    vec3 col = s.rgb;

    // Subtle organic blood / acid-ichor / construct soot pixel flecks matching 2D look
    float bloodLvl = vTint.a;
    if (bloodLvl > 0.14) {
      vec2 cell = floor(vLocalUv * vec2(14.0, 16.0));
      float h = fract(sin(dot(cell + vec2(vSeed * 0.17, vSeed * 0.31), vec2(127.1, 311.7))) * 43758.5453);
      if (h < bloodLvl * 0.36 && vLocalUv.y > 0.15 && vLocalUv.y < 0.88) {
        vec3 stCol = vFx.z > 0.5 ? vec3(0.09, 0.08, 0.09) : vTint.rgb;
        col = mix(col, stCol, vFx.z > 0.5 ? 0.55 : 0.68);
      }
    }

    // Gentle biome ambient tint (~15%) so palettes stay rich & authentic (toneMapped: false!)
    col *= mix(vec3(1.0), uAmbientTint, 0.18);

    // Pooled dynamic spell glow illuminating nearby sprites without bleaching outlines!
    for (int i = 0; i < 6; i++) {
      float rad = uSpellPos[i].w;
      if (rad > 1.0) {
        float d = length(uSpellPos[i].xyz - vPosW);
        if (d < rad) {
          float att = 1.0 - (d / rad);
          col += uSpellCol[i] * (att * att) * 0.30 * mix(vec3(0.32), col, 0.55);
        }
      }
    }

    // Crisp hit flash (capped so swarmed giants/oozaru keep their fur & armor colors!) & transform flash
    if (vFx.x > 0.01) {
      col = mix(col, vec3(1.0, 0.94, 0.78), clamp(vFx.x * 1.65, 0.0, 0.42));
    }
    if (vFx.y > 0.01) {
      col = mix(col, vec3(1.0, 0.92, 0.62), clamp(vFx.y * 1.85, 0.0, 0.62));
    }

    gl_FragColor = vec4(col, vFx.w);
    #include <colorspace_fragment>
  }
`;

/* ---- BattleRenderer3D ---- */
class BattleRenderer3D {
  constructor(canvas, hudCanvas, options = {}) {
    this.canvas = canvas;
    this.hudCanvas = hudCanvas || document.getElementById('battle-hud-canvas');
    this.hudCtx = this.hudCanvas ? this.hudCanvas.getContext('2d') : null;
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.dpr = 1;
    this.isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || window.innerWidth <= 768;

    const R3 = M.const.RENDER_3D || {};
    this.elevScale = R3.ELEV_SCALE || 132;
    this.waterY = R3.WATER_Y !== undefined ? R3.WATER_Y : -10;
    this.decalW = R3.DECAL_W || 1200;
    this.decalH = R3.DECAL_H || 700;
    this.decalUploadInterval = 1 / (R3.DECAL_UPLOAD_HZ || 10);
    this.perfMode = false;

    // WebGL 2 renderer setup (modern r188 APIs only — no PCFSoftShadowMap, no outputEncoding!)
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = false; // Zero-cost static shadows baked onto albedo canvas!

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0f1119');

    this.camera = new THREE.PerspectiveCamera(R3.FOV || 36, this.viewW / Math.max(1, this.viewH), 40, 9000);
    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    // Scene groups for clean disposal
    this.terrainGroup = new THREE.Group();
    this.propGroup = new THREE.Group();
    this.fxGroup = new THREE.Group();
    this.markerGroup = new THREE.Group();
    this.scene.add(this.terrainGroup, this.propGroup, this.fxGroup, this.markerGroup);

    // Scene lights (sculpted directional sun + hemisphere fill + cool rim light + pooled spell lights)
    this.sunLight = new THREE.DirectionalLight('#fff2d6', 1.65);
    this.sunLight.position.set(-1100, 1020, -680);
    this.rimLight = new THREE.DirectionalLight('#98c4ff', 0.58);
    this.rimLight.position.set(1050, 620, 740);
    this.hemiLight = new THREE.HemisphereLight('#c4dcff', '#4a4236', 0.92);
    this.scene.add(this.sunLight, this.rimLight, this.hemiLight);
    this.bgTex = null;

    this.spellPointLights = [];
    this.uSpellPos = [];
    this.uSpellCol = [];
    for (let i = 0; i < MAX_SPELL_LIGHTS; i++) {
      const pl = new THREE.PointLight('#ffffff', 0, 1, 1.8);
      pl.visible = false;
      this.scene.add(pl);
      this.spellPointLights.push(pl);
      this.uSpellPos.push(new THREE.Vector4(0, 0, 0, 0));
      this.uSpellCol.push(new THREE.Vector3(0, 0, 0));
    }

    // Half-res persistent decal canvas (1200×700 RGBA, throttled ~10 Hz upload!)
    this.decalCanvas = document.createElement('canvas');
    this.decalCanvas.width = this.decalW;
    this.decalCanvas.height = this.decalH;
    this.decalCtx = this.decalCanvas.getContext('2d');
    this.decalTex = new THREE.CanvasTexture(this.decalCanvas);
    this.decalTex.colorSpace = THREE.SRGBColorSpace;
    this.decalTex.minFilter = THREE.LinearFilter;
    this.decalTex.magFilter = THREE.LinearFilter;
    this.decalTex.generateMipmaps = false;
    this.decalTex.needsUpdate = true;
    this._decalDirty = false;
    this._decalTimer = 0;

    // Track active terrain & atlas state
    this._activeTerrainRef = null;
    this.terrainMesh = null;
    this.terrainMat = null;
    this.waterMat = null;
    this.bridgeMeshes = new Map();
    this.barricadeMeshes = new Map();
    this.groundMarkers = new Map();
    this.lightingOverride = null;
    this._elapsed = 0;
    this._lastRenderMs = performance.now();

    // Per-battle dynamic sprite atlas
    this.atlas = null;
    this.atlasTex = null;
    this._atlasUnitSig = '';
    this._offExtLoaded = M.sprites && M.sprites.onExternalLoaded
      ? M.sprites.onExternalLoaded((unitId) => this._handleExternalSpriteLoaded(unitId))
      : null;

    // Reusable scratch objects (zero GC churn)
    this._camRight = new THREE.Vector3();
    this._camUp = new THREE.Vector3();
    this._camFwd = new THREE.Vector3();
    this._tmpV = new THREE.Vector3();
    this._tmpV2 = new THREE.Vector3();
    this._tmpMat = new THREE.Matrix4();
    this._tmpQuat = new THREE.Quaternion();
    this._tmpScale = new THREE.Vector3();
    this._tmpPos = new THREE.Vector3();
    this._tmpUp = new THREE.Vector3(0, 1, 0);
    this._tmpN = new THREE.Vector3();
    this._tmpColor = new THREE.Color();
    this._screenBoxes = []; // For screen-space-first pickUnitAt!

    // Ambient screen-space weather motes (matching 2D renderer — zero cloud shadows!)
    this.weatherMotes = [];
    for (let i = 0; i < 90; i++) {
      this.weatherMotes.push({
        x: Math.random(),
        y: Math.random(),
        s: 1.5 + Math.random() * 2.8,
        v: 0.4 + Math.random() * 0.9,
        p: Math.random() * Math.PI * 2
      });
    }

    // Build reusable instanced unit, contact shadow, ring, projectile & particle layers
    this._initDynamicLayers();

    // Handle WebGL context loss gracefully
    this._onContextLost = (e) => {
      e.preventDefault();
      console.warn('[StratRealm 3D] WebGL context lost');
      if (options.onContextLost) options.onContextLost();
    };
    this._onContextRestored = () => {
      console.info('[StratRealm 3D] WebGL context restored');
      this._activeTerrainRef = null;
      if (this.atlas) this._uploadAtlasTexture();
      this.decalTex.needsUpdate = true;
    };
    this.canvas.addEventListener('webglcontextlost', this._onContextLost, false);
    this.canvas.addEventListener('webglcontextrestored', this._onContextRestored, false);

    this.resize();
  }

  _initDynamicLayers() {
    const maxU = M.const.MAX_UNITS || 4200;

    // 1. Unit billboard InstancedMesh (1 draw call for ALL units!)
    const quad = new THREE.PlaneGeometry(1, 1);
    quad.translate(0, 0.5, 0); // local y ∈ [0..1] (0 = feet, 1 = head)
    this.unitUvRectArr = new Float32Array(maxU * 4);
    this.unitPlaceArr = new Float32Array(maxU * 4);
    this.unitSizeArr = new Float32Array(maxU * 4);
    this.unitTintArr = new Float32Array(maxU * 4);
    this.unitFxArr = new Float32Array(maxU * 4);

    quad.setAttribute('aUvRect', new THREE.InstancedBufferAttribute(this.unitUvRectArr, 4));
    quad.setAttribute('aPlacement', new THREE.InstancedBufferAttribute(this.unitPlaceArr, 4));
    quad.setAttribute('aSizeAnc', new THREE.InstancedBufferAttribute(this.unitSizeArr, 4));
    quad.setAttribute('aTint', new THREE.InstancedBufferAttribute(this.unitTintArr, 4));
    quad.setAttribute('aFx', new THREE.InstancedBufferAttribute(this.unitFxArr, 4));

    this.unitMat = new THREE.ShaderMaterial({
      uniforms: {
        uAtlas: { value: null },
        uAtlasSize: { value: new THREE.Vector2(1024, 1024) },
        uCamRight: { value: new THREE.Vector3(1, 0, 0) },
        uCamUp: { value: new THREE.Vector3(0, 1, 0) },
        uCamFwd: { value: new THREE.Vector3(0, 0, -1) },
        uPitchComp: { value: 1.0 },
        uAmbientTint: { value: new THREE.Color('#fff5e4') },
        uSpellPos: { value: this.uSpellPos },
        uSpellCol: { value: this.uSpellCol }
      },
      vertexShader: BILLBOARD_VERT,
      fragmentShader: BILLBOARD_FRAG,
      toneMapped: false,
      side: THREE.DoubleSide,
      transparent: false,
      depthWrite: true,
      depthTest: true
    });
    this.unitMesh = new THREE.InstancedMesh(quad, this.unitMat, maxU);
    this.unitMesh.frustumCulled = false;
    this.unitMesh.count = 0;
    this.unitMesh.renderOrder = 4;
    this.fxGroup.add(this.unitMesh);

    // 2. Contact shadow InstancedMesh (1 draw call, slope-aligned!)
    const shCanvas = document.createElement('canvas');
    shCanvas.width = 64; shCanvas.height = 64;
    const shCtx = shCanvas.getContext('2d');
    const sg = shCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
    sg.addColorStop(0, 'rgba(0,0,0,0.52)');
    sg.addColorStop(0.55, 'rgba(0,0,0,0.32)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    shCtx.fillStyle = sg;
    shCtx.fillRect(0, 0, 64, 64);
    this.shadowBlobTex = new THREE.CanvasTexture(shCanvas);
    const shGeo = new THREE.PlaneGeometry(1, 1);
    shGeo.rotateX(-Math.PI * 0.5);
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowBlobTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    this.shadowMesh = new THREE.InstancedMesh(shGeo, this.shadowMat, maxU);
    this.shadowMesh.frustumCulled = false;
    this.shadowMesh.count = 0;
    this.shadowMesh.renderOrder = 1;
    this.fxGroup.add(this.shadowMesh);

    // 3. Terrain-hugging ground rings (selected halo, legendary crests, vet halos, casting runes)
    const maxRings = 640;
    const rGeo = new THREE.RingGeometry(0.76, 1.0, 24);
    rGeo.rotateX(-Math.PI * 0.5);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.ringMesh = new THREE.InstancedMesh(rGeo, this.ringMat, maxRings);
    this.ringMesh.frustumCulled = false;
    this.ringMesh.count = 0;
    this.ringMesh.renderOrder = 2;
    this.fxGroup.add(this.ringMesh);

    // 4. Batched 3D projectiles (elongated bolts/arrows/orbs)
    const maxProj = 1200;
    const pGeo = new THREE.BoxGeometry(1, 1, 1);
    this.projMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    this.projMesh = new THREE.InstancedMesh(pGeo, this.projMat, maxProj);
    this.projMesh.frustumCulled = false;
    this.projMesh.count = 0;
    this.projMesh.renderOrder = 5;
    this.fxGroup.add(this.projMesh);

    // 5. Batched 3D meteors
    const maxMet = 48;
    const mGeo = new THREE.DodecahedronGeometry(1, 0);
    this.meteorMat = new THREE.MeshBasicMaterial({ color: '#ff7020', toneMapped: false });
    this.meteorMesh = new THREE.InstancedMesh(mGeo, this.meteorMat, maxMet);
    this.meteorMesh.frustumCulled = false;
    this.meteorMesh.count = 0;
    this.meteorMesh.renderOrder = 6;
    this.fxGroup.add(this.meteorMesh);

    // 6. Dynamic 3D particle cloud with crisp circular/diamond sprite texture (no harsh square bricks!)
    const maxPart = 2400;
    this.partPosArr = new Float32Array(maxPart * 3);
    this.partColArr = new Float32Array(maxPart * 3);
    const ptGeo = new THREE.BufferGeometry();
    ptGeo.setAttribute('position', new THREE.BufferAttribute(this.partPosArr, 3));
    ptGeo.setAttribute('color', new THREE.BufferAttribute(this.partColArr, 3));
    ptGeo.setDrawRange(0, 0);
    const ptCv = document.createElement('canvas');
    ptCv.width = 16; ptCv.height = 16;
    const ptCtx = ptCv.getContext('2d');
    const ptGrad = ptCtx.createRadialGradient(8, 8, 1.5, 8, 8, 7.8);
    ptGrad.addColorStop(0, 'rgba(255,255,255,1)');
    ptGrad.addColorStop(0.55, 'rgba(255,255,255,0.90)');
    ptGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ptCtx.fillStyle = ptGrad;
    ptCtx.fillRect(0, 0, 16, 16);
    this.particleTex = new THREE.CanvasTexture(ptCv);
    this.particleTex.magFilter = THREE.LinearFilter;
    this.particleTex.minFilter = THREE.LinearFilter;
    this.partMat = new THREE.PointsMaterial({
      size: 13.5,
      map: this.particleTex,
      alphaTest: 0.08,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      toneMapped: false
    });
    this.partPoints = new THREE.Points(ptGeo, this.partMat);
    this.partPoints.frustumCulled = false;
    this.partPoints.renderOrder = 6;
    this.fxGroup.add(this.partPoints);

    // 7. Thick additive 3D beams, lightning ribbons, glowing melee slashes, sky-pillars & projectile trails
    const maxBeams = 1024;
    const bGeo = new THREE.BoxGeometry(1, 1, 1);
    this.beamMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    });
    this.beamMesh = new THREE.InstancedMesh(bGeo, this.beamMat, maxBeams);
    this.beamMesh.frustumCulled = false;
    this.beamMesh.count = 0;
    this.beamMesh.renderOrder = 7;
    this.fxGroup.add(this.beamMesh);

    // 7b. Additive line buffer for crisp melee crescent slash arcs
    const maxLineVerts = 1024;
    this.linePosArr = new Float32Array(maxLineVerts * 3);
    this.lineColArr = new Float32Array(maxLineVerts * 3);
    const lGeo = new THREE.BufferGeometry();
    lGeo.setAttribute('position', new THREE.BufferAttribute(this.linePosArr, 3));
    lGeo.setAttribute('color', new THREE.BufferAttribute(this.lineColArr, 3));
    lGeo.setDrawRange(0, 0);
    this.lineMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    });
    this.lineSegs = new THREE.LineSegments(lGeo, this.lineMat);
    this.lineSegs.frustumCulled = false;
    this.lineSegs.renderOrder = 7;
    this.fxGroup.add(this.lineSegs);

    // 8. Terrain-conforming shockwaves & spell zone additive rings (hug hills cleanly!)
    this.zonePool = [];
    this._zoneGeoTemplate = new THREE.RingGeometry(0.01, 1, 28, 3);
    this._zoneGeoTemplate.rotateX(-Math.PI * 0.5);
    this._swGeoTemplate = new THREE.RingGeometry(0.76, 1.0, 28, 2);
    this._swGeoTemplate.rotateX(-Math.PI * 0.5);
  }

  setPerformanceMode(on) {
    this.perfMode = !!on;
    this.decalUploadInterval = this.perfMode ? 0.25 : (1 / ((M.const.RENDER_3D && M.const.RENDER_3D.DECAL_UPLOAD_HZ) || 10));
    this.resize();
  }

  resize() {
    this.isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || window.innerWidth <= 768;
    const maxDpr = this.perfMode ? 1 : (this.isMobile ? 1.5 : 2);
    this.dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.viewW, this.viewH, false);
    this.canvas.style.width = this.viewW + 'px';
    this.canvas.style.height = this.viewH + 'px';

    this.camera.aspect = this.viewW / Math.max(1, this.viewH);
    this.camera.updateProjectionMatrix();

    if (this.hudCanvas) {
      this.hudCanvas.width = Math.floor(this.viewW * this.dpr);
      this.hudCanvas.height = Math.floor(this.viewH * this.dpr);
      this.hudCanvas.style.width = this.viewW + 'px';
      this.hudCanvas.style.height = this.viewH + 'px';
    }
  }

  /* ---- Lighting override hook for future encounter modifiers (night, blood_moon, eclipse, sandstorm) ---- */
  setLightingOverride(preset) {
    this.lightingOverride = preset || null;
    if (this._activeTerrainRef) this._applyBiomeLighting(this._activeTerrainRef.biome);
  }

  /* ---- Generic terrain-conformed ground marker hook (shrines, objectives, commander reticles) ---- */
  addGroundMarker(id, x, y, radius, color = '#ffe282') {
    this.removeGroundMarker(id);
    if (!this._activeTerrainRef) return;
    const h = this._activeTerrainRef.getWorldHeightAt(x, y) + 2.5;
    const grp = new THREE.Group();
    const geo = new THREE.RingGeometry(radius * 0.82, radius, 28);
    geo.rotateX(-Math.PI * 0.5);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.78, depthWrite: false, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(geo, mat);
    ring.position.set(x, h, y);
    grp.add(ring);

    // Tall translucent additive aura beam column so contested shrines pop cleanly at wide zooms!
    if (id.indexOf('shrine_') === 0) {
      const colGeo = new THREE.CylinderGeometry(radius * 0.16, radius * 0.36, 170, 12, 1, true);
      const colMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const beam = new THREE.Mesh(colGeo, colMat);
      beam.position.set(x, h + 85, y);
      beam.userData.isBeam = true;
      grp.add(beam);
    }

    this.markerGroup.add(grp);
    this.groundMarkers.set(id, grp);
    grp.userData.ringMat = mat;
    grp.userData.beamMat = grp.children[1] ? grp.children[1].material : null;
  }

  removeGroundMarker(id) {
    const obj = this.groundMarkers.get(id);
    if (!obj) return;
    this.markerGroup.remove(obj);
    obj.traverse((c) => {
      if (c.geometry) c.geometry.dispose();
      if (c.material) c.material.dispose();
    });
    this.groundMarkers.delete(id);
  }

  clearDecals() {
    this.decalCtx.clearRect(0, 0, this.decalW, this.decalH);
    this.decalTex.needsUpdate = true;
    this._decalDirty = false;
  }

  flushDecals(sim) {
    const q = sim.decalQueue;
    if (!q || q.length === 0) return;
    const ctx = this.decalCtx;
    const sx = this.decalW / M.const.WORLD_W;
    const sy = this.decalH / M.const.WORLD_H;
    ctx.save();
    ctx.scale(sx, sy);
    for (let i = 0; i < q.length; i++) {
      const d = q[i];
      ctx.save();
      ctx.translate(d.x, d.y);
      if (d.type === 'corpse') {
        ctx.rotate(d.angle || 0);
        const br = Math.min(20, d.r * 0.72);
        ctx.fillStyle = rgba(d.bloodCol || '#5c0d12', 0.64);
        ctx.beginPath(); ctx.ellipse(br * 0.15, 0, br * 1.08, br * 0.64, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(br * 1.15, br * 0.45, Math.max(1.5, br * 0.22), 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-br * 0.85, -br * 0.48, Math.max(1.2, br * 0.18), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = rgba(d.color || '#662222', 0.78);
        ctx.beginPath(); ctx.ellipse(0, 0, Math.min(14, d.r * 0.58), Math.min(7, d.r * 0.28), 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(22,16,15,0.52)';
        ctx.fillRect(-Math.min(12, d.r * 0.65), -1.2, Math.min(24, d.r * 1.3), 2.2);
      } else if (d.type === 'bones') {
        ctx.rotate(d.angle || 0);
        ctx.fillStyle = 'rgba(220, 212, 188, 0.64)';
        ctx.fillRect(-d.r * 0.6, -1.8, d.r * 1.2, 3.2);
        ctx.rotate(1.1);
        ctx.fillRect(-d.r * 0.45, -1.4, d.r * 0.9, 2.6);
      } else if (d.type === 'ash') {
        const g = ctx.createRadialGradient(0, 0, 1, 0, 0, d.r * 1.2);
        g.addColorStop(0, 'rgba(35,16,12,0.75)');
        g.addColorStop(0.5, 'rgba(220,85,20,0.24)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, d.r * 1.2, 0, Math.PI * 2); ctx.fill();
      } else if (d.type === 'rubble') {
        ctx.fillStyle = 'rgba(130, 140, 165, 0.62)';
        ctx.fillRect(-d.r * 0.4, -d.r * 0.3, d.r * 0.8, d.r * 0.55);
      } else if (d.type === 'crater') {
        const g = ctx.createRadialGradient(0, 0, d.r * 0.1, 0, 0, d.r);
        g.addColorStop(0, 'rgba(14, 9, 8, 0.92)');
        g.addColorStop(0.45, 'rgba(42, 20, 12, 0.66)');
        g.addColorStop(0.75, 'rgba(255, 118, 28, 0.30)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, d.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(20, 12, 10, 0.55)';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(0, 0, d.r * 0.68, 0, Math.PI * 2); ctx.stroke();
      } else if (d.type === 'scorch' || d.type === 'scorch_gold' || d.type === 'scorch_arcane') {
        const tint = d.type === 'scorch_gold' ? 'rgba(255, 206, 68, 0.34)' :
                     d.type === 'scorch_arcane' ? 'rgba(176, 102, 255, 0.34)' : 'rgba(22, 14, 12, 0.48)';
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, d.r);
        g.addColorStop(0, tint);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, d.r, 0, Math.PI * 2); ctx.fill();
        if (d.type === 'scorch_gold' || d.type === 'scorch_arcane') {
          ctx.strokeStyle = d.type === 'scorch_gold' ? 'rgba(255, 232, 120, 0.42)' : 'rgba(205, 140, 255, 0.42)';
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(0, 0, d.r * 0.62, 0, Math.PI * 2); ctx.stroke();
        }
      } else if (d.type === 'frost') {
        const g = ctx.createRadialGradient(0, 0, 4, 0, 0, d.r);
        g.addColorStop(0, 'rgba(220, 248, 255, 0.50)');
        g.addColorStop(0.6, 'rgba(130, 215, 250, 0.24)');
        g.addColorStop(1, 'rgba(200, 240, 255, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, d.r, 0, Math.PI * 2); ctx.fill();
      } else if (d.type === 'poison') {
        const g = ctx.createRadialGradient(0, 0, 3, 0, 0, d.r);
        g.addColorStop(0, 'rgba(95, 195, 65, 0.38)');
        g.addColorStop(1, 'rgba(60, 140, 40, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, d.r, 0, Math.PI * 2); ctx.fill();
      } else if (d.type === 'clutter') {
        ctx.rotate(d.angle || 0);
        if (d.kind === 'spear') {
          ctx.fillStyle = '#5c4128'; ctx.fillRect(-8, -1, 16, 2);
          ctx.fillStyle = '#c8d0dc'; ctx.fillRect(6, -1.5, 4, 3);
        } else if (d.kind === 'shield') {
          ctx.fillStyle = rgba(d.color || '#6e5638', 0.85); ctx.fillRect(-5, -4, 10, 8);
          ctx.strokeStyle = rgba(d.trim || '#e3b856', 0.80); ctx.lineWidth = 1.2; ctx.strokeRect(-5, -4, 10, 8);
        } else {
          ctx.fillStyle = '#4a3520'; ctx.fillRect(-10, -1, 18, 2);
          ctx.fillStyle = rgba(d.color || '#9e1c24', 0.78); ctx.fillRect(1, -5, 8, 5);
        }
      } else if (d.type === 'arrow') {
        ctx.rotate(d.angle || 0);
        ctx.strokeStyle = 'rgba(72, 54, 34, 0.60)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(5, 0); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
    q.length = 0;
    this._decalDirty = true;
  }

  /* ---- Per-Battle Atlas Sync ---- */
  _handleExternalSpriteLoaded(unitId) {
    if (!this.atlas || !this.atlas.unitIds.has(unitId)) return;
    const patched = this.atlas.patchUnit(unitId);
    if (this.atlas.needsRebuild) {
      this._rebuildAtlas([...this.atlas.unitIds]);
    } else if (patched && this.atlasTex) {
      this.atlasTex.needsUpdate = true;
      this.atlas.dirty = false;
    }
  }

  ensureBattleAtlas(sim) {
    const needed = new Set();
    for (let i = 0; i < sim.units.length; i++) needed.add(sim.units[i].unitId);
    for (let i = 0; i < sim.squads.length; i++) needed.add(sim.squads[i].unitId);
    if (this.atlas) {
      let missing = false;
      for (const id of needed) {
        if (!this.atlas.unitIds.has(id)) { missing = true; break; }
      }
      if (!missing && !this.atlas.needsRebuild) return;
      this._rebuildAtlas([...needed], this.atlas);
    } else {
      this._rebuildAtlas([...needed], null);
    }
  }

  _rebuildAtlas(unitIds, existing) {
    this.atlas = M.sprites.buildBattleAtlas(unitIds, existing);
    this._uploadAtlasTexture();
  }

  _uploadAtlasTexture() {
    if (this.atlasTex) this.atlasTex.dispose();
    const tex = new THREE.CanvasTexture(this.atlas.canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false; // matches canvas top-left coords cleanly!
    tex.minFilter = THREE.LinearFilter; // paired with fwidth() texel-snapped AA shader!
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    this.atlasTex = tex;
    this.unitMat.uniforms.uAtlas.value = tex;
    this.unitMat.uniforms.uAtlasSize.value.set(this.atlas.width, this.atlas.height);
    this.atlas.dirty = false;
  }

  /* ---- Clear & Rebuild 3D Battlefield (Strict GPU Disposal!) ---- */
  _disposeGroup(group) {
    group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m.uniforms && m.uniforms.uAlbedo && m.uniforms.uAlbedo.value) {
            m.uniforms.uAlbedo.value.dispose();
          }
          if (m.map && m.map !== this.decalTex && m.map !== this.shadowBlobTex) m.map.dispose();
          m.dispose();
        }
      }
    });
    while (group.children.length > 0) group.remove(group.children[0]);
  }

  clearBattleScene() {
    this._disposeGroup(this.terrainGroup);
    this._disposeGroup(this.propGroup);
    this.bridgeMeshes.clear();
    this.barricadeMeshes.clear();
    this.terrainMesh = null;
    this.terrainMat = null;
    this.waterMat = null;
    this._activeTerrainRef = null;
  }

  _applyBiomeLighting(biome) {
    const t3 = M.data.getBiomeTheme3D(biome);
    let sunCol = hexToThree(t3.sunColor);
    let sunInt = t3.sunIntensity;
    let hemiSky = hexToThree(t3.hemiSky);
    let hemiGnd = hexToThree(t3.hemiGround);
    let amb = hexToThree(t3.ambientTint);

    if (this.lightingOverride === 'night') {
      sunCol = new THREE.Color('#88b2ff'); sunInt *= 0.45;
      hemiSky = new THREE.Color('#2c3c6b'); hemiGnd = new THREE.Color('#121520');
      amb = new THREE.Color('#9ab4e8');
    } else if (this.lightingOverride === 'blood_moon') {
      sunCol = new THREE.Color('#ff7382'); sunInt *= 0.65;
      hemiSky = new THREE.Color('#6b2838'); hemiGnd = new THREE.Color('#210e15');
      amb = new THREE.Color('#ffa8b8');
    } else if (this.lightingOverride === 'eclipse') {
      sunCol = new THREE.Color('#b698ff'); sunInt *= 0.36;
      hemiSky = new THREE.Color('#291c4a'); hemiGnd = new THREE.Color('#0c0817');
      amb = new THREE.Color('#b89ee6');
    }

    this.sunLight.color.copy(sunCol);
    this.sunLight.intensity = sunInt * 1.06;
    if (this.rimLight) {
      this.rimLight.color.copy(hexToThree(t3.rimColor || '#98c4ff'));
      this.rimLight.intensity = this.lightingOverride === 'eclipse' ? 0.35 : 0.62;
    }
    this.hemiLight.color.copy(hemiSky);
    this.hemiLight.groundColor.copy(hemiGnd);

    // Subtle atmospheric horizon sky gradient framing the 3D tabletop diorama!
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = 4; bgCanvas.height = 128;
    const gctx = bgCanvas.getContext('2d');
    const baseHex = hexToThree(t3.dioramaEdgeColor);
    const topCol = baseHex.clone().multiplyScalar(0.32).getStyle();
    const midCol = baseHex.clone().lerp(hemiSky, 0.22).getStyle();
    const botCol = baseHex.clone().multiplyScalar(0.45).getStyle();
    const grad = gctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, topCol);
    grad.addColorStop(0.38, midCol);
    grad.addColorStop(0.75, botCol);
    grad.addColorStop(1.0, topCol);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 4, 128);
    if (this.bgTex) this.bgTex.dispose();
    this.bgTex = new THREE.CanvasTexture(bgCanvas);
    this.bgTex.colorSpace = THREE.SRGBColorSpace;
    this.bgTex.needsUpdate = true;
    this.scene.background = this.bgTex;

    if (this.terrainMat) {
      this.terrainMat.uniforms.uSunColor.value.copy(sunCol);
      this.terrainMat.uniforms.uSunIntensity.value = sunInt;
      this.terrainMat.uniforms.uHemiSky.value.copy(hemiSky);
      this.terrainMat.uniforms.uHemiGround.value.copy(hemiGnd);
      this.terrainMat.uniforms.uEdgeTint.value.copy(hexToThree(t3.dioramaEdgeColor));
    }
    this.unitMat.uniforms.uAmbientTint.value.copy(amb);
  }

  _buildTerrainScene(terrain) {
    this.clearBattleScene();
    this._activeTerrainRef = terrain;

    const C = M.const;
    const W = C.WORLD_W;
    const H = C.WORLD_H;
    const R3 = C.RENDER_3D || {};
    const segX = R3.MESH_SEG_X || 120;
    const segY = R3.MESH_SEG_Y || 70;
    const biome = terrain.biome;
    const t3 = M.data.getBiomeTheme3D(biome);

    // 1. Copy terrain.albedoCanvas and bake soft directional static prop & barricade shadows (0 ms/frame!)
    const bakedCanvas = document.createElement('canvas');
    bakedCanvas.width = terrain.albedoCanvas.width;
    bakedCanvas.height = terrain.albedoCanvas.height;
    const bCtx = bakedCanvas.getContext('2d');
    bCtx.drawImage(terrain.albedoCanvas, 0, 0);
    const sx = bakedCanvas.width / W;
    const sy = bakedCanvas.height / H;
    bCtx.save();
    bCtx.scale(sx, sy);
    for (const p of terrain.props || []) {
      const r = p.isTree ? p.size * 1.15 : p.size * 0.72;
      bCtx.fillStyle = 'rgba(0,0,0,0.28)';
      bCtx.beginPath();
      bCtx.ellipse(p.x + r * 0.55, p.y + r * 0.42, r * 1.15, r * 0.65, 0.25, 0, Math.PI * 2);
      bCtx.fill();
    }
    for (const b of terrain.barricades || []) {
      bCtx.save();
      bCtx.translate(b.x + 8, b.y + 7);
      bCtx.rotate(b.ang + Math.PI * 0.5);
      bCtx.fillStyle = 'rgba(0,0,0,0.32)';
      bCtx.fillRect(-b.len * 0.5, -9, b.len, 18);
      bCtx.restore();
    }
    bCtx.restore();

    const albedoTex = new THREE.CanvasTexture(bakedCanvas);
    albedoTex.colorSpace = THREE.SRGBColorSpace;
    albedoTex.minFilter = THREE.LinearFilter;
    albedoTex.magFilter = THREE.LinearFilter;
    albedoTex.generateMipmaps = false;
    albedoTex.needsUpdate = true;

    // 2. Displaced heightmap mesh (120×70 = 16,800 triangles!)
    const geo = new THREE.PlaneGeometry(W, H, segX, segY);
    geo.rotateX(-Math.PI * 0.5);
    geo.translate(W * 0.5, 0, H * 0.5);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i);
      const wz = pos.getZ(i);
      pos.setY(i, terrain.getWorldHeightAt(wx, wz));
    }
    geo.computeVertexNormals();

    this.terrainMat = new THREE.ShaderMaterial({
      uniforms: {
        uAlbedo: { value: albedoTex },
        uDecals: { value: this.decalTex },
        uCliffColor: { value: hexToThree(t3.cliffColor) },
        uCliffAccent: { value: hexToThree(t3.cliffAccent) },
        uSunDir: { value: new THREE.Vector3(-0.64, 0.58, -0.44).normalize() },
        uSunColor: { value: hexToThree(t3.sunColor) },
        uSunIntensity: { value: t3.sunIntensity },
        uHemiSky: { value: hexToThree(t3.hemiSky) },
        uHemiGround: { value: hexToThree(t3.hemiGround) },
        uEdgeTint: { value: hexToThree(t3.dioramaEdgeColor) },
        uElevScale: { value: this.elevScale },
        uWaterY: { value: this.waterY },
        uSpellPos: { value: this.uSpellPos },
        uSpellCol: { value: this.uSpellCol }
      },
      vertexShader: TERRAIN_VERT,
      fragmentShader: TERRAIN_FRAG,
      toneMapped: false
    });
    this.terrainMesh = new THREE.Mesh(geo, this.terrainMat);
    this.terrainGroup.add(this.terrainMesh);

    // 3. Tabletop diorama rock slab skirts framing [0..W, 0..H]
    const skirtMat = new THREE.MeshLambertMaterial({ color: hexToThree(t3.dioramaEdgeColor) });
    const baseDepth = -78;
    const buildSkirt = (vertical, coord) => {
      const segs = vertical ? segY : segX;
      const g = new THREE.BufferGeometry();
      const verts = [];
      for (let i = 0; i < segs; i++) {
        const t0 = i / segs, t1 = (i + 1) / segs;
        const a0 = vertical ? t0 * H : t0 * W;
        const a1 = vertical ? t1 * H : t1 * W;
        const x0 = vertical ? coord : a0, z0 = vertical ? a0 : coord;
        const x1 = vertical ? coord : a1, z1 = vertical ? a1 : coord;
        const y0 = terrain.getWorldHeightAt(x0, z0);
        const y1 = terrain.getWorldHeightAt(x1, z1);
        verts.push(x0, y0, z0, x0, baseDepth, z0, x1, y1, z1);
        verts.push(x1, y1, z1, x0, baseDepth, z0, x1, baseDepth, z1);
      }
      g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      g.computeVertexNormals();
      const mat = skirtMat.clone();
      mat.side = THREE.DoubleSide;
      this.terrainGroup.add(new THREE.Mesh(g, mat));
    };
    buildSkirt(false, H); // South camera-facing cliff skirt!
    buildSkirt(false, 0);
    buildSkirt(true, 0);
    buildSkirt(true, W);
    skirtMat.dispose();

    // 4. Recessed animated water / lava / plasma / ice surface (trimmed cleanly inside diorama slab!)
    if ((terrain.riverPts && terrain.riverPts.length > 0) || terrain.oasis) {
      const rMode = biome.riverType === 'lava' ? 1 : biome.riverType === 'plasma' ? 2 : biome.riverType === 'ice' ? 3 : 0;
      const wGeo = new THREE.PlaneGeometry(W - 8, H - 10, 1, 1);
      wGeo.rotateX(-Math.PI * 0.5);
      wGeo.translate(W * 0.5, rMode === 3 ? this.waterY + 7.5 : this.waterY, H * 0.5);
      this.waterMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uWaterColor: { value: hexToThree(t3.waterColor || biome.waterColor) },
          uEmissive: { value: hexToThree(t3.waterEmissive || biome.waterEdge) },
          uOpacity: { value: rMode === 0 ? 0.78 : (t3.waterOpacity || 0.94) },
          uMode: { value: rMode }
        },
        vertexShader: WATER_VERT,
        fragmentShader: WATER_FRAG,
        transparent: rMode === 0 || rMode === 2,
        depthWrite: rMode === 1 || rMode === 3,
        toneMapped: false
      });
      const wMesh = new THREE.Mesh(wGeo, this.waterMat);
      wMesh.renderOrder = 0;
      this.terrainGroup.add(wMesh);
    }

    // 5. Keyed 3D bridges (paved CanvasTexture decks, sloped bank approach ramps & solid stone piers!)
    const mkBridgeTex = (deckType, baseHex, accHex) => {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = baseHex;
      g.fillRect(0, 0, 256, 128);
      if (deckType === 'steel') {
        g.strokeStyle = 'rgba(0,0,0,0.38)'; g.lineWidth = 2;
        for (let y = 0; y < 128; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
        for (let x = 0; x < 256; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); }
        g.fillStyle = accHex;
        g.fillRect(0, 5, 256, 8);
        g.fillRect(0, 115, 256, 8);
      } else {
        for (let row = 0; row < 8; row++) {
          const y = row * 16;
          const off = (row % 2) * 16;
          for (let x = -16; x < 272; x += 32) {
            const shade = ((row * 13 + x * 7) % 10) - 5;
            g.fillStyle = shade > 0 ? 'rgba(255,248,232,0.08)' : 'rgba(0,0,0,0.10)';
            g.fillRect(x + off + 1, y + 1, 30, 14);
            g.strokeStyle = deckType === 'basalt' ? 'rgba(255,115,45,0.20)' : 'rgba(0,0,0,0.26)';
            g.lineWidth = 1.5;
            g.strokeRect(x + off, y, 32, 16);
          }
        }
        g.fillStyle = 'rgba(240, 232, 212, 0.14)';
        g.fillRect(0, 32, 256, 18);
        g.fillRect(0, 78, 256, 18);
        g.fillStyle = 'rgba(0,0,0,0.18)';
        g.fillRect(0, 0, 256, 8);
        g.fillRect(0, 120, 256, 8);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.needsUpdate = true;
      return tex;
    };

    for (const br of terrain.bridges || []) {
      const grp = new THREE.Group();
      const spanW = br.halfW * 2 + 12;
      const spanD = br.halfH * 2;
      const rampLen = 40;
      const deckTex = mkBridgeTex(br.deckType, t3.bridgeColor, t3.bridgeAccent);
      const deckMat = new THREE.MeshLambertMaterial({ map: deckTex });
      const sideMat = new THREE.MeshLambertMaterial({ color: hexToThree(t3.bridgeColor).multiplyScalar(0.84) });
      const accMat = new THREE.MeshLambertMaterial({ color: hexToThree(t3.bridgeAccent) });

      const deck = new THREE.Mesh(new THREE.BoxGeometry(spanW, 10, spanD), [sideMat, sideMat, deckMat, sideMat, sideMat, sideMat]);
      deck.position.set(br.x, br.deckY - 5, br.y);
      grp.add(deck);

      // Persistent blood/scorch decal overlay directly on TOP of the bridge deck!
      const dGeo = new THREE.PlaneGeometry(spanW, spanD);
      dGeo.rotateX(-Math.PI * 0.5);
      const u0 = clamp((br.x - spanW * 0.5) / W, 0, 1);
      const u1 = clamp((br.x + spanW * 0.5) / W, 0, 1);
      const v0 = clamp(1 - (br.y + spanD * 0.5) / H, 0, 1);
      const v1 = clamp(1 - (br.y - spanD * 0.5) / H, 0, 1);
      const dUv = dGeo.attributes.uv;
      for (let k = 0; k < dUv.count; k++) {
        const lu = dUv.getX(k), lv = dUv.getY(k);
        dUv.setXY(k, u0 + (u1 - u0) * lu, v0 + (v1 - v0) * lv);
      }
      const dMat = new THREE.MeshBasicMaterial({
        map: this.decalTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      });
      const deckDecal = new THREE.Mesh(dGeo, dMat);
      deckDecal.position.set(br.x, br.deckY + 0.35, br.y);
      deckDecal.renderOrder = 1;
      grp.add(deckDecal);

      // Exact flush wedge approach ramps (zero sharp fins, zero floating corners!)
      for (const sgn of [-1, 1]) {
        const xIn = br.x + sgn * (spanW * 0.5 - 2);
        const xOut = br.x + sgn * (spanW * 0.5 + rampLen);
        const yInTop = br.deckY - 0.3;
        const yOutTop = Math.min(br.deckY - 3, (sgn < 0 ? br.startY : br.endY) - 4);
        const yInBot = br.deckY - 12;
        const yOutBot = yOutTop - 12;
        const z0 = br.y - spanD * 0.5;
        const z1 = br.y + spanD * 0.5;
        // 6 faces of a clean trapezoidal prism anchored flush at yInTop == br.deckY!
        const xL = Math.min(xIn, xOut), xR = Math.max(xIn, xOut);
        const yLT = sgn < 0 ? yOutTop : yInTop;
        const yRT = sgn < 0 ? yInTop : yOutTop;
        const yLB = sgn < 0 ? yOutBot : yInBot;
        const yRB = sgn < 0 ? yInBot : yOutBot;
        const rampGeo = new THREE.BufferGeometry();
        rampGeo.setAttribute('position', new THREE.Float32BufferAttribute([
          // top sloped road face
          xL, yLT, z0,  xL, yLT, z1,  xR, yRT, z0,
          xR, yRT, z0,  xL, yLT, z1,  xR, yRT, z1,
          // front (+z) face
          xL, yLT, z1,  xL, yLB, z1,  xR, yRT, z1,
          xR, yRT, z1,  xL, yLB, z1,  xR, yRB, z1,
          // back (-z) face
          xR, yRT, z0,  xR, yRB, z0,  xL, yLT, z0,
          xL, yLT, z0,  xR, yRB, z0,  xL, yLB, z0
        ], 3));
        rampGeo.setAttribute('uv', new THREE.Float32BufferAttribute([
          0, 0,  0, 1,  0.4, 0,
          0.4, 0,  0, 1,  0.4, 1,
          0, 0,  0, 1,  1, 0,
          1, 0,  0, 1,  1, 1,
          0, 0,  0, 1,  1, 0,
          1, 0,  0, 1,  1, 1
        ], 2));
        rampGeo.computeVertexNormals();
        rampGeo.addGroup(0, 6, 0);
        rampGeo.addGroup(6, 12, 1);
        const rampMesh = new THREE.Mesh(rampGeo, [deckMat, sideMat]);
        grp.add(rampMesh);
      }

      for (const sgn of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(spanW + 8, 6.5, 6), accMat);
        rail.position.set(br.x, br.deckY + 3.0, br.y + sgn * (spanD * 0.5 - 3));
        grp.add(rail);
      }
      const pierH = Math.max(40, br.deckY + 48);
      for (const frac of [-0.42, 0.42]) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(18, pierH, spanD - 6), sideMat);
        pier.position.set(br.x + frac * spanW, br.deckY - pierH * 0.5 - 4, br.y);
        grp.add(pier);
      }
      this.terrainGroup.add(grp);
      this.bridgeMeshes.set(br.id, grp);
    }

    const shoalMat = new THREE.MeshLambertMaterial({ color: '#b5aa91' });
    const stoneMat = new THREE.MeshLambertMaterial({ color: '#d4ccb8' });
    const stoneGeo = new THREE.CylinderGeometry(12, 14, 7, 7);
    const shoalGeo = new THREE.CylinderGeometry(1, 1.12, 4, 14);
    for (const f of terrain.fords || []) {
      if (!f.shallow) continue;
      const bar = new THREE.Mesh(shoalGeo, shoalMat);
      bar.position.set(f.x, this.waterY - 0.6, f.y);
      bar.scale.set(f.halfW * 1.12, 1, f.halfH * 0.92);
      this.terrainGroup.add(bar);
      for (let st = -3; st <= 3; st++) {
        const m = new THREE.Mesh(stoneGeo, stoneMat);
        const sxP = f.x + st * (f.halfW * 0.25);
        const szP = f.y + Math.sin(st * 1.7) * 14;
        m.position.set(sxP, this.waterY + 1.0, szP);
        m.rotation.y = st * 0.4;
        this.terrainGroup.add(m);
      }
    }

    if (terrain.riverPts && terrain.riverPts.length > 0 && biome.riverType !== 'ice') {
      const capCol = hexToThree(t3.waterColor || biome.waterColor).multiplyScalar(0.72);
      const capMat = new THREE.MeshBasicMaterial({ color: capCol, transparent: biome.riverType === 'water', opacity: biome.riverType === 'water' ? 0.78 : 0.94, side: THREE.DoubleSide });
      const endPts = [terrain.riverPts[0], terrain.riverPts[terrain.riverPts.length - 1]];
      const capZ = [2, H - 2];
      for (let ei = 0; ei < 2; ei++) {
        const ep = endPts[ei];
        const capH = Math.max(8, this.waterY - (-36));
        const cap = new THREE.Mesh(new THREE.PlaneGeometry(ep.w * 0.96, capH), capMat);
        cap.position.set(ep.x, this.waterY - capH * 0.5, capZ[ei]);
        this.terrainGroup.add(cap);
      }
    }

    // 6. Keyed 3D biome-themed barricades / cover walls
    for (const b of terrain.barricades || []) {
      const grp = new THREE.Group();
      const baseH = terrain.getWorldHeightAt(b.x, b.y);
      grp.position.set(b.x, baseH, b.y);
      grp.rotation.y = -(b.ang + Math.PI * 0.5);

      const mainMat = new THREE.MeshLambertMaterial({ color: hexToThree(t3.barricadeColor) });
      const accMat = new THREE.MeshLambertMaterial({ color: hexToThree(t3.barricadeAccent) });
      const bh = b.height || 20;

      const body = new THREE.Mesh(new THREE.BoxGeometry(b.len, bh, 14), mainMat);
      body.position.y = bh * 0.5;
      grp.add(body);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(b.len + 2, 4, 16), accMat);
      cap.position.y = bh + 1.5;
      grp.add(cap);

      if (b.archetype === 'barricade_wood') {
        // Angled timber stakes framing the palisade
        const postGeo = new THREE.BoxGeometry(5, bh + 9, 5);
        for (const ox of [-b.len * 0.42, 0, b.len * 0.42]) {
          const post = new THREE.Mesh(postGeo, accMat);
          post.position.set(ox, (bh + 7) * 0.5, 0);
          grp.add(post);
        }
      } else if (b.archetype === 'barricade_stone' || b.archetype === 'barricade_ice') {
        // Low crenellations
        const merlonGeo = new THREE.BoxGeometry(12, 7, 15);
        for (const ox of [-b.len * 0.34, 0, b.len * 0.34]) {
          const m = new THREE.Mesh(merlonGeo, mainMat);
          m.position.set(ox, bh + 5, 0);
          grp.add(m);
        }
      }
      this.terrainGroup.add(grp);
      this.barricadeMeshes.set(b.id, grp);
    }

    // 7. Data-driven instanced low-poly 3D props (trees, pillars, obelisks, torii, crypts, pylons...)
    this._buildProps3D(terrain, t3);

    // Apply biome lighting last so uniforms match new terrainMat
    this._applyBiomeLighting(biome);
  }

  _buildProps3D(terrain, t3) {
    const props = terrain.props || [];
    this._treeProps = [];
    this._foliageMats = [];
    if (props.length === 0) return;

    const pal0 = hexToThree(t3.propPalette[0]);
    const pal1 = hexToThree(t3.propPalette[1]);
    const pal2 = hexToThree(t3.propPalette[2]);
    const fol0 = hexToThree(t3.foliageColor);
    const fol1 = hexToThree(t3.foliageAlt);

    // Collect transform batches per semantic part geometry (keeps total draw calls tiny!)
    const buckets = new Map();
    const pushPart = (key, geoFn, color, emissive, x, y, z, sx, sy, sz, rotY = 0, rotZ = 0, isFoliage = false) => {
      let b = buckets.get(key);
      if (!b) { b = { geoFn, color, emissive, isFoliage, items: [] }; buckets.set(key, b); }
      b.items.push({ x, y, z, sx, sy, sz, rotY, rotZ });
    };

    const boxGeo = () => new THREE.BoxGeometry(1, 1, 1);
    const cylGeo = () => new THREE.CylinderGeometry(0.45, 0.52, 1, 7);
    const coneGeo = () => new THREE.ConeGeometry(0.55, 1, 7);
    const pyrGeo = () => new THREE.ConeGeometry(0.68, 1, 4);
    const icoGeo = () => new THREE.DodecahedronGeometry(0.55, 0);
    const sphGeo = () => new THREE.OctahedronGeometry(0.5, 0);
    const torusGeo = () => new THREE.TorusGeometry(0.5, 0.11, 6, 16);

    for (const p of props) {
      const baseH = terrain.getWorldHeightAt(p.x, p.y);
      const s = p.size;
      const arch = p.archetype || 'pillar';

      if (arch === 'tree_broadleaf') {
        this._treeProps.push({ x: p.x, y: p.y, r: s * 1.15 });
        pushPart('trunk', cylGeo, '#4f3824', null, p.x, baseH + s * 0.55, p.y, s * 0.34, s * 1.15, s * 0.34, p.rot);
        pushPart('folA', icoGeo, fol0, null, p.x, baseH + s * 1.32, p.y, s * 1.75, s * 1.32, s * 1.75, p.rot, 0, true);
        pushPart('folB', icoGeo, fol1, null, p.x - s * 0.25, baseH + s * 1.68, p.y - s * 0.15, s * 1.25, s * 0.95, s * 1.25, p.rot + 0.8, 0, true);
      } else if (arch === 'tree_cherry') {
        // Iconic layered pink Sakura cherry blossom tree!
        this._treeProps.push({ x: p.x, y: p.y, r: s * 1.2 });
        pushPart('chTrunk', cylGeo, '#4a312c', null, p.x, baseH + s * 0.58, p.y, s * 0.28, s * 1.22, s * 0.28, p.rot);
        pushPart('chFolA', icoGeo, '#e37b98', null, p.x, baseH + s * 1.38, p.y, s * 1.88, s * 1.05, s * 1.78, p.rot, 0, true);
        pushPart('chFolB', icoGeo, '#ffc7d6', null, p.x + s * 0.22, baseH + s * 1.68, p.y - s * 0.14, s * 1.32, s * 0.82, s * 1.24, p.rot + 0.9, 0, true);
      } else if (arch === 'tree_pine') {
        this._treeProps.push({ x: p.x, y: p.y, r: s * 1.05 });
        pushPart('trunk', cylGeo, '#423020', null, p.x, baseH + s * 0.45, p.y, s * 0.28, s * 0.95, s * 0.28, p.rot);
        pushPart('pineA', coneGeo, fol0, null, p.x, baseH + s * 1.18, p.y, s * 1.48, s * 1.25, s * 1.48, p.rot, 0, true);
        pushPart('pineB', coneGeo, fol1, null, p.x, baseH + s * 1.78, p.y, s * 1.05, s * 0.95, s * 1.05, p.rot + 0.5, 0, true);
      } else if (arch === 'crystal_spire') {
        pushPart('spire', coneGeo, pal0, null, p.x, baseH + s * 0.95, p.y, s * 0.95, s * 1.95, s * 0.85, p.rot);
        pushPart('spireHi', coneGeo, pal2, pal2, p.x + s * 0.22, baseH + s * 0.58, p.y + s * 0.12, s * 0.48, s * 1.15, s * 0.48, p.rot + 0.7);
      } else if (arch === 'obelisk') {
        pushPart('obBody', boxGeo, pal0, null, p.x, baseH + s * 0.92, p.y, s * 0.62, s * 1.84, s * 0.62, p.rot * 0.2);
        pushPart('obTip', pyrGeo, pal1, pal2, p.x, baseH + s * 2.04, p.y, s * 0.62, s * 0.52, s * 0.62, Math.PI * 0.25 + p.rot * 0.2);
      } else if (arch === 'torii') {
        // Iconic crimson Japanese Torii gate arch!
        pushPart('torL', cylGeo, pal0, null, p.x - s * 0.58, baseH + s * 0.78, p.y, s * 0.22, s * 1.56, s * 0.22, 0);
        pushPart('torR', cylGeo, pal0, null, p.x + s * 0.58, baseH + s * 0.78, p.y, s * 0.22, s * 1.56, s * 0.22, 0);
        pushPart('torSub', boxGeo, pal0, null, p.x, baseH + s * 1.24, p.y, s * 1.38, s * 0.16, s * 0.18, 0);
        pushPart('torBeam', boxGeo, pal0, null, p.x, baseH + s * 1.55, p.y, s * 1.72, s * 0.22, s * 0.26, 0);
        pushPart('torCap', boxGeo, '#1b1619', null, p.x, baseH + s * 1.72, p.y, s * 1.96, s * 0.16, s * 0.34, 0);
      } else if (arch === 'pavilion') {
        // Arthurian Grail tournament tent pavilion + gold finial!
        pushPart('pavBase', cylGeo, '#f0e8d4', null, p.x, baseH + s * 0.56, p.y, s * 1.26, s * 1.12, s * 1.26, p.rot * 0.2);
        pushPart('pavRoof', coneGeo, pal0, null, p.x, baseH + s * 1.48, p.y, s * 1.56, s * 0.92, s * 1.56, p.rot * 0.2);
        pushPart('pavFin', sphGeo, pal1, pal2, p.x, baseH + s * 2.02, p.y, s * 0.28, s * 0.34, s * 0.28, 0);
      } else if (arch === 'ruin_tower') {
        // Ruined cyberpunk skyscraper stump + glowing cyan/magenta neon strip!
        pushPart('towBody', boxGeo, pal0, null, p.x, baseH + s * 1.12, p.y, s * 1.08, s * 2.24, s * 0.98, p.rot * 0.12);
        pushPart('towNeon', boxGeo, (p.rot > 3.1 ? pal2 : pal1), (p.rot > 3.1 ? pal2 : pal1), p.x, baseH + s * 1.62, p.y + s * 0.51, s * 0.88, s * 0.16, s * 0.08, p.rot * 0.12);
        pushPart('towCrown', boxGeo, '#1a1f2c', null, p.x - s * 0.18, baseH + s * 2.34, p.y, s * 0.62, s * 0.34, s * 0.68, p.rot * 0.12);
      } else if (arch === 'crypt') {
        // Gothic vampire mausoleum + tall dark spire + crimson lancet window!
        pushPart('cryBody', boxGeo, pal0, null, p.x, baseH + s * 0.64, p.y, s * 1.18, s * 1.28, s * 1.04, p.rot * 0.15);
        pushPart('crySpire', pyrGeo, pal0, null, p.x, baseH + s * 1.88, p.y, s * 0.92, s * 1.38, s * 0.92, Math.PI * 0.25 + p.rot * 0.15);
        pushPart('cryWin', boxGeo, pal2, pal2, p.x, baseH + s * 0.72, p.y + s * 0.54, s * 0.22, s * 0.56, s * 0.08, p.rot * 0.15);
      } else if (arch === 'temple') {
        // Stepped Saurian jade & gold ziggurat pyramid!
        pushPart('tmp1', boxGeo, pal0, null, p.x, baseH + s * 0.28, p.y, s * 1.72, s * 0.56, s * 1.72, p.rot * 0.1);
        pushPart('tmp2', boxGeo, pal0, null, p.x, baseH + s * 0.74, p.y, s * 1.24, s * 0.44, s * 1.24, p.rot * 0.1);
        pushPart('tmp3', boxGeo, pal1, null, p.x, baseH + s * 1.14, p.y, s * 0.76, s * 0.38, s * 0.76, p.rot * 0.1);
        pushPart('tmpGem', sphGeo, pal2, pal2, p.x, baseH + s * 1.54, p.y, s * 0.32, s * 0.32, s * 0.32, 0);
      } else if (arch === 'forge') {
        // Industrial brass foundry block + smokestack + furnace slit!
        pushPart('frgBase', boxGeo, pal0, null, p.x, baseH + s * 0.58, p.y, s * 1.32, s * 1.16, s * 1.06, p.rot * 0.12);
        pushPart('frgPipe', cylGeo, pal1, null, p.x + s * 0.36, baseH + s * 1.48, p.y - s * 0.15, s * 0.38, s * 1.42, s * 0.38, 0);
        pushPart('frgGlow', boxGeo, '#ff8e2b', '#ff8e2b', p.x - s * 0.18, baseH + s * 0.46, p.y + s * 0.55, s * 0.56, s * 0.28, s * 0.08, p.rot * 0.12);
      } else if (arch === 'bastion') {
        // Sloped stone Tercio rampart block + crimson banner pole!
        pushPart('bstWall', boxGeo, pal0, null, p.x, baseH + s * 0.54, p.y, s * 1.48, s * 1.08, s * 0.96, p.rot * 0.18);
        pushPart('bstMer', boxGeo, pal2, null, p.x, baseH + s * 1.18, p.y, s * 1.56, s * 0.24, s * 1.04, p.rot * 0.18);
        pushPart('bstFlag', boxGeo, pal1, null, p.x + s * 0.44, baseH + s * 1.72, p.y, s * 0.46, s * 0.34, s * 0.08, 0);
      } else if (arch === 'monolith') {
        // Tilted eldritch void obsidian monolith + pulsing violet rift!
        pushPart('monSlab', boxGeo, pal0, null, p.x, baseH + s * 1.24, p.y, s * 0.68, s * 2.28, s * 0.46, p.rot, 0.16);
        pushPart('monRift', boxGeo, pal2, pal2, p.x, baseH + s * 1.18, p.y + s * 0.25, s * 0.16, s * 1.38, s * 0.08, p.rot, 0.16);
      } else if (arch === 'machine') {
        // Chronal Temporal ring coil + floating cyan/magenta core!
        pushPart('macPed', boxGeo, pal0, null, p.x, baseH + s * 0.34, p.y, s * 1.18, s * 0.68, s * 1.18, p.rot * 0.2);
        pushPart('macRing', torusGeo, pal1, null, p.x, baseH + s * 1.36, p.y, s * 1.28, s * 1.28, s * 1.28, p.rot * 0.5);
        pushPart('macCore', sphGeo, pal2, pal2, p.x, baseH + s * 1.36, p.y, s * 0.52, s * 0.52, s * 0.52, p.rot);
      } else if (arch === 'ruin_arch' || arch === 'pillar') {
        pushPart('pilBody', cylGeo, pal0, null, p.x, baseH + s * 0.78, p.y, s * 0.78, s * 1.56, s * 0.78, p.rot);
        pushPart('pilCap', boxGeo, pal1, null, p.x, baseH + s * 1.58, p.y, s * 0.92, s * 0.22, s * 0.92, p.rot * 0.2);
        pushPart('pilGem', sphGeo, pal2, pal2, p.x, baseH + s * 1.82, p.y, s * 0.30, s * 0.30, s * 0.30, 0);
      } else {
        pushPart('monBase', boxGeo, pal0, null, p.x, baseH + s * 0.78, p.y, s * 0.92, s * 1.56, s * 0.88, p.rot * 0.15);
        pushPart('monBand', boxGeo, pal1, null, p.x, baseH + s * 0.95, p.y, s * 1.02, s * 0.24, s * 0.98, p.rot * 0.15);
        pushPart('monGlow', sphGeo, pal2, pal2, p.x, baseH + s * 1.72, p.y, s * 0.36, s * 0.36, s * 0.36, p.rot);
      }
    }

    for (const [, b] of buckets) {
      if (b.items.length === 0) continue;
      const geo = b.geoFn();
      const mat = b.emissive
        ? new THREE.MeshBasicMaterial({ color: b.color, toneMapped: false })
        : new THREE.MeshLambertMaterial({ color: b.color, transparent: b.isFoliage, opacity: 1.0 });
      if (b.isFoliage) this._foliageMats.push(mat);
      const im = new THREE.InstancedMesh(geo, mat, b.items.length);
      const qZ = new THREE.Quaternion();
      const zAxis = new THREE.Vector3(0, 0, 1);
      for (let i = 0; i < b.items.length; i++) {
        const it = b.items[i];
        this._tmpPos.set(it.x, it.y, it.z);
        this._tmpQuat.setFromAxisAngle(this._tmpUp, it.rotY);
        if (it.rotZ) { qZ.setFromAxisAngle(zAxis, it.rotZ); this._tmpQuat.multiply(qZ); }
        this._tmpScale.set(it.sx, it.sy, it.sz);
        this._tmpMat.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
        im.setMatrixAt(i, this._tmpMat);
      }
      im.instanceMatrix.needsUpdate = true;
      this.propGroup.add(im);
    }
  }

  /* ---- Fixed-Pitch Camera Update (pan / zoom / shake / follow / cinematic!) ---- */
  _syncCamera(cam) {
    const pitchRad = ((cam.pitchDeg || 46) * Math.PI) / 180;
    const fovRad = ((cam.fov || 36) * Math.PI) / 180;
    // Match 2D `cam.zoom` scale seamlessly; pull slightly back on square/portrait screens so outer flanks never clip!
    const aspect = this.viewW / Math.max(1, this.viewH);
    const edgePad = aspect < 1.35 ? 1.07 : 1.0;
    const visibleWorldH = (this.viewH / Math.max(0.12, cam.zoom)) * edgePad;
    const dist = (visibleWorldH * 0.5) / Math.tan(fovRad * 0.5) * Math.sin(pitchRad);
    const clampedDist = clamp(dist, 240, 4400);

    const tx = cam.x + cam.shakeX * 0.65;
    const tz = cam.y + cam.shakeY * 0.65;
    const ty = this._activeTerrainRef ? Math.max(-10, this._walkH(this._activeTerrainRef, tx, tz) * 0.35) : 0;

    this.camera.fov = cam.fov || 36;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(
      tx,
      ty + Math.sin(pitchRad) * clampedDist,
      tz + Math.cos(pitchRad) * clampedDist
    );
    this.camera.lookAt(tx, ty, tz);
    this.camera.updateMatrixWorld();

    // Basis vectors for horizontal + vertical billboard quads facing the camera cleanly
    this._camRight.setFromMatrixColumn(this.camera.matrixWorld, 0).normalize();
    this._camUp.setFromMatrixColumn(this.camera.matrixWorld, 1).normalize();
    this.camera.getWorldDirection(this._camFwd);

    this.unitMat.uniforms.uCamRight.value.copy(this._camRight);
    this.unitMat.uniforms.uCamUp.value.copy(this._camUp);
    this.unitMat.uniforms.uCamFwd.value.copy(this._camFwd);
    // Match 1:1 natural pixel proportions cleanly at 46° pitch
    this.unitMat.uniforms.uPitchComp.value = 1.02;
  }

  /* ---- Exact Terrain Raycasting (used by cam.screenToWorld!) ---- */
  screenToWorld(sx, sy, viewW, viewH) {
    const ndcX = (sx / Math.max(1, viewW || this.viewW)) * 2 - 1;
    const ndcY = -((sy / Math.max(1, viewH || this.viewH)) * 2 - 1);
    this.raycaster.setFromCamera({ x: ndcX, y: ndcY }, this.camera);
    if (this.terrainMesh) {
      const hits = this.raycaster.intersectObject(this.terrainMesh, false);
      if (hits.length > 0) {
        return { x: hits[0].point.x, y: hits[0].point.z };
      }
    }
    const p = this._tmpV;
    if (this.raycaster.ray.intersectPlane(this.groundPlane, p)) {
      return { x: p.x, y: p.z };
    }
    return { x: M.const.WORLD_W * 0.5, y: M.const.WORLD_H * 0.5 };
  }

  /* ---- Screen-Space-First Unit Picking (zero slope-offset misses!) ---- */
  pickUnitAt(sx, sy, sim) {
    if (!sim || this._screenBoxes.length === 0) return null;
    let best = null;
    let bestScore = Infinity;
    for (let i = 0; i < this._screenBoxes.length; i++) {
      const b = this._screenBoxes[i];
      const pad = this.isMobile ? 10 : 5;
      if (sx >= b.x0 - pad && sx <= b.x1 + pad && sy >= b.y0 - pad && sy <= b.y1 + pad) {
        const dCenter = Math.hypot(sx - b.cx, sy - b.cy);
        const score = dCenter + b.depth * 0.02;
        if (score < bestScore) { bestScore = score; best = b.unit; }
      }
    }
    return best;
  }

  /* ---- Main Frame Render ---- */
  render(sim, cam, state) {
    const nowMs = performance.now();
    const realDt = Math.min(0.05, Math.max(0.001, (nowMs - this._lastRenderMs) * 0.001));
    this._lastRenderMs = nowMs;
    this._elapsed += realDt;

    // Rebuild 3D terrain if biome/seed changed
    if (sim.terrain && sim.terrain !== this._activeTerrainRef) {
      this._buildTerrainScene(sim.terrain);
    }

    // Ensure per-battle dynamic sprite atlas covers all active units + alt forms
    this.ensureBattleAtlas(sim);
    if (this.atlas && this.atlas.dirty && this.atlasTex) {
      this.atlasTex.needsUpdate = true;
      this.atlas.dirty = false;
    }

    // Flush persistent decals and throttle GPU texture uploads to ~10 Hz
    this.flushDecals(sim);
    if (this._decalDirty) {
      this._decalTimer += realDt;
      if (this._decalTimer >= this.decalUploadInterval) {
        this.decalTex.needsUpdate = true;
        this._decalDirty = false;
        this._decalTimer = 0;
      }
    }

    // Update lighting override if battle config changed
    if (sim.lightingOverride !== undefined && sim.lightingOverride !== this.lightingOverride) {
      this.lightingOverride = sim.lightingOverride || null;
      if (this._activeTerrainRef) this._applyBiomeLighting(this._activeTerrainRef.biome);
    }

    // Sync destructible barricades & bridges + passive shrine markers!
    this._syncInteractiveStructures(sim);
    this._syncShrineMarkers(sim);

    // Animate water/lava/plasma/ice shader + weather-paired dynamic lighting pulses!
    if (this.waterMat) this.waterMat.uniforms.uTime.value = this._elapsed;
    if (this.terrainMat && this._activeTerrainRef && !this.perfMode) {
      const wType = this._activeTerrainRef.biome && this._activeTerrainRef.biome.weather;
      const t3 = M.data.getBiomeTheme3D(this._activeTerrainRef.biome);
      let baseI = t3.sunIntensity;
      if (this.lightingOverride === 'night') baseI *= 0.45;
      else if (this.lightingOverride === 'blood_moon') baseI *= 0.65 + Math.sin(this._elapsed * 0.9) * 0.08;
      else if (this.lightingOverride === 'eclipse') baseI *= 0.36 + Math.sin(this._elapsed * 1.1) * 0.06;
      if (wType === 'sparks' || wType === 'neon_rain') {
        const bolt = Math.sin(this._elapsed * 3.7) * Math.sin(this._elapsed * 11.3);
        if (bolt > 0.94) baseI += 0.58;
      }
      this.terrainMat.uniforms.uSunIntensity.value = baseI;
    }

    // Sync camera matrices
    this._syncCamera(cam);

    // Update 6-slot spell light pool (feeds BOTH terrain shader AND unit billboards!)
    this._updateSpellLights(sim);

    // Update units, contact shadows & ground rings
    const terrain = sim.terrain;
    this._updateUnitsAndRings(sim, terrain, state);

    // Update 3D projectiles, meteors, beams, chains, slashes, shockwaves, zones & particles
    this._updateCombatVFX(sim, terrain);

    // Render WebGL 3D scene!
    this.renderer.render(this.scene, this.camera);

    // Render razor-sharp 2D HUD overlay canvas!
    this._renderHudOverlay(sim, cam, state);
  }

  _syncInteractiveStructures(sim) {
    for (const st of sim.barricadeStates || []) {
      const grp = this.barricadeMeshes.get(st.id);
      if (!grp) continue;
      if (grp.userData.state !== st.state) {
        grp.userData.state = st.state;
        if (st.state === 1) {
          grp.scale.set(1, 0.72, 1);
          grp.rotation.z = 0.08;
          grp.traverse((o) => { if (o.isMesh && o.material && o.material.color) o.material.color.multiplyScalar(0.76); });
        } else if (st.state >= 2) {
          grp.scale.set(1, 0.16, 1.25);
          grp.rotation.z = 0.02;
          grp.traverse((o) => { if (o.isMesh && o.material && o.material.color) o.material.color.multiplyScalar(0.55); });
        }
      }
      // Subtle flickering smoke plume on breached/cracked barricades
      if (st.state >= 1 && sim.phase === 'running' && Math.random() < (st.state >= 2 ? 0.10 : 0.04)) {
        if (sim._spawnParticle) sim._spawnParticle(st.x + (Math.random() - 0.5) * 24, st.y + (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 10, -26 - Math.random() * 14, Math.random() < 0.25 ? '#ff8e3c' : '#302b29', 4.5, 0.9, true);
      }
    }
    for (const st of sim.bridgeStates || []) {
      const grp = this.bridgeMeshes.get(st.id);
      if (!grp) continue;
      if (grp.userData.state !== st.state) {
        grp.userData.state = st.state;
        if (st.state === 1) {
          grp.traverse((o) => { if (o.isMesh && o.material && o.material.color && !o.material.map) o.material.color.multiplyScalar(0.72); });
        } else if (st.state >= 2) {
          grp.visible = false;
        }
      }
      if (st.state >= 1 && sim.phase === 'running' && Math.random() < 0.06) {
        if (sim._spawnParticle) sim._spawnParticle(st.x + (Math.random() - 0.5) * 40, st.y + (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 12, -28 - Math.random() * 12, st.state >= 2 ? '#ff6a22' : '#423c3a', 5.2, 1.0, true);
      }
    }
  }

  _syncShrineMarkers(sim) {
    const shrines = sim.shrines || [];
    const seen = new Set();
    for (const s of shrines) {
      seen.add(s.id);
      const col = s.owner === 0 ? '#ffd05c' : s.owner === 1 ? '#ff5e47' : s.color;
      let grp = this.groundMarkers.get(s.id);
      if (!grp) {
        this.addGroundMarker(s.id, s.x, s.y, s.radius, col);
        grp = this.groundMarkers.get(s.id);
      }
      if (grp && grp.userData.ringMat) {
        grp.userData.ringMat.color.set(col);
        grp.userData.ringMat.opacity = 0.42 + Math.sin(this._elapsed * 3.0) * 0.14 + (s.pulse || 0) * 0.4;
        if (grp.userData.beamMat) {
          grp.userData.beamMat.color.set(col);
          grp.userData.beamMat.opacity = 0.11 + Math.sin(this._elapsed * 2.5) * 0.05 + (s.pulse || 0) * 0.25;
        }
      }
    }
    for (const id of [...this.groundMarkers.keys()]) {
      if (id.indexOf('shrine_') === 0 && !seen.has(id)) this.removeGroundMarker(id);
    }
  }

  _updateSpellLights(sim) {
    // Rank brightest active lights from beams, meteors, zones & magic projectiles
    const candidates = [];
    const t = sim.terrain;
    for (let i = 0; i < sim.meteors.length; i++) {
      const m = sim.meteors[i];
      const p = clamp(m.t || 0, 0, 1);
      const cx = m.startX + (m.x - m.startX) * p;
      const cz = m.startY + (m.y - m.startY) * p;
      const gy = this._walkH(t, cx, cz);
      const alt = (1 - p) * 320 + 24;
      candidates.push({ x: cx, y: gy + alt, z: cz, r: 300, col: (m.spell && m.spell.color) || '#ff8a2b', power: 3.0 });
    }
    for (let i = 0; i < sim.beams.length; i++) {
      const b = sim.beams[i];
      const mx = (b.sx + b.ex) * 0.5, mz = (b.sy + b.ey) * 0.5;
      const gy = this._walkH(t, mx, mz);
      candidates.push({ x: mx, y: gy + 36, z: mz, r: 310, col: b.color || '#ffe47a', power: 2.6 });
    }
    for (let i = 0; i < sim.zones.length; i++) {
      const z = sim.zones[i];
      const gy = this._walkH(t, z.x, z.y);
      candidates.push({ x: z.x, y: gy + 28, z: z.y, r: Math.max(180, (z.radius || 70) * 2.2), col: (z.spell && z.spell.color) || '#b07cff', power: 1.8 });
    }
    for (let i = 0; i < sim.shockwaves.length; i++) {
      const s = sim.shockwaves[i];
      const gy = this._walkH(t, s.x, s.y);
      candidates.push({ x: s.x, y: gy + 24, z: s.y, r: Math.max(160, s.maxR * 2.4), col: s.color || '#ffd966', power: 2.2 * (s.life / Math.max(0.01, s.maxLife)) });
    }
    candidates.sort((a, b) => b.power - a.power);

    for (let i = 0; i < MAX_SPELL_LIGHTS; i++) {
      if (i < candidates.length) {
        const c = candidates[i];
        this._tmpColor.set(c.col);
        this.uSpellPos[i].set(c.x, c.y, c.z, c.r);
        this.uSpellCol[i].set(this._tmpColor.r, this._tmpColor.g, this._tmpColor.b);
        const pl = this.spellPointLights[i];
        pl.position.set(c.x, c.y, c.z);
        pl.color.copy(this._tmpColor);
        pl.distance = c.r;
        pl.intensity = c.power * 3.5;
        pl.visible = true;
      } else {
        this.uSpellPos[i].set(0, 0, 0, 0);
        this.uSpellCol[i].set(0, 0, 0);
        this.spellPointLights[i].visible = false;
      }
    }
  }

  _walkH(terrain, x, y) {
    if (!terrain) return 0;
    return terrain.getWalkHeightAt ? terrain.getWalkHeightAt(x, y) : terrain.getWorldHeightAt(x, y);
  }

  _getUnitScale3D(u) {
    const R3 = M.const.RENDER_3D || {};
    const isLarge = Boolean((u.def.traits && u.def.traits.indexOf('large') !== -1) || (u.extraTraits && u.extraTraits.indexOf('large') !== -1));
    if (u.def.role === 'unique') return 0.76;
    if (isLarge) {
      if ((u.def.radius || 20) >= 28) return R3.APEX_SCALE || 1.14;
      if (u.flying) return 0.86;
      return R3.LARGE_SCALE || 0.98;
    }
    if (u.def.role === 'legendary') return R3.HERO_SCALE || 0.66;
    return R3.UNIT_SCALE || 0.56;
  }

  _updateUnitsAndRings(sim, terrain, state) {
    const units = sim.units;
    const atlas = this.atlas;
    const selectedId = state.selectedUnitId;
    const tNow = this._elapsed;
    let uCount = 0;
    let shCount = 0;
    let rCount = 0;
    const maxRings = this.ringMesh.instanceMatrix.count;
    this._screenBoxes.length = 0;

    const pushRing = (x, y, z, r, colHex, nx = 0, ny = 1, nz = 0) => {
      if (rCount >= maxRings) return;
      this._tmpN.set(nx, ny, nz).normalize();
      this._tmpQuat.setFromUnitVectors(this._tmpUp, this._tmpN);
      this._tmpPos.set(x, y + 1.8, z);
      this._tmpScale.set(r, 1, r);
      this._tmpMat.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
      this.ringMesh.setMatrixAt(rCount, this._tmpMat);
      this._tmpColor.set(colHex);
      this.ringMesh.setColorAt(rCount, this._tmpColor);
      rCount++;
    };

    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u.alive) continue;

      const spKey = (u.transformed && u.altSpriteKey) ? u.altSpriteKey : u.unitId;
      const pose = (u.attackPoseTimer > 0 || u.casting) ? 2 : ((Math.floor(u.animTime * 4.5) % 2) === 0 ? 0 : 1);
      const entry = atlas ? atlas.getEntry(spKey, pose) : null;
      if (!entry) continue;

      const gRaw = this._walkH(terrain, u.x, u.y);
      const groundY = u.flying ? Math.max(gRaw, this.waterY + 2) : Math.max(gRaw, this.waterY - 2);
      const speed = Math.hypot(u.vx, u.vy);
      const cheerHop = (sim.phase === 'ended' && u.side === sim.winner && !u.flying)
        ? Math.abs(Math.sin(tNow * 6.5 + u.id * 1.3)) * 10
        : 0;
      const bob = (u.flying
        ? Math.sin(u.animTime * 5.2) * 5.5 + 24
        : speed > 6
          ? Math.abs(Math.sin(u.animTime * 8.5)) * 3.5
          : Math.sin(u.animTime * 2.1) * 0.9) + (u.airZ || 0) + cheerHop;
      const feetY = groundY + bob;

      // Mirror horizontally via negative U span (facing < 0 swaps u0 <-> u1)
      const uA = u.facing < 0 ? entry.u1 : entry.u0;
      const uB = u.facing < 0 ? entry.u0 : entry.u1;
      const ancBottom = entry.h > 0 ? clamp(1 - (entry.anchorY / entry.h), 0, 0.35) : 0.04;

      const i4 = uCount * 4;
      this.unitUvRectArr[i4] = uA;
      this.unitUvRectArr[i4 + 1] = entry.v0;
      this.unitUvRectArr[i4 + 2] = uB;
      this.unitUvRectArr[i4 + 3] = entry.v1;

      const uScale = this._getUnitScale3D(u);
      const drawW = entry.w * uScale;
      const drawH = entry.h * uScale;

      this.unitPlaceArr[i4] = u.x;
      this.unitPlaceArr[i4 + 1] = feetY;
      this.unitPlaceArr[i4 + 2] = u.y;
      this.unitPlaceArr[i4 + 3] = (u.airZ > 2 && u.airTilt) ? clamp(Math.sin(u.airTilt) * 0.6, -0.7, 0.7) : 0;

      this.unitSizeArr[i4] = drawW;
      this.unitSizeArr[i4 + 1] = drawH;
      this.unitSizeArr[i4 + 2] = ancBottom;
      this.unitSizeArr[i4 + 3] = u.id;

      const stainHex = u.stainColor || u.bloodColor || '#6e0d12';
      this._tmpColor.set(stainHex);
      this.unitTintArr[i4] = this._tmpColor.r;
      this.unitTintArr[i4 + 1] = this._tmpColor.g;
      this.unitTintArr[i4 + 2] = this._tmpColor.b;
      this.unitTintArr[i4 + 3] = u.bloodLevel || 0;

      const isConstruct = (u.def.traits && u.def.traits.indexOf('construct') !== -1) ? 1 : 0;
      this.unitFxArr[i4] = u.hitFlash || 0;
      this.unitFxArr[i4 + 1] = u.transformFlash || 0;
      this.unitFxArr[i4 + 2] = isConstruct;
      this.unitFxArr[i4 + 3] = 1.0;

      // Finite-difference local terrain normal so contact shadows & rings hug slopes!
      let nx = 0, ny = 1, nz = 0;
      if (terrain) {
        const hL = this._walkH(terrain, u.x - 16, u.y);
        const hR = this._walkH(terrain, u.x + 16, u.y);
        const hU = this._walkH(terrain, u.x, u.y - 16);
        const hD = this._walkH(terrain, u.x, u.y + 16);
        nx = hL - hR; ny = 32; nz = hU - hD;
      }
      this._tmpN.set(nx, ny, nz).normalize();
      this._tmpQuat.setFromUnitVectors(this._tmpUp, this._tmpN);
      const uR = u.radius || u.def.radius;
      const shS = u.flying ? 0.68 : 1.0;
      const shW = Math.max(uR * 1.95, drawW * 0.52) * shS;
      const shD = Math.max(uR * 1.50, drawW * 0.36) * shS;
      this._tmpPos.set(u.x, groundY + 1.1, u.y);
      this._tmpScale.set(shW, 1, shD);
      this._tmpMat.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
      this.shadowMesh.setMatrixAt(shCount++, this._tmpMat);

      // Selected, legendary/unique, transformed aura, veteran, casting & shield ground rings
      if (u.id === selectedId) {
        pushRing(u.x, groundY, u.y, uR + 10, '#ffe57f', nx, ny, nz);
      } else if (u.transformed && u.def.transform) {
        const pulse = 1 + Math.sin(tNow * 9 + u.id) * 0.10;
        pushRing(u.x, groundY, u.y, (uR + 12) * pulse, u.def.transform.color || '#ffe64f', nx, ny, nz);
      } else if (u.def.role === 'legendary' || u.def.role === 'unique') {
        const col = (u.def.visual && u.def.visual.glow) || '#ffe48a';
        pushRing(u.x, groundY, u.y, uR + 11, col, nx, ny, nz);
      } else if ((u.vetRank || 0) >= 1) {
        pushRing(u.x, groundY, u.y, uR + 6, u.vetRank >= 2 ? '#ffe060' : '#d8b468', nx, ny, nz);
      }
      if (u.casting) {
        pushRing(u.x, groundY, u.y, 24 + Math.sin(tNow * 8) * 3, (u.casting.spell && u.casting.spell.color) || '#ffd966', nx, ny, nz);
      }
      if (u.rootTimer > 0) {
        pushRing(u.x, groundY, u.y, uR + 5, '#58c94e', nx, ny, nz);
      }

      // Record projected 2D screen box for pinpoint screen-space-first unit picking!
      this._tmpV.set(u.x, feetY, u.y).project(this.camera);
      if (this._tmpV.z >= -1 && this._tmpV.z <= 1) {
        const pxFeetX = (this._tmpV.x * 0.5 + 0.5) * this.viewW;
        const pxFeetY = (-this._tmpV.y * 0.5 + 0.5) * this.viewH;
        const depth = this._tmpV.z;
        this._tmpV2.set(u.x, feetY + drawH * 1.02, u.y).project(this.camera);
        const pxHeadY = (-this._tmpV2.y * 0.5 + 0.5) * this.viewH;
        const hPx = Math.max(16, Math.abs(pxFeetY - pxHeadY));
        const wPx = Math.max(16, hPx * (drawW / Math.max(1, drawH)));
        this._screenBoxes.push({
          unit: u,
          x0: pxFeetX - wPx * 0.5,
          x1: pxFeetX + wPx * 0.5,
          y0: Math.min(pxHeadY, pxFeetY) - 4,
          y1: Math.max(pxHeadY, pxFeetY) + 4,
          cx: pxFeetX,
          cy: (pxHeadY + pxFeetY) * 0.5,
          depth
        });
      }

      uCount++;
    }

    const qGeo = this.unitMesh.geometry;
    qGeo.attributes.aUvRect.needsUpdate = true;
    qGeo.attributes.aPlacement.needsUpdate = true;
    qGeo.attributes.aSizeAnc.needsUpdate = true;
    qGeo.attributes.aTint.needsUpdate = true;
    qGeo.attributes.aFx.needsUpdate = true;
    this.unitMesh.count = uCount;

    this.shadowMesh.count = shCount;
    this.shadowMesh.instanceMatrix.needsUpdate = true;

    this.ringMesh.count = rCount;
    this.ringMesh.instanceMatrix.needsUpdate = true;
    if (this.ringMesh.instanceColor) this.ringMesh.instanceColor.needsUpdate = true;

    // Gentle tree canopy fade whenever the selected unit stands right behind a tall tree!
    if (this._foliageMats && this._foliageMats.length > 0) {
      let behindTree = false;
      if (selectedId >= 0 && this._treeProps && this._treeProps.length > 0) {
        const sel = sim._idMap ? sim._idMap.get(selectedId) : null;
        if (sel && sel.alive) {
          for (let ti = 0; ti < this._treeProps.length; ti++) {
            const tp = this._treeProps[ti];
            if (Math.abs(sel.x - tp.x) < tp.r * 1.4 && sel.y <= tp.y + 8 && sel.y >= tp.y - tp.r * 2.4) {
              behindTree = true; break;
            }
          }
        }
      }
      const targetOp = behindTree ? 0.56 : 1.0;
      for (let fi = 0; fi < this._foliageMats.length; fi++) {
        this._foliageMats[fi].opacity = targetOp;
      }
    }
  }

  _updateCombatVFX(sim, terrain) {
    // 1. Projectiles in true 3D parabolic arc above terrain (using sim's exact p.t & p.arcH!)
    const projColor = (p) => {
      switch (p.type) {
        case 'plasma_bolt': case 'laser_orb': case 'orb_cyan': return '#4ff2ff';
        case 'bolt_round': return '#ffe37a';
        case 'firebomb': case 'boulder_lava': case 'orb_fire': return '#ff7a24';
        case 'missile': return '#eef4fa';
        case 'frost_arrow': case 'orb_ice': return '#7ce6ff';
        case 'poison_arrow': case 'orb_green': return '#88ff7a';
        case 'arrow_red': return '#ff5252';
        case 'arrow_green': return '#b0ff8c';
        case 'orb_gold': return '#ffd966';
        case 'orb_jade': return '#3bf0b4';
        case 'orb_arcane': return '#c085ff';
        case 'arc_bolt': return '#9bf0ff';
        default: return p.color || '#f0e6cc';
      }
    };
    let pCount = 0;
    const maxP = this.projMesh.instanceMatrix.count;
    for (let i = 0; i < sim.projectiles.length && pCount < maxP; i++) {
      const p = sim.projectiles[i];
      const gy = Math.max(this.waterY, this._walkH(terrain, p.x, p.y));
      const arcZ = Math.sin((p.t || 0) * Math.PI) * (p.arcH || 0);
      const py = gy + arcZ + 16;
      const dx = (p.tx - p.sx) || 1;
      const dy = (p.ty - p.sy) || 0;
      const ang = Math.atan2(dy, dx);
      const isBolt = p.type === 'arrow' || p.type === 'arrow_red' || p.type === 'arrow_green' || p.type === 'frost_arrow' ||
                     p.type === 'poison_arrow' || p.type === 'javelin' || p.type === 'ballista_bolt' ||
                     p.type === 'bolt_round' || p.type === 'plasma_bolt' || p.type === 'laser_orb' || p.type === 'arc_bolt' || p.type === 'missile';
      this._tmpPos.set(p.x, py, p.y);
      this._tmpQuat.setFromAxisAngle(this._tmpUp, -ang);
      if (p.type === 'boulder_lava' || p.type === 'firebomb') {
        const s = p.type === 'boulder_lava' ? 14 : 10;
        this._tmpScale.set(s, s, s);
      } else if (isBolt) {
        const len = p.type === 'ballista_bolt' ? 24 : p.type === 'javelin' ? 18 : p.type === 'missile' ? 16 : 13;
        const th = p.type === 'ballista_bolt' ? 3.8 : p.type === 'missile' ? 4.2 : 2.6;
        this._tmpScale.set(len, th, th);
      } else {
        this._tmpScale.set(9, 9, 9);
      }
      this._tmpMat.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
      this.projMesh.setMatrixAt(pCount, this._tmpMat);
      this._tmpColor.set(projColor(p));
      this.projMesh.setColorAt(pCount, this._tmpColor);
      pCount++;
    }
    this.projMesh.count = pCount;
    this.projMesh.instanceMatrix.needsUpdate = true;
    if (this.projMesh.instanceColor) this.projMesh.instanceColor.needsUpdate = true;

    // 2. Meteors falling diagonally from sky onto target (using m.startX/startY/t/spell!)
    let mCount = 0;
    const maxM = this.meteorMesh.instanceMatrix.count;
    for (let i = 0; i < sim.meteors.length && mCount < maxM; i++) {
      const m = sim.meteors[i];
      const p = clamp(m.t || 0, 0, 1);
      const cx = m.startX + (m.x - m.startX) * p;
      const cz = m.startY + (m.y - m.startY) * p;
      const gy = this._walkH(terrain, cx, cz);
      const alt = (1 - p) * 320 + 18;
      this._tmpPos.set(cx, gy + alt, cz);
      this._tmpQuat.setFromAxisAngle(this._tmpUp, this._elapsed * 4 + i);
      this._tmpScale.set(18, 16, 18);
      this._tmpMat.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
      this.meteorMesh.setMatrixAt(mCount, this._tmpMat);
      this._tmpColor.set((m.spell && m.spell.color) || '#ff6a1f');
      this.meteorMesh.setColorAt(mCount, this._tmpColor);
      mCount++;
    }
    this.meteorMesh.count = mCount;
    this.meteorMesh.instanceMatrix.needsUpdate = true;
    if (this.meteorMesh.instanceColor) this.meteorMesh.instanceColor.needsUpdate = true;

    // 3. Particles in 3D space
    let ptCount = 0;
    const maxPt = this.perfMode ? Math.min(600, this.partPosArr.length / 3) : (this.partPosArr.length / 3);
    for (let i = 0; i < sim.particles.length && ptCount < maxPt; i++) {
      const pt = sim.particles[i];
      const gy = Math.max(this.waterY, this._walkH(terrain, pt.x, pt.y));
      const k = ptCount * 3;
      this.partPosArr[k] = pt.x;
      this.partPosArr[k + 1] = gy + Math.max(4, (pt.z || 10) + 6);
      this.partPosArr[k + 2] = pt.y;
      this._tmpColor.set(pt.color || '#ffffff');
      this.partColArr[k] = this._tmpColor.r;
      this.partColArr[k + 1] = this._tmpColor.g;
      this.partColArr[k + 2] = this._tmpColor.b;
      ptCount++;
    }
    this.partPoints.geometry.setDrawRange(0, ptCount);
    this.partPoints.geometry.attributes.position.needsUpdate = true;
    this.partPoints.geometry.attributes.color.needsUpdate = true;

    // 4. Thick 3D additive beams & crackling lightning chains (via beamMesh InstancedMesh!)
    let bCount = 0;
    const maxB = this.beamMesh.instanceMatrix.count;
    const pushRibbon = (x0, y0, z0, x1, y1, z1, thick, hex) => {
      if (bCount >= maxB) return;
      const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
      const len = Math.hypot(dx, dy, dz);
      if (len < 1) return;
      this._tmpPos.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
      this._tmpV.set(dx / len, dy / len, dz / len);
      this._tmpQuat.setFromUnitVectors(new THREE.Vector3(1, 0, 0), this._tmpV);
      this._tmpScale.set(len, thick, thick);
      this._tmpMat.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
      this.beamMesh.setMatrixAt(bCount, this._tmpMat);
      this._tmpColor.set(hex || '#ffffff');
      this.beamMesh.setColorAt(bCount, this._tmpColor);
      bCount++;
    };
    for (let i = 0; i < sim.beams.length; i++) {
      const b = sim.beams[i];
      const a = clamp(b.life / Math.max(0.01, b.maxLife), 0, 1);
      const w = Math.max(8, (b.width || 24) * a);
      const h0 = this._walkH(terrain, b.sx, b.sy) + 22;
      const h1 = this._walkH(terrain, b.ex, b.ey) + 22;
      pushRibbon(b.sx, h0, b.sy, b.ex, h1, b.ey, w * 0.85, b.color || '#ffe47a');
      pushRibbon(b.sx, h0, b.sy, b.ex, h1, b.ey, w * 0.34, '#ffffff');
      // Bright cross-flare glow at muzzle & impact!
      pushRibbon(b.sx - 10, h0, b.sy, b.sx + 10, h0, b.sy, w * 0.95, b.color || '#ffe47a');
      pushRibbon(b.ex - 14, h1, b.ey, b.ex + 14, h1, b.ey, w * 1.25, '#ffffff');
    }
    // Fiery diagonal trails behind falling meteors!
    for (let i = 0; i < sim.meteors.length; i++) {
      const m = sim.meteors[i];
      const p = clamp(m.t || 0, 0, 1);
      const p0 = Math.max(0, p - 0.32);
      const cx = m.startX + (m.x - m.startX) * p, cz = m.startY + (m.y - m.startY) * p;
      const tx0 = m.startX + (m.x - m.startX) * p0, tz0 = m.startY + (m.y - m.startY) * p0;
      const cy = this._walkH(terrain, cx, cz) + (1 - p) * 320 + 18;
      const ty0 = this._walkH(terrain, tx0, tz0) + (1 - p0) * 320 + 18;
      pushRibbon(tx0, ty0, tz0, cx, cy, cz, 14, (m.spell && m.spell.color) || '#ff7a24');
      pushRibbon(tx0, ty0, tz0, cx, cy, cz, 6, '#fff4bf');
    }
    // Crisp glowing dual-core motion streaks & brief muzzle cross-flares behind high-energy projectiles & artillery!
    if (!this.perfMode) for (let i = 0; i < sim.projectiles.length; i++) {
      const p = sim.projectiles[i];
      const ptNow = p.t || 0;
      const isEnergy = p.type === 'plasma_bolt' || p.type === 'laser_orb' || p.type === 'bolt_round' ||
                       p.type === 'firebomb' || p.type === 'boulder_lava' || p.type === 'ballista_bolt' ||
                       p.type === 'missile' || p.type === 'arc_bolt' || (p.type && p.type.indexOf('orb_') === 0);
      if (!isEnergy) continue;
      const pCol = projColor(p);
      // Brief bright muzzle flash cross-flare at firing point!
      if (ptNow < 0.065) {
        const mgy = Math.max(this.waterY, this._walkH(terrain, p.sx, p.sy)) + 16;
        const mSz = (p.type === 'firebomb' || p.type === 'boulder_lava') ? 16 : 9;
        pushRibbon(p.sx - mSz, mgy, p.sy, p.sx + mSz, mgy, p.sy, mSz * 0.45, pCol);
        pushRibbon(p.sx, mgy - mSz * 0.7, p.sy, p.sx, mgy + mSz * 0.7, p.sy, mSz * 0.35, '#ffffff');
      }
      if (ptNow < 0.03) continue;
      const tTail = Math.max(0, ptNow - 0.16);
      const tx0 = p.sx + (p.tx - p.sx) * tTail;
      const tz0 = p.sy + (p.ty - p.sy) * tTail;
      const gy0 = Math.max(this.waterY, this._walkH(terrain, tx0, tz0));
      const gy1 = Math.max(this.waterY, this._walkH(terrain, p.x, p.y));
      const y0 = gy0 + Math.sin(tTail * Math.PI) * (p.arcH || 0) + 16;
      const y1 = gy1 + Math.sin(ptNow * Math.PI) * (p.arcH || 0) + 16;
      const thick = (p.type === 'boulder_lava' || p.type === 'firebomb') ? 8.0 : (p.type && p.type.indexOf('orb_') === 0 ? 5.6 : 3.8);
      pushRibbon(tx0, y0, tz0, p.x, y1, p.y, thick, pCol);
      pushRibbon(tx0, y0, tz0, p.x, y1, p.y, thick * 0.42, '#fffef0');
    }
    // Thick, glowing additive crescent melee slash arcs (far clearer than 1px WebGL lines!)
    const maxSlashRibbons = this.perfMode ? 36 : 96;
    for (let i = 0; i < sim.slashes.length && i < maxSlashRibbons; i++) {
      const sl = sim.slashes[i];
      const a = clamp((sl.life !== undefined ? sl.life : 0.18) / Math.max(0.01, sl.maxLife || 0.22), 0.15, 1);
      const hy = this._walkH(terrain, sl.x, sl.y) + 17;
      const ang = sl.angle || 0;
      const r = sl.radius || 22;
      const col = sl.color || '#ffe49e';
      const th = Math.max(1.8, (r >= 32 ? 4.8 : 3.0) * a);
      for (let k = 0; k < 3; k++) {
        const a0 = ang - 0.85 + k * 0.56;
        const a1 = a0 + 0.58;
        const x0 = sl.x + Math.cos(a0) * r, z0 = sl.y + Math.sin(a0) * r;
        const x1 = sl.x + Math.cos(a1) * r, z1 = sl.y + Math.sin(a1) * r;
        pushRibbon(x0, hy, z0, x1, hy, z1, th, col);
        pushRibbon(x0, hy, z0, x1, hy, z1, th * 0.24, '#ffffff');
      }
    }
    // Dramatic vertical sky-flare pillars on transformations, meteor impacts & legendary deaths!
    for (let i = 0; i < sim.shockwaves.length; i++) {
      const s = sim.shockwaves[i];
      if (!s.pillar && (s.maxR || 0) < 115) continue;
      const a = clamp(s.life / Math.max(0.01, s.maxLife), 0, 1);
      if (a <= 0.08) continue;
      const gy = this._walkH(terrain, s.x, s.y);
      const ph = 240 * (0.4 + 0.6 * a);
      const pw = Math.max(5, 22 * a);
      pushRibbon(s.x, gy, s.y, s.x, gy + ph, s.y, pw, s.color || '#ffe64f');
      pushRibbon(s.x, gy, s.y, s.x, gy + ph * 0.88, s.y, pw * 0.42, '#ffffff');
    }
    for (let i = 0; i < sim.chains.length; i++) {
      const ch = sim.chains[i];
      const a = clamp(ch.life / Math.max(0.01, ch.maxLife), 0, 1);
      const pts = ch.pts || [];
      for (let j = 0; j < pts.length - 1; j++) {
        const p0 = pts[j], p1 = pts[j + 1];
        const ha = this._walkH(terrain, p0.x, p0.y) + 22;
        const hb = this._walkH(terrain, p1.x, p1.y) + 22;
        let px = p0.x, py = ha, pz = p0.y;
        for (let s = 1; s <= 3; s++) {
          const t = s / 3;
          const jx = s < 3 ? Math.sin(this._elapsed * 45 + s * 7.1 + i) * 14 : 0;
          const jy = s < 3 ? Math.cos(this._elapsed * 39 + s * 5.3 + j) * 10 : 0;
          const nx = p0.x + (p1.x - p0.x) * t + jx;
          const ny = ha + (hb - ha) * t + jy;
          const nz = p0.y + (p1.y - p0.y) * t + jx * 0.5;
          pushRibbon(px, py, pz, nx, ny, nz, Math.max(2.5, 5.2 * a), ch.color || '#a7d8ff');
          px = nx; py = ny; pz = nz;
        }
      }
    }
    this.beamMesh.count = bCount;
    this.beamMesh.instanceMatrix.needsUpdate = true;
    if (this.beamMesh.instanceColor) this.beamMesh.instanceColor.needsUpdate = true;

    // 4b. Melee crescent slash arcs
    let lv = 0;
    const maxLv = this.linePosArr.length / 3;
    const pushSeg = (x0, y0, z0, x1, y1, z1, hex) => {
      if (lv + 2 > maxLv) return;
      this._tmpColor.set(hex || '#ffffff');
      const k0 = lv * 3, k1 = (lv + 1) * 3;
      this.linePosArr[k0] = x0; this.linePosArr[k0 + 1] = y0; this.linePosArr[k0 + 2] = z0;
      this.linePosArr[k1] = x1; this.linePosArr[k1 + 1] = y1; this.linePosArr[k1 + 2] = z1;
      this.lineColArr[k0] = this._tmpColor.r; this.lineColArr[k0 + 1] = this._tmpColor.g; this.lineColArr[k0 + 2] = this._tmpColor.b;
      this.lineColArr[k1] = this._tmpColor.r; this.lineColArr[k1 + 1] = this._tmpColor.g; this.lineColArr[k1 + 2] = this._tmpColor.b;
      lv += 2;
    };
    for (let i = 0; i < sim.slashes.length; i++) {
      const sl = sim.slashes[i];
      const hy = this._walkH(terrain, sl.x, sl.y) + 16;
      const ang = sl.angle || 0;
      const r = sl.radius || 22;
      for (let k = 0; k < 4; k++) {
        const a0 = ang - 0.7 + k * 0.35;
        const a1 = a0 + 0.35;
        pushSeg(
          sl.x + Math.cos(a0) * r, hy, sl.y + Math.sin(a0) * r,
          sl.x + Math.cos(a1) * r, hy, sl.y + Math.sin(a1) * r,
          sl.color || '#ffffff'
        );
      }
    }
    this.lineSegs.geometry.setDrawRange(0, lv);
    this.lineSegs.geometry.attributes.position.needsUpdate = true;
    this.lineSegs.geometry.attributes.color.needsUpdate = true;

    // 5. Terrain-conforming pooled shockwaves & spell zone additive rings (hug hills cleanly!)
    let zIdx = 0;
    const ensureZoneMesh = (idx, isRing) => {
      let m = this.zonePool[idx];
      if (!m) {
        const src = isRing ? this._swGeoTemplate : this._zoneGeoTemplate;
        const mat = new THREE.MeshBasicMaterial({
          color: '#ffffff',
          transparent: true,
          opacity: 0.5,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide
        });
        m = new THREE.Mesh(src.clone(), mat);
        m.frustumCulled = false;
        m.renderOrder = 3;
        this.fxGroup.add(m);
        this.zonePool[idx] = m;
      }
      m.visible = true;
      return m;
    };
    const conformRing = (m, isRing, cx, cz, rad, yOff) => {
      const src = isRing ? this._swGeoTemplate : this._zoneGeoTemplate;
      const srcPos = src.attributes.position;
      const dstPos = m.geometry.attributes.position;
      if (dstPos.count !== srcPos.count) {
        m.geometry.dispose();
        m.geometry = src.clone();
      }
      const dp = m.geometry.attributes.position;
      for (let k = 0; k < srcPos.count; k++) {
        const wx = cx + srcPos.getX(k) * rad;
        const wz = cz + srcPos.getZ(k) * rad;
        const wy = this._walkH(terrain, wx, wz) + yOff;
        dp.setXYZ(k, wx, wy, wz);
      }
      dp.needsUpdate = true;
      m.position.set(0, 0, 0);
      m.scale.set(1, 1, 1);
    };
    for (let i = 0; i < sim.zones.length && zIdx < 40; i++) {
      const z = sim.zones[i];
      const m = ensureZoneMesh(zIdx++, false);
      conformRing(m, false, z.x, z.y, z.radius || 64, 3.0);
      m.material.color.set((z.spell && z.spell.color) || '#b07cff');
      m.material.opacity = clamp((z.life / Math.max(0.01, z.maxLife)) * 0.34, 0.04, 0.36);
    }
    for (let i = 0; i < sim.shockwaves.length && zIdx < 64; i++) {
      const s = sim.shockwaves[i];
      const m = ensureZoneMesh(zIdx++, true);
      conformRing(m, true, s.x, s.y, Math.max(4, s.r || 12), 3.6);
      m.material.color.set(s.color || '#ffd966');
      m.material.opacity = clamp((s.life / Math.max(0.01, s.maxLife)) * 0.85, 0, 0.85);
    }
    for (let i = zIdx; i < this.zonePool.length; i++) {
      this.zonePool[i].visible = false;
    }
  }

  /* ---- Crisp 2D HUD Overlay Canvas (HP bars, crowns, squad banners, weather, setup zones, minimap!) ---- */
  _projectToScreen(wx, wy, wz) {
    this._tmpV.set(wx, wy, wz).project(this.camera);
    if (this._tmpV.z < -1 || this._tmpV.z > 1) return null;
    return {
      x: (this._tmpV.x * 0.5 + 0.5) * this.viewW,
      y: (-this._tmpV.y * 0.5 + 0.5) * this.viewH
    };
  }

  _renderHudOverlay(sim, cam, state) {
    const ctx = this.hudCtx;
    if (!ctx) return;
    const vw = this.viewW, vh = this.viewH, dpr = this.dpr;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);

    const terrain = sim.terrain;
    const biome = terrain && terrain.biome;

    // 1. Setup deployment zones, high-ground ridge markers & squad tags projected cleanly over 3D hills
    if (state.showSetupOverlay) {
      this._drawSetupOverlay2D(ctx, sim, terrain, state.selectedSquadUid);
    }
    if ((state.showSetupOverlay || cam.zoom < 0.72) && terrain && terrain.hills) {
      // Crisp subtle tactical high-ground summit chevrons so elevation reads at a glance!
      for (let hi = 0; hi < terrain.hills.length; hi++) {
        const hl = terrain.hills[hi];
        const hy = terrain.getWorldHeightAt(hl.x, hl.y) + 16;
        const pt = this._projectToScreen(hl.x, hy, hl.y);
        if (!pt) continue;
        ctx.save();
        ctx.globalAlpha = state.showSetupOverlay ? 0.72 : 0.36;
        ctx.strokeStyle = '#ffe999';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(pt.x - 6, pt.y + 3);
        ctx.lineTo(pt.x, pt.y - 3);
        ctx.lineTo(pt.x + 6, pt.y + 3);
        ctx.stroke();
        if (state.showSetupOverlay) {
          ctx.font = 'bold 7.5px Silkscreen, "Courier New", monospace';
          ctx.fillStyle = '#ffe999';
          ctx.textAlign = 'center';
          ctx.fillText('HIGH', pt.x, pt.y + 11);
        }
        ctx.restore();
      }
    }

    // 2. Unit HP bars, golden crowns, Unique crests & veteran star badges!
    const selectedId = state.selectedUnitId;
    for (let i = 0; i < sim.units.length; i++) {
      const u = sim.units[i];
      if (!u.alive) continue;
      const showHp = u.id === selectedId || u.def.role === 'legendary' || u.def.role === 'unique' || (u.vetRank || 0) >= 2;
      const showVet = (u.vetRank || 0) >= 1;
      if (!showHp && !showVet && !u.routing) continue;

      const spKey = (u.transformed && u.altSpriteKey) ? u.altSpriteKey : u.unitId;
      const entry = this.atlas ? this.atlas.getEntry(spKey, 0) : null;
      const gRaw = this._walkH(terrain, u.x, u.y);
      const baseY = u.flying ? Math.max(gRaw, this.waterY + 2) + 26 : Math.max(gRaw, this.waterY - 2);
      const uScale = this._getUnitScale3D(u);
      const topH = (entry ? entry.h * uScale * 1.02 : 24) + (u.airZ || 0);
      const pt = this._projectToScreen(u.x, baseY + topH + 3, u.y);
      if (!pt || pt.x < -40 || pt.x > vw + 40 || pt.y < -40 || pt.y > vh + 40) continue;

      if (u.routing) {
        ctx.fillStyle = '#f5f5f5';
        ctx.strokeStyle = '#222';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y - 10);
        ctx.lineTo(pt.x + 8, pt.y - 6);
        ctx.lineTo(pt.x, pt.y - 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      if (showHp) {
        const uIsLarge = !!(u.def.traits && u.def.traits.indexOf('large') !== -1);
        const bw = uIsLarge ? 56 : (u.def.role === 'legendary' || u.def.role === 'unique' ? 40 : 32);
        const bx = Math.round(pt.x - bw * 0.5);
        const by = Math.round(pt.y - 5);
        const pct = clamp(u.hp / u.maxHp, 0, 1);
        ctx.fillStyle = 'rgba(0,0,0,0.72)';
        ctx.fillRect(bx, by, bw, 5);
        ctx.fillStyle = u.side === 0 ? '#ffd05c' : '#ff5e47';
        ctx.fillRect(bx + 1, by + 1, (bw - 2) * pct, 3);
        if (u.id === selectedId) {
          // Crisp golden selection beacon triangle above the inspected unit (readable even behind trees/crowds!)
          ctx.fillStyle = '#ffe982';
          ctx.strokeStyle = '#181104';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(pt.x, by - 2);
          ctx.lineTo(pt.x - 5, by - 10);
          ctx.lineTo(pt.x + 5, by - 10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        if (u.def.role === 'legendary' || u.def.role === 'unique') {
          ctx.fillStyle = u.def.role === 'unique' ? '#65dfff' : '#f5b82e';
          ctx.fillRect(bx - 8, by, 6, 5);
          ctx.fillStyle = u.def.role === 'unique' ? '#ff62d6' : '#fff5b8';
          ctx.fillRect(bx - 6, by - 1, 2, 2);
        }
      }
      if (showVet) {
        ctx.fillStyle = '#ffe670';
        ctx.strokeStyle = '#191004';
        ctx.lineWidth = 2;
        ctx.font = 'bold 9px Silkscreen, "Courier New", monospace';
        ctx.textAlign = 'center';
        const txt = u.vetRank >= 2 ? '★★' : '★';
        const sy = pt.y - (showHp ? 11 : 3);
        ctx.strokeText(txt, pt.x, sy);
        ctx.fillText(txt, pt.x, sy);
      }
    }

    // 3. Squad banners anchored to LIVE sq.bearerId (preserves commit 5d68928!)
    if (cam.zoom < 0.95 && sim.phase === 'running') {
      const t = performance.now() * 0.005;
      for (const sq of sim.squads) {
        if (sq.aliveCount <= 0) continue;
        let bearer = (sim._idMap && sq.bearerId >= 0) ? sim._idMap.get(sq.bearerId) : null;
        if (!bearer || !bearer.alive || bearer.routing || bearer.squadUid !== sq.uid) {
          bearer = null;
          for (let i = 0; i < sim.units.length; i++) {
            const u = sim.units[i];
            if (u.alive && !u.routing && u.squadUid === sq.uid) { bearer = u; break; }
          }
        }
        if (!bearer) continue;
        const spKey = (bearer.transformed && bearer.altSpriteKey) ? bearer.altSpriteKey : bearer.unitId;
        const entry = this.atlas ? this.atlas.getEntry(spKey, 0) : null;
        const gRaw = this._walkH(terrain, bearer.x, bearer.y);
        const baseY = bearer.flying ? Math.max(gRaw, this.waterY + 2) + 26 : Math.max(gRaw, this.waterY - 2);
        const uScale = this._getUnitScale3D(bearer);
        const topH = (entry ? entry.h * uScale * 1.02 + 10 : 28) + (bearer.airZ || 0);
        const pt = this._projectToScreen(bearer.x, baseY + topH, bearer.y);
        if (!pt || pt.x < -30 || pt.x > vw + 30 || pt.y < -30 || pt.y > vh + 30) continue;

        const fac = M.data.FACTIONS[sq.factionId];
        const shape = fac.bannerShape || 'swallowtail';
        const wave = Math.sin(t + sq.anchorY * 0.02) * 2.2;
        const dir = sq.side === 0 ? 1 : -1;
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.scale(0.84, 0.84);
        // Flagpole + faction-matched finial
        ctx.strokeStyle = 'rgba(18,14,10,0.88)';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(0, -13); ctx.stroke();
        ctx.fillStyle = fac.colors.secondary || '#ffd05c';
        ctx.strokeStyle = '#090a0e';
        ctx.lineWidth = 0.9;
        if (shape === 'gonfalon') {
          ctx.beginPath(); ctx.arc(0, -13.5, 2.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(dir * 16, -12); ctx.stroke();
          ctx.fillStyle = fac.colors.primary;
          ctx.strokeStyle = fac.colors.secondary;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(dir * 2, -12);
          ctx.lineTo(dir * 16, -12);
          ctx.lineTo(dir * 16 + wave * 0.4, 3);
          ctx.lineTo(dir * 12 + wave * 0.5, 0);
          ctx.lineTo(dir * 9 + wave * 0.4, 4.5);
          ctx.lineTo(dir * 5.5 + wave * 0.4, 0);
          ctx.lineTo(dir * 2 + wave * 0.3, 3);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.strokeStyle = fac.colors.trim || '#fff';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(dir * 9, -10); ctx.lineTo(dir * 9 + wave * 0.3, -1); ctx.stroke();
        } else if (shape === 'tattered') {
          ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(2.4, -12.5); ctx.lineTo(-2.4, -12.5); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = fac.colors.primary;
          ctx.strokeStyle = fac.colors.secondary;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, -13);
          ctx.lineTo(dir * 11, -12.5 + wave * 0.4);
          ctx.lineTo(dir * 22, -13.5 + wave);
          ctx.lineTo(dir * 16, -8.5 + wave * 0.7);
          ctx.lineTo(dir * 24, -6 + wave * 1.1);
          ctx.lineTo(dir * 14, -2.5 + wave * 0.6);
          ctx.lineTo(dir * 20, 1.5 + wave * 0.9);
          ctx.lineTo(dir * 8, 0.5 + wave * 0.4);
          ctx.lineTo(0, 1);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.strokeStyle = fac.colors.glow || fac.colors.trim || '#fff';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(dir * 2, -6.5); ctx.lineTo(dir * 13, -6.5 + wave * 0.55); ctx.stroke();
        } else if (shape === 'guidon') {
          ctx.beginPath(); ctx.moveTo(0, -16.5); ctx.lineTo(2.5, -13); ctx.lineTo(0, -9.5); ctx.lineTo(-2.5, -13); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = fac.colors.primary;
          ctx.strokeStyle = fac.colors.secondary;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, -12.5);
          ctx.lineTo(dir * 18, -11.5 + wave * 0.7);
          ctx.lineTo(dir * 23, -6 + wave * 0.9);
          ctx.lineTo(dir * 18, -0.5 + wave * 0.7);
          ctx.lineTo(0, 0.5);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.strokeStyle = fac.colors.secondary;
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(dir * 1, -6); ctx.lineTo(dir * 17, -6 + wave * 0.65); ctx.stroke();
        } else if (shape === 'holo') {
          ctx.fillStyle = fac.colors.glow || '#5ceeff';
          ctx.fillRect(-2, -14.5, 4, 3);
          ctx.save();
          ctx.globalAlpha = 0.80 + Math.sin(t * 2.4 + sq.anchorY) * 0.14;
          ctx.fillStyle = fac.colors.primary;
          ctx.strokeStyle = fac.colors.glow || fac.colors.secondary;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(dir * 2, -13);
          ctx.lineTo(dir * 21, -13 + wave * 0.2);
          ctx.lineTo(dir * 24, -7 + wave * 0.25);
          ctx.lineTo(dir * 19, -1 + wave * 0.2);
          ctx.lineTo(dir * 2, -1);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.strokeStyle = fac.colors.trim || '#fff';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(dir * 5, -9.5); ctx.lineTo(dir * 17, -9.5 + wave * 0.15);
          ctx.moveTo(dir * 5, -4.5); ctx.lineTo(dir * 15, -4.5 + wave * 0.15);
          ctx.stroke();
          ctx.restore();
        } else {
          // Default noble swallowtail pennant
          ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(2, -12.5); ctx.lineTo(-2, -12.5); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = fac.colors.primary;
          ctx.strokeStyle = fac.colors.secondary;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, -13);
          ctx.lineTo(dir * 12, -13 + wave * 0.5);
          ctx.lineTo(dir * 22, -11 + wave);
          ctx.lineTo(dir * 17, -6 + wave * 0.6);
          ctx.lineTo(dir * 22, wave);
          ctx.lineTo(dir * 11, wave * 0.4);
          ctx.lineTo(0, 0);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.strokeStyle = fac.colors.trim || '#fff';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(dir * 2, -6.5); ctx.lineTo(dir * 14, -6 + wave * 0.5); ctx.stroke();
        }
        ctx.fillStyle = 'rgba(10, 11, 17, 0.88)';
        ctx.fillRect(-13, -24, 26, 11);
        ctx.strokeStyle = sq.side === 0 ? '#ffd05c' : '#ff5e47';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(-13, -24, 26, 11);
        // Colorblind-friendly faction side shape pip (West = gold circle, East = red diamond)
        ctx.fillStyle = sq.side === 0 ? '#ffd05c' : '#ff5e47';
        ctx.beginPath();
        if (sq.side === 0) {
          ctx.arc(-9, -18.5, 2.2, 0, Math.PI * 2);
        } else {
          ctx.moveTo(-9, -21); ctx.lineTo(-6.5, -18.5); ctx.lineTo(-9, -16); ctx.lineTo(-11.5, -18.5); ctx.closePath();
        }
        ctx.fill();
        ctx.fillStyle = fac.colors.trim || '#fff';
        ctx.font = 'bold 8.5px Silkscreen, "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sq.aliveCount, 2.5, -18);
        ctx.restore();
      }
    }

    // 4b. Passive Shrine labels (Healing Well / Mana Nexus)
    if (sim.shrines && sim.shrines.length > 0 && cam.zoom < 1.15) {
      for (const s of sim.shrines) {
        const gy = this._walkH(terrain, s.x, s.y) + 18;
        const pt = this._projectToScreen(s.x, gy, s.y);
        if (!pt) continue;
        ctx.save();
        ctx.font = 'bold 7.5px Silkscreen, "Courier New", monospace';
        ctx.textAlign = 'center';
        const tag = s.type === 'healing_well' ? '♥ WELL' : '✦ NEXUS';
        ctx.fillStyle = s.owner === 0 ? '#ffd05c' : s.owner === 1 ? '#ff5e47' : s.color;
        ctx.strokeStyle = '#090a0e';
        ctx.lineWidth = 2.5;
        ctx.strokeText(tag, pt.x, pt.y);
        ctx.fillText(tag, pt.x, pt.y);
        ctx.restore();
      }
    }

    // 4. Crisp floating combat callouts (CHARGE!, COVER!, HIGH!, BLOCK!, crits!)
    for (let i = 0; i < sim.floatingTexts.length; i++) {
      const ft = sim.floatingTexts[i];
      const gy = this._walkH(terrain, ft.x, ft.y);
      const pt = this._projectToScreen(ft.x, gy + 36, ft.y);
      if (!pt) continue;
      const alpha = clamp(ft.life / Math.max(0.01, ft.maxLife * 0.5), 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 11px Silkscreen, "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#0c0b09';
      ctx.lineWidth = 3;
      ctx.strokeText(ft.text, pt.x, pt.y);
      ctx.fillStyle = ft.color || '#ffe49e';
      ctx.fillText(ft.text, pt.x, pt.y);
      ctx.restore();
    }

    // 5. Screen-space dynamic ambient weather (zero cloud shadows!)
    if (biome) {
      const esc = clamp((sim.stats.totalKills || 0) / 220, 0, 1);
      this._drawWeather2D(ctx, biome, vw, vh, this._elapsed * (1 + esc * 0.65));
    }

    // 6. Subtle screen-space flash & radial impact vignette on meteors/transforms/legendary deaths/horn
    if (sim.flashAlpha > 0.01) {
      const fa = Math.min(0.45, sim.flashAlpha);
      ctx.fillStyle = rgba(sim.flashColor || '#fff2cc', fa * 0.72);
      ctx.fillRect(0, 0, vw, vh);
      const vig = ctx.createRadialGradient(vw * 0.5, vh * 0.5, Math.min(vw, vh) * 0.25, vw * 0.5, vh * 0.5, Math.max(vw, vh) * 0.72);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, rgba(sim.flashColor || '#ffe47a', Math.min(0.55, fa * 1.45)));
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, vw, vh);
    }

    // 4b. Subtle unit status icon pips (wet / fatigued / bogged / routing) — zero text clutter!
    if (sim.units && sim.units.length > 0 && cam.zoom >= 0.48) {
      let pipBudget = 0;
      const maxPips = this.perfMode ? 24 : 70;
      for (let i = 0; i < sim.units.length && pipBudget < maxPips; i++) {
        const u = sim.units[i];
        if (!u.alive) continue;
        const isSel = u.id === selectedId;
        const isWet = !u.flying && u.terrainType === M.const.TERRAIN.SHALLOW;
        const isBog = !u.flying && u.terrainType === M.const.TERRAIN.MUD;
        const isFat = !!u.fatigued;
        const isRte = !!u.routing;
        if (!isSel && !isWet && !isBog && !isFat && !isRte) continue;
        if (!isSel && (i & 3) !== 0 && !isRte) continue; // sample dense crowds lightly
        const gy = this._walkH(terrain, u.x, u.y) + (u.flying ? 26 : 18) * ((u.def.scale || 1) > 1.8 ? 1.55 : 1);
        const pt = this._projectToScreen(u.x, gy, u.y);
        if (!pt || pt.x < -10 || pt.x > vw + 10 || pt.y < -10 || pt.y > vh + 10) continue;
        let pCol = null;
        if (isRte) pCol = '#ff4d5a';
        else if (isFat) pCol = '#ffb347';
        else if (isWet) pCol = '#5ce6ff';
        else if (isBog) pCol = '#b88248';
        if (!pCol) continue;
        ctx.fillStyle = '#090b10';
        ctx.fillRect(pt.x - 3, pt.y - 3, 6, 6);
        ctx.fillStyle = pCol;
        ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
        pipBudget++;
      }
    }

    // 6b. Optional Tactical Terrain Inspection Overlay (T key)
    if (state.showTerrainOverlay && terrain) {
      this._drawTerrainOverlay2D(ctx, terrain, vw, vh, !!state.cbGrid);
    }

    // 7. Interactive minimap (matching 2D bounds!)
    if (state.showMinimap) {
      this._drawMinimap2D(ctx, sim, cam, vw, vh);
    }

    ctx.restore();
  }

  _drawTerrainOverlay2D(ctx, terrain, vw, vh, cbMode) {
    const C = M.const;
    const pal = cbMode
      ? {
          water: 'rgba(213, 94, 0, 0.36)',
          blocked: 'rgba(204, 121, 167, 0.42)',
          shallow: 'rgba(86, 180, 233, 0.34)',
          mud: 'rgba(153, 112, 40, 0.34)',
          road: 'rgba(240, 228, 66, 0.22)',
          cover: 'rgba(0, 158, 115, 0.32)',
          high: 'rgba(230, 159, 0, 0.28)',
          leg: [
            ['#e69f00', 'High Ground (+10%)'],
            ['#009e73', 'Cover (-12–20% Rng)'],
            ['#997028', 'Mud (Slow / Bog)'],
            ['#56b4e9', 'Ford (Wet / -Fire)'],
            ['#f0e442', 'Road (+14% Spd)'],
            ['#d55e00', 'Impassable']
          ]
        }
      : {
          water: 'rgba(255, 72, 72, 0.32)',
          blocked: 'rgba(255, 110, 64, 0.38)',
          shallow: 'rgba(84, 224, 255, 0.28)',
          mud: 'rgba(176, 122, 62, 0.32)',
          road: 'rgba(255, 240, 178, 0.22)',
          cover: 'rgba(92, 238, 128, 0.26)',
          high: 'rgba(255, 212, 82, 0.24)',
          leg: [
            ['#ffd452', 'High Ground (+10%)'],
            ['#5cee80', 'Cover (-12–20% Rng)'],
            ['#b07a3e', 'Mud (Slow / Bog)'],
            ['#54e0ff', 'Ford (Wet / -Fire)'],
            ['#fff0b2', 'Road (+14% Spd)'],
            ['#ff4848', 'Impassable']
          ]
        };
    const tCell = terrain.tCell || 24;
    const step = 2;
    const half = tCell * step * 0.5;
    ctx.save();
    for (let gy = 0; gy < terrain.tRows; gy += step) {
      const wz = gy * tCell + half;
      for (let gx = 0; gx < terrain.tCols; gx += step) {
        const wx = gx * tCell + half;
        const gi = gy * terrain.tCols + gx;
        const t = terrain.terrainGrid[gi];
        const elev = terrain.elevLevelGrid ? terrain.elevLevelGrid[gi] : 0;
        const cov = terrain.coverGrid ? terrain.coverGrid[gi] : 0;
        let col = null;
        if (t === C.TERRAIN.WATER || t === C.TERRAIN.LAVA) col = pal.water;
        else if (t === C.TERRAIN.BLOCKED) col = pal.blocked;
        else if (t === C.TERRAIN.SHALLOW) col = pal.shallow;
        else if (t === C.TERRAIN.MUD) col = pal.mud;
        else if (t === C.TERRAIN.ROAD) col = pal.road;
        else if (cov >= 12 || t === C.TERRAIN.FOREST || t === C.TERRAIN.RUBBLE) col = pal.cover;
        else if (elev >= 2) col = pal.high;
        if (!col) continue;
        const useWaterH = t === C.TERRAIN.WATER || t === C.TERRAIN.LAVA || t === C.TERRAIN.SHALLOW;
        const hAt = (px, pz) => (useWaterH && terrain.getWorldHeightAt ? Math.max(this.waterY, terrain.getWorldHeightAt(px, pz)) : this._walkH(terrain, px, pz)) + 3;
        const p0 = this._projectToScreen(wx - half, hAt(wx - half, wz - half), wz - half);
        const p1 = this._projectToScreen(wx + half, hAt(wx + half, wz - half), wz - half);
        const p2 = this._projectToScreen(wx + half, hAt(wx + half, wz + half), wz + half);
        const p3 = this._projectToScreen(wx - half, hAt(wx - half, wz + half), wz + half);
        if (!p0 || !p1 || !p2 || !p3) continue;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y);
        ctx.closePath();
        ctx.fill();
      }
    }
    // Crisp bottom-left tactical legend pill
    const ly = vh - 110;
    ctx.fillStyle = 'rgba(10, 14, 22, 0.84)';
    ctx.strokeStyle = 'rgba(214, 174, 88, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.fillRect(14, ly, 168, 92);
    ctx.strokeRect(14, ly, 168, 92);
    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = '#ffe599';
    ctx.fillText(cbMode ? 'TERRAIN [T] · CB-SAFE' : 'TERRAIN GRID [T]', 22, ly + 14);
    pal.leg.forEach(([c, lbl], idx) => {
      const yy = ly + 28 + idx * 10.5;
      ctx.fillStyle = c;
      ctx.fillRect(22, yy - 6, 8, 7);
      ctx.fillStyle = '#e6eaf0';
      ctx.fillText(lbl, 34, yy);
    });
    ctx.restore();
  }

  _drawSetupOverlay2D(ctx, sim, terrain, selectedSquadUid) {
    const C = M.const;
    const drawRectOnTerrain = (x0, z0, x1, z1, strokeCol, fillCol) => {
      const corners = [
        [x0, z0], [x1, z0], [x1, z1], [x0, z1]
      ].map(([x, z]) => this._projectToScreen(x, this._walkH(terrain, x, z) + 4, z));
      if (corners.some(c => !c)) return;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(corners[0].x, corners[0].y);
      for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
      ctx.closePath();
      ctx.fillStyle = fillCol;
      ctx.fill();
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    };
    drawRectOnTerrain(C.DEPLOY_MARGIN_X, C.DEPLOY_MARGIN_Y, C.DEPLOY_MARGIN_X + C.DEPLOY_ZONE_W, C.WORLD_H - C.DEPLOY_MARGIN_Y, 'rgba(255,214,102,0.55)', 'rgba(255,214,102,0.06)');
    drawRectOnTerrain(C.WORLD_W - C.DEPLOY_MARGIN_X - C.DEPLOY_ZONE_W, C.DEPLOY_MARGIN_Y, C.WORLD_W - C.DEPLOY_MARGIN_X, C.WORLD_H - C.DEPLOY_MARGIN_Y, 'rgba(255,112,86,0.55)', 'rgba(255,112,86,0.06)');

    for (const sq of sim.squads) {
      const def = M.data.UNITS[sq.unitId];
      if (!def) continue;
      const gy = this._walkH(terrain, sq.anchorX, sq.anchorY) + 42;
      const pt = this._projectToScreen(sq.anchorX, gy, sq.anchorY);
      if (!pt) continue;
      const isSel = sq.uid === selectedSquadUid;
      const label = def.name.split(' ').pop() + ' ×' + sq.targetCount;
      ctx.save();
      ctx.font = 'bold 8.5px Silkscreen, "Courier New", monospace';
      const tw = ctx.measureText(label).width + 9;
      ctx.fillStyle = isSel ? 'rgba(42,30,10,0.92)' : 'rgba(12,13,20,0.74)';
      ctx.fillRect(pt.x - tw * 0.5, pt.y - 7.5, tw, 14);
      ctx.strokeStyle = isSel ? '#ffe282' : (sq.side === 0 ? '#d8b45c' : '#d65e4c');
      ctx.lineWidth = isSel ? 1.8 : 1.1;
      ctx.strokeRect(pt.x - tw * 0.5, pt.y - 7.5, tw, 14);
      ctx.fillStyle = isSel ? '#ffe282' : '#f1ede3';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, pt.x, pt.y - 0.5);
      ctx.restore();
    }
  }

  _drawWeather2D(ctx, biome, vw, vh, t) {
    const wType = biome.weather;
    if (!wType) return;
    const maxMotes = this.perfMode ? 28 : this.weatherMotes.length;
    ctx.save();
    for (let mi = 0; mi < maxMotes; mi++) {
      const m = this.weatherMotes[mi];
      let sx, sy, col, w = m.s, h = m.s;
      if (wType === 'snow') {
        sx = ((m.x + t * 0.068 * m.v + Math.sin(t * 1.1 + m.p) * 0.025) % 1) * vw;
        sy = ((m.y + t * 0.088 * m.v) % 1) * vh;
        col = 'rgba(240, 248, 255, 0.72)';
      } else if (wType === 'embers') {
        sx = ((m.x + Math.sin(t * 1.2 + m.p) * 0.03 + t * 0.02) % 1) * vw;
        sy = ((1 - ((m.y + t * 0.075 * m.v) % 1))) * vh;
        col = m.p > 3 ? 'rgba(255, 190, 60, 0.78)' : 'rgba(255, 85, 25, 0.72)';
      } else if (wType === 'sand') {
        sx = ((m.x + t * 0.24 * m.v) % 1) * vw;
        sy = ((m.y + t * 0.036 * m.v) % 1) * vh;
        col = 'rgba(244, 214, 152, 0.42)';
        w = 7 + m.s * 3.5; h = 1.6;
      } else if (wType === 'neon_rain') {
        sx = ((m.x + t * 0.06 * m.v) % 1) * vw;
        sy = ((m.y + t * 0.44 * m.v) % 1) * vh;
        col = m.p > 3 ? 'rgba(62, 240, 255, 0.56)' : 'rgba(255, 79, 216, 0.48)';
        w = 1.5; h = 14 + m.s * 2;
      } else if (wType === 'petals') {
        sx = ((m.x + t * 0.065 * m.v + Math.sin(t * 1.7 + m.p) * 0.035) % 1) * vw;
        sy = ((m.y + t * 0.048 * m.v) % 1) * vh;
        col = m.p > 3.1 ? 'rgba(255, 192, 212, 0.72)' : 'rgba(255, 236, 242, 0.68)';
        w = m.s * 1.4; h = m.s * 0.85;
      } else if (wType === 'blood_mist') {
        sx = ((m.x + t * 0.04 * m.v) % 1) * vw;
        sy = ((m.y + Math.sin(t * 0.8 + m.p) * 0.025 + 1) % 1) * vh;
        col = m.p > 3.6 ? 'rgba(255, 68, 98, 0.44)' : 'rgba(165, 32, 58, 0.34)';
      } else if (wType === 'void_motes') {
        sx = ((m.x + Math.sin(t * 0.7 + m.p) * 0.04 + 1) % 1) * vw;
        sy = ((1 - ((m.y + t * 0.045 * m.v) % 1))) * vh;
        col = m.p > 3.1 ? 'rgba(196, 108, 255, 0.55)' : 'rgba(96, 240, 214, 0.42)';
      } else if (wType === 'chronal_sparks') {
        sx = ((m.x + Math.cos(t * 1.4 + m.p) * 0.03 + t * 0.035 + 1) % 1) * vw;
        sy = ((m.y + Math.sin(t * 1.2 + m.p) * 0.04 + 1) % 1) * vh;
        col = m.p > 4.0 ? 'rgba(255, 98, 212, 0.60)' : (m.p > 2.0 ? 'rgba(101, 220, 255, 0.62)' : 'rgba(255, 240, 138, 0.55)');
      } else if (wType === 'gunpowder' || wType === 'steam') {
        sx = ((m.x + t * 0.035 * m.v) % 1) * vw;
        sy = ((1 - ((m.y + t * 0.045 * m.v) % 1))) * vh;
        col = wType === 'steam' ? 'rgba(220, 232, 238, 0.30)' : 'rgba(190, 184, 170, 0.28)';
        w = m.s * 2.2; h = m.s * 1.8;
      } else if (wType === 'aurora') {
        sx = ((m.x + t * 0.025 * m.v) % 1) * vw;
        sy = ((m.y + Math.cos(t * 0.4 + m.p) * 0.03 + 1) % 1) * vh;
        col = m.p > 3.2 ? 'rgba(98, 238, 255, 0.50)' : 'rgba(162, 130, 255, 0.45)';
      } else if (wType === 'heat_motes') {
        sx = ((m.x + Math.sin(t + m.p) * 0.02 + 1) % 1) * vw;
        sy = ((1 - ((m.y + t * 0.04 * m.v) % 1))) * vh;
        col = 'rgba(255, 224, 118, 0.48)';
      } else if (wType === 'sparks') {
        sx = ((m.x + Math.sin(t * 3 + m.p) * 0.015 + 1) % 1) * vw;
        sy = ((m.y + t * 0.14 * m.v) % 1) * vh;
        col = 'rgba(120, 240, 255, 0.72)';
      } else if (wType === 'stars') {
        sx = m.x * vw; sy = m.y * vh;
        col = `rgba(215, 225, 255, ${(0.25 + 0.45 * Math.sin(t * 2 + m.p)).toFixed(2)})`;
      } else if (wType === 'fireflies') {
        sx = ((m.x + Math.sin(t * 0.5 + m.p) * 0.03 + 1) % 1) * vw;
        sy = ((m.y + Math.cos(t * 0.4 + m.p) * 0.03 + 1) % 1) * vh;
        col = 'rgba(195, 255, 130, 0.65)';
      } else {
        sx = ((m.x + t * 0.025 * m.v) % 1) * vw;
        sy = ((m.y + Math.sin(t * 0.8 + m.p) * 0.02 + 1) % 1) * vh;
        col = 'rgba(255, 242, 188, 0.40)';
      }
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(sx), Math.round(sy), w, h);
    }
    ctx.restore();
  }

  getMinimapRect(vw, vh) {
    if (vw <= 768) {
      const mw = Math.min(126, Math.round(vw * 0.32));
      const mh = Math.round(mw * (M.const.WORLD_H / M.const.WORLD_W));
      return { x: vw - mw - 10, y: 88, w: mw, h: mh };
    }
    const w = Math.min(200, Math.max(148, Math.floor(vw * 0.16)));
    const h = Math.round(w * (M.const.WORLD_H / M.const.WORLD_W));
    const bottomPad = vw < 1140 ? 80 : 16;
    return { x: vw - w - 16, y: vh - h - bottomPad, w, h };
  }

  _drawMinimap2D(ctx, sim, cam, vw, vh) {
    const r = this.getMinimapRect(vw, vh);
    if (r.w <= 0) return;
    const sx = r.w / M.const.WORLD_W;
    const sy = r.h / M.const.WORLD_H;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 12, 18, 0.88)';
    ctx.fillRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4);
    ctx.strokeStyle = 'rgba(214, 174, 88, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4);
    if (sim.terrain && sim.terrain.canvas) {
      ctx.drawImage(sim.terrain.canvas, r.x, r.y, r.w, r.h);
    }
    const c0 = M.data.FACTIONS[sim.leftFaction].colors.primary;
    const c1 = M.data.FACTIONS[sim.rightFaction].colors.primary;
    for (let i = 0; i < sim.units.length; i++) {
      const u = sim.units[i];
      if (!u.alive) continue;
      ctx.fillStyle = u.side === 0 ? c0 : c1;
      const ps = (u.def.role === 'legendary' || u.def.role === 'unique') ? 3 : 2;
      ctx.fillRect(r.x + u.x * sx - ps * 0.5, r.y + u.y * sy - ps * 0.5, ps, ps);
    }
    const cw = (vw / cam.zoom) * sx;
    const ch = (vh / cam.zoom) * sy;
    const cx = r.x + cam.x * sx - cw * 0.5;
    const cy = r.y + cam.y * sy - ch * 0.5;
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 245, 210, 0.90)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(cx, cy, cw, ch);
    ctx.restore();
    ctx.restore();
  }

  dispose() {
    this.canvas.removeEventListener('webglcontextlost', this._onContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this._onContextRestored);
    if (this._offExtLoaded) this._offExtLoaded();
    this.clearBattleScene();
    this.decalTex.dispose();
    this.shadowBlobTex.dispose();
    if (this.atlasTex) this.atlasTex.dispose();
    if (this.bgTex) this.bgTex.dispose();
    if (this.particleTex) this.particleTex.dispose();
    this._zoneGeoTemplate.dispose();
    this._swGeoTemplate.dispose();
    for (const m of this.zonePool) {
      m.geometry.dispose();
      m.material.dispose();
      this.fxGroup.remove(m);
    }
    this.zonePool.length = 0;
    this._disposeGroup(this.fxGroup);
    this._disposeGroup(this.markerGroup);
    this.renderer.dispose();
  }
}

M.BattleRenderer3D = BattleRenderer3D;
window.dispatchEvent(new CustomEvent('stratrealm:renderer3d-ready'));
