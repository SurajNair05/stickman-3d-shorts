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
  makeGroundContactShadow,
  makeSoftGlowSprite,
} from './toon_core.mjs';

const EXPR_ALIASES = {
  smug: 'smug_side_eye',
  shocked: 'shocked_wide',
  panicked: 'shocked_wide',
  angry: 'angry_yell',
  furious: 'fuming_rage',
  focus: 'anime_locked_in_glint',
  sniper: 'anime_locked_in_glint',
  sweating: 'sweating_nervous',
  nervous: 'sweating_nervous',
  happy: 'happy_laugh',
  laughing: 'happy_laugh',
};

const OUTFIT_PALETTES = {
  police: { fill: '#2B4EA8', shade: '#1E3A8A', trim: '#FACC15' },
  scientist: { fill: '#F8FAFC', shade: '#D6E0EB', trim: '#38BDF8' },
  suit: { fill: '#35455C', shade: '#232E3E', trim: '#EF4444' },
  hoodie: { fill: '#E54D45', shade: '#991B1B', trim: '#FAF6EB' },
  soldier_khaki: { fill: '#C7AE58', shade: '#9A833B', trim: '#4A361D' },
  soldier_grey: { fill: '#7B8494', shade: '#5A6373', trim: '#475569' },
  general_officer: { fill: '#607080', shade: '#475569', trim: '#DC2626' },
  navy_captain: { fill: '#1E3A6E', shade: '#13264B', trim: '#FACC15' },
  navy_sailor: { fill: '#27467A', shade: '#192F57', trim: '#F8FAFC' },
  victorian_dress: { fill: '#7F1D1D', shade: '#450A0A', trim: '#FDE68A' },
  clockmaker: { fill: '#785337', shade: '#4D321C', trim: '#EAB308' },
  reporter: { fill: '#475569', shade: '#334155', trim: '#F8FAFC' },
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
  } else if (expr === 'anime_locked_in_glint') {
    ctx.lineWidth = 9.5;
    ctx.beginPath(); ctx.moveTo(lx - 22, eyeY - 18); ctx.lineTo(lx + 16, eyeY - 9);
    ctx.moveTo(rx + 22, eyeY - 18); ctx.lineTo(rx - 16, eyeY - 9); ctx.stroke();
    ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.ellipse(lx, eyeY + 4, 16, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(lx, eyeY + 4, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#141414'; ctx.beginPath(); ctx.ellipse(rx, eyeY + 4, 13, 6.5, 0, 0, Math.PI * 2); ctx.fill();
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

// True 3D Cel-Shaded Hats mounted on headPivot
function buildHat3D(hat, headR) {
  const g = new THREE.Group();
  if (!hat || hat === 'none') return g;
  const r = headR;

  if (hat === 'police_cap') {
    const crown = toonCyl(r * 1.15, r * 0.96, r * 0.44, 14, '#2B4EA8');
    crown.position.y = r * 0.84; g.add(crown);
    const band = toonCyl(r * 0.98, r * 0.98, r * 0.16, 14, '#0F172A');
    band.position.y = r * 0.62; g.add(band);
    const visor = toonBox(r * 1.45, r * 0.08, r * 0.72, '#0F172A');
    visor.position.set(0, r * 0.56, r * 0.74); visor.rotation.x = 0.16; g.add(visor);
    const badge = toonCyl(r * 0.18, r * 0.18, r * 0.08, 10, '#EAB308');
    badge.rotation.x = Math.PI / 2; badge.position.set(0, r * 0.85, r * 0.96); g.add(badge);
  } else if (hat === 'victorian_hat' || hat === 'bonnet') {
    const brim = toonCyl(r * 1.48, r * 1.48, r * 0.08, 18, '#450A0A');
    brim.position.y = r * 0.68; g.add(brim);
    const dome = toonCyl(r * 0.86, r * 0.96, r * 0.46, 14, hat === 'bonnet' ? '#4338CA' : '#7F1D1D');
    dome.position.y = r * 0.92; g.add(dome);
    const ribbon = toonCyl(r * 0.98, r * 0.98, r * 0.14, 14, '#FDE68A');
    ribbon.position.y = r * 0.76; g.add(ribbon);
  } else if (hat === 'top_hat') {
    const brim = toonCyl(r * 1.38, r * 1.38, r * 0.07, 18, '#1E293B');
    brim.position.y = r * 0.70; g.add(brim);
    const stovepipe = toonCyl(r * 0.82, r * 0.78, r * 0.95, 14, '#1E293B');
    stovepipe.position.y = r * 1.18; g.add(stovepipe);
    const band = toonCyl(r * 0.82, r * 0.82, r * 0.16, 14, '#DC2626');
    band.position.y = r * 0.80; g.add(band);
  } else if (hat === 'flat_cap') {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(r * 1.04, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.45), toonMat('#64748B'));
    crown.scale.set(1.02, 0.58, 1.16);
    crown.position.set(0, r * 0.56, -r * 0.05);
    addToonOutline(crown, { thickness: 1.0 }); g.add(crown);
    const bill = toonBox(r * 1.3, r * 0.07, r * 0.65, '#475569');
    bill.position.set(0, r * 0.55, r * 0.68); bill.rotation.x = 0.14; g.add(bill);
  } else if (hat === 'naval_cap') {
    const crown = toonCyl(r * 1.15, r * 0.96, r * 0.44, 14, '#F8FAFC');
    crown.position.y = r * 0.84; g.add(crown);
    const band = toonCyl(r * 0.98, r * 0.98, r * 0.16, 14, '#1E3A8A');
    band.position.y = r * 0.62; g.add(band);
    const visor = toonBox(r * 1.4, r * 0.08, r * 0.68, '#0F172A');
    visor.position.set(0, r * 0.56, r * 0.72); visor.rotation.x = 0.14; g.add(visor);
    const emblem = toonCyl(r * 0.17, r * 0.17, r * 0.08, 10, '#FACC15');
    emblem.rotation.x = Math.PI / 2; emblem.position.set(0, r * 0.85, r * 0.96); g.add(emblem);
  } else if (hat === 'sailor_cap') {
    const rim = toonCyl(r * 1.04, r * 1.04, r * 0.24, 14, '#F8FAFC');
    rim.position.y = r * 0.78; g.add(rim);
    const top = toonCyl(r * 0.92, r * 0.92, r * 0.20, 14, '#E2E8F0');
    top.position.y = r * 0.92; g.add(top);
  } else if (hat === 'brodie_helmet') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 1.02, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), toonMat('#6B7038'));
    dome.position.y = r * 0.42; addToonOutline(dome, { thickness: 1.0 }); g.add(dome);
    const brim = toonCyl(r * 1.38, r * 1.42, r * 0.07, 16, '#6B7038');
    brim.position.y = r * 0.44; g.add(brim);
  } else if (hat === 'stahlhelm') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 1.06, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), toonMat('#64748B'));
    dome.position.y = r * 0.36; addToonOutline(dome, { thickness: 1.0 }); g.add(dome);
    const flare = toonCyl(r * 1.08, r * 1.24, r * 0.24, 14, '#64748B');
    flare.position.y = r * 0.34; g.add(flare);
  }
  return g;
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
    const body = toonBox(0.24 * u, 0.16 * u, 0.14 * u, '#1E293B');
    const lens = toonCyl(0.055 * u, 0.065 * u, 0.14 * u, 12, '#475569');
    lens.rotation.x = Math.PI / 2; lens.position.z = 0.10 * u;
    g.add(body, lens);
  } else if (k === 'coin') {
    const coin = toonCyl(0.08 * u, 0.08 * u, 0.025 * u, 14, '#FACC15');
    coin.rotation.z = Math.PI / 2; coin.position.set(0, 0.04 * u, 0.05 * u);
    g.add(coin);
  } else if (k === 'mug') {
    const cup = toonCyl(0.075 * u, 0.065 * u, 0.14 * u, 12, '#D97706');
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

// Costume 3D detail attachments on Torso (min 4 distinct sculpted details per outfit)
function addOutfitDetails3D(torsoPivot, outfit, pal, h) {
  const tw = 0.155 * h;
  const th = 0.28 * h;
  const td = 0.105 * h;
  const fz = td * 0.92;

  if (outfit === 'police') {
    const tie = toonBox(tw * 0.18, th * 0.48, 0.02 * h, '#0F172A');
    tie.position.set(0, th * 0.62, fz + 0.01 * h); torsoPivot.add(tie);
    const badge = toonCyl(tw * 0.15, tw * 0.15, 0.025 * h, 10, '#EAB308');
    badge.rotation.x = Math.PI / 2; badge.position.set(tw * 0.36, th * 0.72, fz + 0.012 * h); torsoPivot.add(badge);
    for (const px of [-tw * 0.34, tw * 0.34]) {
      const pocket = toonBox(tw * 0.30, th * 0.18, 0.025 * h, pal.shade);
      pocket.position.set(px, th * 0.48, fz); torsoPivot.add(pocket);
    }
    const belt = toonCyl(tw * 0.96, tw * 0.98, th * 0.13, 14, '#0F172A');
    belt.scale.set(1.0, 1.0, 0.72); belt.position.y = th * 0.16; torsoPivot.add(belt);
    const buckle = toonBox(tw * 0.26, th * 0.15, 0.04 * h, '#CBD5E1');
    buckle.position.set(0, th * 0.16, fz + 0.01 * h); torsoPivot.add(buckle);
  } else if (outfit === 'victorian_dress') {
    const lace = toonCyl(tw * 0.65, tw * 1.05, th * 0.22, 12, pal.trim);
    lace.scale.set(1, 1, 0.72); lace.position.y = th * 0.85; torsoPivot.add(lace);
    const brooch = toonCyl(tw * 0.14, tw * 0.14, 0.03 * h, 10, '#EAB308');
    brooch.rotation.x = Math.PI / 2; brooch.position.set(0, th * 0.76, fz + 0.02 * h); torsoPivot.add(brooch);
    const sash = toonCyl(tw * 0.96, tw * 0.96, th * 0.12, 14, '#141414');
    sash.scale.set(1, 1, 0.72); sash.position.y = th * 0.24; torsoPivot.add(sash);
    const skirt = toonCyl(tw * 0.92, tw * 1.48, th * 0.72, 14, pal.fill);
    skirt.scale.set(1, 1, 0.80); skirt.position.y = -th * 0.14; torsoPivot.add(skirt);
  } else if (outfit === 'clockmaker' || outfit === 'reporter' || outfit === 'suit') {
    const shirtV = toonBox(tw * 0.38, th * 0.42, 0.025 * h, '#FAF6EB');
    shirtV.position.set(0, th * 0.72, fz); torsoPivot.add(shirtV);
    const tieCol = outfit === 'clockmaker' ? '#EAB308' : outfit === 'reporter' ? '#38BDF8' : pal.trim;
    const tie = toonBox(tw * 0.15, th * 0.44, 0.03 * h, tieCol);
    tie.position.set(0, th * 0.60, fz + 0.01 * h); torsoPivot.add(tie);
    for (const bx of [-tw * 0.34, tw * 0.34]) {
      const pocket = toonBox(tw * 0.28, th * 0.18, 0.025 * h, outfit === 'reporter' ? '#FEF08A' : pal.shade);
      pocket.position.set(bx, th * 0.48, fz); torsoPivot.add(pocket);
    }
    const belt = toonCyl(tw * 0.96, tw * 0.98, th * 0.11, 14, '#1E293B');
    belt.scale.set(1, 1, 0.72); belt.position.y = th * 0.14; torsoPivot.add(belt);
  } else if (outfit === 'navy_captain' || outfit === 'navy_sailor' || outfit === 'general_officer') {
    for (const ex of [-tw * 0.85, tw * 0.85]) {
      const ep = toonBox(tw * 0.44, th * 0.11, td * 0.6, pal.trim);
      ep.position.set(ex, th * 0.95, 0); torsoPivot.add(ep);
    }
    const bib = toonBox(tw * 0.42, th * 0.34, 0.025 * h, '#F8FAFC');
    bib.position.set(0, th * 0.76, fz); torsoPivot.add(bib);
    for (const by of [0.38, 0.56]) {
      const btn = toonCyl(tw * 0.07, tw * 0.07, 0.02 * h, 8, pal.trim);
      btn.rotation.x = Math.PI / 2; btn.position.set(0, th * by, fz + 0.01 * h); torsoPivot.add(btn);
    }
    const belt = toonCyl(tw * 0.96, tw * 0.98, th * 0.12, 14, '#0F172A');
    belt.scale.set(1, 1, 0.72); belt.position.y = th * 0.16; torsoPivot.add(belt);
  } else if (outfit === 'scientist') {
    const lapel = toonBox(tw * 0.44, th * 0.42, 0.025 * h, '#38BDF8');
    lapel.position.set(0, th * 0.72, fz); torsoPivot.add(lapel);
    for (const by of [0.30, 0.48, 0.66]) {
      const b = toonCyl(tw * 0.06, tw * 0.06, 0.02 * h, 8, '#334155');
      b.rotation.x = Math.PI / 2; b.position.set(-tw * 0.08, th * by, fz + 0.01 * h); torsoPivot.add(b);
    }
    const pen = toonBox(0.02 * h, th * 0.16, 0.025 * h, '#EF4444');
    pen.position.set(tw * 0.34, th * 0.64, fz + 0.01 * h); torsoPivot.add(pen);
  } else {
    // Hoodie / Soldier detailed torso
    const collar = toonCyl(tw * 0.65, tw * 0.80, th * 0.14, 12, pal.shade);
    collar.scale.set(1, 1, 0.75); collar.position.y = th * 0.94; torsoPivot.add(collar);
    for (const dx of [-tw * 0.18, tw * 0.18]) {
      const ds = toonBox(0.018 * h, th * 0.28, 0.02 * h, '#FAF6EB');
      ds.position.set(dx, th * 0.72, fz + 0.01 * h); torsoPivot.add(ds);
    }
    const pkt = toonBox(tw * 0.85, th * 0.25, 0.03 * h, pal.shade);
    pkt.position.set(0, th * 0.24, fz); torsoPivot.add(pkt);
    const hem = toonCyl(tw * 0.96, tw * 0.96, th * 0.10, 14, '#1E293B');
    hem.scale.set(1, 1, 0.72); hem.position.y = th * 0.06; torsoPivot.add(hem);
  }
}

function build3DLimbPair(upperLen, lowerLen, radius, footSize = 0) {
  const mat = toonMat('#18181B');
  const rootPivot = new THREE.Group();

  const upper = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.1, radius * 0.92, upperLen, 10), mat);
  upper.position.y = -upperLen * 0.5;
  upper.castShadow = true;
  addToonOutline(upper, { thickness: 0.9, creases: false });
  rootPivot.add(upper);

  const joint = new THREE.Group();
  joint.position.y = -upperLen;
  const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.05, 8, 8), mat);
  joint.add(kneeCap);
  rootPivot.add(joint);

  const lower = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.92, radius * 0.78, lowerLen, 10), mat);
  lower.position.y = -lowerLen * 0.5;
  lower.castShadow = true;
  addToonOutline(lower, { thickness: 0.9, creases: false });
  joint.add(lower);

  const tip = new THREE.Group();
  tip.position.y = -lowerLen;
  if (footSize > 0) {
    const boot = toonBox(footSize * 0.72, footSize * 0.45, footSize * 1.45, '#18181B');
    boot.position.set(0, footSize * 0.16, footSize * 0.35);
    tip.add(boot);
  } else {
    const fist = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.35, 10, 8), mat);
    addToonOutline(fist, { thickness: 0.85, creases: false });
    tip.add(fist);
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
  const pal = spec.color ? { ...basePal, fill: spec.color } : basePal;

  const bodyMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145 * h, 0.135 * h, torsoH, 16),
    toonMat(pal.fill)
  );
  bodyMesh.scale.set(1.0, 1.0, 0.72);
  bodyMesh.position.y = torsoH * 0.5;
  bodyMesh.castShadow = true; bodyMesh.receiveShadow = true;
  addToonOutline(bodyMesh, { thickness: 1.05, creaseAngle: 36 });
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

  const neck = toonCyl(limbRad, limbRad * 1.1, 0.045 * h, 8, '#18181B');
  neck.position.y = 0.015 * h;
  headPivot.add(neck);

  const headCenter = new THREE.Group();
  headCenter.position.y = 0.03 * h + headR * 0.94;
  headPivot.add(headCenter);

  const headSphere = new THREE.Mesh(
    new THREE.SphereGeometry(headR, 24, 18),
    toonMat('#FAF6EB')
  );
  headSphere.scale.set(1.06, 0.96, 0.98);
  headSphere.castShadow = true; headSphere.receiveShadow = true;
  addToonOutline(headSphere, { thickness: 1.15, creases: false });
  headCenter.add(headSphere);

  // Curved face decal mapped cleanly over the +Z front hemisphere
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 256; faceCanvas.height = 256;
  const fctx = faceCanvas.getContext('2d');
  drawFaceCanvas(fctx, spec, 0);
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  const faceCapGeo = new THREE.SphereGeometry(
    headR * 1.018, 22, 16,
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
  const steamL = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05 * h, 1), toonMat('#FAF6EB'));
  const steamR = steamL.clone();
  addToonOutline(steamL, { thickness: 0.8, creases: false });
  addToonOutline(steamR, { thickness: 0.8, creases: false });
  steamL.position.set(-headR * 1.25, headR * 0.3, 0);
  steamR.position.set(headR * 1.25, headR * 0.3, 0);
  steamL.visible = steamR.visible = false;
  headCenter.add(steamL, steamR);

  if (spec.hat && spec.hat !== 'none') {
    const hat3d = buildHat3D(spec.hat, headR);
    hat3d.scale.set(1.04, 1.0, 1.02);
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
