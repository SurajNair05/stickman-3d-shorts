import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  lerp,
  clamp,
  ease,
  makePainterlyTex,
  toonMat,
  matteMat,
  metalMat,
  glassMat,
  addToonOutline,
  toonBox,
  toonCyl,
  makeGroundContactShadow,
  makeSoftGlowSprite,
  buildFoliageCluster,
  snapToGround,
} from './toon_core.mjs';

const gltfLoader = new GLTFLoader();

// Helper: Paint crisp diegetic typography/graphics onto an in-world 3D prop face
function makeLabelCanvasTex(width, height, bgHex, borderHex, lines = [], mode = 'sign') {
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  const ctx = c.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, width, height);

  if (mode === 'newspaper') {
    ctx.fillStyle = '#141414';
    ctx.fillRect(16, 18, width - 32, 6);
    ctx.fillRect(16, 78, width - 32, 4);
    ctx.fillStyle = '#E2E8F0';
    for (let ry = 165; ry < height - 24; ry += 18) {
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(22, ry, (width - 64) * 0.44, 8);
      ctx.fillRect(width * 0.52, ry, (width - 64) * 0.42, 8);
    }
  } else if (mode === 'calendar') {
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(0, 0, width, height * 0.28);
  } else if (mode === 'screen') {
    ctx.strokeStyle = 'rgba(56,189,248,0.18)';
    ctx.lineWidth = 2;
    for (let y = 32; y < height; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke(); }
    for (let x = 32; x < width; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke(); }
  }

  if (borderHex) {
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, width - 16, height - 16);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((ln, idx) => {
    const text = typeof ln === 'string' ? ln : (ln.text || '');
    const col = ln.color || (mode === 'screen' ? '#38BDF8' : mode === 'calendar' && idx === 0 ? '#FFFFFF' : '#141414');
    const size = ln.size || (lines.length === 1 ? 48 : idx === 0 ? 34 : 44);
    const yPos = ln.y ?? (height * (idx + 1) / (lines.length + 1));
    ctx.font = `900 ${size}px "Montserrat Black", "Segoe UI Black", sans-serif`;
    ctx.fillStyle = col;
    ctx.fillText(text, width * 0.5, yPos, width - 44);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildStylizedBuilding(w, h, d, wallCol, roofCol, litWindows = false) {
  const g = new THREE.Group();
  const wallTex = makePainterlyTex('bld', wallCol, '#2A2522', 'brick', 2);
  const body = toonBox(w, h, d, wallCol, wallTex, true);
  body.position.y = h * 0.5;
  g.add(body);
  const roof = toonBox(w + 0.35, 0.38, d + 0.35, roofCol || '#334155', null, true);
  roof.position.y = h + 0.19;
  g.add(roof);
  const winMat = litWindows
    ? new THREE.MeshBasicMaterial({ color: '#FFE08A' })
    : toonMat('#6BA3D6');
  const rows = Math.max(2, Math.floor(h / 2.2));
  for (let r = 0; r < rows; r++) {
    for (const wx of [-w * 0.25, w * 0.25]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.05, 0.12), winMat);
      win.position.set(wx, 1.6 + r * 2.0, d * 0.5 + 0.02);
      addToonOutline(win, { thickness: 0.9 });
      g.add(win);
      const sill = toonBox(0.86, 0.14, 0.2, '#CBD5E1', null, true);
      sill.position.set(wx, 1.05 + r * 2.0, d * 0.5 + 0.04);
      g.add(sill);
    }
  }
  return g;
}

export function buildStylizedTree(foliageCol = '#3CA368', bare = false) {
  const g = new THREE.Group();
  const barkTex = makePainterlyTex('bark', '#6B4C35', '#3B2618', 'wood', 2);
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    pts.push(new THREE.Vector2(lerp(0.58, 0.22, t) + Math.pow(1 - t, 3) * 0.28, t * 4.4));
  }
  const trunk = new THREE.Mesh(new THREE.LatheGeometry(pts, 12), toonMat('#75533A', barkTex));
  trunk.castShadow = true; trunk.receiveShadow = true;
  addToonOutline(trunk, { thickness: 1.0, creaseAngle: 35 });
  g.add(trunk);
  if (bare) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      const br = toonCyl(0.06, 0.16, 1.25, 7, '#6B4C35', barkTex);
      br.position.set(Math.cos(a) * 0.34, 4.3, Math.sin(a) * 0.34);
      br.rotation.z = -Math.cos(a) * 0.72; br.rotation.x = Math.sin(a) * 0.72;
      g.add(br);
    }
  } else {
    const hi = foliageCol === '#E86A28' ? '#FB923C' : foliageCol === '#F2A33C' ? '#FCD34D' : '#52B788';
    const sh = foliageCol === '#E86A28' ? '#9A3412' : foliageCol === '#F2A33C' ? '#B45309' : '#1B5E3A';
    const canopy = buildFoliageCluster({ baseColor: foliageCol, highlightColor: hi, shadeColor: sh, radius: 1.65, seed: 7 });
    canopy.position.set(0, 4.7, 0);
    g.add(canopy);
  }
  g.add(makeGroundContactShadow(1.3, 0.95, 0.65));
  return g;
}

