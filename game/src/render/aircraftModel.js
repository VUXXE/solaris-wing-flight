// Polyfork SV-14 light aircraft with animated propeller, flaps, ailerons, elevator, rudder, gear, plus detailed backlit 3D cockpit.
import * as THREE from 'three';
import { cloneGlb } from './glbLoader.js';

function createWingDecalTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f4efe4';
  ctx.fillRect(0, 0, 512, 128);
  // Anti-ice dark leading edge boot & riveted panel seams
  ctx.fillStyle = '#252c36';
  ctx.fillRect(0, 0, 512, 10);
  ctx.strokeStyle = 'rgba(40,50,65,0.22)';
  ctx.lineWidth = 2;
  for (let x = 64; x < 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 10);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  // Crimson + gold wing trim stripe & SV-14 registration
  ctx.fillStyle = '#d93829';
  ctx.fillRect(0, 18, 512, 13);
  ctx.fillStyle = '#f2b63d';
  ctx.fillRect(0, 33, 512, 5);
  ctx.fillStyle = '#1e2733';
  ctx.font = 'bold 42px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SV-14', 256, 84);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFuselageTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f4efe4';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = 'rgba(35,45,60,0.22)';
  ctx.lineWidth = 2;
  for (let y = 32; y < 256; y += 36) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(35,45,60,0.32)';
  for (let y = 36; y < 256; y += 36) {
    for (let x = 16; x < 512; x += 28) {
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCompassCardTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0c131d';
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#ff9824';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(64, 6);
  ctx.lineTo(64, 58);
  ctx.stroke();
  ctx.fillStyle = '#f4f8fc';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('080  E  100', 64, 38);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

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

function createAvionicsCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, tex };
}

function drawGaugeFrame(ctx, cx, cy, r, label) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r + 7, 0, Math.PI * 2);
  ctx.fillStyle = '#151e2c';
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#4c6282';
  ctx.stroke();

  // Four corner bezel mounting screws
  ctx.fillStyle = '#8fa4bd';
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    ctx.beginPath();
    ctx.arc(cx + sx * (r * 0.85), cy + sy * (r * 0.85), 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#070c14';
  ctx.fill();

  ctx.fillStyle = '#8cb5e0';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy + r - 18);
  ctx.restore();
}

function drawNeedle(ctx, cx, cy, len, angleRad, color = '#ff9f2e', width = 4) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angleRad);
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.lineTo(0, -len);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#dce8f8';
  ctx.fill();
  ctx.restore();
}

