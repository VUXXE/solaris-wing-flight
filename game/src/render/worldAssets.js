// Polyfork 3D archipelago assets: lived-in airport complex, ILS/VOR/floodlights, harbor fleet, relief outposts, sculpted sea-arch, lighthouse, clumped 4,800+ mixed flora & spires.
import * as THREE from 'three';
import { LIGHTHOUSE, OUTPOSTS, RUNWAY, SEA_ARCH } from '../config.js';
import { fbm2, sampleTerrainHeight } from '../sim/worldMap.js';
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

  // 1. Airfield Complex (Control Tower, Radar Mast, Maintenance Hangar, Fire Station, Fuel Farm, Apron Fleet & Airport Nav Aids)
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

  // ILS Localizer Array (East end of RWY 09), ILS Glide Path Tower, Apron Floodlight Masts, Taxi Signs, Distance Boards, Perimeter Fence & VOR Beacon
  const { group: ilsLoc } = placeGlbOnGround(assets.ilsLocalizer, {
    x: RUNWAY.length * 0.5 + 24,
    y: RUNWAY.elevation,
    z: 0,
    rotY: -Math.PI / 2,
    scale: 1.0,
  });
  const { group: ilsGp } = placeGlbOnGround(assets.ilsGlidePath, {
    x: -235,
    y: RUNWAY.elevation,
    z: 34,
    rotY: Math.PI / 2,
    scale: 1.0,
  });
  group.add(ilsLoc, ilsGp);

  const floodBulbMat = new THREE.MeshBasicMaterial({ color: 0xffe8b0 });
  for (const fx of [-220, -142, -88, -42]) {
    const { group: mast } = placeGlbOnGround(assets.floodlight, {
      x: fx,
      y: RUNWAY.elevation,
      z: -78,
      rotY: 0,
      scale: 1.0,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.65, 8, 8), floodBulbMat);
    bulb.position.set(fx, RUNWAY.elevation + 15.8, -77.3);
    group.add(mast, bulb);
  }

  for (const tx of [-152, -112]) {
    const { group: sign } = placeGlbOnGround(assets.taxiSign, {
      x: tx,
      y: RUNWAY.elevation,
      z: -19.5,
      rotY: 0,
      scale: 1.35,
    });
    group.add(sign);
  }

  for (const dx of [-120, 120]) {
    const { group: board } = placeGlbOnGround(assets.distBoard, {
      x: dx,
      y: RUNWAY.elevation,
      z: 21.5,
      rotY: Math.PI,
      scale: 1.45,
    });
    group.add(board);
  }

  // Instanced Airport Perimeter Security Fence behind Fire Station, Fuel Farm, Hangar & Tower
  const fenceGeo = mergeGlbToGeometry(assets.fence);
  const fenceMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.25 });
  const fenceCount = 52;
  const fenceMesh = new THREE.InstancedMesh(fenceGeo, fenceMat, fenceCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < fenceCount; i += 1) {
    dummy.position.set(-272 + i * 5.0, RUNWAY.elevation, -86);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1.25);
    dummy.updateMatrix();
    fenceMesh.setMatrixAt(i, dummy.matrix);
  }
  fenceMesh.instanceMatrix.needsUpdate = true;
  group.add(fenceMesh);

  // Hilltop VOR Navigation Beacon east of airfield
  const vorY = sampleTerrainHeight(320, -185);
  const { group: vor } = placeGlbOnGround(assets.vorBeacon, {
    x: 320,
    y: vorY - 0.3,
    z: -185,
    scale: 1.45,
  });
  group.add(vor);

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
  for (let i = 0; i < 18; i += 1) {
    const hx = 180 + (i % 6) * 34 + rng.range(-8, 8);
    const hz = 132 + Math.floor(i / 6) * 32 + rng.range(-8, 8);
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
  pier.receiveShadow = true;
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
  const wakeMat = new THREE.MeshBasicMaterial({ color: 0xe6f7ff, transparent: true, opacity: 0.45 });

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

    const wake = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 22), wakeMat);
    wake.rotation.x = -Math.PI / 2;
    wake.position.set(0, 0.05, 11.5);
    boatGroup.add(wake);
    group.add(boatGroup);
  }

  // 3. Hero Sunlit Sandstone Sea-Arch with Spire Buttresses, Coastal Stacks & Perched Pines
  const boulderGeo = mergeGlbToGeometry(assets.boulder);
  const spireGeo = mergeGlbToGeometry(assets.rockSpire);
  const archMat = new THREE.MeshStandardMaterial({
    color: 0xe0ba92,
    vertexColors: true,
    roughness: 0.90,
  });
  const archGroup = new THREE.Group();
  archGroup.position.set(SEA_ARCH.x, 0, SEA_ARCH.z);
  archGroup.rotation.y = SEA_ARCH.headingRad;

  for (let s = 0; s <= 14; s += 1) {
    const a = (s / 14) * Math.PI;
    const r = SEA_ARCH.span * 0.62;
    const block = new THREE.Mesh(boulderGeo, archMat);
    block.position.set(Math.cos(a) * r, 9 + Math.sin(a) * r * 1.24, ((s % 2) - 0.5) * 2.5);
    const sc = 17.5 + (s % 3) * 2.6;
    block.scale.set(sc * 1.22, sc * 1.55, sc * 1.32);
    block.rotation.set(s * 0.18, s * 0.65, (s % 2 - 0.5) * 0.14);
    block.castShadow = true;
    block.receiveShadow = true;
    archGroup.add(block);
  }
  for (const side of [-1, 1]) {
    const buttress = new THREE.Mesh(spireGeo, archMat);
    buttress.position.set(side * SEA_ARCH.span * 0.66, -2, 0);
    buttress.scale.set(28, 22, 26);
    buttress.rotation.y = side * 0.6;
    buttress.castShadow = true;
    buttress.receiveShadow = true;
    archGroup.add(buttress);

    // Flanking offshore sea-stack spire
    const stack = new THREE.Mesh(spireGeo, archMat);
    stack.position.set(side * SEA_ARCH.span * 0.98, -3, side * 14);
    stack.scale.set(16, 15, 16);
    stack.rotation.y = side * 1.4;
    stack.castShadow = true;
    archGroup.add(stack);
  }

  // Perched pines & shrubs growing naturally on the top crest of the sandstone arch bridge
  for (const [px, py, pz, sc] of [[-14, 72, 1.5, 1.45], [2, 75, -1.2, 1.75], [16, 71, 2.0, 1.35]]) {
    const { group: crestPine } = cloneGlb(assets.tallPine);
    crestPine.position.set(px, py, pz);
    crestPine.scale.setScalar(sc);
    archGroup.add(crestPine);
  }
  for (const [bx, by, bz] of [[-7, 74, 3.0], [9, 73, -2.5]]) {
    const { group: crestBush } = cloneGlb(assets.roundBush);
    crestBush.position.set(bx, by, bz);
    crestBush.scale.setScalar(4.0);
    archGroup.add(crestBush);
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

  // 5. Full Alpine Relief Outpost Bases (Helipad 'H', Lookout Tower, Cabin, Crates, Support Vehicle, Solar Panels)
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

  // 6. Clumped Natural Forest Groves (~4,800 Instanced Mixed Flora + Boulders + Coastal Spires)
  const tallGeo = mergeGlbToGeometry(assets.tallPine);
  const youngGeo = mergeGlbToGeometry(assets.youngPine);
  const birchGeo = mergeGlbToGeometry(assets.birchTree);
  const mapleGeo = mergeGlbToGeometry(assets.mapleTree);
  const bushGeo = mergeGlbToGeometry(assets.roundBush);
  const forestMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.02 });

  const TALL_MAX = 2000;
  const YOUNG_MAX = 950;
  const BIRCH_MAX = 600;
  const MAPLE_MAX = 450;
  const BUSH_MAX = 800;

  const tallTrees = new THREE.InstancedMesh(tallGeo, forestMat, TALL_MAX);
  tallTrees.castShadow = true;
  tallTrees.receiveShadow = true;
  const youngTrees = new THREE.InstancedMesh(youngGeo, forestMat, YOUNG_MAX);
  const birchTrees = new THREE.InstancedMesh(birchGeo, forestMat, BIRCH_MAX);
  const mapleTrees = new THREE.InstancedMesh(mapleGeo, forestMat, MAPLE_MAX);
  const bushes = new THREE.InstancedMesh(bushGeo, forestMat, BUSH_MAX);

  const tintColor = new THREE.Color();
  const pineTints = [0xffffff, 0xf2fae8, 0xe8f3e0, 0xfff8eb];
  const broadTints = [0xffffff, 0xfff6dc, 0xf6f0d8, 0xffeacc];

  let tallPlaced = 0;
  let youngPlaced = 0;
  let birchPlaced = 0;
  let maplePlaced = 0;
  let bushPlaced = 0;

  // Dedicated lush alpine pine & birch woodland backdrop behind Solaris Field hangar & tower
  for (let i = 0; i < 160 && tallPlaced < TALL_MAX && birchPlaced < BIRCH_MAX; i += 1) {
    const bx = rng.range(-340, 120);
    const bz = rng.range(-310, -104);
    const bh = sampleTerrainHeight(bx, bz);
    if (bh < 13.5 || bh > 120) continue;
    dummy.position.set(bx, bh - 0.35, bz);
    dummy.rotation.set(0, rng.range(0, Math.PI * 2), 0);
    if (i % 5 === 0) {
      const sc = rng.range(1.4, 2.2);
      dummy.scale.set(sc, sc * rng.range(0.95, 1.15), sc);
      dummy.updateMatrix();
      birchTrees.setMatrixAt(birchPlaced, dummy.matrix);
      birchTrees.setColorAt(birchPlaced, tintColor.setHex(broadTints[birchPlaced % broadTints.length]));
      birchPlaced += 1;
    } else {
      const sc = rng.range(1.3, 2.35);
      dummy.scale.set(sc, sc * rng.range(0.95, 1.24), sc);
      dummy.updateMatrix();
      tallTrees.setMatrixAt(tallPlaced, dummy.matrix);
      tallTrees.setColorAt(tallPlaced, tintColor.setHex(pineTints[tallPlaced % pineTints.length]));
      tallPlaced += 1;
    }
  }

  for (
    let attempt = 0;
    attempt < 24000 &&
    (tallPlaced < TALL_MAX || youngPlaced < YOUNG_MAX || birchPlaced < BIRCH_MAX || maplePlaced < MAPLE_MAX);
    attempt += 1
  ) {
    const tx = rng.range(-1880, 1880);
    const tz = rng.range(-1820, 1820);
    if (Math.abs(tx) < 475 && Math.abs(tz) < 98) continue;
    const th = sampleTerrainHeight(tx, tz);
    if (th < 4.5 || th > 168) continue;

    // Noise-clumped grove probability matching the dark pine floor in terrainMesh.js
    const groveNoise = fbm2(tx * 0.0042 + 3.1, tz * 0.0042 - 1.7, 3);
    if (groveNoise < 0.41 && rng.next() > 0.14) continue;

    let nearPad = false;
    for (let k = 0; k < OUTPOSTS.length; k += 1) {
      if (Math.hypot(tx - OUTPOSTS[k].x, tz - OUTPOSTS[k].z) < 48) nearPad = true;
    }
    if (nearPad) continue;

    dummy.position.set(tx, th - 0.35, tz);
    dummy.rotation.set(0, rng.range(0, Math.PI * 2), 0);

    // Lower sunlit valleys favor mixed birch & maple broadleaf groves alongside conifers
    const pick = rng.next();
    if (th < 62 && pick < 0.24 && birchPlaced < BIRCH_MAX) {
      const sc = rng.range(1.3, 2.3);
      dummy.scale.set(sc, sc * rng.range(0.92, 1.18), sc);
      dummy.updateMatrix();
      birchTrees.setMatrixAt(birchPlaced, dummy.matrix);
      birchTrees.setColorAt(birchPlaced, tintColor.setHex(broadTints[birchPlaced % broadTints.length]));
      birchPlaced += 1;
    } else if (th < 56 && pick < 0.40 && maplePlaced < MAPLE_MAX) {
      const sc = rng.range(1.25, 2.25);
      dummy.scale.set(sc, sc * rng.range(0.92, 1.16), sc);
      dummy.updateMatrix();
      mapleTrees.setMatrixAt(maplePlaced, dummy.matrix);
      mapleTrees.setColorAt(maplePlaced, tintColor.setHex(broadTints[maplePlaced % broadTints.length]));
      maplePlaced += 1;
    } else if ((attempt % 3 !== 0 && tallPlaced < TALL_MAX) || youngPlaced >= YOUNG_MAX) {
      if (tallPlaced >= TALL_MAX) continue;
      const sc = rng.range(1.15, 2.25);
      dummy.scale.set(sc, sc * rng.range(0.92, 1.24), sc);
      dummy.updateMatrix();
      tallTrees.setMatrixAt(tallPlaced, dummy.matrix);
      tallTrees.setColorAt(tallPlaced, tintColor.setHex(pineTints[tallPlaced % pineTints.length]));
      tallPlaced += 1;
    } else if (youngPlaced < YOUNG_MAX) {
      const sc = rng.range(1.5, 2.75);
      dummy.scale.set(sc, sc * rng.range(0.95, 1.25), sc);
      dummy.updateMatrix();
      youngTrees.setMatrixAt(youngPlaced, dummy.matrix);
      youngTrees.setColorAt(youngPlaced, tintColor.setHex(pineTints[youngPlaced % pineTints.length]));
      youngPlaced += 1;
    }
  }

  for (let attempt = 0; attempt < 5500 && bushPlaced < BUSH_MAX; attempt += 1) {
    const bx = rng.range(-1800, 1800);
    const bz = rng.range(-1750, 1750);
    if (Math.abs(bx) < 465 && Math.abs(bz) < 102) continue;
    const bh = sampleTerrainHeight(bx, bz);
    if (bh < 3.0 || bh > 115) continue;
    dummy.position.set(bx, bh - 0.15, bz);
    dummy.rotation.set(0, rng.range(0, Math.PI * 2), 0);
    const sc = rng.range(2.6, 5.2);
    dummy.scale.set(sc, sc * rng.range(0.85, 1.2), sc);
    dummy.updateMatrix();
    bushes.setMatrixAt(bushPlaced, dummy.matrix);
    bushes.setColorAt(bushPlaced, tintColor.setHex(pineTints[bushPlaced % pineTints.length]));
    bushPlaced += 1;
  }

  for (const [m, cnt] of [
    [tallTrees, tallPlaced],
    [youngTrees, youngPlaced],
    [birchTrees, birchPlaced],
    [mapleTrees, maplePlaced],
    [bushes, bushPlaced],
  ]) {
    m.count = cnt;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    group.add(m);
  }

  // Coastal & Canyon Boulders + Jagged Rock Spires
  const boulderMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.02 });
  const ROCK_MAX = 420;
  const SPIRE_MAX = 160;
  const rocks = new THREE.InstancedMesh(boulderGeo, boulderMat, ROCK_MAX);
  const spires = new THREE.InstancedMesh(spireGeo, boulderMat, SPIRE_MAX);
  const rockTints = [0xffffff, 0xf2e4d4, 0xe4dcd2, 0xd8cec2];
  let rPlaced = 0;
  let sPlaced = 0;

  for (let attempt = 0; attempt < 4200 && rPlaced < ROCK_MAX; attempt += 1) {
    const rx = rng.range(-1820, 1820);
    const rz = rng.range(-1760, 1760);
    if (Math.abs(rx) < 475 && Math.abs(rz) < 125) continue;
    const rh = sampleTerrainHeight(rx, rz);
    if (rh < -1.2 || rh > 235) continue;
    if (rh > 14 && rh < 110 && attempt % 3 !== 0) continue;

    dummy.position.set(rx, rh - 0.6, rz);
    dummy.rotation.set(rng.range(-0.18, 0.18), rng.range(0, Math.PI * 2), rng.range(-0.18, 0.18));
    dummy.scale.set(rng.range(1.9, 5.8), rng.range(1.6, 5.0), rng.range(1.9, 5.8));
    dummy.updateMatrix();
    rocks.setMatrixAt(rPlaced, dummy.matrix);
    rocks.setColorAt(rPlaced, tintColor.setHex(rockTints[rPlaced % rockTints.length]));
    rPlaced += 1;
  }

  // Coastal sea-stack rock crags (strictly offshore/shoreline so no spikes poke through grassy hills or orbit cameras)
  for (let attempt = 0; attempt < 3600 && sPlaced < 75; attempt += 1) {
    const sx = rng.range(-1820, 1820);
    const sz = rng.range(-1760, 1760);
    if (Math.abs(sx) < 520 && Math.abs(sz) < 160) continue;
    if (Math.hypot(sx - 440, sz + 510) < 220) continue; // Keep Shot 3 orbit camera foreground clean
    if (Math.hypot(sx + 1020, sz + 840) < 180) continue; // Keep Shot 1 canyon chase lane clean
    const sh = sampleTerrainHeight(sx, sz);
    if (sh < -4.0 || sh > 1.0) continue;

    dummy.position.set(sx, sh - 1.0, sz);
    dummy.rotation.set(rng.range(-0.1, 0.1), rng.range(0, Math.PI * 2), rng.range(-0.1, 0.1));
    const sc = rng.range(3.8, 7.6);
    dummy.scale.set(sc * 1.45, sc * 0.78, sc * 1.4);
    dummy.updateMatrix();
    spires.setMatrixAt(sPlaced, dummy.matrix);
    spires.setColorAt(sPlaced, tintColor.setHex(rockTints[sPlaced % rockTints.length]));
    sPlaced += 1;
  }

  rocks.count = rPlaced;
  spires.count = sPlaced;
  rocks.instanceMatrix.needsUpdate = true;
  spires.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  if (spires.instanceColor) spires.instanceColor.needsUpdate = true;
  group.add(rocks, spires);

  return { group, radarDish, lighthouseLamp, outpostRings };
}
