// Polyfork 3D archipelago assets: airport complex, parked fleet, harbor village & boats, relief outposts, sea-arch, lighthouse, 2,500 pines & 420 boulders.
import * as THREE from 'three';
import { LIGHTHOUSE, OUTPOSTS, RUNWAY, SEA_ARCH } from '../config.js';
import { sampleTerrainHeight } from '../sim/worldMap.js';
import { cloneGlb, mergeGlbToGeometry, placeGlbOnGround } from './glbLoader.js';

function createHangarSignTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b2636';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = '#ff9e32';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 88);
  ctx.fillStyle = '#f8f2e6';
  ctx.font = 'bold 42px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SOLARIS OPS · RWY 09', 256, 50);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHelipadTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5a5f66';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#ff8a24';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(128, 128, 82, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(88, 72, 18, 112);
  ctx.fillRect(150, 72, 18, 112);
  ctx.fillRect(88, 119, 80, 18);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSolarTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#14335c';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#5fa8e8';
  ctx.lineWidth = 2;
  for (let i = 16; i < 128; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 128);
    ctx.moveTo(0, i);
    ctx.lineTo(128, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWorldAssets(rng, assets) {
  const group = new THREE.Group();
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x2a3340, roughness: 0.55, metalness: 0.45 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8a5d3b, roughness: 0.85 });

  // 1. Airfield Complex (Polyfork Control Tower, Radar Mast, Maintenance Hangar + SOLARIS OPS sign, Fire Station, Fuel Farm & Apron Vehicles)
  const { group: tower } = placeGlbOnGround(assets.controlTower, {
    x: RUNWAY.towerPos.x,
    y: RUNWAY.towerPos.y,
    z: RUNWAY.towerPos.z,
    scale: 0.78,
  });
  group.add(tower);

  const towerBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff3b2f }),
  );
  towerBeacon.position.set(RUNWAY.towerPos.x, RUNWAY.towerPos.y + 35.8, RUNWAY.towerPos.z);
  group.add(towerBeacon);

  const { group: radarMast, getNode: getRadarNode } = placeGlbOnGround(assets.radarMast, {
    x: -36,
    y: RUNWAY.elevation,
    z: -64,
    scale: 1.0,
  });
  group.add(radarMast);
  const radarDish = getRadarNode('radar-head');

  const { group: hangar } = placeGlbOnGround(assets.hangar, {
    x: RUNWAY.hangarPos.x,
    y: RUNWAY.hangarPos.y,
    z: RUNWAY.hangarPos.z,
    scale: 0.78,
  });
  group.add(hangar);

  const hangarSign = new THREE.Mesh(
    new THREE.PlaneGeometry(18.0, 2.6),
    new THREE.MeshBasicMaterial({ map: createHangarSignTex() }),
  );
  hangarSign.position.set(RUNWAY.hangarPos.x, RUNWAY.hangarPos.y + 13.8, RUNWAY.hangarPos.z + 19.1);
  group.add(hangarSign);

  const { group: fireStation } = placeGlbOnGround(assets.fireStation, {
    x: -244,
    y: RUNWAY.elevation,
    z: -62,
    scale: 0.92,
  });
  group.add(fireStation);

  for (const tz of [-58, -73]) {
    const { group: fuelTank } = placeGlbOnGround(assets.fuelTank, {
      x: -208,
      y: RUNWAY.elevation,
      z: tz,
      scale: 0.62,
    });
    group.add(fuelTank);
  }

  // Apron Fleet & Ground Support Vehicles
  const { group: twinProp } = placeGlbOnGround(assets.twinProp, {
    x: -164,
    y: RUNWAY.elevation,
    z: -34,
    rotY: 0.42,
    scale: 1.05,
  });
  const { group: apronHeli } = placeGlbOnGround(assets.helicopter, {
    x: -90,
    y: RUNWAY.elevation,
    z: -38,
    rotY: -0.65,
    scale: 1.0,
  });
  const { group: fuelTruck } = placeGlbOnGround(assets.fuelTruck, {
    x: -116,
    y: RUNWAY.elevation,
    z: -35,
    rotY: 0.55,
    scale: 1.0,
  });
  const { group: followMe } = placeGlbOnGround(assets.followMe, {
    x: -138,
    y: RUNWAY.elevation,
    z: -27,
    rotY: 1.45,
    scale: 1.0,
  });
  group.add(twinProp, apronHeli, fuelTruck, followMe);

  // Runway 09 ALSF Approach Light Gantries extending west of threshold
  for (let i = 1; i <= 5; i += 1) {
    const gx = -RUNWAY.length * 0.5 - i * 34;
    const gy = sampleTerrainHeight(gx, 0);
    if (gy < 1.0) continue;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 14), darkMetalMat);
    bar.position.set(gx, gy + 1.4, 0);
    group.add(bar);
    for (let k = -2; k <= 2; k += 1) {
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xffefad }),
      );
      bulb.position.set(gx, gy + 1.85, k * 2.8);
      group.add(bulb);
    }
  }

  // 2. Coastal Harbor Village (Polyfork Cabins & Boathouses) + Pier + Sail/Fishing Fleet
  for (let i = 0; i < 16; i += 1) {
    const hx = 185 + (i % 6) * 34 + rng.range(-8, 8);
    const hz = 135 + Math.floor(i / 6) * 32 + rng.range(-8, 8);
    const hy = sampleTerrainHeight(hx, hz);
    if (hy < 2.2) continue;
    const asset = i % 3 === 0 ? assets.boathouse : assets.cabin;
    const { group: building } = placeGlbOnGround(asset, {
      x: hx,
      y: hy - 0.35,
      z: hz,
      rotY: -0.35 + rng.range(-0.3, 0.3),
      scale: 2.0,
    });
    group.add(building);
  }

  const pier = new THREE.Mesh(new THREE.BoxGeometry(12, 1.4, 72), woodMat);
  pier.position.set(310, 1.8, 305);
  group.add(pier);

  const boatCoords = [
    [-1240, -960, 0.7],
    [-1030, -830, 0.6],
    [-760, -640, 0.5],
    [-550, -490, 0.9],
    [350, 345, -0.4],
    [420, 395, 0.2],
    [250, 380, 1.1],
    [-820, 190, 0.3],
    [620, 260, -0.8],
    [820, -240, 2.2],
  ];
  const wakeMat = new THREE.MeshBasicMaterial({ color: 0xe6f7ff, transparent: true, opacity: 0.42 });

  for (let i = 0; i < boatCoords.length; i += 1) {
    const [bx, bz, brot] = boatCoords[i];
    if (sampleTerrainHeight(bx, bz) > -1.0) continue;
    const isFishing = i % 2 === 0;
    const boatGroup = new THREE.Group();
    boatGroup.position.set(bx, 0.15, bz);
    boatGroup.rotation.y = brot;

    const { group: boatModel } = cloneGlb(isFishing ? assets.fishingBoat : assets.caiqueBoat);
    boatModel.scale.setScalar(isFishing ? 1.9 : 2.0);
    boatGroup.add(boatModel);

    const wake = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 20), wakeMat);
    wake.rotation.x = -Math.PI / 2;
    wake.position.set(0, 0.05, 11);
    boatGroup.add(wake);
    group.add(boatGroup);
  }

  // 3. Sculpted Sandstone Sea-Arch built from Polyfork Boulder geometry
  const archGeo = mergeGlbToGeometry(assets.boulder);
  const archMat = new THREE.MeshStandardMaterial({
    color: 0xa6947d,
    vertexColors: true,
    roughness: 0.92,
  });
  const archGroup = new THREE.Group();
  archGroup.position.set(SEA_ARCH.x, 0, SEA_ARCH.z);
  archGroup.rotation.y = SEA_ARCH.headingRad;

  for (let s = 0; s <= 12; s += 1) {
    const a = (s / 12) * Math.PI;
    const r = SEA_ARCH.span * 0.62;
    const block = new THREE.Mesh(archGeo, archMat);
    block.position.set(Math.cos(a) * r, 8 + Math.sin(a) * r * 1.24, ((s % 2) - 0.5) * 3.5);
    const sc = 16 + (s % 3) * 3.2;
    block.scale.set(sc * 1.15, sc * 1.65, sc * 1.25);
    block.rotation.set(s * 0.25, s * 0.7, (s % 2 - 0.5) * 0.2);
    block.castShadow = true;
    block.receiveShadow = true;
    archGroup.add(block);
  }
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(archGeo, archMat);
    pillar.position.set(side * SEA_ARCH.span * 0.64, -4, 0);
    pillar.scale.set(22, 42, 24);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    archGroup.add(pillar);
  }
  group.add(archGroup);

  // 4. Outer Reef Polyfork Striped Lighthouse + Keeper Cabin + Rotating Lamp
  const lhY = sampleTerrainHeight(LIGHTHOUSE.x, LIGHTHOUSE.z);
  const { group: lhGroup, getNode: getLhNode } = placeGlbOnGround(assets.lighthouse, {
    x: LIGHTHOUSE.x,
    y: lhY - 0.4,
    z: LIGHTHOUSE.z,
    scale: 3.1,
  });
  group.add(lhGroup);
  const lighthouseLamp = getLhNode('lamp');

  const lhGlow = new THREE.Mesh(
    new THREE.SphereGeometry(2.0, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xffe494 }),
  );
  lhGlow.position.set(LIGHTHOUSE.x, lhY + 29.0, LIGHTHOUSE.z);
  group.add(lhGlow);

  const keeperY = sampleTerrainHeight(LIGHTHOUSE.x + 15, LIGHTHOUSE.z + 5);
  const { group: keeperCabin } = placeGlbOnGround(assets.cabin, {
    x: LIGHTHOUSE.x + 15,
    y: keeperY - 0.3,
    z: LIGHTHOUSE.z + 5,
    rotY: 0.4,
    scale: 1.8,
  });
  group.add(keeperCabin);

  // 5. Full Alpine Relief Outpost Bases (Helipad 'H', Polyfork Lookout Tower, Cabin, Crates, Support Vehicle, Solar Panels)
  const helipadMat = new THREE.MeshStandardMaterial({ map: createHelipadTex(), roughness: 0.8 });
  const solarMat = new THREE.MeshStandardMaterial({ map: createSolarTex(), roughness: 0.25, metalness: 0.45 });
  const outpostRings = [];

  for (let i = 0; i < OUTPOSTS.length; i += 1) {
    const op = OUTPOSTS[i];
    const oy = sampleTerrainHeight(op.x, op.z);

    const pad = new THREE.Mesh(new THREE.CylinderGeometry(24, 26, 1.1, 24), helipadMat);
    pad.position.set(op.x, oy + 0.55, op.z);
    pad.receiveShadow = true;
    group.add(pad);

    const { group: opCabin } = placeGlbOnGround(assets.cabin, {
      x: op.x + 26,
      y: sampleTerrainHeight(op.x + 26, op.z - 14) - 0.35,
      z: op.z - 14,
      rotY: -0.45,
      scale: 1.9,
    });
    const { group: opTower } = placeGlbOnGround(assets.lookoutTower, {
      x: op.x - 24,
      y: sampleTerrainHeight(op.x - 24, op.z + 15) - 0.35,
      z: op.z + 15,
      rotY: 0.35,
      scale: 2.2,
    });
    const { group: opCar } = placeGlbOnGround(assets.followMe, {
      x: op.x + 15,
      y: sampleTerrainHeight(op.x + 15, op.z - 22) - 0.15,
      z: op.z - 22,
      rotY: 0.9,
      scale: 1.35,
    });
    group.add(opCabin, opTower, opCar);

    for (let c = 0; c < 3; c += 1) {
      const cx = op.x + 21 + c * 2.3;
      const cz = op.z - 7 + (c % 2) * 2.1;
      const { group: crate } = placeGlbOnGround(assets.crate, {
        x: cx,
        y: sampleTerrainHeight(cx, cz) - 0.1,
        z: cz,
        rotY: c * 0.6,
        scale: 2.2,
      });
      group.add(crate);
    }

    if (i === 1) {
      const { group: opHeli } = placeGlbOnGround(assets.helicopter, {
        x: op.x + 24,
        y: sampleTerrainHeight(op.x + 24, op.z + 18) - 0.1,
        z: op.z + 18,
        rotY: -0.9,
        scale: 1.05,
      });
      group.add(opHeli);
    }

    // Angled solar panel array
    for (let sp = 0; sp < 3; sp += 1) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.25, 6.5), solarMat);
      panel.position.set(op.x - 24 + sp * 6.0, oy + 2.2, op.z - 16);
      panel.rotation.x = 0.45;
      group.add(panel);
    }

    const beaconRing = new THREE.Mesh(
      new THREE.TorusGeometry(op.radius * 0.72, 1.35, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.78 }),
    );
    beaconRing.rotation.x = Math.PI / 2;
    beaconRing.position.set(op.x, oy + 22, op.z);
    group.add(beaconRing);
    outpostRings.push(beaconRing);
  }

  // 6. 2,500 Instanced Polyfork Conifer Pines + 420 Instanced Polyfork Boulders
  const tallGeo = mergeGlbToGeometry(assets.tallPine);
  const youngGeo = mergeGlbToGeometry(assets.youngPine);
  const forestMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.02 });

  const TALL_MAX = 1700;
  const YOUNG_MAX = 800;
  const tallTrees = new THREE.InstancedMesh(tallGeo, forestMat, TALL_MAX);
  const youngTrees = new THREE.InstancedMesh(youngGeo, forestMat, YOUNG_MAX);

  const dummy = new THREE.Object3D();
  const tintColor = new THREE.Color();
  const pineTints = [0xffffff, 0xf2fae8, 0xe8f3e0, 0xfff8eb];
  let tallPlaced = 0;
  let youngPlaced = 0;

  for (let attempt = 0; attempt < 9500 && (tallPlaced < TALL_MAX || youngPlaced < YOUNG_MAX); attempt += 1) {
    const tx = rng.range(-1850, 1850);
    const tz = rng.range(-1800, 1800);
    if (Math.abs(tx) < 470 && Math.abs(tz) < 125) continue;
    const th = sampleTerrainHeight(tx, tz);
    if (th < 4.5 || th > 165) continue;
    let nearPad = false;
    for (let k = 0; k < OUTPOSTS.length; k += 1) {
      if (Math.hypot(tx - OUTPOSTS[k].x, tz - OUTPOSTS[k].z) < 52) nearPad = true;
    }
    if (nearPad) continue;

    dummy.position.set(tx, th - 0.35, tz);
    dummy.rotation.set(0, rng.range(0, Math.PI * 2), 0);

    if ((attempt % 3 !== 0 && tallPlaced < TALL_MAX) || youngPlaced >= YOUNG_MAX) {
      const sc = rng.range(1.1, 2.15);
      dummy.scale.set(sc, sc * rng.range(0.92, 1.22), sc);
      dummy.updateMatrix();
      tallTrees.setMatrixAt(tallPlaced, dummy.matrix);
      tintColor.setHex(pineTints[tallPlaced % pineTints.length]);
      tallTrees.setColorAt(tallPlaced, tintColor);
      tallPlaced += 1;
    } else if (youngPlaced < YOUNG_MAX) {
      const sc = rng.range(1.4, 2.6);
      dummy.scale.set(sc, sc * rng.range(0.95, 1.25), sc);
      dummy.updateMatrix();
      youngTrees.setMatrixAt(youngPlaced, dummy.matrix);
      tintColor.setHex(pineTints[youngPlaced % pineTints.length]);
      youngTrees.setColorAt(youngPlaced, tintColor);
      youngPlaced += 1;
    }
  }
  tallTrees.count = tallPlaced;
  youngTrees.count = youngPlaced;
  tallTrees.instanceMatrix.needsUpdate = true;
  youngTrees.instanceMatrix.needsUpdate = true;
  if (tallTrees.instanceColor) tallTrees.instanceColor.needsUpdate = true;
  if (youngTrees.instanceColor) youngTrees.instanceColor.needsUpdate = true;
  group.add(tallTrees, youngTrees);

  const boulderGeo = mergeGlbToGeometry(assets.boulder);
  const boulderMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.02 });
  const ROCK_MAX = 420;
  const rocks = new THREE.InstancedMesh(boulderGeo, boulderMat, ROCK_MAX);
  const rockTints = [0xffffff, 0xf2e8dc, 0xe0dbd4, 0xd4ccc4];
  let rPlaced = 0;

  for (let attempt = 0; attempt < 4000 && rPlaced < ROCK_MAX; attempt += 1) {
    const rx = rng.range(-1800, 1800);
    const rz = rng.range(-1750, 1750);
    if (Math.abs(rx) < 475 && Math.abs(rz) < 125) continue;
    const rh = sampleTerrainHeight(rx, rz);
    if (rh < -1.2 || rh > 235) continue;
    if (rh > 14 && rh < 110 && attempt % 3 !== 0) continue;

    dummy.position.set(rx, rh - 0.6, rz);
    dummy.rotation.set(rng.range(-0.18, 0.18), rng.range(0, Math.PI * 2), rng.range(-0.18, 0.18));
    dummy.scale.set(rng.range(1.8, 5.5), rng.range(1.5, 4.8), rng.range(1.8, 5.5));
    dummy.updateMatrix();
    rocks.setMatrixAt(rPlaced, dummy.matrix);
    tintColor.setHex(rockTints[rPlaced % rockTints.length]);
    rocks.setColorAt(rPlaced, tintColor);
    rPlaced += 1;
  }
  rocks.count = rPlaced;
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  group.add(rocks);

  return { group, radarDish, lighthouseLamp, outpostRings };
}