export function buildPalmTree(p) {
  const g = new THREE.Group();
  const barkTex = makePainterlyTex('pbark', '#9C6B43', '#6E4728', 'wood', 2);
  const segs = 6;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const cyl = toonCyl(lerp(0.24, 0.13, t0), lerp(0.28, 0.16, t0), 0.72, 9, '#9C6B43', barkTex);
    cyl.position.set(Math.sin(t0 * 1.1) * 0.35, 0.35 + i * 0.62, 0);
    cyl.rotation.z = -Math.cos(t0 * 0.9) * 0.12;
    g.add(cyl);
  }
  const topX = Math.sin(1.0) * 0.35, topY = 0.35 + segs * 0.62 - 0.12;
  const frondMat = toonMat(p.color || '#2E8B57');
  // Curved organic tapered frond blade extruded along arched profile
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.quadraticCurveTo(0.85, 0.42, 1.85, -0.38);
  bladeShape.quadraticCurveTo(0.92, 0.18, 0, -0.10);
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.42, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 });
  bladeGeo.translate(0, 0, -0.21);

  for (let f = 0; f < 6; f++) {
    const a = (f / 6) * Math.PI * 2 + 0.3;
    const fg = new THREE.Group();
    fg.position.set(topX, topY, 0);
    fg.rotation.y = a;
    const frond = new THREE.Mesh(bladeGeo, frondMat);
    frond.castShadow = true;
    addToonOutline(frond, { thickness: 0.9, creases: false });
    fg.add(frond);
    g.add(fg);
  }
  for (const [cx, cz] of [[0.14, 0.12], [-0.12, -0.14]]) {
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), toonMat('#4D321C'));
    nut.position.set(topX + cx, topY - 0.18, cz);
    addToonOutline(nut, { thickness: 0.85, creases: false });
    g.add(nut);
  }
  return g;
}

export function buildIslandDome(p) {
  const g = new THREE.Group();
  const r = p.radius || 2.8;
  const sand = toonCyl(r * 0.94, r * 1.16, 0.44, 18, '#E5C78E', makePainterlyTex('islsnd', '#E5C78E', '#C4A060', 'noise', 2));
  sand.position.y = 0.22; g.add(sand);
  const hill = buildFoliageCluster({ baseColor: '#2E8B57', highlightColor: '#52B788', shadeColor: '#1B5E3A', radius: r * 0.65, seed: 11 });
  hill.scale.set(1.1, 0.65, 1.0); hill.position.y = 0.72; g.add(hill);
  for (const [px, pz, sc] of [[-0.45, 0.25, 0.48], [0.55, -0.25, 0.44]]) {
    const pt = buildPalmTree({ color: '#3CA368' });
    pt.scale.setScalar(sc); pt.position.set(px, 0.88, pz); g.add(pt);
  }
  return g;
}

export function buildTrafficLight(activeState = 'red') {
  const g = new THREE.Group();
  const housing = toonBox(0.72, 2.05, 0.68, '#D99B26', null, true);
  g.add(housing);
  const states = [
    { name: 'red', y: 0.62, on: '#EF4444', off: '#5C1B1B' },
    { name: 'yellow', y: 0.0, on: '#F59E0B', off: '#5C4415' },
    { name: 'green', y: -0.62, on: '#22C55E', off: '#17492A' },
  ];
  for (const st of states) {
    const isLit = st.name === activeState;
    const visor = toonBox(0.46, 0.14, 0.24, '#1E293B', null, true);
    visor.position.set(0, st.y + 0.22, 0.42);
    g.add(visor);
    const lamp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.19, 0.12, 16),
      isLit ? new THREE.MeshBasicMaterial({ color: st.on }) : toonMat(st.off)
    );
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(0, st.y, 0.35);
    addToonOutline(lamp, { thickness: 0.9 });
    g.add(lamp);
    if (isLit) {
      const halo = makeSoftGlowSprite(st.on, 0.50);
      halo.scale.set(1.4, 1.4, 1); halo.position.set(0, st.y, 0.52); g.add(halo);
    }
  }
  return g;
}

export function buildCartoonCar(p) {
  const g = new THREE.Group();
  const col = p.color || '#D9433B';
  const bodyMat = toonMat(col);

  const lowerShape = new THREE.Shape();
  lowerShape.moveTo(-1.58, 0.30); lowerShape.lineTo(1.58, 0.30);
  lowerShape.quadraticCurveTo(1.74, 0.68, 1.48, 0.94);
  lowerShape.lineTo(-1.54, 0.94);
  lowerShape.quadraticCurveTo(-1.70, 0.58, -1.58, 0.30);

  const lowerGeo = new THREE.ExtrudeGeometry(lowerShape, { depth: 1.42, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.07, bevelSegments: 2 });
  lowerGeo.translate(0, 0, -0.71);
  const lowerMesh = new THREE.Mesh(lowerGeo, bodyMat);
  lowerMesh.castShadow = true; lowerMesh.receiveShadow = true;
  addToonOutline(lowerMesh, { thickness: 1.05 });
  g.add(lowerMesh);

  const roof = toonBox(1.22, 0.12, 1.38, col, null, true);
  roof.position.set(-0.22, 1.56, 0); g.add(roof);
  for (const px of [-0.78, 0.36]) {
    for (const pz of [-0.62, 0.62]) {
      const pillar = toonBox(0.11, 0.62, 0.11, col, null, true);
      pillar.position.set(px, 1.24, pz);
      pillar.rotation.z = px > 0 ? 0.28 : -0.22;
      g.add(pillar);
    }
  }
  const seatBack = toonBox(0.14, 0.52, 0.56, '#334155', null, true);
  seatBack.position.set(-0.56, 1.18, 0.0); g.add(seatBack);

  // Genuine 3D Driver Head + Torso physically seated INSIDE cabin
  if (p.driver_expr) {
    const drvBody = toonCyl(0.18, 0.20, 0.36, 10, p.driver_color || '#1E293B');
    drvBody.position.set(-0.20, 1.08, 0); g.add(drvBody);
    const drvHead = new THREE.Mesh(new THREE.SphereGeometry(0.20, 14, 12), toonMat('#FAF6EB'));
    drvHead.position.set(-0.18, 1.36, 0);
    addToonOutline(drvHead, { thickness: 0.9, creases: false });
    g.add(drvHead);
  }

  const wMat = glassMat('#7DD3FC', 0.34);
  const windF = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 1.22), wMat);
  windF.position.set(0.45, 1.25, 0); windF.rotation.z = 0.44; g.add(windF);
  const windB = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.54, 1.22), wMat);
  windB.position.set(-0.88, 1.25, 0); windB.rotation.z = -0.36; g.add(windB);
  for (const wz of [-0.66, 0.66]) {
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.48, 0.04), wMat);
    sideGlass.position.set(-0.22, 1.26, wz); g.add(sideGlass);
  }

  for (const bx of [1.66, -1.66]) {
    const bmp = toonBox(0.18, 0.20, 1.48, '#334155', null, true);
    bmp.position.set(bx, 0.38, 0); g.add(bmp);
  }

  const wheelMat = toonMat('#1E293B');
  const hubMat = metalMat('#CBD5E1', 0.65);
  const wheelNodes = [];
  for (const wx of [-0.94, 0.94]) {
    for (const wz of [-0.74, 0.74]) {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.34, wz);
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 14), wheelMat);
      w.rotation.x = Math.PI / 2; addToonOutline(w, { thickness: 1.0 });
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.24, 10), hubMat);
      hub.rotation.x = Math.PI / 2;
      const spoke = toonBox(0.24, 0.05, 0.26, '#475569', null, false);
      wg.add(w, hub, spoke);
      g.add(wg);
      wheelNodes.push(wg);
    }
  }
  g.userData.wheels = wheelNodes;

  for (const hz of [-0.46, 0.46]) {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), new THREE.MeshBasicMaterial({ color: '#FEF08A' }));
    hl.position.set(1.62, 0.66, hz); g.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.16, 0.24), new THREE.MeshBasicMaterial({ color: '#EF4444' }));
    tl.position.set(-1.62, 0.72, hz); g.add(tl);
  }
  if (p.police_car) {
    const base = toonBox(0.36, 0.08, 1.0, '#1E293B', null, true);
    base.position.set(-0.22, 1.66, 0); g.add(base);
    const barL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.15, 0.44), new THREE.MeshBasicMaterial({ color: '#EF4444' }));
    barL.position.set(-0.22, 1.74, -0.25); addToonOutline(barL, { thickness: 0.8 });
    const barR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.15, 0.44), new THREE.MeshBasicMaterial({ color: '#3B82F6' }));
    barR.position.set(-0.22, 1.74, 0.25); addToonOutline(barR, { thickness: 0.8 });
    g.add(barL, barR);
  }

  g.add(makeGroundContactShadow(1.85, 1.05, 0.75));
  const dest = p.move_to || p.to;
  if (dest && p.pos && !p.rot) {
    const dx = dest[0] - p.pos[0], dz = dest[2] - p.pos[2];
    if (Math.hypot(dx, dz) > 0.05) g.rotation.y = Math.atan2(-dz, dx);
  }
  return g;
}

