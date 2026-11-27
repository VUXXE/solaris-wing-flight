// Paved Runway 09/27, Polyfork PAPI & windsock, waypoint rings, and rich archipelago world assets.
import * as THREE from 'three';
import { OUTPOSTS, RUNWAY } from '../config.js';
import { sampleTerrainHeight } from '../sim/worldMap.js';
import { placeGlbOnGround } from './glbLoader.js';
import { createWorldAssets } from './worldAssets.js';

function createRunwayTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#252930';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let i = 0; i < 650; i += 1) {
    ctx.fillRect((i * 73) % 2048, (i * 37) % 256, 10, 2);
  }

  // Runway edge lines & displaced threshold bars
  ctx.fillStyle = '#f2efe9';
  ctx.fillRect(16, 12, 2016, 5);
  ctx.fillRect(16, 239, 2016, 5);

  for (let s = 0; s < 6; s += 1) {
    const y = 26 + s * 36;
    ctx.fillRect(28, y, 76, 18);
    ctx.fillRect(1944, y, 76, 18);
  }

  ctx.save();
  ctx.fillStyle = '#f6f2e8';
  ctx.font = 'bold 54px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.translate(155, 128);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('09', 0, 0);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#f6f2e8';
  ctx.font = 'bold 54px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.translate(1893, 128);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('27', 0, 0);
  ctx.restore();

  ctx.fillStyle = '#f2efe9';
  ctx.fillRect(280, 56, 110, 20);
  ctx.fillRect(280, 180, 110, 20);
  ctx.fillRect(1658, 56, 110, 20);
  ctx.fillRect(1658, 180, 110, 20);

  for (let x = 220; x < 1820; x += 90) {
    ctx.fillRect(x, 124, 52, 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createLandmarks(rng, assets) {
  const group = new THREE.Group();

  // 1. Paved Runway 09 / 27 + Taxiway Apron + Yellow Hold-Short Markings
  const rwGeo = new THREE.PlaneGeometry(RUNWAY.length, RUNWAY.width);
  rwGeo.rotateX(-Math.PI / 2);
  const rwMat = new THREE.MeshStandardMaterial({
    map: createRunwayTexture(),
    roughness: 0.86,
    metalness: 0.05,
  });
  const runwayMesh = new THREE.Mesh(rwGeo, rwMat);
  runwayMesh.position.set(RUNWAY.centerX, RUNWAY.elevation + 0.08, RUNWAY.centerZ);
  runwayMesh.receiveShadow = true;
  group.add(runwayMesh);

  const taxiMat = new THREE.MeshStandardMaterial({ color: 0x343942, roughness: 0.9 });
  const taxiMesh = new THREE.Mesh(new THREE.BoxGeometry(185, 0.14, 38), taxiMat);
  taxiMesh.position.set(-130, RUNWAY.elevation + 0.05, -35);
  taxiMesh.receiveShadow = true;
  group.add(taxiMesh);

  const yellowLineMat = new THREE.MeshBasicMaterial({ color: 0xf5c43d });
  const holdBar = new THREE.Mesh(new THREE.BoxGeometry(36, 0.18, 1.2), yellowLineMat);
  holdBar.position.set(-130, RUNWAY.elevation + 0.1, -21);
  group.add(holdBar);

  // Runway edge & threshold beacons
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  const thrMat = new THREE.MeshBasicMaterial({ color: 0x4bff9c });
  const beaconGeo = new THREE.SphereGeometry(0.65, 8, 8);
  for (let x = -RUNWAY.length * 0.5; x <= RUNWAY.length * 0.5; x += 48) {
    for (const side of [-1, 1]) {
      const b = new THREE.Mesh(beaconGeo, Math.abs(x) > RUNWAY.length * 0.45 ? thrMat : edgeMat);
      b.position.set(x, RUNWAY.elevation + 0.45, side * (RUNWAY.width * 0.5 + 1.5));
      group.add(b);
    }
  }

  // Dynamic PAPI glideslope 4-box Polyfork units beside RWY 09 touchdown zone
  const papiLamps = [];
  const papiMatBase = [0, 1, 2, 3].map(() => new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
  for (let i = 0; i < 4; i += 1) {
    const { group: papiUnit } = placeGlbOnGround(assets.papi, {
      x: -245,
      y: RUNWAY.elevation,
      z: -24 - i * 4.5,
      rotY: -Math.PI / 2,
      scale: 1.8,
    });
    group.add(papiUnit);

    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 10), papiMatBase[i]);
    lamp.position.set(-246.0, RUNWAY.elevation + 1.05, -24 - i * 4.5);
    group.add(lamp);
    papiLamps.push(papiMatBase[i]);
  }

  // Animated Polyfork Windsock
  const { group: windsockGroup, getNode: getWindsockNode } = placeGlbOnGround(assets.windsock, {
    x: RUNWAY.windsockPos.x,
    y: RUNWAY.windsockPos.y,
    z: RUNWAY.windsockPos.z,
    scale: 1.55,
  });
  group.add(windsockGroup);
  const windsockPivot = getWindsockNode('swivel');
  const windsockSway = getWindsockNode('sway');

  // Mount rich Polyfork world assets (tower, hangar, radar, fire station, apron aircraft, boats, cabins, outposts, pines & boulders)
  const worldAssets = createWorldAssets(rng, assets);
  group.add(worldAssets.group);

  // Sleek Glowing Waypoint Rings Pool with 4 compass pylon fins
  const ringGroup = new THREE.Group();
  group.add(ringGroup);
  const ringPool = [];
  const finGeo = new THREE.BoxGeometry(2.2, 5.4, 2.2);
  for (let i = 0; i < 10; i += 1) {
    const rWrapper = new THREE.Group();
    const torus = new THREE.Mesh(
      new THREE.TorusGeometry(30, 1.25, 12, 40),
      new THREE.MeshStandardMaterial({
        color: 0xffb838,
        emissive: 0xff7b14,
        emissiveIntensity: 1.35,
        roughness: 0.3,
        metalness: 0.4,
      }),
    );
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(33.5, 0.55, 8, 40),
      new THREE.MeshBasicMaterial({ color: 0xffe49e, transparent: true, opacity: 0.5 }),
    );
    rWrapper.add(torus, halo);
    for (let f = 0; f < 4; f += 1) {
      const a = (f * Math.PI) / 2;
      const fin = new THREE.Mesh(finGeo, torus.material);
      fin.position.set(Math.cos(a) * 32.2, Math.sin(a) * 32.2, 0);
      fin.rotation.z = a - Math.PI / 2;
      rWrapper.add(fin);
    }
    rWrapper.visible = false;
    ringGroup.add(rWrapper);
    ringPool.push({ wrapper: rWrapper, torus, halo });
  }

  function update(missionState, acPos, timeSec) {
    if (worldAssets.radarDish) worldAssets.radarDish.rotation.y = timeSec * 1.4;
    if (worldAssets.lighthouseLamp) worldAssets.lighthouseLamp.rotation.y = timeSec * 1.6;
    const windRad = (missionState.mission.wind.dirDeg * Math.PI) / 180;
    if (windsockPivot) {
      windsockPivot.rotation.y = Math.PI * 0.5 - windRad + Math.sin(timeSec * 4.2) * 0.14;
    }
    if (windsockSway) {
      windsockSway.rotation.x = Math.sin(timeSec * 6.5) * 0.08;
    }

    const distToTd = Math.max(40, RUNWAY.touchdownX - acPos.x);
    const slopeDeg = (Math.atan2(acPos.y - RUNWAY.elevation, distToTd) * 180) / Math.PI;
    const whiteCount = slopeDeg > 4.4 ? 4 : slopeDeg > 3.7 ? 3 : slopeDeg > 3.1 ? 2 : slopeDeg > 2.4 ? 1 : 0;
    for (let i = 0; i < 4; i += 1) {
      papiLamps[i].color.setHex(i < whiteCount ? 0xf6fff8 : 0xff3b30);
    }

    const isAirdrop = missionState.mission.id === 'airdrop-relief';
    for (let i = 0; i < worldAssets.outpostRings.length; i += 1) {
      worldAssets.outpostRings[i].visible = isAirdrop && !missionState.objectives[i]?.cleared;
      worldAssets.outpostRings[i].position.y =
        sampleTerrainHeight(OUTPOSTS[i].x, OUTPOSTS[i].z) + 22 + Math.sin(timeSec * 3.0 + i) * 3.0;
    }

    let poolIdx = 0;
    for (let i = 0; i < missionState.objectives.length && poolIdx < ringPool.length; i += 1) {
      const obj = missionState.objectives[i];
      if (obj.kind !== 'ring' || obj.cleared) continue;
      const item = ringPool[poolIdx];
      poolIdx += 1;
      const isActive = i === missionState.activeIndex;
      item.wrapper.visible = true;
      item.wrapper.position.set(obj.x, obj.y, obj.z);
      item.wrapper.rotation.y = -((obj.headingDeg ?? 90) * Math.PI) / 180;
      const sc = (obj.radius / 30) * (isActive ? 1.0 + 0.045 * Math.sin(timeSec * 4.5) : 0.92);
      item.wrapper.scale.setScalar(sc);
      item.torus.material.color.setHex(isActive ? 0xffc13b : 0x4fb8ff);
      item.torus.material.emissive.setHex(isActive ? 0xff6e14 : 0x165e99);
      item.torus.material.emissiveIntensity = isActive ? 1.5 : 0.65;
      item.halo.visible = isActive;
    }
    for (let i = poolIdx; i < ringPool.length; i += 1) {
      ringPool[i].wrapper.visible = false;
    }
  }

  return { group, update };
}
