// Polyfork SV-14 light aircraft with animated propeller, flaps, ailerons, elevator, rudder, gear, plus sculpted 3D cockpit.
import * as THREE from 'three';
import { createCockpitModel } from './cockpitModel.js';
import { cloneGlb } from './glbLoader.js';

function createPropBlurTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const cx = 128;
  const cy = 128;
  ctx.clearRect(0, 0, 256, 256);

  for (let i = 0; i < 3; i += 1) {
    const a = (i * Math.PI * 2) / 3;
    const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 122);
    grad.addColorStop(0, 'rgba(40,48,60,0.0)');
    grad.addColorStop(0.35, 'rgba(230,238,248,0.16)');
    grad.addColorStop(0.85, 'rgba(220,232,245,0.22)');
    grad.addColorStop(1, 'rgba(255,255,255,0.0)');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 122, -0.34, 0.34);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, 118, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 214, 130, 0.22)';
  ctx.lineWidth = 4;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAircraftModel(assets) {
  const root = new THREE.Group();
  const exterior = new THREE.Group();
  root.add(exterior);

  // Mount Polyfork single-engine-light-aircraft GLB rotated so +Z nose aligns with -Z forward flight axis
  const { group: glbAircraft, getNode } = cloneGlb(assets.aircraft);
  const glbMount = new THREE.Group();
  glbMount.rotation.y = Math.PI;
  glbMount.scale.setScalar(1.12);
  glbMount.add(glbAircraft);
  glbMount.updateMatrixWorld(true);
  const aircraftBox = new THREE.Box3().setFromObject(glbMount);
  glbMount.position.set(0, -1.42 - aircraftBox.min.y, -0.75);
  exterior.add(glbMount);

  const propNode = getNode('propeller');
  const aileronL = getNode('aileron-l');
  const aileronR = getNode('aileron-r');
  const flapL = getNode('flap-l');
  const flapR = getNode('flap-r');
  const elevator = getNode('elevator');
  const rudder = getNode('rudder');
  const gearNodes = ['gear-main-l', 'gear-main-r', 'gear-nose']
    .map((name) => getNode(name))
    .filter(Boolean);

  // Wingtip nav beacons, tail strobe, and nose landing lamp attached in GLB space
  const portNav = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2f2f }));
  portNav.position.set(5.45, 1.24, 0.0);
  const stbdNav = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: 0x38ff7a }));
  stbdNav.position.set(-5.45, 1.24, 0.0);
  const tailStrobe = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  tailStrobe.position.set(0, 2.92, -4.65);
  const landingLamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfff0b8 }));
  landingLamp.position.set(0, 0.85, 2.45);
  glbMount.add(portNav, stbdNav, tailStrobe, landingLamp);

  const propBlurMat = new THREE.MeshBasicMaterial({
    map: createPropBlurTexture(),
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const extPropDisc = new THREE.Mesh(new THREE.CircleGeometry(0.88, 28), propBlurMat);
  extPropDisc.position.set(0, 0.14, 0.14);
  if (propNode) propNode.add(extPropDisc);

  const cockpitModel = createCockpitModel();
  root.add(cockpitModel.group);

  function update(ac, missionState, isCockpitView) {
    root.position.copy(ac.pos);
    root.quaternion.copy(ac.quat);

    exterior.visible = !isCockpitView;
    cockpitModel.update(ac, missionState, isCockpitView);

    if (propNode) propNode.rotation.z = ac.propPhase;
    landingLamp.visible = ac.gearDown;
    for (let i = 0; i < gearNodes.length; i += 1) {
      gearNodes[i].visible = ac.gearDown;
    }

    if (aileronL) aileronL.rotation.x = -ac.controlVisual.aileron * 0.42;
    if (aileronR) aileronR.rotation.x = ac.controlVisual.aileron * 0.42;
    if (flapL) flapL.rotation.x = -ac.flaps * 0.24;
    if (flapR) flapR.rotation.x = -ac.flaps * 0.24;
    if (elevator) elevator.rotation.x = ac.controlVisual.elevator * 0.42;
    if (rudder) rudder.rotation.y = ac.controlVisual.rudder * 0.40;
  }

  return { root, update };
}