export function buildWarship3D(p) {
  const g = new THREE.Group();
  const rock = p.rock_paint === true;
  const camo = Number(p.camo_level ?? 0);
  const hullCol = rock ? '#6D6862' : (p.color || '#8596AB');
  const hullTex = makePainterlyTex(rock ? 'rockhull' : 'stlhull', hullCol, rock ? '#44403C' : '#526275', 'noise', 3);

  const shape = new THREE.Shape();
  shape.moveTo(-4.4, -1.05); shape.lineTo(2.4, -1.05);
  shape.quadraticCurveTo(4.1, -0.75, 4.9, 0.0);
  shape.quadraticCurveTo(4.1, 0.75, 2.4, 1.05);
  shape.lineTo(-4.4, 1.05); shape.closePath();
  const hullGeo = new THREE.ExtrudeGeometry(shape, { depth: 1.35, bevelEnabled: true, bevelThickness: 0.10, bevelSize: 0.08, bevelSegments: 2 });
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.translate(0, 1.35, 0);
  const hull = new THREE.Mesh(hullGeo, toonMat(hullCol, hullTex));
  hull.castShadow = true; hull.receiveShadow = true;
  addToonOutline(hull, { thickness: 1.05 });
  g.add(hull);

  if (!rock) {
    const wl = toonBox(7.8, 0.22, 2.16, '#DC2626', null, false);
    wl.position.set(-0.3, 0.16, 0); g.add(wl);
    for (const px of [-2.4, -1.1, 0.2, 1.5]) {
      for (const pz of [-1.08, 1.08]) {
        const ph = toonCyl(0.11, 0.11, 0.08, 10, '#E2E8F0');
        ph.rotation.x = Math.PI / 2; ph.position.set(px, 0.95, pz); g.add(ph);
      }
    }
  }

  const deck = toonBox(7.2, 0.16, 1.85, rock ? '#57534E' : '#475569', null, true);
  deck.position.set(-0.4, 1.48, 0); g.add(deck);
  const bridge = toonBox(2.2, 1.45, 1.45, hullCol, hullTex, true);
  bridge.position.set(-0.6, 2.25, 0); g.add(bridge);
  const funnel = toonCyl(0.32, 0.36, 1.4, 12, '#334155');
  funnel.position.set(-1.95, 2.4, 0); g.add(funnel);
  const mast = toonCyl(0.06, 0.09, 2.8, 8, '#1E293B');
  mast.position.set(-0.3, 3.8, 0); g.add(mast);

  for (const tx of [2.1, -3.2]) {
    const tur = toonBox(0.85, 0.55, 0.85, hullCol, null, true);
    tur.position.set(tx, 1.78, 0); g.add(tur);
    const bar = toonCyl(0.08, 0.11, 1.35, 8, '#1E293B');
    bar.rotation.z = tx > 0 ? -Math.PI / 2 + 0.12 : Math.PI / 2 - 0.12;
    bar.position.set(tx + (tx > 0 ? 0.72 : -0.72), 1.86, 0);
    g.add(bar);
  }

  if (camo >= 1) {
    const c1 = buildFoliageCluster({ baseColor: '#3CA368', radius: 0.52, seed: 3 });
    c1.position.set(2.15, 2.15, 0); g.add(c1);
  }
  if (camo >= 2) {
    for (const [bx, by, bz, r] of [[0.6, 1.9, 0.4, 0.72], [-2.0, 2.0, 0.3, 0.78]]) {
      const m = buildFoliageCluster({ baseColor: '#2E8B57', radius: r, seed: 5 });
      m.position.set(bx, by, bz); g.add(m);
    }
  }
  if (camo >= 3) {
    for (const [bx, by, bz, r] of [[-0.5, 2.8, 0, 1.25], [1.7, 2.0, 0.25, 0.95], [-2.4, 2.2, -0.2, 1.0]]) {
      const b = buildFoliageCluster({ baseColor: '#2E8B57', radius: r, seed: 9 });
      b.position.set(bx, by, bz); g.add(b);
    }
    for (const [px, py, pz, sc] of [[0.9, 2.2, 0.3, 0.55], [-0.8, 3.2, -0.2, 0.62]]) {
      const pt = buildPalmTree({ color: '#4CAF50' });
      pt.scale.setScalar(sc); pt.position.set(px, py, pz); g.add(pt);
    }
  }

  const dest = p.move_to || p.to;
  if (dest && p.pos && !p.rot) {
    const dx = dest[0] - p.pos[0], dz = dest[2] - p.pos[2];
    if (Math.hypot(dx, dz) > 0.05) g.rotation.y = Math.atan2(-dz, dx);
  }
  return g;
}

