import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export const W = 1080;
export const H = 1920;

export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function ease(t, kind = 'easeInOut') {
  t = clamp(t, 0, 1);
  if (kind === 'linear') return t;
  if (kind === 'easeIn') return t * t * t;
  if (kind === 'easeOut') return 1 - Math.pow(1 - t, 3);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
export function hashRand(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

// ---------- Cohesive 4-Band Toon Shading + Matte Textures + Global Black Ink Outlines ----------
function makeToonGradient() {
  const data = new Uint8Array([
    132, 132, 132, 255,
    176, 176, 176, 255,
    220, 220, 220, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}
export const TOON_GRAD = makeToonGradient();
export const INK_COLOR = '#141414';
export const INK_LINE_MAT = new THREE.LineBasicMaterial({ color: INK_COLOR });

const TEX_CACHE = new Map();
export function makePainterlyTex(key, base, accent, mode = 'noise', repeat = 4) {
  const ck = `${key}_${base}_${accent}_${mode}_${repeat}`;
  if (TEX_CACHE.has(ck)) return TEX_CACHE.get(ck);
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  // Paint subtle tonal detail over pure #FFFFFF so Three.js color*map preserves full true material albedo!
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 256, 256);

  if (mode === 'wood') {
    for (let y = 0; y < 256; y += 32) {
      ctx.fillStyle = '#1E140B'; ctx.globalAlpha = 0.24; ctx.fillRect(0, y, 256, 3);
      ctx.globalAlpha = 0.11;
      for (let s = 0; s < 16; s++) {
        ctx.fillRect(hashRand(y + s) * 200, y + 4 + hashRand(s * 7) * 22, 55 + hashRand(s) * 95, 2);
      }
      if (hashRand(y * 1.3) > 0.55) {
        ctx.strokeStyle = '#1E140B'; ctx.globalAlpha = 0.14;
        ctx.beginPath();
        ctx.ellipse(40 + hashRand(y) * 170, y + 16, 12, 4.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  } else if (mode === 'brick') {
    ctx.fillStyle = '#1C1917';
    for (let row = 0; row < 8; row++) {
      const y = row * 32;
      ctx.globalAlpha = 0.26; ctx.fillRect(0, y, 256, 3);
      const off = (row % 2) * 32;
      for (let x = off; x < 256; x += 64) ctx.fillRect(x, y, 3, 32);
      ctx.globalAlpha = 0.06;
      for (let x = 0; x < 256; x += 64) {
        if (hashRand(row * 13 + x) > 0.5) ctx.fillRect(x + 6, y + 5, 50, 22);
      }
    }
  } else if (mode === 'tile') {
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 3; ctx.globalAlpha = 0.26;
    for (let g = 0; g <= 256; g += 64) {
      ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, 256); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(256, g); ctx.stroke();
    }
    ctx.fillStyle = '#334155'; ctx.globalAlpha = 0.05;
    for (let i = 0; i < 40; i++) {
      ctx.fillRect(hashRand(i * 3) * 240, hashRand(i * 9) * 240, 12, 4);
    }
  } else {
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = '#1E293B';
      ctx.globalAlpha = 0.04 + hashRand(i * 1.9) * 0.08;
      ctx.beginPath();
      ctx.ellipse(
        hashRand(i * 3.1) * 256,
        hashRand(i * 7.3) * 256,
        6 + hashRand(i * 2) * 18,
        4 + hashRand(i * 5) * 10,
        hashRand(i) * 3, 0, Math.PI * 2
      );
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  TEX_CACHE.set(ck, tex);
  return tex;
}

export function toonMat(color, tex = null, opts = {}) {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: TOON_GRAD,
    map: tex || null,
    ...opts,
  });
}

export function matteMat(color, tex = null, roughness = 0.92) {
  return new THREE.MeshStandardMaterial({
    color,
    map: tex || null,
    roughness: Math.max(0.85, roughness),
    metalness: 0.0,
  });
}

export function metalMat(color, roughness = 0.68) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: Math.max(0.55, roughness),
    metalness: 0.28,
  });
}

export function glassMat(color = '#7DD3FC', opacity = 0.40) {
  return new THREE.MeshStandardMaterial({
    color,
    transparent: true,
    opacity,
    roughness: 0.22,
    metalness: 0.1,
  });
}

// Smooth vertex-normal averaging for crack-free inverted-hull outlines on sharp boxes AND curved hulls
export function makeSmoothOutlineGeometry(geometry) {
  const geo = geometry.clone();
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const map = new Map();

  for (let i = 0; i < pos.count; i++) {
    const key = `${Math.round(pos.getX(i) * 2000)}_${Math.round(pos.getY(i) * 2000)}_${Math.round(pos.getZ(i) * 2000)}`;
    let acc = map.get(key);
    if (!acc) { acc = [0, 0, 0]; map.set(key, acc); }
    acc[0] += norm.getX(i);
    acc[1] += norm.getY(i);
    acc[2] += norm.getZ(i);
  }

  const smooth = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const key = `${Math.round(pos.getX(i) * 2000)}_${Math.round(pos.getY(i) * 2000)}_${Math.round(pos.getZ(i) * 2000)}`;
    const acc = map.get(key);
    const len = Math.hypot(acc[0], acc[1], acc[2]) || 1;
    smooth[i * 3] = acc[0] / len;
    smooth[i * 3 + 1] = acc[1] / len;
    smooth[i * 3 + 2] = acc[2] / len;
  }
  geo.setAttribute('aSmoothNormal', new THREE.BufferAttribute(smooth, 3));
  return geo;
}

