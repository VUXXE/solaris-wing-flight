// Pooled smoke/flare VFX, smooth wingtip vortex ribbon contrails, and Polyfork parachute relief crates.
import * as THREE from 'three';
import { CALDERA, OUTPOSTS, SEA_ARCH } from '../config.js';
import { sampleTerrainHeight } from '../sim/worldMap.js';
import { cloneGlb } from './glbLoader.js';

function createContrailRibbon(maxPoints = 32) {
  const positions = new Float32Array(maxPoints * 2 * 3);
  const colors = new Float32Array(maxPoints * 2 * 3);
  const indices = [];
  for (let i = 0; i < maxPoints - 1; i += 1) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);

  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;

  const history = [];
  function pushPoint(pt, rightVec) {
    history.unshift({ p: pt.clone(), r: rightVec.clone() });
    if (history.length > maxPoints) history.pop();
    const n = history.length;
    for (let i = 0; i < maxPoints; i += 1) {
      const h = history[Math.min(i, Math.max(0, n - 1))];
      const t = i / Math.max(1, maxPoints - 1);
      const halfW = n > 1 && i < n ? (1 - t) * 0.16 : 0;
      const shade = 1 - t * 0.35;
      const base = i * 6;
      if (h) {
        positions[base] = h.p.x - h.r.x * halfW;
        positions[base + 1] = h.p.y - h.r.y * halfW;
        positions[base + 2] = h.p.z - h.r.z * halfW;
        positions[base + 3] = h.p.x + h.r.x * halfW;
        positions[base + 4] = h.p.y + h.r.y * halfW;
        positions[base + 5] = h.p.z + h.r.z * halfW;
      }
      colors[base] = shade;
      colors[base + 1] = shade;
      colors[base + 2] = 1.0;
      colors[base + 3] = shade;
      colors[base + 4] = shade;
      colors[base + 5] = 1.0;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  }

  function clear() {
    history.length = 0;
    positions.fill(0);
    geo.attributes.position.needsUpdate = true;
  }

  return { mesh, pushPoint, clear };
}

function createChuteTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#ff6424' : '#f7f2e8';
    ctx.fillRect(i * 32, 0, 32, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createVfxSystem(assets) {
  const group = new THREE.Group();

  // Smooth aerodynamic wingtip vortex ribbons
  const leftRibbon = createContrailRibbon(34);
  const rightRibbon = createContrailRibbon(34);
  group.add(leftRibbon.mesh, rightRibbon.mesh);

  // Instanced soft smoke/flare/tire particles
  const MAX_PARTICLES = 240;
  const pGeo = new THREE.IcosahedronGeometry(1, 1);
  const pMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.42,
  });
  const pMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
  pMesh.frustumCulled = false;
  group.add(pMesh);

  const particles = [];
  const dummy = new THREE.Object3D();
  const colorObj = new THREE.Color();

  for (let i = 0; i < MAX_PARTICLES; i += 1) {
    particles.push({
      active: false,
      x: 0,
      y: -999,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      size: 1,
      grow: 1,
      life: 0,
      maxLife: 1,
      color: 0xffffff,
    });
    dummy.position.set(0, -999, 0);
    dummy.scale.setScalar(0.001);
    dummy.updateMatrix();
    pMesh.setMatrixAt(i, dummy.matrix);
    pMesh.setColorAt(i, colorObj.setHex(0xffffff));
  }
  pMesh.instanceMatrix.needsUpdate = true;
  if (pMesh.instanceColor) pMesh.instanceColor.needsUpdate = true;

  let cursor = 0;
  function spawn(x, y, z, vx, vy, vz, size, grow, maxLife, color) {
    const p = particles[cursor];
    cursor = (cursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.size = size;
    p.grow = grow;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.color = color;
  }

  // Striped Parachute crate visual pool with Polyfork cargo-crate GLB (for Airdrop Relief)
  const cratePool = [];
  const cordMat = new THREE.MeshStandardMaterial({ color: 0xb97c42, roughness: 0.82 });
  const chuteMat = new THREE.MeshStandardMaterial({ map: createChuteTexture(), roughness: 0.6, side: THREE.DoubleSide });
  const cordOffsets = [
    [-0.78, -0.78, -1.65, -1.65],
    [0.78, -0.78, 1.65, -1.65],
    [-0.78, 0.78, -1.65, 1.65],
    [0.78, 0.78, 1.65, 1.65],
  ];
  for (let i = 0; i < 8; i += 1) {
    const cg = new THREE.Group();
    const { group: crateMesh } = cloneGlb(assets.crate);
    crateMesh.scale.setScalar(2.2);
    crateMesh.position.y = -0.88;
    const chute = new THREE.Mesh(new THREE.SphereGeometry(2.4, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), chuteMat);
    chute.position.y = 3.2;
    const cordGroup = new THREE.Group();
    for (const [bx, bz, cx, cz] of cordOffsets) {
      const start = new THREE.Vector3(bx, 0.65, bz);
      const end = new THREE.Vector3(cx, 3.25, cz);
      const dir = new THREE.Vector3().subVectors(end, start);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, dir.length(), 5), cordMat);
      cord.position.addVectors(start, end).multiplyScalar(0.5);
      cord.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      cordGroup.add(cord);
    }
    cg.add(crateMesh, chute, cordGroup);
    cg.visible = false;
    group.add(cg);
    cratePool.push({ cg, chute, cord: cordGroup });
  }

  const _leftTip = new THREE.Vector3();
  const _rightTip = new THREE.Vector3();
  const _rightAxis = new THREE.Vector3();
  let emitAccum = 0;
  let lastMissionSimTime = -1;

  function triggerEvent(ev) {
    if (ev.type === 'ring_passed') {
      for (let i = 0; i < 16; i += 1) {
        const a = (i / 16) * Math.PI * 2;
        spawn(
          ev.pos.x + Math.cos(a) * 16,
          ev.pos.y + Math.sin(a) * 16,
          ev.pos.z,
          Math.cos(a) * 16,
          Math.sin(a) * 16,
          0,
          1.4,
          1.6,
          0.85,
          0xffcf54,
        );
      }
    } else if (ev.type === 'touchdown') {
      for (let i = 0; i < 10; i += 1) {
        spawn(
          ev.pos.x - 1.2 + (i - 5) * 0.5,
          ev.pos.y - 1.35,
          ev.pos.z + ((i % 2) * 2 - 1) * 1.1,
          -2.4,
          0.9 + (i % 3) * 0.4,
          ((i % 3) - 1) * 0.9,
          0.65,
          1.2,
          1.1,
          0xeef3f8,
        );
      }
    } else if (ev.type === 'crash') {
      for (let i = 0; i < 24; i += 1) {
        const a = (i / 24) * Math.PI * 2;
        spawn(
          ev.pos.x + Math.cos(a) * 2.5,
          ev.pos.y + 0.8,
          ev.pos.z + Math.sin(a) * 2.5,
          Math.cos(a) * 7,
          3 + (i % 5) * 2.5,
          Math.sin(a) * 7,
          1.1,
          2.2,
          2.2,
          i % 3 === 0 ? 0xff5a24 : 0x2a2d34,
        );
      }
    }
  }

  function update(dt, ac, missionState, isCockpitView) {
    if (missionState.elapsed < lastMissionSimTime) {
      leftRibbon.clear();
      rightRibbon.clear();
    }
    lastMissionSimTime = missionState.elapsed;

    // Wingtip contrail ribbons
    const showRibbons = !ac.onGround && !ac.crashed && !isCockpitView && (ac.airspeedKts > 85 || Math.abs(ac.rollDeg) > 14);
    leftRibbon.mesh.visible = !isCockpitView;
    rightRibbon.mesh.visible = !isCockpitView;
    if (showRibbons) {
      _rightAxis.set(1, 0, 0).applyQuaternion(ac.quat).normalize();
      _leftTip.set(-6.10, -0.04, -0.75).applyQuaternion(ac.quat).add(ac.pos);
      _rightTip.set(6.10, -0.04, -0.75).applyQuaternion(ac.quat).add(ac.pos);
      leftRibbon.pushPoint(_leftTip, _rightAxis);
      rightRibbon.pushPoint(_rightTip, _rightAxis);
    }

    emitAccum += dt;
    if (!ac.crashed && emitAccum > 0.08) {
      // Volcanic caldera ash plume + ember shimmer
      spawn(
        CALDERA.x + Math.sin(emitAccum * 19 + missionState.elapsed * 3) * 38,
        CALDERA.craterFloor + 20,
        CALDERA.z + Math.cos(emitAccum * 17 + missionState.elapsed * 2) * 38,
        4.0,
        19,
        -2.2,
        15,
        18,
        5.2,
        0x6d615b,
      );

      // Coastal white surf spray mist rising softly around Sea-Arch base pillars
      const archSide = Math.sin(missionState.elapsed * 7.0) > 0 ? 1 : -1;
      spawn(
        SEA_ARCH.x + Math.cos(SEA_ARCH.headingRad) * archSide * 54 + Math.sin(missionState.elapsed * 5) * 8,
        2.4,
        SEA_ARCH.z - Math.sin(SEA_ARCH.headingRad) * archSide * 54 + Math.cos(missionState.elapsed * 4) * 8,
        archSide * 1.4,
        3.2,
        0.8,
        3.5,
        5.5,
        2.4,
        0xeaf6ff,
      );

      // Outpost orange signal flare smoke
      if (missionState.mission.id === 'airdrop-relief') {
        for (let i = 0; i < OUTPOSTS.length; i += 1) {
          const op = OUTPOSTS[i];
          if (missionState.objectives[i]?.cleared) continue;
          const oy = sampleTerrainHeight(op.x, op.z);
          spawn(op.x + 20, oy + 2, op.z + 10, 1.5, 11, -1.0, 2.5, 5.0, 3.0, 0xff7728);
        }
      }
      emitAccum = 0;
    }

    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      const p = particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        dummy.position.set(0, -999, 0);
        dummy.scale.setScalar(0.001);
        dummy.updateMatrix();
        pMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const t = 1 - p.life / p.maxLife;
      const s = p.size + p.grow * t;
      dummy.position.set(p.x, p.y, p.z);
      dummy.scale.setScalar(s * (1 - t * 0.35));
      dummy.updateMatrix();
      pMesh.setMatrixAt(i, dummy.matrix);
      pMesh.setColorAt(i, colorObj.setHex(p.color));
    }
    pMesh.instanceMatrix.needsUpdate = true;
    if (pMesh.instanceColor) pMesh.instanceColor.needsUpdate = true;

    for (let i = 0; i < cratePool.length; i += 1) {
      const item = cratePool[i];
      const drop = missionState.drops[i];
      if (!drop) {
        item.cg.visible = false;
        continue;
      }
      item.cg.visible = true;
      item.cg.position.set(drop.x, drop.y, drop.z);
      item.chute.visible = !drop.landed && drop.age > 0.25;
      item.cord.visible = item.chute.visible;
    }
  }

  return { group, triggerEvent, update };
}