export function buildPlane3D(p) {
  const g = new THREE.Group();
  const col = p.color || '#6B7280';
  const fuse = toonBox(2.9, 0.58, 0.58, col, null, true);
  g.add(fuse);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.85, 10), toonMat('#334155'));
  nose.rotation.z = -Math.PI / 2; nose.position.set(1.85, 0, 0);
  addToonOutline(nose, { thickness: 0.95 }); g.add(nose);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 0.44), glassMat('#BAE6FD', 0.48));
  canopy.position.set(0.25, 0.42, 0); g.add(canopy);
  const wing = toonBox(1.05, 0.10, 4.4, col, null, true);
  wing.position.set(0.35, -0.05, 0); g.add(wing);
  const tailW = toonBox(0.55, 0.08, 1.55, col, null, true);
  tailW.position.set(-1.35, 0.08, 0); g.add(tailW);
  const vFin = toonBox(0.65, 0.72, 0.08, col, null, true);
  vFin.position.set(-1.35, 0.45, 0); g.add(vFin);
  const redMat = toonMat('#DC2626');
  for (const wz of [-1.45, 1.45]) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.13, 14), redMat);
    r.position.set(0.35, -0.04, wz); g.add(r);
  }
  const propG = new THREE.Group();
  propG.position.set(2.30, 0, 0);
  propG.add(toonBox(0.06, 1.45, 0.14, '#1E293B', null, false));
  propG.add(toonBox(0.06, 0.14, 1.45, '#1E293B', null, false));
  g.add(propG);
  g.userData.propeller = propG;

  const dest = p.move_to || p.to;
  if (dest && p.pos && !p.rot) {
    const dx = dest[0] - p.pos[0], dz = dest[2] - p.pos[2];
    if (Math.hypot(dx, dz) > 0.05) g.rotation.y = Math.atan2(-dz, dx);
  }
  return g;
}

export function buildClockDialMesh(radius = 0.45, color = '#FAF6EB', rimColor = '#D97706', minAng = -1.1, hourAng = 0.8) {
  const cg = new THREE.Group();
  const rim = toonCyl(radius * 1.12, radius * 1.12, 0.14, 18, rimColor);
  rim.rotation.x = Math.PI / 2; cg.add(rim);
  const face = toonCyl(radius * 0.96, radius * 0.96, 0.16, 18, color, null, false);
  face.rotation.x = Math.PI / 2; cg.add(face);
  for (let i = 0; i < 4; i++) {
    const ta = (i / 4) * Math.PI * 2;
    const tk = toonBox(radius * 0.08, radius * 0.18, 0.03, '#334155', null, false);
    tk.position.set(Math.sin(ta) * radius * 0.78, Math.cos(ta) * radius * 0.78, 0.09);
    tk.rotation.z = -ta; cg.add(tk);
  }
  const handG = new THREE.Group(); handG.position.z = 0.09;
  const hPivot = new THREE.Group(); hPivot.rotation.z = hourAng;
  const hHand = toonBox(radius * 0.09, radius * 0.46, 0.04, '#141414', null, false);
  hHand.position.y = radius * 0.21; hPivot.add(hHand);
  const mPivot = new THREE.Group(); mPivot.rotation.z = minAng;
  const mHand = toonBox(radius * 0.06, radius * 0.72, 0.04, '#141414', null, false);
  mHand.position.y = radius * 0.34; mPivot.add(mHand);
  const pin = toonCyl(radius * 0.08, radius * 0.08, 0.06, 8, '#B45309', null, false);
  pin.rotation.x = Math.PI / 2; pin.position.z = 0.02;
  handG.add(hPivot, mPivot, pin);
  cg.add(handG);
  cg.userData.minHand = mPivot;
  cg.userData.hourHand = hPivot;
  return cg;
}

export function buildPocketWatch3D(p) {
  const g = new THREE.Group();
  const r = p.radius || 0.78;
  const casing = toonCyl(r, r, 0.28, 20, '#EAB308');
  casing.rotation.x = Math.PI / 2; g.add(casing);
  const bow = new THREE.Mesh(new THREE.TorusGeometry(r * 0.26, 0.06, 8, 12), toonMat('#CA8A04'));
  bow.position.y = r + r * 0.28; addToonOutline(bow, { thickness: 0.9 }); g.add(bow);
  const winder = toonCyl(r * 0.14, r * 0.14, 0.22, 10, '#B45309');
  winder.position.y = r + 0.06; g.add(winder);
  const dial = buildClockDialMesh(r * 0.85, '#FAF6EB', '#CA8A04');
  dial.position.z = 0.08; g.add(dial);
  g.userData.clockDial = dial;
  return g;
}