const HULL_MAT_CACHE = new Map();
export function createInkHullMaterial(thickness = 1.0, inkHex = INK_COLOR) {
  const key = `${thickness.toFixed(2)}_${inkHex}`;
  if (HULL_MAT_CACHE.has(key)) return HULL_MAT_CACHE.get(key);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: true,
    uniforms: {
      uInkColor: { value: new THREE.Color(inkHex) },
      uThickness: { value: thickness },
    },
    vertexShader: `
      attribute vec3 aSmoothNormal;
      uniform float uThickness;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vec3 viewN = normalize(normalMatrix * aSmoothNormal);
        vec4 clipPos = projectionMatrix * mvPos;
        vec2 clipN = (projectionMatrix * vec4(viewN, 0.0)).xy;
        float len2 = length(clipN);
        if (len2 > 1e-5) {
          clipPos.xy += (clipN / len2) * uThickness * 0.0044 * clipPos.w;
        }
        clipPos.z += 0.00022 * clipPos.w;
        gl_Position = clipPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uInkColor;
      void main() {
        gl_FragColor = vec4(uInkColor, 1.0);
      }
    `,
  });
  HULL_MAT_CACHE.set(key, mat);
  return mat;
}

export function addToonOutline(meshOrGroup, opts = {}) {
  const thickness = opts.thickness ?? 1.05;
  const creaseAngle = opts.creaseAngle ?? 30;
  const inkHex = opts.inkColor || INK_COLOR;
  const drawCreases = opts.creases !== false;

  const applyToMesh = (mesh) => {
    if (!mesh.isMesh || mesh.userData.isOutline || mesh.userData.isContactShadow || mesh.userData.hasOutline) return;
    if (mesh.material?.transparent || mesh.material?.side === THREE.BackSide) return;
    mesh.userData.hasOutline = true;

    const hullGeo = makeSmoothOutlineGeometry(mesh.geometry);
    const hull = new THREE.Mesh(hullGeo, createInkHullMaterial(thickness, inkHex));
    hull.userData.isOutline = true;
    hull.renderOrder = 1;
    hull.castShadow = false;
    hull.receiveShadow = false;
    mesh.add(hull);

    if (drawCreases) {
      const edges = new THREE.EdgesGeometry(mesh.geometry, creaseAngle);
      const seg = new THREE.LineSegments(edges, INK_LINE_MAT);
      seg.userData.isOutline = true;
      seg.renderOrder = 2;
      mesh.add(seg);
    }
  };

  if (meshOrGroup.isMesh) applyToMesh(meshOrGroup);
  else meshOrGroup.traverse(applyToMesh);
  return meshOrGroup;
}