function updateAvionicsDisplay(av, ac) {
  const { ctx, canvas, tex } = av;
  ctx.fillStyle = '#151e2a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Riveted brushed-slate panel border & lower switchbank divider
  ctx.strokeStyle = '#364860';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
  ctx.fillStyle = '#0d131c';
  ctx.fillRect(16, 456, canvas.width - 32, 42);
  ctx.fillStyle = '#7ea3cc';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  for (let i = 0; i < 6; i += 1) {
    const sx = 34 + i * 116;
    const names = ['BATT ON', 'ALT ON', 'AVIONICS', 'FUEL PUMP', 'NAV LT', 'PITOT HT'];
    ctx.fillStyle = '#253447';
    ctx.fillRect(sx, 464, 96, 26);
    ctx.fillStyle = i === 5 ? '#ffb84d' : '#65eb9f';
    ctx.fillRect(sx + 6, 471, 8, 12);
    ctx.fillStyle = '#dce7f5';
    ctx.fillText(names[i], sx + 20, 481);
  }

  // 1. Airspeed Indicator
  const asiX = 145;
  const topY = 132;
  const r = 88;
  drawGaugeFrame(ctx, asiX, topY, r, 'IAS KTS');
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(asiX, topY, r - 12, Math.PI * 0.78, Math.PI * 1.9);
  ctx.strokeStyle = '#4ad682';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(asiX, topY, r - 12, Math.PI * 1.9, Math.PI * 2.22);
  ctx.strokeStyle = '#f5b83d';
  ctx.stroke();
  for (let k = 40; k <= 200; k += 20) {
    const a = ((k - 30) / 190) * Math.PI * 1.65 - Math.PI * 0.82;
    ctx.save();
    ctx.translate(asiX, topY);
    ctx.rotate(a);
    ctx.fillStyle = '#dce8f6';
    ctx.fillRect(-1.5, -r + 4, 3, 12);
    ctx.restore();
  }
  const iasAngle = ((Math.min(210, Math.max(0, ac.airspeedKts)) - 30) / 190) * Math.PI * 1.65 - Math.PI * 0.82;
  drawNeedle(ctx, asiX, topY, r - 18, iasAngle, '#ffb84d', 4);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(ac.airspeedKts)}`, asiX, topY + 34);

  // 2. Artificial Horizon
  const attX = 382;
  drawGaugeFrame(ctx, attX, topY, r + 5, 'ATTITUDE');
  ctx.save();
  ctx.beginPath();
  ctx.arc(attX, topY, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(attX, topY);
  ctx.rotate((-ac.rollDeg * Math.PI) / 180);
  const pitchShift = Math.max(-65, Math.min(65, ac.pitchDeg * 2.4));
  ctx.fillStyle = '#1f70b8';
  ctx.fillRect(-140, -140 + pitchShift, 280, 140);
  ctx.fillStyle = '#754b28';
  ctx.fillRect(-140, pitchShift, 280, 140);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-120, pitchShift);
  ctx.lineTo(120, pitchShift);
  ctx.stroke();
  for (const deg of [-20, -10, 10, 20]) {
    const py = pitchShift - deg * 2.4;
    ctx.beginPath();
    ctx.moveTo(-26, py);
    ctx.lineTo(26, py);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = '#ff9824';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(attX - 38, topY);
  ctx.lineTo(attX - 12, topY);
  ctx.lineTo(attX, topY + 10);
  ctx.lineTo(attX + 12, topY);
  ctx.lineTo(attX + 38, topY);
  ctx.stroke();

  // 3. Altimeter
  const altX = 620;
  drawGaugeFrame(ctx, altX, topY, r, 'ALT FT');
  const altHundreds = (ac.altitudeFt % 1000) / 1000;
  const altThousands = (ac.altitudeFt % 10000) / 10000;
  drawNeedle(ctx, altX, topY, r - 36, altThousands * Math.PI * 2, '#ff6e42', 6);
  drawNeedle(ctx, altX, topY, r - 14, altHundreds * Math.PI * 2, '#7ef5b4', 3.5);
  ctx.fillStyle = '#99f5c2';
  ctx.font = 'bold 21px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(ac.altitudeFt)}`, altX, topY + 34);

  // 4. Heading Gyro
  const hdgX = 860;
  drawGaugeFrame(ctx, hdgX, topY, r, 'HDG MAG');
  ctx.save();
  ctx.translate(hdgX, topY);
  ctx.rotate((-ac.headingDeg * Math.PI) / 180);
  const dirs = ['N', 'E', 'S', 'W'];
  for (let i = 0; i < 12; i += 1) {
    const a = (i * Math.PI) / 6;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = i % 3 === 0 ? '#ffd066' : '#8cb0d8';
    ctx.fillRect(-1.5, -r + 6, 3, i % 3 === 0 ? 14 : 8);
    if (i % 3 === 0) {
      ctx.font = 'bold 18px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(dirs[i / 3], 0, -r + 34);
    }
    ctx.restore();
  }
  ctx.restore();
  ctx.fillStyle = '#ff9824';
  ctx.beginPath();
  ctx.moveTo(hdgX, topY - r + 4);
  ctx.lineTo(hdgX - 8, topY - r - 8);
  ctx.lineTo(hdgX + 8, topY - r - 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${String(Math.round(ac.headingDeg) % 360).padStart(3, '0')}°`, hdgX, topY + 32);

  // Bottom Row: VSI, RPM, Fuel, Illuminated Annunciators
  const botY = 342;
  drawGaugeFrame(ctx, 180, botY, 74, 'VSI FPM');
  const vsiClamped = Math.max(-2000, Math.min(2000, ac.vsiFpm));
  const vsiAngle = -Math.PI / 2 + (vsiClamped / 2000) * (Math.PI * 0.72);
  drawNeedle(ctx, 180, botY, 60, vsiAngle, '#6ce8ff', 4);
  ctx.fillStyle = '#d4f6ff';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(ac.vsiFpm)}`, 180, botY + 26);

  drawGaugeFrame(ctx, 410, botY, 74, 'RPM / PWR');
  const thrAngle = -Math.PI * 0.75 + ac.throttle * Math.PI * 1.5;
  drawNeedle(ctx, 410, botY, 60, thrAngle, ac.throttle > 0.9 ? '#ff5744' : '#7ef5b4', 4);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(ac.throttle * 100)}%`, 410, botY + 26);

  drawGaugeFrame(ctx, 640, botY, 74, 'FUEL %');
  const fuelAngle = -Math.PI * 0.75 + (ac.fuel / 100) * Math.PI * 1.5;
  drawNeedle(ctx, 640, botY, 60, fuelAngle, ac.fuel < 22 ? '#ff4a3d' : '#ffd066', 4);
  ctx.fillStyle = ac.fuel < 22 ? '#ff7c73' : '#ffe3a3';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(ac.fuel)}%`, 640, botY + 26);

  const lamps = [
    { label: 'GEAR DN', on: ac.gearDown, col: '#35e87a' },
    { label: `FLAPS ${ac.flaps * 15}°`, on: ac.flaps > 0, col: '#5ad2ff' },
    { label: 'STALL', on: ac.stalled, col: '#ff4238' },
    { label: 'LOW FUEL', on: ac.fuel < 22, col: '#ffae2b' },
    { label: 'BRK ON', on: ac.brakes, col: '#ff8a2b' },
    { label: 'HULL OK', on: ac.hull > 45, col: '#35e87a' },
  ];
  for (let i = 0; i < lamps.length; i += 1) {
    const lx = 768 + (i % 2) * 116;
    const ly = 282 + Math.floor(i / 2) * 42;
    const lm = lamps[i];
    ctx.fillStyle = lm.on ? lm.col : '#192230';
    ctx.fillRect(lx, ly, 104, 32);
    ctx.strokeStyle = '#405673';
    ctx.lineWidth = 2;
    ctx.strokeRect(lx, ly, 104, 32);
    ctx.fillStyle = lm.on ? '#081018' : '#566d88';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(lm.label, lx + 52, ly + 21);
  }

  tex.needsUpdate = true;
}

function buildSweptTailFinGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(1.55, 0);
  shape.lineTo(1.05, 1.65);
  shape.lineTo(0.28, 1.65);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
  geo.translate(-0.85, 0, -0.05);
  geo.rotateY(Math.PI / 2);
  return geo;
}

function buildWingHalfGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(5.6, 0.35);
  shape.lineTo(5.6, 1.42);
  shape.lineTo(0, 1.82);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0.07, -0.9);
  return geo;
}

export function createAircraftModel(assets) {
  const root = new THREE.Group();
  const exterior = new THREE.Group();
  root.add(exterior);

  const wingDecalTex = createWingDecalTexture();
  const wingMat = new THREE.MeshStandardMaterial({ map: wingDecalTex, roughness: 0.35, metalness: 0.18 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xd93829, roughness: 0.35, metalness: 0.22 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x222a35, roughness: 0.5, metalness: 0.55 });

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

  const propBlurTex = createPropBlurTexture();
  const propBlurMat = new THREE.MeshBasicMaterial({
    map: propBlurTex,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const extPropDisc = new THREE.Mesh(new THREE.CircleGeometry(0.88, 28), propBlurMat);
  extPropDisc.position.set(0, 0.14, 0.14);
  if (propNode) propNode.add(extPropDisc);

  const cockpitPropDisc = new THREE.Mesh(new THREE.CircleGeometry(0.95, 28), propBlurMat);
  cockpitPropDisc.position.set(0, 0.08, -3.75);

  // Detailed Unobstructed 3D Cockpit Interior Group
  const cockpit = new THREE.Group();
  cockpit.add(cockpitPropDisc);
  const avionics = createAvionicsCanvas();
  const cockpitFrameMat = new THREE.MeshStandardMaterial({ color: 0x3b485b, roughness: 0.45, metalness: 0.45 });

  const hood = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.7, 2.2, 16, 1, false, -Math.PI * 0.5, Math.PI),
    darkMat,
  );
  hood.rotation.x = Math.PI / 2;
  hood.position.set(0, -0.02, -2.6);
  cockpit.add(hood);

  const panelBoard = new THREE.Mesh(
    new THREE.BoxGeometry(1.38, 0.50, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x18222e, roughness: 0.65 }),
  );
  panelBoard.position.set(0, 0.36, -1.52);
  panelBoard.rotation.x = -0.12;
  cockpit.add(panelBoard);

  const gaugeFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.30, 0.47),
    new THREE.MeshBasicMaterial({ map: avionics.tex }),
  );
  gaugeFace.position.set(0, 0.36, -1.475);
  gaugeFace.rotation.x = -0.12;
  cockpit.add(gaugeFace);

  const eyebrow = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.055, 0.28), cockpitFrameMat);
  eyebrow.position.set(0, 0.62, -1.58);
  cockpit.add(eyebrow);

  // Readable Standby Magnetic Compass on glareshield
  const compassPod = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.11), cockpitFrameMat);
  compassPod.position.set(0, 0.68, -1.54);
  const compassCard = new THREE.Mesh(
    new THREE.PlaneGeometry(0.11, 0.055),
    new THREE.MeshBasicMaterial({ map: createCompassCardTex() }),
  );
  compassCard.position.set(0, 0.68, -1.482);
  cockpit.add(compassPod, compassCard);

  // Throttle / Prop / Mixture vernier levers on lower right console
  const throttleKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.06, 8), darkMat);
  throttleKnob.rotation.z = Math.PI / 2;
  throttleKnob.position.set(0.32, 0.12, -1.35);
  const propKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 8), new THREE.MeshStandardMaterial({ color: 0x2e82d8 }));
  propKnob.rotation.z = Math.PI / 2;
  propKnob.position.set(0.41, 0.12, -1.35);
  const mixKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 8), redMat);
  mixKnob.rotation.z = Math.PI / 2;
  mixKnob.position.set(0.50, 0.12, -1.35);
  cockpit.add(throttleKnob, propKnob, mixKnob);

  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.95, 0.05), cockpitFrameMat);
    pillar.position.set(side * 0.72, 0.84, -1.35);
    pillar.rotation.z = side * 0.24;
    pillar.rotation.x = -0.45;
    cockpit.add(pillar);

    const ckWing = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.08, 0.95), wingMat);
    ckWing.position.set(side * 3.1, 0.90, -0.45);
    cockpit.add(ckWing);
  }

  const yokeGroup = new THREE.Group();
  yokeGroup.position.set(0, 0.04, -1.25);
  const yokeBar = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.022, 8, 16, Math.PI * 1.25), darkMat);
  yokeBar.rotation.z = Math.PI * 0.38;
  yokeGroup.add(yokeBar);
  cockpit.add(yokeGroup);

  cockpit.visible = false;
  root.add(cockpit);

  function update(ac, isCockpitView) {
    root.position.copy(ac.pos);
    root.quaternion.copy(ac.quat);

    exterior.visible = !isCockpitView;
    cockpit.visible = isCockpitView;

    if (propNode) propNode.rotation.z = ac.propPhase;
    cockpitPropDisc.rotation.z = ac.propPhase;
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

    if (isCockpitView) {
      yokeGroup.rotation.z = -ac.controlVisual.aileron * 0.45;
      yokeGroup.rotation.x = ac.controlVisual.elevator * 0.25;
      throttleKnob.position.z = -1.26 - ac.throttle * 0.16;
      updateAvionicsDisplay(avionics, ac);
    }
  }

  return { root, update };
}