export function buildGrandfatherClock3D() {
  const g = new THREE.Group();
  const wood = makePainterlyTex('gfclk', '#6E4423', '#3D2411', 'wood', 2);
  const base = toonBox(0.95, 0.65, 0.65, '#6E4423', wood, true); base.position.y = 0.32; g.add(base);
  const trunk = toonBox(0.78, 1.55, 0.56, '#7C4D2B', wood, true); trunk.position.y = 1.42; g.add(trunk);
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.95, 0.05), glassMat('#BAE6FD', 0.35));
  win.position.set(0, 1.42, 0.29); g.add(win);
  const hood = toonBox(0.95, 0.82, 0.68, '#5C381C', wood, true); hood.position.y = 2.60; g.add(hood);
  const dial = buildClockDialMesh(0.32, '#FAF6EB', '#EAB308');
  dial.position.set(0, 2.60, 0.32); g.add(dial);
  g.userData.clockDial = dial;
  g.add(makeGroundContactShadow(0.65, 0.45, 0.65));
  return g;
}

// Upgraded True 3D Cel-Shaded Skeleton (replaces flat 2D billboard)
function buildSkeleton3D(p) {
  const g = new THREE.Group();
  const boneCol = '#E6DFCF';
  if (p.stand) {
    const base = toonBox(0.85, 0.08, 0.85, '#475569'); base.position.y = 0.04; g.add(base);
    const pole = toonCyl(0.03, 0.03, 2.35, 8, '#475569'); pole.position.set(0, 1.2, -0.18); g.add(pole);
  }
  const spine = toonCyl(0.05, 0.06, 0.72, 8, boneCol); spine.position.y = 1.38; g.add(spine);
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.18 - i * 0.015, 0.025, 6, 12), toonMat(boneCol));
    rib.rotation.x = Math.PI / 2; rib.scale.set(1.2, 0.7, 1); rib.position.y = 1.62 - i * 0.11;
    addToonOutline(rib, { thickness: 0.75, creases: false }); g.add(rib);
  }
  const pelvis = toonBox(0.32, 0.14, 0.18, boneCol); pelvis.position.y = 1.02; g.add(pelvis);
  for (const lx of [-0.11, 0.11]) {
    const leg = toonCyl(0.035, 0.03, 0.96, 8, boneCol); leg.position.set(lx, 0.50, 0); g.add(leg);
  }
  for (const ax of [-0.24, 0.24]) {
    const arm = toonCyl(0.03, 0.028, 0.68, 8, boneCol); arm.position.set(ax, 1.38, 0); arm.rotation.z = ax > 0 ? 0.18 : -0.18; g.add(arm);
  }
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), toonMat(boneCol));
  skull.position.y = 1.94; addToonOutline(skull, { thickness: 0.95, creases: false }); g.add(skull);
  const jaw = toonBox(0.18, 0.11, 0.16, boneCol); jaw.position.set(0, 1.79, 0.06); g.add(jaw);
  for (const ex of [-0.07, 0.07]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), toonMat('#141414', null));
    eye.position.set(ex, 1.95, 0.16); g.add(eye);
  }
  g.add(makeGroundContactShadow(0.55, 0.40, 0.68));
  return g;
}

function buildBonePile3D() {
  const g = new THREE.Group();
  for (const [bx, bz, ry] of [[-0.25, 0.1, 0.4], [0.22, -0.05, -0.5], [0.0, 0.18, 1.3]]) {
    const bone = toonCyl(0.04, 0.04, 0.68, 8, '#E4DEC9');
    bone.rotation.z = Math.PI / 2; bone.rotation.y = ry; bone.position.set(bx, 0.05, bz);
    g.add(bone);
  }
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), toonMat('#E4DEC9'));
  skull.position.set(0.14, 0.18, 0.0); addToonOutline(skull, { thickness: 0.95, creases: false }); g.add(skull);
  g.add(makeGroundContactShadow(0.6, 0.45, 0.65));
  return g;
}

export function buildTapedBox(w, h, d, col = '#C69766', label = null) {
  const g = new THREE.Group();
  const faceTex = label
    ? makeLabelCanvasTex(256, 256, col, '#4D321C', [{ text: label, size: 38, color: '#141414' }])
    : makePainterlyTex('bx', col, '#8F6339', 'noise', 1);
  const bx = toonBox(w, h, d, col, faceTex, true);
  bx.position.y = h * 0.5; g.add(bx);
  const tape = toonBox(w + 0.02, 0.04, d * 0.22, '#E5D3B3', null, false);
  tape.position.y = h + 0.01; g.add(tape);
  g.add(makeGroundContactShadow(w * 0.62, d * 0.62, 0.55));
  return g;
}

