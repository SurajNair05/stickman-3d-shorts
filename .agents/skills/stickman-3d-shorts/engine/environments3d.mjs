import * as THREE from 'three';
import {
  lerp,
  makePainterlyTex,
  toonMat,
  matteMat,
  glassMat,
  addToonOutline,
  toonBox,
  toonCyl,
  toonSphere,
  makeGroundContactShadow,
  makeSoftGlowSprite,
  mountOnSurface,
  addCornerAOStrip,
  createStylizedWaterMaterial,
} from './toon_core.mjs';
import {
  buildProp,
  buildStylizedBuilding,
  buildStylizedTree,
  buildPalmTree,
  buildIslandDome,
  buildWarship3D,
  buildTrafficLight,
  buildTapedBox,
  buildClockDialMesh,
  buildGrandfatherClock3D,
} from './assets3d.mjs';

function addExteriorHorizonEnclosure(scene, groundCol, moodKey, mode = 'urban', brickTone = '#7C5E4E') {
  // Endless matte ground apron preventing exposed rectangular slab edges
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), matteMat(groundCol, null, 0.96));
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.04;
  apron.receiveShadow = true;
  scene.add(apron);

  const lit = moodKey === 'night';
  if (mode === 'urban') {
    // Distant T-junction skyline closing the street corridor horizon (-Z) and behind camera (+Z)
    for (const [bx, bz, bw, bh] of [
      [-10.0, -45, 11, 11.5], [1.5, -46, 12, 13.0], [13.0, -45, 11, 10.5],
      [-14.5, -24, 9, 9.0], [14.5, -24, 9, 9.5],
      [-14.5, -8, 9, 8.5], [14.5, -8, 9, 8.5],
      [-10.5, 14, 10, 9.0], [10.5, 14, 10, 9.0], [0.0, 18, 12, 9.5],
    ]) {
      const b = buildStylizedBuilding(bw, bh, 7, brickTone, '#334155', lit);
      b.position.set(bx, 0, bz);
      scene.add(b);
    }
  } else {
    // Undulating distant hills & clustered trees sealing off coastal/rural horizon edges
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const dist = 42 + (i % 3) * 6;
      const hill = toonCyl(6.5, 9.5, 5.2 + (i % 3) * 2.2, 48, '#2D6A4F', null, false);
      hill.position.set(Math.sin(a) * dist, 1.5, Math.cos(a) * dist);
      scene.add(hill);
    }
  }
}

