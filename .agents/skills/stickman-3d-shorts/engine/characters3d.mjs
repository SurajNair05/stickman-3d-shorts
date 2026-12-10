import * as THREE from 'three';
import {
  clamp,
  lerp,
  ease,
  toonMat,
  glassMat,
  addToonOutline,
  toonBox,
  toonCyl,
  toonSphere,
  makeGroundContactShadow,
  makeSoftGlowSprite,
} from './toon_core.mjs';

const EXPR_ALIASES = {
  smug: 'smug_side_eye',
  shocked: 'shocked_wide',
  panicked: 'shocked_wide',
  angry: 'angry_yell',
  furious: 'fuming_rage',
  focus: 'sharp_focus',
  sniper: 'sharp_focus',
  anime_locked_in_glint: 'sharp_focus',
  sweating: 'sweating_nervous',
  nervous: 'sweating_nervous',
  happy: 'happy_laugh',
  laughing: 'happy_laugh',
};

const OUTFIT_PALETTES = {
  police: { fill: '#2B4EA8', shade: '#1E3A8A', trim: '#FACC15' },
  scientist: { fill: '#F8FAFC', shade: '#D6E0EB', trim: '#38BDF8' },
  suit: { fill: '#3B4D6B', shade: '#243147', trim: '#EF4444' },
  hoodie: { fill: '#E54D45', shade: '#991B1B', trim: '#FAF6EB' },
  soldier_khaki: { fill: '#C7AE58', shade: '#9A833B', trim: '#4A361D' },
  soldier_grey: { fill: '#7B8494', shade: '#5A6373', trim: '#475569' },
  general_officer: { fill: '#607080', shade: '#475569', trim: '#DC2626' },
  navy_captain: { fill: '#24457F', shade: '#162C54', trim: '#FACC15' },
  navy_sailor: { fill: '#2C4F8A', shade: '#1B345E', trim: '#F8FAFC' },
  victorian_dress: { fill: '#8B2626', shade: '#561313', trim: '#FDE68A' },
  clockmaker: { fill: '#8C5B36', shade: '#59371D', trim: '#EAB308' },
  reporter: { fill: '#576880', shade: '#3A4659', trim: '#F8FAFC' },
};

export function resolveCharacterState(baseSpec, localT) {
  const st = { ...baseSpec };
  if (Array.isArray(baseSpec.actions)) {
    for (const act of baseSpec.actions) {
      if (localT >= (act.at ?? 0)) Object.assign(st, act);
    }
  }
  return st;
}