// ---------- Diegetic In-World Storytelling Props (Replaces ALL Floating HUD Banners!) ----------
function buildDiegeticProp(kind, p) {
  const g = new THREE.Group();
  if (kind === 'wall_sign' || kind === 'plaque') {
    const w = p.width || 2.8, h = p.height || 1.05;
    const frame = toonBox(w + 0.18, h + 0.18, 0.14, p.frame_color || '#78350F', null, true);
    const tex = makeLabelCanvasTex(512, 224, p.bg_color || '#FEF3C7', p.border_color || '#92400E', p.lines || [{ text: p.text || 'SIGN', size: 48 }], 'sign');
    const board = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), toonMat('#FFFFFF', tex));
    board.position.z = 0.07; g.add(frame, board);
  } else if (kind === 'newspaper') {
    const tex = makeLabelCanvasTex(384, 480, '#F5F2EB', '#1E293B', p.lines || [{ text: p.masthead || 'THE TIMES', size: 34 }, { text: p.text || 'BREAKING NEWS', size: 40, color: '#991B1B' }], 'newspaper');
    const paper = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.15, 0.04), toonMat('#FFFFFF', tex));
    paper.rotation.x = -0.35; paper.position.y = 0.52;
    addToonOutline(paper, { thickness: 0.9 }); g.add(paper);
  } else if (kind === 'stamped_document') {
    const tex = makeLabelCanvasTex(384, 512, '#FAF6EB', '#475569', p.lines || [{ text: 'CASE REPORT', size: 32, y: 80 }, { text: p.text || 'VERIFIED', size: 46, color: '#DC2626', y: 260 }], 'sign');
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.03, 1.4), toonMat('#FFFFFF', tex));
    sheet.position.y = 0.02; addToonOutline(sheet, { thickness: 0.85 }); g.add(sheet);
    const stampMesh = new THREE.Group();
    const handle = toonCyl(0.08, 0.10, 0.28, 10, '#78350F'); handle.position.y = 0.20;
    const pad = toonBox(0.45, 0.08, 0.24, '#DC2626'); pad.position.y = 0.04;
    stampMesh.add(handle, pad);
    stampMesh.position.set(0, p.stamp_at !== undefined ? 0.55 : 0.04, 0.1);
    g.add(stampMesh);
    g.userData.stampMesh = stampMesh;
  } else if (kind === 'wall_calendar') {
    const tex = makeLabelCanvasTex(320, 384, '#FAF6EB', '#141414', p.lines || [{ text: p.month || '1892', size: 42 }, { text: p.text || 'MAY', size: 68 }], 'calendar');
    const cal = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.25, 0.08), toonMat('#FFFFFF', tex));
    addToonOutline(cal, { thickness: 0.95 }); g.add(cal);
  } else if (kind === 'monitor_screen') {
    const casing = toonBox(2.2, 1.45, 0.24, '#334155', null, true);
    const tex = makeLabelCanvasTex(512, 320, '#0F172A', '#0284C7', p.lines || [{ text: p.text || 'SYSTEM ONLINE', size: 42, color: '#38BDF8' }], 'screen');
    const scr = new THREE.Mesh(new THREE.BoxGeometry(1.94, 1.18, 0.04), new THREE.MeshBasicMaterial({ map: tex }));
    scr.position.z = 0.12; g.add(casing, scr);
  } else if (kind === 'gauge_dial') {
    const dial = buildClockDialMesh(p.radius || 0.72, '#FAF6EB', '#475569', p.needle_from ?? -0.8, 0.4);
    g.add(dial);
    g.userData.clockDial = dial;
  }
  return g;
}

// ---------- Visual Metaphor Cutaway Mechanism Props ----------
function buildMetaphorProp(kind, p) {
  const g = new THREE.Group();
  if (kind === 'balance_scale') {
    const base = toonBox(1.4, 0.18, 0.8, '#4D321C', null, true); base.position.y = 0.09; g.add(base);
    const pillar = toonCyl(0.10, 0.14, 1.9, 10, '#D97706'); pillar.position.y = 1.05; g.add(pillar);
    const beamPivot = new THREE.Group(); beamPivot.position.y = 1.95;
    const beam = toonBox(2.6, 0.12, 0.14, '#EAB308', null, true); beamPivot.add(beam);
    for (const [px, col] of [[-1.15, '#DC2626'], [1.15, '#2563EB']]) {
      const chain = toonCyl(0.025, 0.025, 0.65, 6, '#334155'); chain.position.set(px, -0.35, 0); beamPivot.add(chain);
      const pan = toonCyl(0.45, 0.25, 0.12, 12, '#FACC15'); pan.position.set(px, -0.70, 0); beamPivot.add(pan);
      const weight = toonBox(0.38, 0.34, 0.38, col, null, true); weight.position.set(px, -0.48, 0); beamPivot.add(weight);
    }
    g.add(beamPivot);
    g.userData.pivotBeam = beamPivot;
  } else if (kind === 'gear_cluster') {
    const makeGear = (rad, teeth, col) => {
      const gg = new THREE.Group();
      const body = toonCyl(rad, rad, 0.18, 16, col); body.rotation.x = Math.PI / 2; gg.add(body);
      for (let i = 0; i < teeth; i++) {
        const a = (i / teeth) * Math.PI * 2;
        const tooth = toonBox(rad * 0.26, rad * 0.28, 0.18, col);
        tooth.position.set(Math.cos(a) * rad * 1.04, Math.sin(a) * rad * 1.04, 0);
        tooth.rotation.z = a; gg.add(tooth);
      }
      const hole = toonCyl(rad * 0.24, rad * 0.24, 0.22, 10, '#334155'); hole.rotation.x = Math.PI / 2; gg.add(hole);
      return gg;
    };
    const g1 = makeGear(0.75, 10, '#D97706'); g1.position.set(-0.55, 1.35, 0);
    const g2 = makeGear(0.55, 8, '#94A3B8'); g2.position.set(0.72, 1.35, 0);
    g.add(g1, g2);
    g.userData.gears = [g1, g2];
  } else if (kind === 'domino_row') {
    const count = p.count || 6;
    const tiles = [];
    for (let i = 0; i < count; i++) {
      const piv = new THREE.Group();
      piv.position.set((i - (count - 1) * 0.5) * 0.72, 0, 0);
      const dom = toonBox(0.18, 1.15, 0.56, i === count - 1 ? '#DC2626' : '#FAF6EB');
      dom.position.y = 0.575;
      piv.add(dom); g.add(piv);
      tiles.push(piv);
    }
    g.userData.dominos = tiles;
  } else if (kind === 'lever_fulcrum') {
    const wedge = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.65, 3), toonMat('#334155'));
    wedge.position.y = 0.32; addToonOutline(wedge, { thickness: 1.0 }); g.add(wedge);
    const beam = new THREE.Group(); beam.position.y = 0.65;
    const plank = toonBox(3.0, 0.14, 0.48, '#C69766'); beam.add(plank);
    const blkL = toonBox(0.5, 0.5, 0.42, '#EF4444'); blkL.position.set(-1.15, 0.32, 0); beam.add(blkL);
    const blkR = toonBox(0.32, 0.32, 0.32, '#3B82F6'); blkR.position.set(1.15, 0.24, 0); beam.add(blkR);
    g.add(beam);
    g.userData.pivotBeam = beam;
  } else if (kind === 'signal_wave_display') {
    const bars = [];
    const n = 9;
    for (let i = 0; i < n; i++) {
      const b = toonBox(0.24, 1.0, 0.24, i % 2 === 0 ? '#38BDF8' : '#F59E0B');
      b.position.set((i - (n - 1) * 0.5) * 0.36, 0.5, 0);
      g.add(b); bars.push(b);
    }
    g.userData.waveBars = bars;
  }
  g.add(makeGroundContactShadow(1.3, 0.75, 0.55));
  return g;
}