export function addOutline(mesh, threshold = 28, thickness = 1.0) {
  return addToonOutline(mesh, { creaseAngle: threshold, thickness });
}

export function toonBox(w, h, d, color, tex = null, outline = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toonMat(color, tex));
  m.castShadow = true;
  m.receiveShadow = true;
  if (outline) addToonOutline(m, { thickness: 1.0, creaseAngle: 26 });
  return m;
}

export function toonCyl(rt, rb, h, seg, color, tex = null, outline = true) {
  const s = Math.max(48, seg || 48);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s), toonMat(color, tex));
  m.castShadow = true;
  m.receiveShadow = true;
  if (outline) addToonOutline(m, { thickness: 1.0, creaseAngle: 45 });
  return m;
}

export function toonSphere(r, color, tex = null, outline = true, segW = 64, segH = 48) {
  const geo = new THREE.SphereGeometry(r, Math.max(48, segW), Math.max(36, segH));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, toonMat(color, tex));
  m.castShadow = true;
  m.receiveShadow = true;
  if (outline) addToonOutline(m, { thickness: 1.0, creases: false });
  return m;
}

// ---------- Strict Grounding, Contact Shadows & Parent-Child Anchoring ----------
let SHADOW_TEX = null;
function getContactShadowTex() {
  if (SHADOW_TEX) return SHADOW_TEX;
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0.0, 'rgba(10,12,18,0.62)');
  g.addColorStop(0.55, 'rgba(10,12,18,0.34)');
  g.addColorStop(1.0, 'rgba(10,12,18,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  SHADOW_TEX = new THREE.CanvasTexture(c);
  return SHADOW_TEX;
}