export async function buildEnvironment(envName, shot, scene, animatedPropsOut = null) {
  const env = (envName || 'intersection').toLowerCase();
  const moodKey = shot.mood || 'daylight';

  if (env === 'metaphor_cutaway') {
    // Purpose-built clean stylized Analogy Cutaway studio stage (NO hardcoded default props!)
    const gridTex = makePainterlyTex('metagrid', '#E2E8F0', '#CBD5E1', 'tile', 10);
    const stageFloor = new THREE.Mesh(
      new THREE.CircleGeometry(120, 64),
      matteMat(shot.stage_color || '#E8EDF5', gridTex, 0.94)
    );
    stageFloor.rotation.x = -Math.PI / 2;
    stageFloor.receiveShadow = true;
    scene.add(stageFloor);

    // Smooth graphic plinth anchoring bespoke script analogy props
    const plinth = toonCyl(2.4, 2.6, 0.14, 64, '#F8FAFC');
    plinth.position.y = 0.07;
    scene.add(plinth);
    scene.add(makeGroundContactShadow(2.75, 2.75, 0.45));

    const stageSpot = new THREE.SpotLight('#FFF8EB', 7.5, 28, Math.PI / 4, 0.55, 1.2);
    stageSpot.position.set(2.5, 9.5, 6.0);
    stageSpot.castShadow = true;
    scene.add(stageSpot);
    return;
  }

  if (env === 'intersection' || env === 'road_chase') {
    const isAutumn = env === 'road_chase';
    addExteriorHorizonEnclosure(scene, isAutumn ? '#6D8558' : '#7D8794', moodKey, isAutumn ? 'nature' : 'urban', '#8A6350');
    const roadTex = makePainterlyTex('asphalt', '#5C6573', '#3E4652', 'noise', 10);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(14, 96), matteMat('#626B7A', roadTex, 0.92));
    road.rotation.x = -Math.PI / 2; road.receiveShadow = true; scene.add(road);

    const stripeMat = toonMat('#F5C542');
    for (const sx of [-0.14, 0.14]) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.02, 70), stripeMat);
      line.position.set(sx, 0.015, -18); scene.add(line);
    }
    const cwMat = toonMat('#E8E4DA');
    for (let cx = -3.8; cx <= 3.8; cx += 0.95) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.02, 2.2), cwMat);
      bar.position.set(cx, 0.02, -4.5); scene.add(bar);
    }

    const swTex = makePainterlyTex('sw', '#9CA3AF', '#6B7280', 'tile', 8);
    for (const side of [-1, 1]) {
      const sw = toonBox(16, 0.24, 90, '#9CA3AF', swTex, false);
      sw.position.set(side * 12, 0.12, -18); scene.add(sw);
    }

    const pole = toonCyl(0.12, 0.14, 6.2, 10, '#334155');
    pole.position.set(4.5, 3.1, -6.5); scene.add(pole);
    const arm = toonCyl(0.08, 0.08, 5.2, 8, '#334155');
    arm.rotation.z = Math.PI / 2; arm.position.set(2.0, 5.8, -6.5); scene.add(arm);
    const sig = buildTrafficLight(shot.signal || 'red');
    sig.position.set(-0.2, 5.1, -6.5); scene.add(sig);

    const bColors = ['#B85D43', '#5E7C9E', '#C98A4B', '#7C6253'];
    for (let z = -6; z >= -36; z -= 8.5) {
      if (isAutumn) {
        for (const sx of [-6.2, 6.2]) {
          const t = buildStylizedTree(sx < 0 ? '#E86A28' : '#F2A33C', false);
          t.position.set(sx, 0.24, z); scene.add(t);
        }
        const h1 = buildStylizedBuilding(4.5, 4.2, 4.5, '#D4C3A3', '#6E493A', false);
        h1.position.set(-10.5, 0.24, z); scene.add(h1);
        const h2 = buildStylizedBuilding(4.5, 4.2, 4.5, '#A9C2C9', '#505E6B', false);
        h2.position.set(10.5, 0.24, z); scene.add(h2);
      } else {
        const bL = buildStylizedBuilding(5.2, 8.5 + (Math.abs(z) % 5), 5.5, bColors[Math.abs(z) % 4], '#334155', moodKey === 'night');
        bL.position.set(-7.8, 0.24, z); scene.add(bL);
        const bR = buildStylizedBuilding(5.2, 7.5 + (Math.abs(z + 3) % 5), 5.5, bColors[(Math.abs(z) + 1) % 4], '#334155', moodKey === 'night');
        bR.position.set(7.8, 0.24, z); scene.add(bR);
      }
    }

    for (const fx of [-1.75, 1.78]) {
      const bollard = toonCyl(0.11, 0.13, 0.72, 48, '#D97706');
      bollard.position.set(fx, 0.36, 3.8); scene.add(bollard);
      const band = toonCyl(0.115, 0.115, 0.12, 48, '#F8FAFC', null, false);
      mountOnSurface(band, bollard, [0, 0.22, 0], false);
    }
    if (isAutumn) {
      for (const pz of [2.5, -1.5, -5.5]) {
        const pylon = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.68, 10), toonMat('#EA580C'));
        pylon.position.set(1.65, 0.34, pz); addToonOutline(pylon); scene.add(pylon);
      }
    }
    const fgCurb = toonBox(8, 0.22, 0.55, '#64748B', null, true);
    fgCurb.position.set(0, 0.11, 4.1); scene.add(fgCurb);
  } else if (env === 'car_trunk_interior') {
    const roadTex = makePainterlyTex('asphalt_n', '#272D38', '#161A22', 'noise', 10);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(40, 60), matteMat('#2A313E', roadTex, 0.94));
    road.rotation.x = -Math.PI / 2; road.receiveShadow = true; scene.add(road);

    for (let z = -12; z >= -34; z -= 10) {
      const bL = buildStylizedBuilding(5.5, 9, 5, '#4A3631', '#1E293B', true); bL.position.set(-7.5, 0, z); scene.add(bL);
      const bR = buildStylizedBuilding(5.5, 9, 5, '#3E4A59', '#1E293B', true); bR.position.set(7.5, 0, z); scene.add(bR);
    }
    const sPole = toonCyl(0.09, 0.12, 6.2, 8, '#334155');
    sPole.position.set(3.2, 3.1, -9); scene.add(sPole);
    const lampGlow = makeSoftGlowSprite('#FF9B3D', 0.45);
    lampGlow.scale.set(3.2, 3.2, 1); lampGlow.position.set(2.5, 6.0, -9); scene.add(lampGlow);

    // Unified parent sedan body assembly
    const sedanGroup = new THREE.Group();
    sedanGroup.position.set(0.6, 0, -0.5);
    scene.add(sedanGroup);

    const trunkBox = toonBox(3.4, 1.15, 3.6, '#273549', null, true);
    trunkBox.position.set(0, 0.62, 0); sedanGroup.add(trunkBox);
    const carpTex = makePainterlyTex('carp', '#434B5E', '#2D3342', 'noise', 3);
    const trunkFloor = toonBox(2.9, 0.16, 1.85, '#434B5E', carpTex, true);
    trunkFloor.position.set(0, 1.18, 1.35); sedanGroup.add(trunkFloor);
    for (const sx of [-1.50, 1.50]) {
      const sidePanel = toonBox(0.18, 0.72, 1.85, '#273549', null, true);
      sidePanel.position.set(sx, 1.48, 1.35); sedanGroup.add(sidePanel);
    }
    const toolBag = toonBox(0.65, 0.32, 0.45, '#7C2D12', null, true);
    mountOnSurface(toolBag, trunkFloor, [-0.95, 0.08, -0.30], true);
    const lid = toonBox(3.2, 0.16, 1.9, '#273549', null, true);
    lid.rotation.x = -1.02; lid.position.set(0, 2.75, 0.70); sedanGroup.add(lid);
    const plate = toonBox(0.75, 0.36, 0.06, '#E2E8F0', null, true);
    plate.position.set(0, 0.78, 2.30); sedanGroup.add(plate);
    const bumper = toonBox(3.46, 0.72, 0.42, '#1E293B', null, true);
    bumper.position.set(0, 0.56, 2.22); sedanGroup.add(bumper);
    sedanGroup.add(makeGroundContactShadow(2.2, 2.4, 0.8));

    const trunkFill = new THREE.PointLight('#FFE4A0', 3.5, 10, 1.5);
    trunkFill.position.set(0.6, 2.35, 1.1); scene.add(trunkFill);

    const fgCone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.72, 10), toonMat('#EA580C'));
    fgCone.position.set(2.4, 0.36, 4.4); addToonOutline(fgCone); scene.add(fgCone);
    const fgCurb = toonBox(6.5, 0.22, 0.6, '#475569', null, true);
    fgCurb.position.set(-1.2, 0.11, 4.6); scene.add(fgCurb);
  } else if (env === 'storage_unit') {
    const concTex = makePainterlyTex('conc', '#646B75', '#424852', 'noise', 6);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 28), matteMat('#606873', concTex, 0.94));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    addCornerAOStrip(scene, 8.4, 0.32, 0, -4.35);

    const wallTex = makePainterlyTex('corrug', '#7B8491', '#4C5461', 'wood', 4);
    const backW = toonBox(8.5, 5.2, 0.3, '#858E9B', wallTex, true);
    backW.position.set(0, 2.6, -4.5); scene.add(backW);
    for (const sx of [-4.2, 4.2]) {
      const sw = toonBox(0.3, 5.2, 8.5, '#737C8A', wallTex, true);
      sw.position.set(sx, 2.6, -0.3); scene.add(sw);
    }
    const ceil = toonBox(8.8, 0.3, 8.8, '#475569', null, false);
    ceil.position.set(0, 5.2, -0.3); scene.add(ceil);

    const rollDoor = toonCyl(0.45, 0.45, 7.6, 16, '#94A3B8');
    rollDoor.rotation.z = Math.PI / 2; rollDoor.position.set(0, 4.65, 3.8); scene.add(rollDoor);
    const cord = toonCyl(0.02, 0.02, 0.72, 6, '#1E293B');
    cord.position.set(0.2, 4.82, -1.2); scene.add(cord);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), new THREE.MeshBasicMaterial({ color: '#FFF3C4' }));
    bulb.position.set(0.2, 4.45, -1.2); scene.add(bulb);
    const bulbLight = new THREE.PointLight('#FFE2A8', 6.0, 14, 1.5);
    bulbLight.position.set(0.2, 4.15, -1.2); scene.add(bulbLight);

    const rackFrame = toonBox(1.8, 3.2, 0.85, '#475569', null, true);
    rackFrame.position.set(-2.9, 1.6, -3.2); scene.add(rackFrame);
    for (const sy of [-0.95, 0.05, 1.05]) {
      const shelfBox = buildTapedBox(1.1, 0.65, 0.72, sy === 0.05 ? '#D97706' : '#C69766');
      mountOnSurface(shelfBox, rackFrame, [0, sy, 0.05], false);
    }
    for (const [bx, by, bz, s] of [[2.8, 0, -2.8, 1.2], [2.7, 1.2, -2.7, 0.9], [1.6, 0, -3.3, 1.0], [-1.3, 0, -3.5, 0.9]]) {
      const cb = buildTapedBox(s * 1.1, s, s, '#C69766');
      cb.position.set(bx, by, bz); scene.add(cb);
    }
    const tbox = toonBox(0.85, 0.42, 0.48, '#DC2626', null, true);
    tbox.position.set(-2.2, 0.21, -1.2); scene.add(tbox);
    for (const [tx, tz] of [[2.3, -1.5], [2.7, -0.9]]) {
      const bag = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 1), toonMat('#1E293B'));
      bag.scale.set(1.0, 1.15, 0.9); bag.position.set(tx, 0.42, tz);
      addToonOutline(bag); scene.add(bag);
    }

    for (const sx of [-4.0, 4.0]) {
      const pil = toonBox(1.0, 5.5, 1.0, '#475569', null, true);
      pil.position.set(sx, 2.75, 4.0); scene.add(pil);
    }
    const fgBox = buildTapedBox(1.05, 0.85, 1.05, '#B78552');
    fgBox.position.set(-2.3, 0, 4.5); scene.add(fgBox);
  } else if (env === 'alley_dumpster') {
    addExteriorHorizonEnclosure(scene, '#756C63', moodKey, 'urban', '#8C4F3E');
    const cobTex = makePainterlyTex('cob', '#82786F', '#514A43', 'brick', 8);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 50), matteMat('#82786F', cobTex, 0.94));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

    for (let z = -4; z >= -26; z -= 8) {
      const bL = buildStylizedBuilding(5.5, 9.5, 6.5, '#9A4B3C', '#3B2F2F', false); bL.position.set(-6.4, 0, z); scene.add(bL);
      const bR = buildStylizedBuilding(5.5, 9.5, 6.5, '#B06A4B', '#3B2F2F', false); bR.position.set(6.4, 0, z); scene.add(bR);
    }
    for (const lz of [-3.5, -10.5]) {
      const lg = makeSoftGlowSprite('#FFAE52', 0.36); lg.scale.set(2.0, 2.0, 1); lg.position.set(-3.4, 3.6, lz); scene.add(lg);
    }
    const alleyFill = new THREE.PointLight('#FFD59E', 5.0, 20, 1.5);
    alleyFill.position.set(0.0, 4.2, 2.8); scene.add(alleyFill);

    const dumpGroup = new THREE.Group();
    dumpGroup.position.set(-1.55, 0, 0.2);
    scene.add(dumpGroup);
    const dumpMatTex = makePainterlyTex('dmp', '#3D8B5E', '#255B3B', 'noise', 2);
    const dumpBody = toonBox(2.6, 1.65, 1.8, '#3D8B5E', dumpMatTex, true);
    dumpBody.position.y = 0.85; dumpGroup.add(dumpBody);
    for (const rx of [-0.75, 0, 0.75]) {
      const rib = toonBox(0.14, 1.48, 1.9, '#2A6B46', null, true); rib.position.set(rx, 0.84, 0); dumpGroup.add(rib);
    }
    const rim = toonBox(2.74, 0.14, 1.92, '#52B788', null, true); rim.position.y = 1.68; dumpGroup.add(rim);
    const dumpLid = toonBox(2.7, 0.14, 1.85, '#334155', null, true);
    dumpLid.rotation.z = 0.48; dumpLid.position.set(-0.5, 2.25, 0); dumpGroup.add(dumpLid);
    dumpGroup.add(makeGroundContactShadow(1.5, 1.1, 0.72));

    for (const [bx, bz] of [[-0.05, -0.8], [0.45, -1.2]]) {
      const sack = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 1), toonMat('#1E293B'));
      sack.position.set(bx, 0.38, bz); addToonOutline(sack); scene.add(sack);
    }
    const pallet = toonBox(0.22, 1.5, 1.3, '#8C6239', makePainterlyTex('pal', '#8C6239', '#4D3219', 'wood', 1), true);
    pallet.rotation.z = -0.18; pallet.position.set(-2.7, 0.75, 4.3); scene.add(pallet);
    const fgTrash = toonCyl(0.38, 0.34, 0.9, 12, '#475569');
    fgTrash.position.set(2.3, 0.45, 4.5); scene.add(fgTrash);
  } else if (env === 'home_hallway') {
    const woodTex = makePainterlyTex('oak', '#A66F41', '#694020', 'wood', 6);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 32), matteMat('#A87042', woodTex, 0.90));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    addCornerAOStrip(scene, 0.25, 22, -4.05, -1.5);
    addCornerAOStrip(scene, 0.25, 22, 4.05, -1.5);

    const rugBase = toonBox(2.4, 0.03, 7.6, '#B45309', makePainterlyTex('rug', '#B45309', '#78350F', 'tile', 3), true);
    rugBase.position.set(0.0, 0.02, -0.6); scene.add(rugBase);
    const rugTrim = toonBox(2.55, 0.02, 7.75, '#FDE68A', null, false);
    rugTrim.position.set(0.0, 0.012, -0.6); scene.add(rugTrim);

    for (const sx of [-4.2, 4.2]) {
      const w = toonBox(0.3, 8.8, 28, '#EADCCB', null, true); w.position.set(sx, 4.4, 1.5); scene.add(w);
      const ws = toonBox(0.36, 1.9, 28, '#F5EFE4', null, true); ws.position.set(sx, 0.95, 1.5); scene.add(ws);
      const bb = toonBox(0.40, 0.24, 28, '#D6CBB8', null, true); bb.position.set(sx, 0.12, 1.5); scene.add(bb);
    }
    const ceil = toonBox(9.4, 0.3, 28, '#DFD2C2', null, false); ceil.position.set(0, 8.8, 1.5); scene.add(ceil);
    const rearWall = toonBox(9.4, 8.8, 0.3, '#EADCCB', null, false); rearWall.position.set(0, 4.4, 15.0); scene.add(rearWall);

    const roomBack = toonBox(10, 6.8, 0.3, '#DFCBB4', null, true);
    roomBack.position.set(0, 3.4, -12.0); scene.add(roomBack);
    for (const dx of [-3.1, 3.1]) {
      const sideArch = toonBox(2.6, 6.8, 0.45, '#EADCCB', null, true); sideArch.position.set(dx, 3.4, -5.5); scene.add(sideArch);
    }
    const headerArch = toonBox(8.6, 2.2, 0.45, '#EADCCB', null, true);
    headerArch.position.set(0, 5.7, -5.5); scene.add(headerArch);
    for (const px of [-1.85, 1.85]) {
      const jamb = toonBox(0.24, 4.6, 0.55, '#F5EFE4', null, true); jamb.position.set(px, 2.3, -5.48); scene.add(jamb);
    }
    const lintel = toonBox(4.0, 0.28, 0.55, '#F5EFE4', null, true); lintel.position.set(0, 4.65, -5.48); scene.add(lintel);

    const sideTbl = toonBox(1.2, 1.15, 0.85, '#7C4D2B', woodTex, true);
    sideTbl.position.set(2.4, 0.575, -4.6); scene.add(sideTbl);
    const lampStem = toonCyl(0.06, 0.14, 0.42, 10, '#475569');
    mountOnSurface(lampStem, sideTbl, [0, 0.575, 0], true);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.55, 12), toonMat('#FDE68A'));
    addToonOutline(shade);
    mountOnSurface(shade, lampStem, [0, 0.21, 0], true);

    const pot = toonCyl(0.28, 0.20, 0.52, 10, '#B45309');
    pot.position.set(-2.45, 0.26, -4.2); scene.add(pot);
    for (const [lx, ly, lz] of [[0, 0.42, 0], [-0.18, 0.34, 0.1], [0.18, 0.36, -0.1]]) {
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.20, 1), toonMat('#2E7D32'));
      addToonOutline(leaf, { thickness: 0.9, creases: false });
      mountOnSurface(leaf, pot, [lx, ly, lz], false);
    }
    for (const pz of [-0.5, -2.5]) {
      const frm = toonBox(0.12, 1.35, 1.05, '#7C4D2B', null, true); frm.position.set(-4.0, 3.1, pz); scene.add(frm);
      const art = toonBox(0.14, 1.1, 0.8, '#7FB3D5', null, false); art.position.set(-3.98, 3.1, pz); scene.add(art);
    }
    for (const sx of [-3.7, 3.7]) {
      const trim = toonBox(0.5, 6.8, 0.5, '#F5EFE4', null, true); trim.position.set(sx, 3.4, 4.4); scene.add(trim);
    }
    const fgTable = toonBox(1.4, 1.25, 1.0, '#7C4D2B', woodTex, true);
    fgTable.position.set(-2.5, 0.625, 4.6); scene.add(fgTable);
  } else if (env === 'forensics_lab') {
    const tileTex = makePainterlyTex('tile', '#DCE6ED', '#B0C4D4', 'tile', 6);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 22), matteMat('#DAE6EE', tileTex, 0.90));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    addCornerAOStrip(scene, 14, 0.28, 0, -5.32);

    const backW = toonBox(14, 6.8, 0.3, '#CBD8E3', makePainterlyTex('wtile2', '#CBD8E3', '#9AB0C2', 'tile', 4), true);
    backW.position.set(0, 3.4, -5.5); scene.add(backW);
    for (const sx of [-5.8, 5.8]) {
      const sw = toonBox(0.3, 6.8, 16, '#CBD8E3', null, true); sw.position.set(sx, 3.4, 0); scene.add(sw);
    }

    const counter = toonBox(7.2, 1.35, 1.4, '#94A3B8', null, true);
    counter.position.set(0, 0.675, -4.2); scene.add(counter);
    const cabinet = toonBox(1.8, 3.8, 0.9, '#64748B', null, true);
    cabinet.position.set(-3.1, 1.9, -4.2); scene.add(cabinet);
    const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.8, 0.08), glassMat('#BAE6FD', 0.45));
    cabGlass.position.set(-3.1, 2.2, -3.72); scene.add(cabGlass);

    const xrayBox = toonBox(2.2, 1.5, 0.16, '#334155', null, true);
    xrayBox.position.set(0.0, 3.2, -5.30); scene.add(xrayBox);
    const xrayScreen = new THREE.Mesh(new THREE.BoxGeometry(1.95, 1.25, 0.04), new THREE.MeshBasicMaterial({ color: '#BAE6FD' }));
    xrayScreen.position.set(0.0, 3.2, -5.20); scene.add(xrayScreen);

    // Anchor clipboard & microscope flush onto lab counter surface
    const clip = toonBox(0.45, 0.08, 0.6, '#B45309', null, true);
    mountOnSurface(clip, counter, [2.2, 0.675, 0.25], true);
    const micro = toonBox(0.32, 0.56, 0.36, '#334155', null, true);
    mountOnSurface(micro, counter, [-1.2, 0.675, 0.25], true);

    const lampDisc = toonCyl(0.95, 1.05, 0.2, 18, '#E0F2FE');
    lampDisc.position.set(0, 5.1, -0.5); scene.add(lampDisc);
    const labLight = new THREE.PointLight('#E0F2FE', 4.5, 18, 1.5); labLight.position.set(0, 4.8, 0.5); scene.add(labLight);

    const fgCounter = toonBox(2.4, 1.15, 1.2, '#64748B', null, true);
    fgCounter.position.set(-2.3, 0.575, 4.6); scene.add(fgCounter);
  } else if (env === 'ocean_warship') {
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(140, 140, 48, 48), createStylizedWaterMaterial('#10316B', '#2563EB', '#E0F2FE'));
    sea.rotation.x = -Math.PI / 2; scene.add(sea);
    if (shot.harbor) {
      const pier = toonBox(12, 1.2, 4.5, '#785337', makePainterlyTex('pier', '#785337', '#4A2F1B', 'wood', 3), true);
      pier.position.set(5.5, 0.6, -9.5); scene.add(pier);
      for (let py = 0; py < 4; py++) {
        const ring = toonCyl(lerp(0.85, 0.52, py / 4), lerp(0.95, 0.60, py / 4), 1.3, 14, py % 2 === 0 ? '#DC2626' : '#F8FAFC');
        ring.position.set(3.8, 1.85 + py * 1.3, -9.2); scene.add(ring);
      }
      const lTop = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.6, 12), new THREE.MeshBasicMaterial({ color: '#FEF08A' }));
      lTop.position.set(3.8, 6.7, -9.2); scene.add(lTop);
    } else {
      for (const [ix, iz, sc] of [[-12, -26, 2.2], [11, -30, 2.6], [-2, -38, 3.0]]) {
        const isl = buildIslandDome({ radius: 2.6 });
        isl.scale.setScalar(sc); isl.position.set(ix, 0, iz); scene.add(isl);
      }
    }
    for (const [bx, bz] of [[-2.4, 4.7], [2.4, 4.8]]) {
      const reef = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), toonMat('#64748B'));
      reef.scale.set(1.3, 0.7, 1.1);
      reef.position.set(bx, 0.16, bz); addToonOutline(reef); scene.add(reef);
    }
  } else if (env === 'warship_deck') {
    const rock = shot.rock_paint === true;
    const camo = Number(shot.camo_level ?? 0);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(120, 120, 36, 36), createStylizedWaterMaterial('#10316B', '#1E4E8C', '#BAE6FD'));
    sea.rotation.x = -Math.PI / 2; sea.position.y = -1.6; scene.add(sea);

    const hullCol = rock ? '#6D6862' : '#7D8B9D';
    const deck = toonBox(12, 1.8, 12, '#6B7787', makePainterlyTex('dck', '#6B7787', '#475569', 'wood', 4), true);
    deck.position.set(0, -0.9, 0); scene.add(deck);

    const bridge = toonBox(5.2, 4.2, 2.4, hullCol, null, true); bridge.position.set(-1.2, 2.1, -3.6); scene.add(bridge);
    const upperBridge = toonBox(3.4, 1.4, 2.0, hullCol, null, true); upperBridge.position.set(-1.2, 4.8, -3.7); scene.add(upperBridge);
    const mastPole = toonCyl(0.08, 0.11, 2.6, 8, '#334155'); mastPole.position.set(-1.2, 6.2, -3.7); scene.add(mastPole);
    const hatchDoor = toonBox(0.95, 1.9, 0.14, '#475569', null, true); hatchDoor.position.set(-2.4, 0.98, -2.36); scene.add(hatchDoor);

    const tur = toonBox(1.8, 1.15, 1.8, hullCol, null, true); tur.position.set(1.65, 0.58, -1.6); scene.add(tur);
    const bar = toonCyl(0.11, 0.15, 2.4, 10, '#1E293B');
    bar.rotation.x = Math.PI / 2 - 0.18; bar.position.set(1.65, 0.92, -0.35); scene.add(bar);

    if (camo >= 3) {
      for (const [fx, fy, fz, sc] of [[-2.4, 0, -2.4, 0.85], [2.4, 0, -2.5, 0.9]]) {
        const pt = buildPalmTree({ color: '#4CAF50' });
        pt.scale.setScalar(sc); pt.position.set(fx, fy, fz); scene.add(pt);
      }
    }
    const crate = buildTapedBox(0.95, 0.85, 0.95, '#8C6239'); crate.position.set(-2.3, 0, -0.6); scene.add(crate);
    const topRail = toonBox(9.0, 0.09, 0.09, '#CBD5E1', null, true); topRail.position.set(0, 0.78, 3.6); scene.add(topRail);
    for (const sx of [-1.4, 0.0, 1.4]) {
      const post = toonBox(0.11, 0.85, 0.11, '#475569', null, true); post.position.set(sx, 0.42, 3.6); scene.add(post);
    }
  } else if (env === 'tropical_shore') {
    addExteriorHorizonEnclosure(scene, '#2563EB', moodKey, 'nature', '#2E8B57');
    const sandTex = makePainterlyTex('sand', '#E5C78E', '#C4A060', 'noise', 8);
    const sand = new THREE.Mesh(new THREE.PlaneGeometry(75, 48), matteMat('#E5C78E', sandTex, 0.94));
    sand.rotation.x = -Math.PI / 2; sand.receiveShadow = true; scene.add(sand);
    const surf = new THREE.Mesh(new THREE.PlaneGeometry(160, 120, 48, 32), createStylizedWaterMaterial('#1E4E8C', '#38BDF8', '#FFFFFF'));
    surf.rotation.x = -Math.PI / 2; surf.position.set(0, -0.03, -55); scene.add(surf);

    for (const [px, pz, sc] of [[-2.6, -2.5, 0.9], [2.4, -2.8, 1.0], [-0.4, -4.2, 0.85], [3.5, -1.5, 0.8]]) {
      const pt = buildPalmTree({ color: '#2E8B57' });
      pt.scale.setScalar(sc); pt.position.set(px, 0, pz); scene.add(pt);
    }
    const bgShip = buildWarship3D({ color: '#64748B', still: true });
    bgShip.scale.setScalar(0.55); bgShip.rotation.y = 0.25; bgShip.position.set(-3.2, -0.2, -16); scene.add(bgShip);

    const stump = toonCyl(0.32, 0.40, 0.65, 10, '#785337'); stump.position.set(-1.15, 0.32, 3.5); scene.add(stump);
    const log = toonCyl(0.20, 0.22, 1.5, 10, '#785337');
    log.rotation.z = Math.PI / 2; log.rotation.y = 0.35; log.position.set(1.2, 0.20, 3.6); scene.add(log);
  } else if (env === 'sky_aerial') {
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(180, 180, 36, 36), createStylizedWaterMaterial('#153E75', '#2563EB', '#BAE6FD'));
    sea.rotation.x = -Math.PI / 2; sea.position.y = -8; scene.add(sea);
    for (const [ix, iz, sc] of [
      [-6.5, -6, 1.25], [5.5, -4, 1.15], [0.2, -2, 1.10],
      [-4.2, 5, 1.20], [6.2, 4, 1.30], [-8.5, -16, 1.65], [7.8, -15, 1.55],
    ]) {
      const isl = buildIslandDome({ radius: 2.2 });
      isl.scale.setScalar(sc); isl.position.set(ix, -8, iz); scene.add(isl);
    }
  } else if (env === 'clock_shop') {
    const oakTex = makePainterlyTex('shopoak', '#A6754B', '#734A28', 'wood', 6);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 28), matteMat('#A6754B', oakTex, 0.90));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    addCornerAOStrip(scene, 14, 0.30, 0, -4.92);

    const wall = toonBox(14, 9.2, 0.3, '#E8D8C3', makePainterlyTex('wp', '#E8D8C3', '#C9B398', 'brick', 4), true);
    wall.position.set(0, 4.6, -5.2); scene.add(wall);
    const wain = toonBox(14, 1.8, 0.34, '#7C4D2B', oakTex, true); wain.position.set(0, 0.9, -5.15); scene.add(wain);
    for (const sx of [-5.8, 5.8]) {
      const sw = toonBox(0.3, 9.2, 24, '#DECBB3', null, true); sw.position.set(sx, 4.6, 3.0); scene.add(sw);
    }
    const ceil = toonBox(14, 0.3, 24, '#C9B398', null, false); ceil.position.set(0, 9.2, 3.0); scene.add(ceil);
    const backWall = toonBox(14, 9.2, 0.3, '#DECBB3', null, false); backWall.position.set(0, 4.6, 14.5); scene.add(backWall);
    const shopFill = new THREE.PointLight('#FFE7C2', 6.5, 18, 1.4); shopFill.position.set(0, 4.2, 2.2); scene.add(shopFill);

    const handPairs = [[-0.9, 1.2], [-1.8, 0.6], [1.1, -0.7], [-2.4, 2.1], [0.8, -2.0]];
    for (let i = -2; i <= 2; i++) {
      const [ma, ha] = handPairs[i + 2];
      const wc = buildClockDialMesh(0.46, '#FAF6EB', '#B45309', ma, ha);
      wc.position.set(i * 1.45, 3.7 + (Math.abs(i) % 2) * 0.42, -4.95);
      if (shot.tilted_clocks) wc.rotation.z = (i % 2 === 0 ? 0.34 : -0.30);
      scene.add(wc);
    }
    const gfc1 = buildGrandfatherClock3D(); gfc1.position.set(-2.9, 0, -4.1); scene.add(gfc1);
    const gfc2 = buildGrandfatherClock3D(); gfc2.position.set(2.9, 0, -4.1); scene.add(gfc2);

    const counter = toonBox(4.8, 0.86, 0.95, '#8B5A33', oakTex, true);
    counter.position.set(0, 0.43, -2.1); scene.add(counter);
    const deskLampStem = toonCyl(0.03, 0.08, 0.34, 48, '#D97706');
    mountOnSurface(deskLampStem, counter, [-1.95, 0.43, 0], true);
    const deskLamp = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.22, 48), toonMat('#166534'));
    addToonOutline(deskLamp);
    mountOnSurface(deskLamp, deskLampStem, [0, 0.17, 0], true);

    // Move foreground counter corner & bell neatly to outer side edges so frames never clip hero feet
    const fgCounter = toonBox(1.1, 0.68, 0.7, '#9A6338', oakTex, true);
    fgCounter.position.set(-1.95, 0.34, 4.1); scene.add(fgCounter);
    const fgBell = toonCyl(0.16, 0.22, 0.30, 48, '#EAB308');
    fgBell.position.set(1.85, 0.15, 4.0); scene.add(fgBell);
  } else if (env === 'greenwich_observatory') {
    addExteriorHorizonEnclosure(scene, '#4E7A46', moodKey, 'urban', '#8C3B31');
    const cobTex = makePainterlyTex('gcob', '#7D746B', '#4F4841', 'brick', 8);
    const plaza = new THREE.Mesh(new THREE.PlaneGeometry(54, 48), matteMat('#7D746B', cobTex, 0.94));
    plaza.rotation.x = -Math.PI / 2; plaza.receiveShadow = true; scene.add(plaza);
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(75, 45), matteMat('#3B7A43', null, 0.94));
    lawn.rotation.x = -Math.PI / 2; lawn.position.set(0, 0.01, -24); scene.add(lawn);

    const facade = buildStylizedBuilding(11.0, 6.4, 4.4, '#A94438', '#334155', false);
    facade.position.set(0, 0, -6.5); scene.add(facade);
    for (const wx of [-9.5, 9.5]) {
      const wing = buildStylizedBuilding(7.5, 5.2, 4.0, '#96473D', '#334155', false);
      wing.position.set(wx, 0, -7.2); scene.add(wing);
    }
    const turret = toonBox(1.8, 2.2, 1.8, '#8C3B31', null, true); turret.position.set(0, 7.5, -6.5); scene.add(turret);
    const tbMast = toonCyl(0.06, 0.08, 2.8, 48, '#1E293B'); tbMast.position.set(0, 9.8, -6.5); scene.add(tbMast);
    const timeBall = toonSphere(0.55, '#DC2626', null, true);
    timeBall.position.set(0, 10.3, -6.5); scene.add(timeBall);

    // Clear courtyard sign plaque anchored above gate clock
    const wallPlaque = await buildProp({
      kind: 'wall_sign',
      width: 3.6, height: 0.72,
      bg_color: '#1E293B', border_color: '#EAB308', frame_color: '#141414',
      lines: [{ text: 'ROYAL OBSERVATORY GREENWICH', size: 28, color: '#FAF6EB' }],
      pos: [0, 5.25, -4.22],
    });
    scene.add(wallPlaque);

    const gateClock = buildClockDialMesh(1.05, '#FAF6EB', '#1E293B');
    gateClock.position.set(0, 2.9, -4.22); scene.add(gateClock);
    for (const tx of [-7.0, 7.0]) {
      const oak = buildStylizedTree('#2E7D32', false); oak.position.set(tx, 0, -4.2); scene.add(oak);
    }
    for (const gx of [-2.15, 2.15]) {
      const gPost = toonBox(0.32, 1.35, 0.32, '#1E293B', null, true); gPost.position.set(gx, 0.675, 4.1); scene.add(gPost);
      const finial = toonSphere(0.18, '#EAB308', null, true);
      mountOnSurface(finial, gPost, [0, 0.675, 0], true);
    }
  } else if (env === 'london_street') {
    addExteriorHorizonEnclosure(scene, '#6C6863', moodKey, 'urban', '#8C5E3A');
    const cobTex = makePainterlyTex('lcob', '#87837E', '#595550', 'brick', 9);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(14, 96), matteMat('#87837E', cobTex, 0.92));
    road.rotation.x = -Math.PI / 2; road.receiveShadow = true; scene.add(road);
    for (const side of [-1, 1]) {
      const sw = toonBox(14, 0.24, 96, '#9CA3AF', null, true); sw.position.set(side * 10.5, 0.12, -20); scene.add(sw);
    }
    const bCols = ['#A94438', '#8C5E3A', '#5E7C9E', '#B47B48'];
    for (let z = 6; z >= -38; z -= 8) {
      const bL = buildStylizedBuilding(5.2, 8.8, 5.5, bCols[Math.abs(z) % 4], '#334155', moodKey === 'night');
      bL.position.set(-7.6, 0.24, z); scene.add(bL);
      const bR = buildStylizedBuilding(5.2, 8.2, 5.5, bCols[(Math.abs(z) + 1) % 4], '#334155', moodKey === 'night');
      bR.position.set(7.6, 0.24, z); scene.add(bR);
    }
    for (const lz of [-2, -12, -22, -32]) {
      const pole = toonCyl(0.08, 0.12, 4.8, 48, '#1E293B'); pole.position.set(-3.2, 2.4, lz); scene.add(pole);
      const lamp = toonBox(0.38, 0.52, 0.38, '#FDE047', null, true);
      mountOnSurface(lamp, pole, [0, 2.4, 0], true);
      if (shot.wires) {
        const tPole = toonCyl(0.11, 0.15, 6.2, 48, '#785337'); tPole.position.set(2.8, 3.1, lz); scene.add(tPole);
        const cross = toonBox(1.8, 0.14, 0.14, '#785337', null, true);
        mountOnSurface(cross, tPole, [0, 2.5, 0], false);
      }
    }
    if (shot.wires) {
      for (const wx of [2.2, 2.8, 3.4]) {
        const wire = toonBox(0.04, 0.04, 52, '#EA580C', null, false); wire.position.set(wx, 5.65, -18); scene.add(wire);
      }
    }
    if (shot.podium) {
      const podGroup = new THREE.Group(); podGroup.position.set(0, 0, 1.30);
      const podBase = toonBox(0.76, 0.12, 0.56, '#3B2314', null, true); podBase.position.y = 0.06; podGroup.add(podBase);
      const podBody = toonBox(0.58, 0.72, 0.42, '#6E4423', null, true); podBody.position.y = 0.46; podGroup.add(podBody);
      const podDesk = toonBox(0.72, 0.08, 0.48, '#D97706', null, true); podDesk.position.y = 0.84; podDesk.rotation.x = 0.14; podGroup.add(podDesk);
      const podBook = toonBox(0.38, 0.05, 0.28, '#FEF3C7', null, true); podBook.position.set(0, 0.89, 0.02); podBook.rotation.x = 0.14; podGroup.add(podBook);
      podGroup.add(makeGroundContactShadow(0.55, 0.42, 0.68));
      scene.add(podGroup);
    }
    const fgBol = toonCyl(0.16, 0.20, 0.72, 48, '#334155'); fgBol.position.set(-1.95, 0.36, 4.0); scene.add(fgBol);
    const fgCurb = toonBox(8, 0.16, 0.45, '#9CA3AF', null, true); fgCurb.position.set(0, 0.08, 4.25); scene.add(fgCurb);
  } else {
    addExteriorHorizonEnclosure(scene, '#6B4E37', moodKey, 'nature', '#4A7C44');
    const mudTex = makePainterlyTex('mud', '#6B4E37', '#4A3321', 'noise', 8);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(75, 75), matteMat('#6B4E37', mudTex, 0.95));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    for (let i = -3; i <= 3; i++) {
      const t = buildStylizedTree('#4A7C44', env === 'battlefield_trench');
      t.position.set(i * 4.5, 0, -10 - Math.abs(i) * 2); scene.add(t);
    }
    const fgBags = await buildProp({ kind: 'sandbag_wall', pos: [0, 0, 4.4], width: 6 });
    scene.add(fgBags);
  }
}