export async function buildProp(p) {
  const g = new THREE.Group();
  const kind = (p.kind || 'box').toLowerCase();
  const col = p.color || '#8b5e34';

  if (kind === 'glb' && p.model) {
    try {
      const gltf = await gltfLoader.loadAsync(`/assets/models/${p.model}`);
      gltf.scene.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true; obj.receiveShadow = true;
          const prevCol = obj.material?.color ? obj.material.color.clone() : new THREE.Color(col);
          obj.material = toonMat(prevCol);
          addToonOutline(obj, { thickness: 1.0 });
        }
      });
      g.add(gltf.scene);
    } catch (e) {
      g.add(buildTapedBox(0.9, 0.9, 0.9, col, p.label));
    }
  } else if (kind === 'skeleton') {
    g.add(buildSkeleton3D(p));
    g.userData.sway = p.sway === true;
  } else if (kind === 'bone_pile') {
    g.add(buildBonePile3D());
  } else if (kind === 'car_3d') {
    const car = buildCartoonCar(p);
    g.add(car); g.userData.wheels = car.userData.wheels || [];
  } else if (kind === 'tree' || kind === 'dead_tree') {
    g.add(buildStylizedTree(p.color || '#3E7B42', kind === 'dead_tree'));
  } else if (kind === 'palm_tree') {
    g.add(buildPalmTree(p));
  } else if (kind === 'island_dome') {
    g.add(buildIslandDome(p));
  } else if (kind === 'warship_3d') {
    g.add(buildWarship3D(p));
    if (!p.freeze) g.userData.bob = true;
  } else if (kind === 'plane_3d') {
    const pl = buildPlane3D(p); g.add(pl); g.userData.propeller = pl.userData.propeller;
  } else if (kind === 'shadow_wing') {
    const sMat = new THREE.MeshBasicMaterial({ color: '#0F172A', transparent: true, opacity: 0.45, depthWrite: false });
    g.add(new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.04, 0.9), sMat));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.04, 6.4), sMat));
    const tSh = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 2.2), sMat); tSh.position.x = -1.6; g.add(tSh);
    const dest = p.move_to || p.to;
    if (dest && p.pos && !p.rot) g.rotation.y = Math.atan2(-(dest[2] - p.pos[2]), dest[0] - p.pos[0]);
  } else if (kind === 'pocket_watch') {
    const pw = buildPocketWatch3D(p); g.add(pw); g.userData.clockDial = pw.userData.clockDial;
  } else if (kind === 'grandfather_clock') {
    const gc = buildGrandfatherClock3D(); g.add(gc); g.userData.clockDial = gc.userData.clockDial;
  } else if (['wall_sign', 'plaque', 'newspaper', 'stamped_document', 'wall_calendar', 'monitor_screen', 'gauge_dial'].includes(kind)) {
    const dp = buildDiegeticProp(kind, p);
    g.add(dp);
    Object.assign(g.userData, dp.userData);
  } else if (['balance_scale', 'gear_cluster', 'domino_row', 'lever_fulcrum', 'signal_wave_display'].includes(kind)) {
    const mp = buildMetaphorProp(kind, p);
    g.add(mp);
    Object.assign(g.userData, mp.userData);
  } else if (kind === 'crate' || kind === 'labeled_crate') {
    g.add(buildTapedBox(0.95, 0.95, 0.95, col, p.label || null));
  } else if (kind === 'sandbag_wall') {
    const bagMat = toonMat(p.color || '#C2A882', makePainterlyTex('bag', '#C2A882', '#8F7858', 'noise', 1));
    const cols = p.width || 6;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < cols; c++) {
        const bag = new THREE.Mesh(new THREE.CapsuleGeometry(0.20, 0.46, 4, 8), bagMat);
        bag.rotation.z = Math.PI / 2; bag.scale.set(1.0, 1.0, 1.3);
        bag.position.set((c - (cols - 1) / 2) * 0.78 + (r % 2) * 0.25, 0.18 + r * 0.29, 0);
        bag.castShadow = true; bag.receiveShadow = true; addToonOutline(bag, { thickness: 0.95 }); g.add(bag);
      }
    }
  } else if (kind === 'table' || kind === 'desk' || kind === 'map_table') {
    const tex = makePainterlyTex('tbl', '#7C5333', '#3D2411', 'wood', 2);
    const top = toonBox(2.8, 0.16, 1.5, '#8C5E3A', tex, true); top.position.y = 1.0; g.add(top);
    for (const lx of [-1.2, 1.2]) for (const lz of [-0.6, 0.6]) {
      const leg = toonBox(0.14, 1.0, 0.14, '#4D321C', null, true); leg.position.set(lx, 0.5, lz); g.add(leg);
    }
    g.add(makeGroundContactShadow(1.5, 0.85, 0.65));
  } else {
    const size = p.size || [1, 1, 1];
    const geo = kind === 'sphere' ? new THREE.SphereGeometry(size[0] * 0.5, 16, 12)
      : kind === 'cylinder' ? new THREE.CylinderGeometry(size[0] * 0.5, size[0] * 0.5, size[1], 14)
      : kind === 'cone' ? new THREE.ConeGeometry(size[0] * 0.5, size[1], 14)
      : new THREE.BoxGeometry(size[0], size[1], size[2]);
    const mesh = new THREE.Mesh(geo, toonMat(col));
    mesh.position.y = size[1] * 0.5; mesh.castShadow = true; mesh.receiveShadow = true;
    addToonOutline(mesh, { thickness: 1.0 }); g.add(mesh);
  }

  if (p.pos) g.position.set(p.pos[0], p.pos[1], p.pos[2]);
  if (p.rot) g.rotation.set(p.rot[0] || 0, p.rot[1] || 0, p.rot[2] || 0);
  if (p.scale) {
    const s = Array.isArray(p.scale) ? p.scale : [p.scale, p.scale, p.scale];
    g.scale.set(s[0], s[1], s[2]);
  }
  if (p.snap_ground === true && p.pos) snapToGround(g, p.pos[1] || 0);
  g.userData.spec = p;
  return g;
}