export function makeGroundContactShadow(rx = 0.65, rz = 0.44, opacity = 0.85) {
  const mat = new THREE.MeshBasicMaterial({
    map: getContactShadowTex(),
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2, rz * 2), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.016;
  m.userData.isContactShadow = true;
  m.renderOrder = 3;
  return m;
}

export function computeContentBox(obj) {
  const box = new THREE.Box3();
  obj.updateMatrixWorld(true);
  obj.traverse((child) => {
    if (child.isMesh && !child.userData.isOutline && !child.userData.isContactShadow && child.geometry) {
      if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
      const b = child.geometry.boundingBox.clone();
      b.applyMatrix4(child.matrixWorld);
      box.union(b);
    }
  });
  return box;
}

export function snapToGround(obj, groundY = 0) {
  const box = computeContentBox(obj);
  if (!box.isEmpty()) {
    obj.position.y += groundY - box.min.y;
  }
  return obj;
}

export function mountOnSurface(child, parent, localPos = [0, 0, 0], snapBottom = true) {
  parent.add(child);
  child.position.set(localPos[0], localPos[1], localPos[2]);
  if (snapBottom) {
    parent.updateMatrixWorld(true);
    const box = new THREE.Box3();
    child.traverse((m) => {
      if (m.isMesh && !m.userData.isOutline && !m.userData.isContactShadow && m.geometry) {
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        const b = m.geometry.boundingBox.clone();
        b.applyMatrix4(m.matrixWorld);
        box.union(b);
      }
    });
    const pWorldY = new THREE.Vector3();
    parent.getWorldPosition(pWorldY);
    const localMinY = box.isEmpty() ? 0 : (box.min.y - (pWorldY.y + localPos[1]));
    child.position.y -= localMinY;
  }
  return child;
}

export function addCornerAOStrip(scene, w, d, x, z, y = 0.014) {
  const aoMat = new THREE.MeshBasicMaterial({
    color: '#0F172A',
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), aoMat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.userData.isContactShadow = true;
  scene.add(m);
  return m;
}

// ---------- Multi-Tone Clustered Foliage & Animated Stylized Toon Water ----------
export function buildFoliageCluster({
  baseColor = '#2E8B57',
  highlightColor = '#52B788',
  shadeColor = '#1B5E3A',
  radius = 1.4,
  seed = 1,
} = {}) {
  const g = new THREE.Group();
  const baseTex = makePainterlyTex('fol', baseColor, shadeColor, 'noise', 2);
  const pods = [
    [0, 0.25, 0, 1.0, baseColor, 1.15, 0.85, 1.05],
    [-0.68, -0.08, 0.25, 0.72, shadeColor, 1.0, 0.78, 1.0],
    [0.68, -0.05, -0.22, 0.75, baseColor, 1.05, 0.80, 0.95],
    [0.12, 0.02, 0.65, 0.66, shadeColor, 0.95, 0.75, 1.05],
    [-0.18, 0.65, -0.08, 0.68, highlightColor, 1.1, 0.82, 0.95],
    [0.42, 0.58, 0.22, 0.55, highlightColor, 1.0, 0.80, 1.0],
  ];
  pods.forEach(([ox, oy, oz, sc, col, sx, sy, sz], i) => {
    const jitter = (hashRand(seed * 19 + i * 7) - 0.5) * 0.14;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(radius * sc, 1), toonMat(col, baseTex));
    m.scale.set(sx + jitter, sy, sz - jitter);
    m.position.set(ox * radius, oy * radius, oz * radius);
    m.rotation.set(hashRand(seed + i) * 0.6, hashRand(seed * 3 + i) * 2.1, 0);
    m.castShadow = true; m.receiveShadow = true;
    addToonOutline(m, { thickness: 1.0, creases: false });
    g.add(m);
  });
  return g;
}

const WATER_MATS = [];
export function createStylizedWaterMaterial(deep = '#123A73', shallow = '#2563EB', foam = '#E0F2FE') {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(deep) },
      uShallow: { value: new THREE.Color(shallow) },
      uFoam: { value: new THREE.Color(foam) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.z += sin(p.x * 0.55 + uTime * 2.2) * 0.08 + cos(p.y * 0.45 + uTime * 1.6) * 0.06;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uFoam;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
      }
      void main() {
        float depthFade = clamp((-vWorldPos.z + 14.0) / 52.0, 0.0, 1.0);
        vec3 waterCol = mix(uShallow, uDeep, depthFade);
        vec2 wp = vWorldPos.xz * 0.24;
        float n1 = noise(wp + vec2(uTime * 0.18, -uTime * 0.10));
        float n2 = noise(wp * 2.3 + vec2(-uTime * 0.22, uTime * 0.14));
        float ripple = n1 * 0.6 + n2 * 0.4;
        float band = smoothstep(0.46, 0.52, ripple);
        waterCol = mix(waterCol, mix(waterCol, uFoam, 0.26), band);
        float crest = smoothstep(0.68, 0.72, ripple) * (1.0 - depthFade * 0.55);
        waterCol = mix(waterCol, uFoam, crest * 0.85);
        gl_FragColor = vec4(waterCol, 1.0);
      }
    `,
  });
  WATER_MATS.push(mat);
  return mat;
}
export function updateWaterShaders(absT) {
  for (const m of WATER_MATS) m.uniforms.uTime.value = absT;
}

// ---------- Warm-vs-Cool Moods + 3-Act Automatic Lighting Profiles + Sky Dome ----------
export const MOODS = {
  daylight: {
    skyTop: '#2952A3', skyMid: '#4E82D1', skyHorizon: '#F5D6A7',
    fogColor: '#9FBCE3', fogDensity: 0.006,
    sunColor: '#FFE5B4', sunInt: 2.3, hemiSky: '#93C5FD', hemiGround: '#4A382B', hemiInt: 0.90,
    sunPos: [16, 26, 14], keyDir: 'left', rimCol: 'rgba(255,228,175,0.45)',
  },
  night: {
    skyTop: '#0B1120', skyMid: '#1E2842', skyHorizon: '#3B4E7A',
    fogColor: '#1B253E', fogDensity: 0.011,
    sunColor: '#93C5FD', sunInt: 1.5, hemiSky: '#637EB8', hemiGround: '#1E293B', hemiInt: 0.78,
    sunPos: [-12, 22, 14], keyDir: 'right', rimCol: 'rgba(255,155,61,0.50)',
  },
  golden_hour: {
    skyTop: '#2E3A6B', skyMid: '#8B5E83', skyHorizon: '#F5A962',
    fogColor: '#E8A87C', fogDensity: 0.007,
    sunColor: '#FFBA70', sunInt: 2.35, hemiSky: '#E9D5FF', hemiGround: '#6B4C38', hemiInt: 0.92,
    sunPos: [14, 13, 16], keyDir: 'left', rimCol: 'rgba(255,204,128,0.52)',
  },
  sunrise: {
    skyTop: '#1E3A8A', skyMid: '#7E57C2', skyHorizon: '#FF9B6A',
    fogColor: '#F5A67E', fogDensity: 0.008,
    sunColor: '#FFBA84', sunInt: 2.2, hemiSky: '#C4B5FD', hemiGround: '#463226', hemiInt: 0.88,
    sunPos: [20, 11, -18], keyDir: 'right', rimCol: 'rgba(255,200,150,0.48)',
  },
  interior: {
    skyTop: '#26211D', skyMid: '#362E28', skyHorizon: '#4D4138',
    fogColor: '#2E2620', fogDensity: 0.009,
    sunColor: '#FFD08E', sunInt: 1.85, hemiSky: '#E7D8C3', hemiGround: '#3E3026', hemiInt: 0.88,
    sunPos: [5, 14, 9], keyDir: 'left', rimCol: 'rgba(255,214,153,0.42)',
  },
  dramatic: {
    skyTop: '#1E293B', skyMid: '#475569', skyHorizon: '#94A3B8',
    fogColor: '#475569', fogDensity: 0.008,
    sunColor: '#E2E8F0', sunInt: 2.25, hemiSky: '#93C5FD', hemiGround: '#334155', hemiInt: 0.80,
    sunPos: [8, 22, 12], keyDir: 'left', rimCol: 'rgba(125,211,252,0.50)',
  },
};

export const ACT_PROFILES = {
  setup: {
    keyMul: 1.05, hemiMul: 1.02, fillMul: 0.78,
    shadowTint: [0.97, 0.99, 1.03], highlightTint: [1.03, 1.01, 0.97],
    contrast: 1.04, saturation: 1.05, vignette: 0.14, spotInt: 0.0,
  },
  escalation: {
    keyMul: 1.10, hemiMul: 0.96, fillMul: 0.68,
    shadowTint: [1.02, 0.96, 0.92], highlightTint: [1.05, 1.00, 0.94],
    contrast: 1.07, saturation: 1.06, vignette: 0.18, spotInt: 2.0,
  },
  climax: {
    keyMul: 1.18, hemiMul: 0.84, fillMul: 0.56,
    shadowTint: [0.90, 0.94, 1.06], highlightTint: [1.04, 1.04, 1.06],
    contrast: 1.10, saturation: 0.96, vignette: 0.24, spotInt: 4.0,
  },
  resolution: {
    keyMul: 1.06, hemiMul: 1.00, fillMul: 0.74,
    shadowTint: [0.98, 0.98, 0.96], highlightTint: [1.04, 1.02, 0.96],
    contrast: 1.04, saturation: 1.05, vignette: 0.16, spotInt: 1.2,
  },
};

export function inferAct(shot, totalDur) {
  if (shot.act && ACT_PROFILES[shot.act]) return shot.act;
  const mid = ((shot.start ?? 0) + (shot.end ?? 2)) * 0.5 / Math.max(1, totalDur);
  if (mid < 0.26) return 'setup';
  if (mid < 0.62) return 'escalation';
  if (mid < 0.86) return 'climax';
  return 'resolution';
}

export function createSkyDome(moodKey) {
  const m = MOODS[moodKey] || MOODS.daylight;
  const geo = new THREE.SphereGeometry(200, 56, 36);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(m.skyTop) },
      midColor: { value: new THREE.Color(m.skyMid) },
      horColor: { value: new THREE.Color(m.skyHorizon) },
      isNight: { value: moodKey === 'night' ? 1.0 : 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor; uniform vec3 midColor; uniform vec3 horColor; uniform float isNight;
      varying vec3 vWorldPos;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
      }
      void main() {
        vec3 d = normalize(vWorldPos);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(horColor, midColor, smoothstep(0.0, 0.34, h));
        col = mix(col, topColor, smoothstep(0.32, 0.88, h));
        // Soft low-contrast stylized pastel cloud bands harmonizing with mood palette (zero dark blotches!)
        vec2 uv = vec2(d.x * 1.4, d.z * 0.9) / (d.y + 0.32);
        float wisp = noise(uv * 0.9) * 0.65 + noise(uv * 2.1 + vec2(3.1, 1.7)) * 0.35;
        float veil = smoothstep(0.45, 0.78, wisp) * smoothstep(0.06, 0.28, h) * (1.0 - smoothstep(0.55, 0.92, h));
        vec3 cloudCol = mix(horColor, vec3(0.98, 0.95, 0.91), isNight > 0.5 ? 0.22 : 0.52);
        col = mix(col, cloudCol, veil * (isNight > 0.5 ? 0.16 : 0.34));
        if (isNight > 0.5) {
          float moon = smoothstep(0.9965, 0.9985, dot(d, normalize(vec3(-0.35, 0.45, -0.8))));
          col += vec3(0.88, 0.94, 1.0) * moon;
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

// ---------- Soft Additive Volumetric Lamp/Flashlight Cones & Glows (Props ONLY, ZERO Character Halo!) ----------
export function makeSoftGlowSprite(hexColor, opacity = 0.42) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const col = new THREE.Color(hexColor);
  const r = Math.round(col.r * 255), g = Math.round(col.g * 255), b = Math.round(col.b * 255);
  const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 126);
  grad.addColorStop(0.0, `rgba(${r},${g},${b},${opacity})`);
  grad.addColorStop(0.45, `rgba(${r},${g},${b},${opacity * 0.35})`);
  grad.addColorStop(1.0, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  return new THREE.Sprite(mat);
}

// ---------- Unified 3-Act Color Grading + Physical Depth-of-Field + Whip-Pan Blur Pass ----------
export class GradeAndDofPass extends Pass {
  constructor(cam) {
    super();
    this.cam = cam;
    this.uniforms = {
      tDiffuse: { value: null },
      tDepth: { value: null },
      uRes: { value: new THREE.Vector2(W, H) },
      uNear: { value: cam.near },
      uFar: { value: cam.far },
      uFocusDist: { value: 6.5 },
      uFocusRange: { value: 3.5 },
      uDofAmount: { value: 0.0 },
      uWhipBlur: { value: 0.0 },
      uShadowTint: { value: new THREE.Vector3(1, 1, 1) },
      uHighlightTint: { value: new THREE.Vector3(1, 1, 1) },
      uContrast: { value: 1.05 },
      uSaturation: { value: 1.04 },
      uSepia: { value: 0.0 },
      uVignette: { value: 0.20 },
    };
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform sampler2D tDepth;
        uniform vec2 uRes;
        uniform float uNear;
        uniform float uFar;
        uniform float uFocusDist;
        uniform float uFocusRange;
        uniform float uDofAmount;
        uniform float uWhipBlur;
        uniform vec3 uShadowTint;
        uniform vec3 uHighlightTint;
        uniform float uContrast;
        uniform float uSaturation;
        uniform float uSepia;
        uniform float uVignette;
        varying vec2 vUv;

        float getViewZ(vec2 uv) {
          float z = texture2D(tDepth, uv).x;
          float ndc = z * 2.0 - 1.0;
          return (2.0 * uNear * uFar) / max(0.0001, (uFar + uNear - ndc * (uFar - uNear)));
        }

        void main() {
          vec4 baseCol = texture2D(tDiffuse, vUv);
          vec3 rgb = baseCol.rgb;

          // Physical Depth-of-Field Bokeh Blur
          if (uDofAmount > 0.005) {
            float vz = getViewZ(vUv);
            float coc = clamp((abs(vz - uFocusDist) - uFocusRange) / max(1.0, uFocusDist * 0.8), 0.0, 1.0) * uDofAmount;
            if (coc > 0.02) {
              vec2 texel = (1.0 / uRes) * coc * 7.5;
              vec3 acc = rgb;
              vec2 offs[8];
              offs[0] = vec2(-0.7, -0.7); offs[1] = vec2(0.7, -0.7);
              offs[2] = vec2(-0.7,  0.7); offs[3] = vec2(0.7,  0.7);
              offs[4] = vec2(-1.0,  0.0); offs[5] = vec2(1.0,  0.0);
              offs[6] = vec2( 0.0, -1.0); offs[7] = vec2(0.0,  1.0);
              for (int i = 0; i < 8; i++) acc += texture2D(tDiffuse, clamp(vUv + offs[i] * texel, vec2(0.002), vec2(0.998))).rgb;
              rgb = acc / 9.0;
            }
          }

          // Whip-pan horizontal motion smear
          if (uWhipBlur > 0.005) {
            vec3 acc = vec3(0.0);
            float span = uWhipBlur * 0.036;
            for (int k = -3; k <= 3; k++) {
              acc += texture2D(tDiffuse, clamp(vUv + vec2(float(k) * span * 0.33, 0.0), vec2(0.002), vec2(0.998))).rgb;
            }
            rgb = acc / 7.0;
          }

          // 3-Act Shadow/Highlight Split Grading
          float lum = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
          vec3 tint = mix(uShadowTint, uHighlightTint, smoothstep(0.15, 0.85, lum));
          rgb *= tint;

          // Saturation & contrast
          float l2 = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
          rgb = mix(vec3(l2), rgb, uSaturation);
          rgb = clamp((rgb - 0.5) * uContrast + 0.5, 0.0, 1.0);

          // Optional sepia flashback wash
          if (uSepia > 0.01) {
            vec3 sep = vec3(
              dot(rgb, vec3(0.393, 0.769, 0.189)),
              dot(rgb, vec3(0.349, 0.686, 0.168)),
              dot(rgb, vec3(0.272, 0.534, 0.131))
            );
            rgb = mix(rgb, sep, uSepia);
          }

          // Soft photographic edge vignette
          float d = distance(vUv, vec2(0.5, 0.48));
          float vig = smoothstep(0.42, 0.92, d) * uVignette;
          rgb *= (1.0 - vig);

          gl_FragColor = vec4(rgb, baseCol.a);
        }
      `,
    });
    this._fsQuad = new FullScreenQuad(this.material);
  }

  render(renderer, writeBuffer, readBuffer) {
    this.uniforms.tDiffuse.value = readBuffer.texture;
    this.uniforms.tDepth.value = readBuffer.depthTexture || null;
    this.uniforms.uNear.value = this.cam.near;
    this.uniforms.uFar.value = this.cam.far;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this._fsQuad.render(renderer);
  }

  dispose() {
    this.material.dispose();
    this._fsQuad.dispose();
  }
}