// Crisp comic 2D facial expression painted onto a transparent curved front-hemisphere spherical patch
export function drawFaceCanvas(ctx, spec, localT) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.clearRect(0, 0, w, h);

  const pose = spec.pose || 'idle';
  const rawExpr = spec.expression || 'neutral';
  const expr = EXPR_ALIASES[rawExpr] || rawExpr;
  const look = spec.look || 'auto';

  const cx = w * 0.5;
  const eyeY = h * 0.44;
  const mouthY = h * 0.67;
  const mouthTalk = (pose === 'talking' || pose === 'shouting') ? Math.abs(Math.sin(localT * 13)) : 0;
  const blink = (localT % 3.2) > 3.07;

  const gazeX = look === 'up' ? 5 : look === 'right' ? 9 : look === 'left' ? -9 : Math.sin(localT * 1.9) * 6;
  const gazeY = look === 'up' ? -7 : Math.cos(localT * 1.3) * 2.5;

  ctx.strokeStyle = '#141414';
  ctx.fillStyle = '#141414';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const lx = cx - 32;
  const rx = cx + 32;

  if (expr === 'smug_closed_eyes') {
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(lx, eyeY + 4, 15, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(rx, eyeY + 4, 15, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 4, mouthY - 4, 22, 0.15, Math.PI * 0.82); ctx.stroke();
  } else if (expr === 'smug_side_eye') {
    const bb = Math.sin(localT * 5) * 3;
    ctx.lineWidth = 7.5;
    ctx.beginPath(); ctx.moveTo(lx - 18, eyeY - 18 - bb); ctx.lineTo(lx + 14, eyeY - 12);
    ctx.moveTo(rx - 14, eyeY - 14); ctx.lineTo(rx + 20, eyeY - 22 - bb); ctx.stroke();
    ctx.beginPath(); ctx.arc(lx + 8, eyeY + 2, 9, 0, Math.PI * 2); ctx.arc(rx + 8, eyeY + 2, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 6, mouthY - 4, 21, 0.12, Math.PI * 0.78); ctx.stroke();
  } else if (expr === 'gritting_teeth') {
    ctx.lineWidth = 8.5;
    ctx.beginPath(); ctx.moveTo(lx - 20, eyeY - 24); ctx.lineTo(lx + 14, eyeY - 12);
    ctx.moveTo(rx + 20, eyeY - 24); ctx.lineTo(rx - 14, eyeY - 12); ctx.stroke();
    ctx.beginPath(); ctx.arc(lx, eyeY + 2, 9, 0, Math.PI * 2); ctx.arc(rx, eyeY + 2, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FAF6EB'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.roundRect(cx - 28, mouthY - 10, 56, 22, 8); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 26, mouthY + 1); ctx.lineTo(cx + 26, mouthY + 1); ctx.stroke();
  } else if (expr === 'sweating_nervous') {
    ctx.lineWidth = 7.5;
    ctx.beginPath(); ctx.moveTo(lx - 18, eyeY - 14); ctx.lineTo(lx + 14, eyeY - 24);
    ctx.moveTo(rx - 14, eyeY - 24); ctx.lineTo(rx + 18, eyeY - 14); ctx.stroke();
    ctx.beginPath(); ctx.arc(lx + gazeX * 0.5, eyeY + 2, 8.5, 0, Math.PI * 2);
    ctx.arc(rx + gazeX * 0.5, eyeY + 2, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - 20, mouthY + 4); ctx.quadraticCurveTo(cx, mouthY - 6, cx + 20, mouthY + 6); ctx.stroke();
    ctx.fillStyle = '#7DD3FC'; ctx.lineWidth = 4.5;
    const sy = h * 0.25 + ((localT * 36) % 34);
    ctx.beginPath(); ctx.arc(cx - 64, sy, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (expr === 'shocked_wide') {
    for (const ex of [lx, rx]) {
      ctx.fillStyle = '#FFFFFF'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(ex, eyeY, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#141414'; ctx.beginPath(); ctx.arc(ex + gazeX * 0.4, eyeY + gazeY * 0.4, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#FAF6EB'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.roundRect(cx - 24, mouthY - 8, 48, 28 + mouthTalk * 10, 11); ctx.fill(); ctx.stroke();
  } else if (expr === 'angry_yell' || expr === 'fuming_rage') {
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(lx - 22, eyeY - 28); ctx.lineTo(lx + 14, eyeY - 12);
    ctx.moveTo(rx + 22, eyeY - 28); ctx.lineTo(rx - 14, eyeY - 12); ctx.stroke();
    ctx.beginPath(); ctx.arc(lx, eyeY + 2, 9, 0, Math.PI * 2); ctx.arc(rx, eyeY + 2, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#141414';
    ctx.beginPath(); ctx.ellipse(cx, mouthY + 4, 22, 14 + mouthTalk * 9, 0, 0, Math.PI * 2); ctx.fill();
  } else if (expr === 'squint_suspicious') {
    ctx.lineWidth = 8.5;
    ctx.beginPath(); ctx.moveTo(lx - 20, eyeY - 16); ctx.lineTo(lx + 16, eyeY - 12);
    ctx.moveTo(rx - 16, eyeY - 18); ctx.lineTo(rx + 20, eyeY - 24); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(lx, eyeY + 2, 15, 5, 0, 0, Math.PI * 2);
    ctx.ellipse(rx, eyeY + 2, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 6.5; ctx.beginPath(); ctx.moveTo(cx - 16, mouthY + 2); ctx.lineTo(cx + 18, mouthY - 3); ctx.stroke();
  } else if (expr === 'happy_laugh') {
    ctx.lineWidth = 8.5;
    ctx.beginPath(); ctx.arc(lx, eyeY + 2, 15, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(rx, eyeY + 2, 15, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.fillStyle = '#141414'; ctx.beginPath(); ctx.arc(cx, mouthY - 6, 26, 0, Math.PI); ctx.fill();
  } else if (expr === 'shrug_confused') {
    ctx.lineWidth = 7.5;
    ctx.beginPath(); ctx.moveTo(lx - 20, eyeY - 12); ctx.lineTo(lx + 12, eyeY - 24);
    ctx.moveTo(rx - 12, eyeY - 28); ctx.lineTo(rx + 20, eyeY - 16); ctx.stroke();
    ctx.beginPath(); ctx.arc(lx, eyeY, 9, 0, Math.PI * 2); ctx.arc(rx, eyeY, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, mouthY + 6, 15, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  } else if (expr === 'sharp_focus' || expr === 'anime_locked_in_glint') {
    ctx.lineWidth = 9.0;
    ctx.beginPath(); ctx.moveTo(lx - 22, eyeY - 18); ctx.lineTo(lx + 16, eyeY - 10);
    ctx.moveTo(rx + 22, eyeY - 18); ctx.lineTo(rx - 16, eyeY - 10); ctx.stroke();
    if (spec.allow_sci_fi_eyes === true && expr === 'anime_locked_in_glint') {
      ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.ellipse(lx, eyeY + 4, 16, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(lx, eyeY + 4, 6, 0, Math.PI * 2); ctx.fill();
    } else {
      // Grounded focused narrowed eyes (NO arbitrary sci-fi laser glow)
      ctx.fillStyle = '#141414';
      ctx.beginPath(); ctx.ellipse(lx, eyeY + 2, 13, 6.5, 0, 0, Math.PI * 2);
      ctx.ellipse(rx, eyeY + 2, 13, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.lineWidth = 6.5; ctx.beginPath(); ctx.moveTo(cx - 14, mouthY + 2); ctx.lineTo(cx + 16, mouthY); ctx.stroke();
  } else {
    const bb = Math.sin(localT * 3.8) * 2.5;
    ctx.lineWidth = 7.5;
    ctx.beginPath(); ctx.moveTo(lx - 18, eyeY - 20 - bb); ctx.lineTo(lx + 14, eyeY - 17 - bb);
    ctx.moveTo(rx - 14, eyeY - 17 - bb); ctx.lineTo(rx + 18, eyeY - 20 - bb); ctx.stroke();
    if (blink) {
      ctx.beginPath(); ctx.moveTo(lx - 14, eyeY); ctx.lineTo(lx + 10, eyeY);
      ctx.moveTo(rx - 10, eyeY); ctx.lineTo(rx + 14, eyeY); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(lx + gazeX, eyeY + gazeY, 9, 0, Math.PI * 2);
      ctx.arc(rx + gazeX, eyeY + gazeY, 9, 0, Math.PI * 2); ctx.fill();
    }
    if (mouthTalk > 0.22) {
      ctx.fillStyle = '#141414'; ctx.beginPath(); ctx.ellipse(cx, mouthY + 2, 16, 6 + mouthTalk * 11, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.lineWidth = 6.5; ctx.beginPath(); ctx.moveTo(cx - 14, mouthY + 2); ctx.lineTo(cx + 14, mouthY); ctx.stroke();
    }
  }

  if (spec.glasses) {
    ctx.strokeStyle = '#141414'; ctx.lineWidth = 6;
    ctx.strokeRect(lx - 20, eyeY - 16, 40, 30);
    ctx.strokeRect(rx - 20, eyeY - 16, 40, 30);
    ctx.beginPath(); ctx.moveTo(lx + 20, eyeY - 2); ctx.lineTo(rx - 20, eyeY - 2); ctx.stroke();
  }
  if (spec.loupe) {
    ctx.fillStyle = '#CA8A04'; ctx.strokeStyle = '#141414'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(rx, eyeY, 21, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(186,230,253,0.75)';
    ctx.beginPath(); ctx.arc(rx, eyeY, 14, 0, Math.PI * 2); ctx.fill();
  }
}

// Helper: Single-piece welded 56-segment Lathe hat geometry (zero detached floating brims!)
function makeWeldedHat(pts, colorHex, bandOpts = null) {
  const geo = new THREE.LatheGeometry(pts, 56);
  geo.computeVertexNormals();
  let mat;
  if (bandOpts) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = colorHex; ctx.fillRect(0, 0, 64, 128);
    ctx.fillStyle = bandOpts.color;
    ctx.fillRect(0, Math.round(bandOpts.v0 * 128), 64, Math.max(4, Math.round((bandOpts.v1 - bandOpts.v0) * 128)));
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    mat = toonMat('#FFFFFF', tex);
  } else {
    mat = toonMat(colorHex);
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true; mesh.receiveShadow = true;
  addToonOutline(mesh, { thickness: 1.0, creaseAngle: 42 });
  return mesh;
}

// True 3D Cel-Shaded Welded Hats mounted snugly on headCenter
function buildHat3D(hat, headR, customColor = null) {
  const g = new THREE.Group();
  if (!hat || hat === 'none') return g;
  const r = headR;

  if (hat === 'police_cap') {
    const crown = makeWeldedHat([
      new THREE.Vector2(0.0, 0.50 * r), new THREE.Vector2(0.95 * r, 0.50 * r),
      new THREE.Vector2(1.00 * r, 0.66 * r), new THREE.Vector2(1.16 * r, 0.96 * r),
      new THREE.Vector2(0.0, 1.05 * r),
    ], customColor || '#2B4EA8', { color: '#1A2336', v0: 0.55, v1: 0.72 });
    const visor = toonBox(r * 1.38, r * 0.08, r * 0.66, '#1A2336');
    visor.position.set(0, r * 0.54, r * 0.72); visor.rotation.x = 0.16;
    const badge = toonCyl(r * 0.16, r * 0.16, r * 0.07, 48, '#EAB308');
    badge.rotation.x = Math.PI / 2; badge.position.set(0, r * 0.84, r * 1.02);
    g.add(crown, visor, badge);
  } else if (hat === 'victorian_hat' || hat === 'bonnet') {
    const col = customColor || (hat === 'bonnet' ? '#4338CA' : '#7F1D1D');
    const hatMesh = makeWeldedHat([
      new THREE.Vector2(0.0, 0.54 * r),
      new THREE.Vector2(1.46 * r, 0.54 * r),
      new THREE.Vector2(1.48 * r, 0.62 * r),
      new THREE.Vector2(0.98 * r, 0.66 * r),
      new THREE.Vector2(0.92 * r, 1.04 * r),
      new THREE.Vector2(0.76 * r, 1.12 * r),
      new THREE.Vector2(0.0, 1.14 * r),
    ], col, { color: '#FDE68A', v0: 0.42, v1: 0.56 });
    g.add(hatMesh);
  } else if (hat === 'top_hat') {
    const hatMesh = makeWeldedHat([
      new THREE.Vector2(0.0, 0.56 * r),
      new THREE.Vector2(1.36 * r, 0.56 * r),
      new THREE.Vector2(1.36 * r, 0.63 * r),
      new THREE.Vector2(0.84 * r, 0.66 * r),
      new THREE.Vector2(0.86 * r, 1.54 * r),
      new THREE.Vector2(0.0, 1.56 * r),
    ], customColor || '#232B3A', { color: '#DC2626', v0: 0.55, v1: 0.68 });
    g.add(hatMesh);
  } else if (hat === 'flat_cap') {
    const capGeo = new THREE.SphereGeometry(r * 1.07, 56, 32, 0, Math.PI * 2, 0, Math.PI * 0.44);
    capGeo.computeVertexNormals();
    const crown = new THREE.Mesh(capGeo, toonMat(customColor || '#64748B'));
    crown.scale.set(1.06, 0.56, 1.15);
    crown.position.set(0, r * 0.56, -r * 0.04);
    addToonOutline(crown, { thickness: 1.0, creases: false });
    const bill = toonBox(r * 1.24, r * 0.08, r * 0.60, '#475569');
    bill.position.set(0, r * 0.56, r * 0.70); bill.rotation.x = 0.14;
    g.add(crown, bill);
  } else if (hat === 'naval_cap') {
    const crown = makeWeldedHat([
      new THREE.Vector2(0.0, 0.52 * r), new THREE.Vector2(0.95 * r, 0.52 * r),
      new THREE.Vector2(1.00 * r, 0.66 * r), new THREE.Vector2(1.16 * r, 0.96 * r),
      new THREE.Vector2(0.0, 1.05 * r),
    ], customColor || '#F8FAFC', { color: '#1E3A8A', v0: 0.55, v1: 0.72 });
    const visor = toonBox(r * 1.38, r * 0.08, r * 0.64, '#1A2336');
    visor.position.set(0, r * 0.56, r * 0.70); visor.rotation.x = 0.14;
    const emblem = toonCyl(r * 0.16, r * 0.16, r * 0.07, 48, '#FACC15');
    emblem.rotation.x = Math.PI / 2; emblem.position.set(0, r * 0.84, r * 1.00);
    g.add(crown, visor, emblem);
  } else if (hat === 'sailor_cap') {
    const hatMesh = makeWeldedHat([
      new THREE.Vector2(0.0, 0.58 * r), new THREE.Vector2(1.02 * r, 0.58 * r),
      new THREE.Vector2(1.08 * r, 0.82 * r), new THREE.Vector2(0.92 * r, 1.00 * r),
      new THREE.Vector2(0.0, 1.02 * r),
    ], customColor || '#F8FAFC', { color: '#CBD5E1', v0: 0.30, v1: 0.50 });
    g.add(hatMesh);
  } else if (hat === 'brodie_helmet') {
    const helmet = makeWeldedHat([
      new THREE.Vector2(0.0, 0.44 * r), new THREE.Vector2(1.40 * r, 0.44 * r),
      new THREE.Vector2(1.38 * r, 0.50 * r), new THREE.Vector2(0.98 * r, 0.56 * r),
      new THREE.Vector2(0.75 * r, 0.94 * r), new THREE.Vector2(0.0, 1.05 * r),
    ], customColor || '#6B7038');
    g.add(helmet);
  } else if (hat === 'stahlhelm') {
    const helmet = makeWeldedHat([
      new THREE.Vector2(0.0, 0.32 * r), new THREE.Vector2(1.22 * r, 0.32 * r),
      new THREE.Vector2(1.04 * r, 0.56 * r), new THREE.Vector2(0.92 * r, 0.92 * r),
      new THREE.Vector2(0.0, 1.06 * r),
    ], customColor || '#64748B');
    g.add(helmet);
  }
  return g;
}

// Crisp flush wrapped clothing artwork directly onto 64-segment rounded torso UVs (NO floating front rectangles!)
const TORSO_TEX_CACHE = new Map();
function makeTorsoOutfitTex(outfit, pal) {
  const ck = `${outfit}_${pal.fill}_${pal.shade}_${pal.trim}`;
  if (TORSO_TEX_CACHE.has(ck)) return TORSO_TEX_CACHE.get(ck);
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  // Base coat fill
  ctx.fillStyle = pal.fill;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle vertical back-shadow & front highlight fold gradient around front u=0.5 (x=256)
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(0, 0, 110, 256);
  ctx.fillRect(402, 0, 110, 256);

  const cx = 256;
  if (outfit === 'victorian_dress') {
    // Lace caplet collar V + cameo brooch + waist sash strip
    ctx.fillStyle = pal.trim; ctx.strokeStyle = '#141414'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(cx - 58, 0); ctx.lineTo(cx, 66); ctx.lineTo(cx + 58, 0); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#EAB308';
    ctx.beginPath(); ctx.arc(cx, 52, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#232834'; ctx.fillRect(0, 206, 512, 26);
  } else if (outfit === 'clockmaker' || outfit === 'reporter' || outfit === 'suit') {
    // Crisp curved vest/jacket lapels + cream shirt V + collar & tie/watch chain + flush tailored waist pockets
    ctx.fillStyle = '#FAF6EB'; ctx.strokeStyle = '#141414'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx - 34, 0); ctx.lineTo(cx, 88); ctx.lineTo(cx + 34, 0); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = outfit === 'clockmaker' ? '#B45309' : outfit === 'reporter' ? '#0284C7' : pal.trim;
    ctx.beginPath(); ctx.moveTo(cx - 8, 8); ctx.lineTo(cx + 8, 8); ctx.lineTo(cx + 6, 98); ctx.lineTo(cx, 112); ctx.lineTo(cx - 6, 98); ctx.closePath(); ctx.fill();
    ctx.fillStyle = pal.shade; ctx.strokeStyle = '#141414'; ctx.lineWidth = 4;
    ctx.strokeRect(cx - 64, 110, 36, 24); ctx.strokeRect(cx + 28, 110, 36, 24);
    if (outfit === 'clockmaker') {
      ctx.strokeStyle = '#EAB308'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(cx, 136, 36, 0.25, Math.PI - 0.25); ctx.stroke();
    } else if (outfit === 'reporter') {
      ctx.fillStyle = '#FEF08A'; ctx.fillRect(cx + 32, 82, 26, 18); ctx.strokeRect(cx + 32, 82, 26, 18);
    }
    ctx.fillStyle = '#1E2430'; ctx.fillRect(0, 202, 512, 24);
    ctx.fillStyle = '#CBD5E1'; ctx.fillRect(cx - 14, 200, 28, 28);
  } else if (outfit === 'police') {
    ctx.fillStyle = '#1A2336';
    ctx.beginPath(); ctx.moveTo(cx - 32, 0); ctx.lineTo(cx, 80); ctx.lineTo(cx + 32, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#EAB308'; ctx.strokeStyle = '#141414'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx + 38, 66, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1E2430'; ctx.fillRect(0, 200, 512, 26);
    ctx.fillStyle = '#CBD5E1'; ctx.fillRect(cx - 14, 198, 28, 30);
  } else if (outfit === 'scientist') {
    ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.moveTo(cx - 36, 0); ctx.lineTo(cx, 88); ctx.lineTo(cx + 36, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#141414'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx, 88); ctx.lineTo(cx, 256); ctx.stroke();
    for (const by of [118, 160, 202]) {
      ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.arc(cx - 12, by, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeRect(cx + 28, 86, 30, 32);
    ctx.fillStyle = '#EF4444'; ctx.fillRect(cx + 36, 76, 6, 18);
  } else if (outfit === 'navy_captain' || outfit === 'navy_sailor' || outfit === 'general_officer') {
    ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.moveTo(cx - 38, 0); ctx.lineTo(cx, 82); ctx.lineTo(cx + 38, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = pal.trim;
    for (const by of [105, 145, 185]) {
      ctx.beginPath(); ctx.arc(cx - 16, by, 6, 0, Math.PI * 2); ctx.arc(cx + 16, by, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#1E2430'; ctx.fillRect(0, 202, 512, 24);
  } else {
    // Hoodie / Soldier crisp flat painted seams & drawstrings
    ctx.fillStyle = pal.shade; ctx.fillRect(cx - 46, 152, 92, 62);
    ctx.strokeStyle = '#FAF6EB'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(cx - 20, 4); ctx.lineTo(cx - 22, 86); ctx.moveTo(cx + 20, 4); ctx.lineTo(cx + 22, 86); ctx.stroke();
    ctx.fillStyle = '#232834'; ctx.fillRect(0, 212, 512, 24);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  TORSO_TEX_CACHE.set(ck, tex);
  return tex;
}

// True 3D Hand-Anchored Props mounted inside rightHandSocket
function buildHeldProp3D(kind, u) {
  const g = new THREE.Group();
  if (!kind || kind === 'none') return g;
  const k = kind.toLowerCase();

  if (k === 'pocket_watch') {
    const rim = toonCyl(0.11 * u, 0.11 * u, 0.045 * u, 14, '#EAB308');
    rim.rotation.x = Math.PI / 2;
    const face = toonCyl(0.08 * u, 0.08 * u, 0.05 * u, 14, '#FAF6EB', null, false);
    face.rotation.x = Math.PI / 2;
    const chain = toonBox(0.02 * u, 0.18 * u, 0.02 * u, '#CA8A04');
    chain.position.y = 0.11 * u;
    g.add(rim, face, chain);
    g.position.set(0, -0.14 * u, 0.04 * u);
  } else if (k === 'flashlight') {
    const tube = toonCyl(0.035 * u, 0.035 * u, 0.26 * u, 10, '#1E293B');
    tube.rotation.x = Math.PI / 2; tube.position.z = 0.10 * u;
    const head = toonCyl(0.055 * u, 0.04 * u, 0.08 * u, 10, '#334155');
    head.rotation.x = Math.PI / 2; head.position.z = 0.24 * u;
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.042 * u, 0.042 * u, 0.02 * u, 10), new THREE.MeshBasicMaterial({ color: '#FEF08A' }));
    lens.rotation.x = Math.PI / 2; lens.position.z = 0.28 * u;
    const spot = new THREE.SpotLight('#FFE48A', 7.0, 12, Math.PI / 5, 0.55, 1.3);
    spot.position.set(0, 0, 0.28 * u);
    const tgt = new THREE.Object3D(); tgt.position.set(0, -0.35, 3.8 * u);
    g.add(tube, head, lens, spot, tgt);
    spot.target = tgt;
    const glow = makeSoftGlowSprite('#FFE89E', 0.36);
    glow.scale.set(0.8 * u, 0.8 * u, 1); glow.position.z = 0.55 * u;
    g.add(glow);
  } else if (k === 'magnifying_glass') {
    const grip = toonCyl(0.02 * u, 0.022 * u, 0.22 * u, 8, '#78350F');
    grip.rotation.x = 0.6; grip.position.set(0, 0.08 * u, 0.06 * u);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(0.11 * u, 0.02 * u, 8, 16), toonMat('#B45309'));
    addToonOutline(frame); frame.position.set(0, 0.22 * u, 0.15 * u);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.095 * u, 0.095 * u, 0.02 * u, 14), glassMat('#BAE6FD', 0.55));
    lens.rotation.x = Math.PI / 2; lens.position.copy(frame.position);
    g.add(grip, frame, lens);
  } else if (k === 'axe') {
    const handle = toonCyl(0.024 * u, 0.026 * u, 0.78 * u, 8, '#78350F');
    handle.rotation.x = Math.PI * 0.42; handle.position.set(0, 0.18 * u, 0.28 * u);
    const blade = toonBox(0.05 * u, 0.24 * u, 0.24 * u, '#94A3B8');
    blade.position.set(0, 0.26 * u, 0.58 * u);
    g.add(handle, blade);
  } else if (k === 'branch') {
    const stem = toonCyl(0.02 * u, 0.03 * u, 0.55 * u, 8, '#78350F');
    stem.rotation.x = 0.75; stem.position.set(0, 0.16 * u, 0.22 * u);
    g.add(stem);
    for (const [lx, ly, lz] of [[-0.08, 0.26, 0.34], [0.09, 0.30, 0.38], [0, 0.36, 0.46]]) {
      const leaf = toonBox(0.14 * u, 0.03 * u, 0.22 * u, '#2E8B57');
      leaf.position.set(lx * u, ly * u, lz * u); g.add(leaf);
    }
  } else if (k === 'handbag') {
    const bag = toonBox(0.14 * u, 0.22 * u, 0.30 * u, '#78350F');
    bag.position.set(0, -0.18 * u, 0);
    const clasp = toonBox(0.06 * u, 0.06 * u, 0.08 * u, '#EAB308');
    clasp.position.set(0, -0.10 * u, 0);
    g.add(bag, clasp);
  } else if (k === 'notepad' || k === 'document' || k === 'newspaper') {
    const col = k === 'newspaper' ? '#E2E8F0' : '#FAF6EB';
    const w = k === 'newspaper' ? 0.32 * u : 0.22 * u;
    const sheet = toonBox(w, 0.28 * u, 0.035 * u, col);
    sheet.position.set(0, 0.06 * u, 0.08 * u);
    g.add(sheet);
  } else if (k === 'camera') {
    const body = toonBox(0.24 * u, 0.16 * u, 0.14 * u, '#232B3A');
    const lens = toonCyl(0.055 * u, 0.065 * u, 0.14 * u, 48, '#475569');
    lens.rotation.x = Math.PI / 2; lens.position.z = 0.10 * u;
    const flashDome = new THREE.Mesh(new THREE.SphereGeometry(0.065 * u, 24, 18), new THREE.MeshBasicMaterial({ color: '#FEF9C3' }));
    flashDome.position.set(0.08 * u, 0.11 * u, 0.04 * u);
    const flashHalo = makeSoftGlowSprite('#FEF9C3', 0.65);
    flashHalo.scale.set(0.85 * u, 0.85 * u, 1); flashHalo.position.set(0.08 * u, 0.11 * u, 0.12 * u);
    g.add(body, lens, flashDome, flashHalo);
  } else if (k === 'coin') {
    const coin = toonCyl(0.085 * u, 0.085 * u, 0.025 * u, 48, '#FACC15');
    coin.rotation.z = Math.PI / 2; coin.position.set(0, 0.04 * u, 0.05 * u);
    g.add(coin);
  } else if (k === 'mug') {
    const cup = toonCyl(0.075 * u, 0.065 * u, 0.14 * u, 48, '#D97706');
    cup.position.set(0, 0.04 * u, 0.05 * u);
    g.add(cup);
  } else if (k === 'binoculars') {
    const b1 = toonCyl(0.045 * u, 0.045 * u, 0.20 * u, 10, '#1E293B');
    b1.rotation.x = Math.PI / 2; b1.position.set(-0.05 * u, 0, 0.08 * u);
    const b2 = toonCyl(0.045 * u, 0.045 * u, 0.20 * u, 10, '#1E293B');
    b2.rotation.x = Math.PI / 2; b2.position.set(0.05 * u, 0, 0.08 * u);
    g.add(b1, b2);
  } else if (k === 'handcuffs') {
    for (const cx of [-0.06, 0.06]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.065 * u, 0.016 * u, 8, 12), toonMat('#64748B'));
      addToonOutline(ring); ring.position.set(cx * u, -0.09 * u, 0.04 * u); g.add(ring);
    }
  } else if (k === 'paintbrush') {
    const stick = toonCyl(0.018 * u, 0.022 * u, 0.34 * u, 8, '#8C5E3A');
    stick.rotation.x = 0.45; stick.position.set(0, 0.10 * u, 0.10 * u);
    const tip = toonBox(0.09 * u, 0.10 * u, 0.04 * u, '#64748B');
    tip.position.set(0, 0.26 * u, 0.19 * u);
    g.add(stick, tip);
  }
  return g;
}

// Minimal sculptural torso overlays (e.g. flared Victorian bell skirt or naval epaulets — ZERO boxy chest cubes!)
function addOutfitDetails3D(torsoPivot, outfit, pal, h) {
  const tw = 0.155 * h;
  const th = 0.28 * h;
  const td = 0.105 * h;

  if (outfit === 'victorian_dress') {
    // Seamless flared Lathe skirt overlapping cleanly beneath waist sash
    const skirtGeo = new THREE.LatheGeometry([
      new THREE.Vector2(0.132 * h, 0.04 * h),
      new THREE.Vector2(0.165 * h, -0.04 * h),
      new THREE.Vector2(0.215 * h, -0.20 * h),
      new THREE.Vector2(0.0, -0.20 * h),
    ], 56);
    skirtGeo.computeVertexNormals();
    const skirt = new THREE.Mesh(skirtGeo, toonMat(pal.fill));
    skirt.scale.set(1.0, 1.0, 0.78);
    skirt.castShadow = true; skirt.receiveShadow = true;
    addToonOutline(skirt, { thickness: 1.0, creaseAngle: 45 });
    torsoPivot.add(skirt);
  } else if (outfit === 'navy_captain' || outfit === 'navy_sailor' || outfit === 'general_officer') {
    for (const ex of [-tw * 0.85, tw * 0.85]) {
      const ep = toonBox(tw * 0.42, th * 0.10, td * 0.56, pal.trim);
      ep.position.set(ex, th * 0.94, 0); torsoPivot.add(ep);
    }
  }
}

function build3DLimbPair(upperLen, lowerLen, radius, footSize = 0) {
  const mat = toonMat('#232834');
  const rootPivot = new THREE.Group();

  const upperGeo = new THREE.CylinderGeometry(radius * 1.1, radius * 0.94, upperLen, 32);
  upperGeo.computeVertexNormals();
  const upper = new THREE.Mesh(upperGeo, mat);
  upper.position.y = -upperLen * 0.5;
  upper.castShadow = true;
  addToonOutline(upper, { thickness: 0.9, creases: false });
  rootPivot.add(upper);

  const joint = new THREE.Group();
  joint.position.y = -upperLen;
  const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.04, 24, 18), mat);
  joint.add(kneeCap);
  rootPivot.add(joint);

  const lowerGeo = new THREE.CylinderGeometry(radius * 0.94, radius * 0.82, lowerLen, 32);
  lowerGeo.computeVertexNormals();
  const lower = new THREE.Mesh(lowerGeo, mat);
  lower.position.y = -lowerLen * 0.5;
  lower.castShadow = true;
  addToonOutline(lower, { thickness: 0.9, creases: false });
  joint.add(lower);

  const tip = new THREE.Group();
  tip.position.y = -lowerLen;
  if (footSize > 0) {
    const boot = toonBox(footSize * 0.72, footSize * 0.45, footSize * 1.45, '#232834');
    boot.position.set(0, footSize * 0.16, footSize * 0.35);
    tip.add(boot);
  } else {
    // Sculpted rounded toon hand mitten palm + thumb nub cleanly seating props
    const palmGeo = new THREE.SphereGeometry(radius * 1.65, 32, 24);
    palmGeo.computeVertexNormals();
    const palm = new THREE.Mesh(palmGeo, toonMat('#FAF6EB'));
    palm.scale.set(1.05, 1.15, 0.82);
    addToonOutline(palm, { thickness: 0.85, creases: false });
    const thumb = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.78, 20, 16), toonMat('#FAF6EB'));
    thumb.position.set(radius * 0.85, radius * 0.45, radius * 0.45);
    addToonOutline(thumb, { thickness: 0.75, creases: false });
    tip.add(palm, thumb);
  }
  joint.add(tip);

  return { rootPivot, joint, tip };
}

export function resolveDesiredYaw(spec) {
  if (typeof spec.yaw_deg === 'number') return (spec.yaw_deg * Math.PI) / 180;
  const vm = (spec.view_mode || spec.facing || 'three_quarter').toLowerCase();
  if (vm === 'front') return 0;
  if (vm === 'back' || vm === 'ots') return Math.PI * 0.88;
  if (vm === 'ots_left') return -Math.PI * 0.88;
  if (vm === 'profile' || vm === 'profile_right') return Math.PI * 0.48;
  if (vm === 'profile_left') return -Math.PI * 0.48;
  if (vm === 'left' || vm === 'three_quarter_left') return -0.58;
  return 0.58; // default dynamic 3/4 view toward right
}

export function createCharacter3DNode(spec, mood) {
  const h = spec.height || 2.4;
  const u = h / 2.4;
  const root = new THREE.Group();
  const pos = spec.pos || [0, 0, 0];
  root.position.set(pos[0], pos[1], pos[2]);

  // Real 3D ground-projected oval contact shadow anchored flush on XZ ground plane
  const shadow = makeGroundContactShadow(0.46 * u, 0.32 * u, 0.88);
  root.add(shadow);

  const hipH = 0.36 * h;
  const torsoH = 0.28 * h;
  const headR = 0.175 * h;

  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.y = hipH;
  root.add(pelvisPivot);

  const limbRad = 0.022 * h;
  const thighLen = 0.185 * h;
  const shinLen = 0.175 * h;
  const legL = build3DLimbPair(thighLen, shinLen, limbRad, 0.08 * h);
  legL.rootPivot.position.set(-0.075 * h, 0, 0);
  const legR = build3DLimbPair(thighLen, shinLen, limbRad, 0.08 * h);
  legR.rootPivot.position.set(0.075 * h, 0, 0);
  pelvisPivot.add(legL.rootPivot, legR.rootPivot);

  const torsoPivot = new THREE.Group();
  pelvisPivot.add(torsoPivot);

  const outfit = spec.outfit || 'hoodie';
  const basePal = OUTFIT_PALETTES[outfit] || OUTFIT_PALETTES.hoodie;
  const pal = {
    fill: spec.palette?.coat || spec.color || basePal.fill,
    shade: spec.palette?.vest || basePal.shade,
    trim: spec.palette?.shirt || spec.palette?.trim || basePal.trim,
  };

  const bodyGeo = new THREE.CylinderGeometry(0.145 * h, 0.135 * h, torsoH, 64, 1, false, Math.PI, Math.PI * 2);
  bodyGeo.computeVertexNormals();
  const bodyMesh = new THREE.Mesh(
    bodyGeo,
    toonMat('#FFFFFF', makeTorsoOutfitTex(outfit, pal))
  );
  bodyMesh.scale.set(1.0, 1.0, 0.72);
  bodyMesh.position.y = torsoH * 0.5;
  bodyMesh.castShadow = true; bodyMesh.receiveShadow = true;
  addToonOutline(bodyMesh, { thickness: 1.05, creaseAngle: 45 });
  torsoPivot.add(bodyMesh);

  addOutfitDetails3D(torsoPivot, outfit, pal, h);

  // Arms anchored cleanly at left/right shoulders
  const armLen = 0.155 * h;
  const armL = build3DLimbPair(armLen, armLen, limbRad * 0.92, 0);
  armL.rootPivot.position.set(-0.15 * h, torsoH * 0.88, 0);
  const armR = build3DLimbPair(armLen, armLen, limbRad * 0.92, 0);
  armR.rootPivot.position.set(0.15 * h, torsoH * 0.88, 0);
  torsoPivot.add(armL.rootPivot, armR.rootPivot);

  // Attach 3D held prop directly inside right hand socket
  if (spec.held && spec.held !== 'none') {
    const heldNode = buildHeldProp3D(spec.held, u);
    armR.tip.add(heldNode);
  }

  // Optional 3D translucent motion smear arc for fast tool swings
  const smearMat = new THREE.MeshBasicMaterial({
    color: '#FFFDF7',
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const smearArc = new THREE.Mesh(new THREE.TorusGeometry(0.28 * h, 0.025 * h, 6, 16, Math.PI * 0.75), smearMat);
  smearArc.rotation.y = Math.PI / 2;
  smearArc.position.set(0.16 * h, torsoH * 0.92, 0.12 * h);
  smearArc.visible = false;
  torsoPivot.add(smearArc);

  // Head Pivot with real 3D Sphere Head + Front Curved Expression Cap + 3D Hat!
  const headPivot = new THREE.Group();
  headPivot.position.y = torsoH + 0.015 * h;
  torsoPivot.add(headPivot);

  const neck = toonCyl(limbRad, limbRad * 1.1, 0.045 * h, 48, '#232834');
  neck.position.y = 0.015 * h;
  headPivot.add(neck);

  const headCenter = new THREE.Group();
  headCenter.position.y = 0.03 * h + headR * 0.94;
  headPivot.add(headCenter);

  const headSphere = toonSphere(headR, '#FAF6EB', null, true, 64, 48);
  headSphere.scale.set(1.06, 0.96, 0.98);
  headCenter.add(headSphere);

  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 256; faceCanvas.height = 256;
  const fctx = faceCanvas.getContext('2d');
  drawFaceCanvas(fctx, spec, 0);
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  const faceCapGeo = new THREE.SphereGeometry(
    headR * 1.016, 48, 36,
    Math.PI * 0.5 - 0.85, 1.70,
    0.58, 1.88
  );
  const faceCap = new THREE.Mesh(
    faceCapGeo,
    new THREE.MeshBasicMaterial({
      map: faceTex,
      transparent: true,
      alphaTest: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  faceCap.scale.set(1.06, 0.96, 0.98);
  headCenter.add(faceCap);

  // Optional 3D fuming rage steam puffs above ears
  const steamL = toonSphere(0.05 * h, '#FAF6EB', null, true, 32, 24);
  const steamR = toonSphere(0.05 * h, '#FAF6EB', null, true, 32, 24);
  steamL.position.set(-headR * 1.25, headR * 0.3, 0);
  steamR.position.set(headR * 1.25, headR * 0.3, 0);
  steamL.visible = steamR.visible = false;
  headCenter.add(steamL, steamR);

  const hasSolidHat = !!(spec.hat && spec.hat !== 'none');
  if (spec.hair && spec.hair !== 'none') {
    const hCol = spec.hair_color || '#4A3222';
    if (!hasSolidHat) {
      const capGeo = new THREE.SphereGeometry(headR * 1.025, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.36);
      capGeo.computeVertexNormals();
      const hairCap = new THREE.Mesh(capGeo, toonMat(hCol));
      hairCap.scale.set(1.06, 0.96, 0.98);
      addToonOutline(hairCap, { thickness: 0.9, creases: false });
      headCenter.add(hairCap);
    }
    if (spec.hair === 'bun') {
      const bun = toonSphere(headR * 0.32, hCol, null, true, 48, 36);
      bun.position.set(0, headR * 0.06, -headR * 1.02);
      headCenter.add(bun);
    }
  }
  if (hasSolidHat) {
    const defHatCol = spec.hat_color || ((['victorian_hat', 'bonnet'].includes(spec.hat) && spec.palette?.coat) ? spec.palette.coat : null);
    const hat3d = buildHat3D(spec.hat, headR, defHatCol);
    hat3d.scale.set(1.08, 1.0, 1.06);
    headCenter.add(hat3d);
  }

  root.rotation.y = resolveDesiredYaw(spec);
  root.userData = {
    spec, basePos: [...pos], h, hipH, torsoH, mood,
    pelvisPivot, torsoPivot, headPivot, headCenter,
    legL, legR, armL, armR,
    faceCanvas, fctx, faceTex, lastStep: -1,
    smearArc, steamL, steamR,
  };
  return root;
}

export function updateCharacter3DNode(node, localT, u) {
  const ud = node.userData;
  const sp = resolveCharacterState(ud.spec, localT);
  const pose = sp.pose || 'idle';
  const expr = EXPR_ALIASES[sp.expression || 'neutral'] || (sp.expression || 'neutral');

  // Update movement & 3D ground contact alignment
  const chDest = sp.move_to || sp.to;
  let speed = 0;
  if (chDest) {
    const bp = ud.basePos;
    const nx = lerp(bp[0], chDest[0], u);
    const ny = lerp(bp[1], chDest[1], u);
    const nz = lerp(bp[2], chDest[2], u);
    node.position.set(nx, ny, nz);
    const dx = chDest[0] - bp[0];
    const dz = chDest[2] - bp[2];
    speed = Math.hypot(dx, dz);
    if (speed > 0.08 && !sp.yaw_deg && !sp.view_mode) {
      node.rotation.y = Math.atan2(dx, dz);
    }
  } else if (sp.yaw_to !== undefined) {
    node.rotation.y = lerp(resolveCharacterState(ud.spec, 0).yaw_deg ?? (resolveDesiredYaw(ud.spec) * 180 / Math.PI), sp.yaw_to, u) * Math.PI / 180;
  } else {
    node.rotation.y = resolveDesiredYaw(sp);
  }

  // Update 2D curved expression face texture at 24fps
  const step = Math.floor(localT * 24);
  if (ud.lastStep !== step && (!sp.freeze || ud.lastStep === -1)) {
    drawFaceCanvas(ud.fctx, sp, sp.freeze ? 0 : step / 24);
    ud.faceTex.needsUpdate = true;
    ud.lastStep = step;
  }

  const walkCycle = (pose === 'walking' || pose === 'running' || speed > 0.15)
    ? Math.sin(localT * (pose === 'running' ? 14.0 : 8.2))
    : 0;
  const breath = Math.sin(localT * 3.6) * 0.03;
  const idleSway = Math.sin(localT * 2.1) * 0.04;

  // Pelvis height & posture
  let crouchDrop = 0;
  if (pose === 'crouching') crouchDrop = 0.12 * ud.h;
  else if (pose === 'ducking') crouchDrop = 0.22 * ud.h;
  else if (pose === 'sitting') crouchDrop = 0.16 * ud.h;
  ud.pelvisPivot.position.y = ud.hipH - crouchDrop + Math.abs(walkCycle) * 0.025 * ud.h;

  // Legs articulation
  if (pose === 'sitting') {
    ud.legL.rootPivot.rotation.set(-1.35, 0, 0); ud.legL.joint.rotation.set(1.35, 0, 0);
    ud.legR.rootPivot.rotation.set(-1.35, 0, 0); ud.legR.joint.rotation.set(1.35, 0, 0);
  } else if (pose === 'crouching' || pose === 'ducking') {
    ud.legL.rootPivot.rotation.set(-0.75, 0, -0.08); ud.legL.joint.rotation.set(1.35, 0, 0);
    ud.legR.rootPivot.rotation.set(-0.75, 0, 0.08); ud.legR.joint.rotation.set(1.35, 0, 0);
  } else {
    const stride = pose === 'running' ? 0.72 : 0.46;
    ud.legL.rootPivot.rotation.set(walkCycle * stride, 0, -0.05);
    ud.legL.joint.rotation.set(Math.max(0, -walkCycle) * 0.65, 0, 0);
    ud.legR.rootPivot.rotation.set(-walkCycle * stride, 0, 0.05);
    ud.legR.joint.rotation.set(Math.max(0, walkCycle) * 0.65, 0, 0);
  }

  // Torso lean & head tilt
  const leanFwd = pose === 'running' ? 0.22 : pose === 'chopping' ? 0.16 : pose === 'peeking' ? 0.18 : 0.04;
  ud.torsoPivot.rotation.set(leanFwd, idleSway, 0);
  ud.headPivot.rotation.set(
    breath + (pose === 'talking' ? Math.sin(localT * 7.5) * 0.06 : 0),
    0,
    pose === 'shrug_confused' || expr === 'shrug_confused' ? Math.sin(localT * 3.0) * 0.18 : Math.sin(localT * 2.0) * 0.04
  );

  // Arm & Verb-Driven Reach/Swing Articulation
  ud.smearArc.visible = false;
  if (pose === 'chopping') {
    const chopPhase = (localT % 0.56) / 0.56;
    const sw = chopPhase < 0.25 ? lerp(-0.4, -2.1, ease(chopPhase / 0.25, 'easeIn'))
      : chopPhase < 0.55 ? lerp(-2.1, -0.25, Math.pow((chopPhase - 0.25) / 0.30, 0.55))
      : lerp(-0.25, -0.4, (chopPhase - 0.55) / 0.45);
    ud.armR.rootPivot.rotation.set(sw, 0, 0.2);
    ud.armR.joint.rotation.set(-0.45, 0, 0);
    ud.armL.rootPivot.rotation.set(sw * 0.7, 0, -0.22);
    ud.armL.joint.rotation.set(-0.6, 0, 0);
    ud.smearArc.visible = chopPhase >= 0.26 && chopPhase <= 0.50;
  } else if (pose === 'pointing' || pose === 'reaching' || sp.reach_target) {
    ud.armR.rootPivot.rotation.set(-1.38 + Math.sin(localT * 4.5) * 0.08, 0.12, 0.15);
    ud.armR.joint.rotation.set(-0.18, 0, 0);
    ud.armL.rootPivot.rotation.set(0.18, 0, -0.18);
    ud.armL.joint.rotation.set(-0.35, 0, 0);
  } else if (pose === 'observing' || sp.held === 'flashlight' || sp.held === 'binoculars' || sp.held === 'pocket_watch') {
    const lift = sp.held === 'binoculars' ? -1.85 : -1.15;
    ud.armR.rootPivot.rotation.set(lift + Math.sin(localT * 2.5) * 0.08, -0.12, 0.12);
    ud.armR.joint.rotation.set(-0.72, 0, 0);
    ud.armL.rootPivot.rotation.set(0.15, 0, -0.16);
    ud.armL.joint.rotation.set(-0.4, 0, 0);
  } else if (pose === 'talking') {
    ud.armR.rootPivot.rotation.set(-0.75 + Math.sin(localT * 7.2) * 0.32, 0, 0.22);
    ud.armR.joint.rotation.set(-0.85 + Math.cos(localT * 7.2) * 0.25, 0, 0);
    ud.armL.rootPivot.rotation.set(-0.45 + Math.cos(localT * 5.2) * 0.25, 0, -0.20);
    ud.armL.joint.rotation.set(-0.75, 0, 0);
  } else if (pose === 'shouting' || pose === 'celebrating') {
    ud.armR.rootPivot.rotation.set(-2.45 + Math.sin(localT * 11) * 0.22, 0, 0.35);
    ud.armR.joint.rotation.set(-0.35, 0, 0);
    ud.armL.rootPivot.rotation.set(-2.45 - Math.sin(localT * 11) * 0.22, 0, -0.35);
    ud.armL.joint.rotation.set(-0.35, 0, 0);
  } else if (pose === 'shrug_confused' || expr === 'shrug_confused') {
    ud.armR.rootPivot.rotation.set(-0.65, 0, 0.65); ud.armR.joint.rotation.set(-0.95, 0, 0);
    ud.armL.rootPivot.rotation.set(-0.65, 0, -0.65); ud.armL.joint.rotation.set(-0.95, 0, 0);
  } else if (pose === 'ducking') {
    ud.armR.rootPivot.rotation.set(-2.3, -0.4, 0.3); ud.armR.joint.rotation.set(-1.3, 0, 0);
    ud.armL.rootPivot.rotation.set(-2.3, 0.4, -0.3); ud.armL.joint.rotation.set(-1.3, 0, 0);
  } else {
    ud.armR.rootPivot.rotation.set(-walkCycle * 0.55 + Math.sin(localT * 2.2) * 0.08, 0, 0.14);
    ud.armR.joint.rotation.set(-0.28, 0, 0);
    ud.armL.rootPivot.rotation.set(walkCycle * 0.55 - Math.sin(localT * 2.2) * 0.08, 0, -0.14);
    ud.armL.joint.rotation.set(-0.28, 0, 0);
  }

  // Fuming rage steam puffs in 3D
  const isFuming = expr === 'fuming_rage';
  ud.steamL.visible = isFuming;
  ud.steamR.visible = isFuming;
  if (isFuming) {
    const p = (Math.sin(localT * 11) + 1) * 0.5;
    const sc = 0.7 + p * 0.65;
    ud.steamL.scale.setScalar(sc);
    ud.steamR.scale.setScalar(sc);
    ud.steamL.position.y = 0.06 * ud.h + p * 0.08 * ud.h;
    ud.steamR.position.y = 0.06 * ud.h + p * 0.08 * ud.h;
  }
}