// Keyframed Verb-to-Visual Prop State Animator
export function updatePropAnimations(pr, absT, localT, u) {
  const sp = pr.userData.spec || {};
  const dest = sp.move_to || sp.to;
  if (dest && sp.pos) {
    const p0 = sp.start_u ?? 0.0, p1 = sp.end_u ?? 1.0;
    const pu = ease(clamp((u - p0) / Math.max(0.01, p1 - p0), 0, 1), sp.move_ease || 'easeOut');
    pr.position.set(lerp(sp.pos[0], dest[0], pu), lerp(sp.pos[1], dest[1], pu), lerp(sp.pos[2], dest[2], pu));
    if (Array.isArray(pr.userData.wheels)) {
      const distTraveled = Math.hypot(dest[0] - sp.pos[0], dest[2] - sp.pos[2]) * pu;
      for (const w of pr.userData.wheels) w.rotation.z = -distTraveled / 0.34;
    }
  }
  if (sp.rot_to && sp.rot) {
    pr.rotation.set(
      lerp(sp.rot[0] || 0, sp.rot_to[0] || 0, u),
      lerp(sp.rot[1] || 0, sp.rot_to[1] || 0, u),
      lerp(sp.rot[2] || 0, sp.rot_to[2] || 0, u)
    );
  }
  if (sp.scale_to) {
    const s0 = sp.scale ?? 1;
    const sc = lerp(Array.isArray(s0) ? s0[0] : s0, Array.isArray(sp.scale_to) ? sp.scale_to[0] : sp.scale_to, u);
    pr.scale.setScalar(sc);
  }
  if (sp.color_to) {
    const targetCol = new THREE.Color(sp.color_to);
    pr.traverse((m) => {
      if (m.isMesh && !m.userData.isOutline && !m.userData.isContactShadow && m.material?.color) {
        if (!m.userData.origColor) m.userData.origColor = m.material.color.clone();
        m.material.color.lerpColors(m.userData.origColor, targetCol, u);
      }
    });
  }
  if (sp.break_at !== undefined && localT >= sp.break_at && !pr.userData.broken) {
    pr.userData.broken = true;
    let idx = 0;
    pr.traverse((m) => {
      if (m.isMesh && !m.userData.isOutline) {
        m.position.x += (idx % 2 === 0 ? -0.25 : 0.25);
        m.rotation.z += (idx % 2 === 0 ? 0.35 : -0.35);
        idx++;
      }
    });
  }
  if (pr.userData.sway) pr.rotation.z = Math.sin(absT * 2.2) * 0.035;
  if (pr.userData.bob && sp.pos) pr.position.y = sp.pos[1] + Math.sin(absT * 2.1) * 0.05;
  if (pr.userData.propeller) pr.userData.propeller.rotation.x = absT * 42;
  if (pr.userData.clockDial) {
    const spd = sp.drift_speed ?? 0.8;
    if (sp.needle_from !== undefined && sp.needle_to !== undefined) {
      pr.userData.clockDial.userData.minHand.rotation.z = lerp(sp.needle_from, sp.needle_to, u);
    } else {
      if (pr.userData.clockDial.userData.minHand) pr.userData.clockDial.userData.minHand.rotation.z = -absT * spd;
      if (pr.userData.clockDial.userData.hourHand) pr.userData.clockDial.userData.hourHand.rotation.z = -absT * spd * 0.12;
    }
  }
  if (pr.userData.stampMesh && sp.stamp_at !== undefined) {
    const dt = localT - sp.stamp_at;
    pr.userData.stampMesh.position.y = dt < 0 ? 0.55 : dt < 0.25 ? lerp(0.55, 0.04, ease(dt / 0.12, 'easeIn')) : 0.04;
  }
  if (pr.userData.pivotBeam) {
    const t0 = sp.tilt_from ?? -0.28, t1 = sp.tilt_to ?? 0.28;
    pr.userData.pivotBeam.rotation.z = lerp(t0, t1, ease(u, 'easeInOut'));
  }
  if (pr.userData.gears) {
    const spd = sp.drift_speed ?? 1.6;
    pr.userData.gears[0].rotation.z = absT * spd;
    pr.userData.gears[1].rotation.z = -absT * spd * 1.25;
  }
  if (pr.userData.dominos) {
    const tStart = sp.fall_start ?? 0.2, iv = sp.fall_interval ?? 0.22;
    pr.userData.dominos.forEach((tile, idx) => {
      const dt = clamp((localT - (tStart + idx * iv)) / 0.24, 0, 1);
      tile.rotation.z = -ease(dt, 'easeIn') * 1.25;
    });
  }
  if (pr.userData.waveBars) {
    pr.userData.waveBars.forEach((bar, idx) => {
      const s = 0.35 + 0.95 * (0.5 + 0.5 * Math.sin(absT * 5.2 - idx * 0.7));
      bar.scale.y = s; bar.position.y = s * 0.5;
    });
  }
  if (sp.fall_at !== undefined && sp.pos) {
    const ft = localT - sp.fall_at;
    if (ft >= 0) {
      const fu = ease(clamp(ft / 0.55, 0, 1), 'easeIn');
      pr.rotation.z = -fu * 1.42;
    } else {
      pr.rotation.z = (ft > -0.6 && Math.abs(Math.sin(absT * 22)) > 0.7) ? Math.sin(absT * 36) * 0.04 : 0;
    }
  }
  if (sp.spin) {
    pr.rotation.x += (sp.spin[0] || 0) * 0.1;
    pr.rotation.y += (sp.spin[1] || 0) * 0.1;
    pr.rotation.z += (sp.spin[2] || 0) * 0.1;
  }
}
