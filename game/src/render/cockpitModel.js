// Sculpted enclosed 3D cockpit: leather glareshield, 3D-bezeled 6-pack gauges, moving-map GPS MFD, NavCom radio, toggle switches, throttle quadrant, twin-horn yoke, overhead whisky compass & cowling nose.
import * as THREE from 'three';
import { AIRCRAFT_SPEC, CALDERA, OUTPOSTS, RUNWAY } from '../config.js';
import { getActiveTarget } from '../sim/missions.js';

const PANEL_W = 1.68;
const PANEL_H = 0.37;
const PANEL_POS = new THREE.Vector3(0, 0.382, -1.55);
const PANEL_TILT = -0.09;

function panelToLocal(u, v, outZ = 0.004) {
  const lx = (u - 0.5) * PANEL_W;
  const ly = (0.5 - v) * PANEL_H;
  const cos = Math.cos(PANEL_TILT);
  const sin = Math.sin(PANEL_TILT);
  return new THREE.Vector3(
    PANEL_POS.x + lx,
    PANEL_POS.y + ly * cos - outZ * sin,
    PANEL_POS.z + ly * sin + outZ * cos,
  );
}

function createLeatherTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b2028';
  ctx.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 1800; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect((i * 73) % 256, (i * 41) % 128, 2, 2);
  }
  ctx.strokeStyle = 'rgba(210,190,150,0.22)';
  ctx.setLineDash([5, 5]);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(4, 10, 248, 108);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBrushedSlateTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#202834';
  ctx.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCockpitWingTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ede5d6';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#c84434';
  ctx.fillRect(0, 12, 256, 8);
  ctx.fillStyle = '#2c3e55';
  ctx.fillRect(0, 22, 256, 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPropBlurTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const cx = 128;
  const cy = 128;
  for (let i = 0; i < 3; i += 1) {
    const a = (i * Math.PI * 2) / 3;
    const grad = ctx.createRadialGradient(cx, cy, 14, cx, cy, 120);
    grad.addColorStop(0, 'rgba(40,48,60,0.0)');
    grad.addColorStop(0.45, 'rgba(230,238,248,0.12)');
    grad.addColorStop(0.88, 'rgba(220,232,245,0.18)');
    grad.addColorStop(1, 'rgba(255,255,255,0.0)');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 120, -0.30, 0.30);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSurfaceCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { canvas, ctx, tex };
}

function drawDialBase(ctx, cx, cy, r, label) {
  ctx.save();
  ctx.fillStyle = '#070c14';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#33465e';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#89b3de';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy + r - 18);
  ctx.restore();
}

function drawNeedle(ctx, cx, cy, len, angleRad, color = '#ffb142', width = 4.5, tail = 14) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angleRad);
  ctx.beginPath();
  ctx.moveTo(0, tail);
  ctx.lineTo(0, -len);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#d4e2f2';
  ctx.fill();
  ctx.restore();
}

function updateMainPanel(surf, ac, ms) {
  const { ctx, canvas, tex } = surf;
  ctx.fillStyle = '#18212c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle brushed texture seams & section dividers
  ctx.strokeStyle = '#2d3d52';
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
  ctx.beginPath();
  ctx.moveTo(925, 16);
  ctx.lineTo(925, 496);
  ctx.moveTo(1570, 16);
  ctx.lineTo(1570, 496);
  ctx.stroke();

  const row1Y = 136;
  const row2Y = 374;
  const cols = [195, 465, 735];
  const r = 94;

  // 1. IAS KTS
  const c1 = cols[0];
  drawDialBase(ctx, c1, row1Y, r, 'IAS KTS');
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(c1, row1Y, r - 13, Math.PI * 0.78, Math.PI * 1.45);
  ctx.strokeStyle = '#dce8f6';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c1, row1Y, r - 20, Math.PI * 0.92, Math.PI * 1.92);
  ctx.strokeStyle = '#3ed47a';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c1, row1Y, r - 20, Math.PI * 1.92, Math.PI * 2.22);
  ctx.strokeStyle = '#f5b83d';
  ctx.stroke();
  for (let k = 40; k <= 200; k += 20) {
    const a = ((k - 30) / 190) * Math.PI * 1.65 - Math.PI * 0.82;
    ctx.save();
    ctx.translate(c1, row1Y);
    ctx.rotate(a);
    ctx.fillStyle = '#e5eef8';
    ctx.fillRect(-1.5, -r + 5, 3, 12);
    ctx.restore();
  }
  const iasAng = ((Math.min(210, Math.max(0, ac.airspeedKts)) - 30) / 190) * Math.PI * 1.65 - Math.PI * 0.82;
  drawNeedle(ctx, c1, row1Y, r - 20, iasAng, '#ffb84d', 4.5);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 23px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(ac.airspeedKts)}`, c1, row1Y + 38);

  // 2. ATTITUDE GYRO
  const c2 = cols[1];
  drawDialBase(ctx, c2, row1Y, r, 'ATTITUDE');
  ctx.save();
  ctx.beginPath();
  ctx.arc(c2, row1Y, r - 5, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(c2, row1Y);
  ctx.rotate((-ac.rollDeg * Math.PI) / 180);
  const pShift = Math.max(-72, Math.min(72, ac.pitchDeg * 2.5));
  ctx.fillStyle = '#1b6bb3';
  ctx.fillRect(-130, -130 + pShift, 260, 130);
  ctx.fillStyle = '#734824';
  ctx.fillRect(-130, pShift, 260, 130);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-120, pShift);
  ctx.lineTo(120, pShift);
  ctx.stroke();
  for (const deg of [-20, -10, 10, 20]) {
    const py = pShift - deg * 2.5;
    ctx.beginPath();
    ctx.moveTo(-28, py);
    ctx.lineTo(28, py);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = '#ff9824';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(c2 - 38, row1Y);
  ctx.lineTo(c2 - 12, row1Y);
  ctx.lineTo(c2, row1Y + 10);
  ctx.lineTo(c2 + 12, row1Y);
  ctx.lineTo(c2 + 38, row1Y);
  ctx.stroke();

  // 3. ALTIMETER + KOLLSMAN WINDOW
  const c3 = cols[2];
  drawDialBase(ctx, c3, row1Y, r, 'ALT FT');
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2;
    ctx.save();
    ctx.translate(c3, row1Y);
    ctx.rotate(a);
    ctx.fillStyle = '#dce8f6';
    ctx.fillRect(-1.5, -r + 6, 3, 12);
    ctx.restore();
  }
  ctx.fillStyle = '#101824';
  ctx.fillRect(c3 + 32, row1Y - 12, 52, 24);
  ctx.fillStyle = '#9fd0ff';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('29.92', c3 + 58, row1Y + 4);
  drawNeedle(ctx, c3, row1Y, r - 38, ((ac.altitudeFt % 10000) / 10000) * Math.PI * 2, '#ff6e42', 6);
  drawNeedle(ctx, c3, row1Y, r - 15, ((ac.altitudeFt % 1000) / 1000) * Math.PI * 2, '#7ef5b4', 3.5);
  ctx.fillStyle = '#99f5c2';
  ctx.font = 'bold 23px monospace';
  ctx.fillText(`${Math.round(ac.altitudeFt)}`, c3, row1Y + 38);

  // 4. VSI FPM + G-LOAD
  drawDialBase(ctx, c1, row2Y, r, 'VSI FPM');
  const vsiClamp = Math.max(-2000, Math.min(2000, ac.vsiFpm));
  drawNeedle(ctx, c1, row2Y, r - 18, -Math.PI / 2 + (vsiClamp / 2000) * Math.PI * 0.72, '#6ce8ff', 4.5);
  ctx.fillStyle = '#d4f6ff';
  ctx.font = 'bold 21px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(ac.vsiFpm)}`, c1, row2Y + 32);
  ctx.fillStyle = '#90afc9';
  ctx.font = 'bold 12px monospace';
  ctx.fillText(`${ac.gLoad.toFixed(1)} G`, c1, row2Y - 40);

  // 5. HSI / HEADING + LIVE ILS LOCALIZER & GLIDESLOPE NEEDLES
  drawDialBase(ctx, c2, row2Y, r, 'HSI / HDG');
  ctx.save();
  ctx.translate(c2, row2Y);
  ctx.rotate((-ac.headingDeg * Math.PI) / 180);
  const cardDirs = ['N', 'E', 'S', 'W'];
  for (let i = 0; i < 12; i += 1) {
    const a = (i * Math.PI) / 6;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = i % 3 === 0 ? '#ffd066' : '#8cb0d8';
    ctx.fillRect(-1.5, -r + 6, 3, i % 3 === 0 ? 14 : 8);
    if (i % 3 === 0) {
      ctx.font = 'bold 17px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(cardDirs[i / 3], 0, -r + 33);
    }
    ctx.restore();
  }
  ctx.restore();
  // ILS Localizer vertical deviation bar inside HSI
  const distTd = Math.max(30, RUNWAY.touchdownX - ac.pos.x);
  const locDev = Math.max(-1, Math.min(1, -ac.pos.z / 75));
  const gsSlope = (Math.atan2(ac.pos.y - RUNWAY.elevation, distTd) * 180) / Math.PI;
  const gsDev = Math.max(-1, Math.min(1, (3.5 - gsSlope) / 2.2));
  ctx.strokeStyle = '#5ee8ff';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(c2 + locDev * 34, row2Y - 36);
  ctx.lineTo(c2 + locDev * 34, row2Y + 36);
  ctx.stroke();
  ctx.strokeStyle = '#ff9824';
  ctx.beginPath();
  ctx.moveTo(c2 - 36, row2Y + gsDev * 28);
  ctx.lineTo(c2 + 36, row2Y + gsDev * 28);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${String(Math.round(ac.headingDeg) % 360).padStart(3, '0')}°`, c2, row2Y + 52);

  // 6. ENGINE RPM / FUEL
  drawDialBase(ctx, c3, row2Y, r, 'RPM / FUEL');
  drawNeedle(ctx, c3, row2Y, r - 20, -Math.PI * 0.75 + ac.throttle * Math.PI * 1.45, ac.throttle > 0.9 ? '#ff5744' : '#7ef5b4', 4.5);
  ctx.fillStyle = '#223044';
  ctx.fillRect(c3 - 44, row2Y + 18, 88, 12);
  ctx.fillStyle = ac.fuel < 22 ? '#ff4a3d' : '#ffd066';
  ctx.fillRect(c3 - 44, row2Y + 18, Math.max(2, (ac.fuel / 100) * 88), 12);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(ac.throttle * 100)}% / ${Math.round(ac.fuel)}%`, c3, row2Y - 26);

  // 7. RIGHT STACK TOP: SOLARIS GNS-530 MOVING-MAP GPS MFD (975..1515, 28..304)
  const mfdX = 975;
  const mfdY = 28;
  const mfdW = 540;
  const mfdH = 274;
  ctx.save();
  ctx.fillStyle = '#07131e';
  ctx.fillRect(mfdX, mfdY, mfdW, mfdH);
  ctx.beginPath();
  ctx.rect(mfdX, mfdY, mfdW, mfdH);
  ctx.clip();

  // Topo & range rings
  ctx.strokeStyle = 'rgba(72, 145, 195, 0.24)';
  ctx.lineWidth = 1.5;
  const mapCx = mfdX + mfdW * 0.5;
  const mapCy = mfdY + mfdH * 0.56;
  const mapScale = 0.135;
  for (const ringR of [52, 104, 156]) {
    ctx.beginPath();
    ctx.arc(mapCx, mapCy, ringR, 0, Math.PI * 2);
    ctx.stroke();
  }

  // World features centered on player in north-up tactical MFD
  const toMfdX = (wx) => mapCx + (wx - ac.pos.x) * mapScale;
  const toMfdY = (wz) => mapCy + (wz - ac.pos.z) * mapScale;

  // Caldera contour
  ctx.strokeStyle = '#c86a3a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(toMfdX(CALDERA.x), toMfdY(CALDERA.z), 28, 0, Math.PI * 2);
  ctx.stroke();

  // Outpost dots
  for (let i = 0; i < OUTPOSTS.length; i += 1) {
    const op = OUTPOSTS[i];
    ctx.fillStyle = '#ff9838';
    ctx.fillRect(toMfdX(op.x) - 4, toMfdY(op.z) - 4, 8, 8);
  }

  // Runway 09/27 strip
  ctx.strokeStyle = '#7ef5b4';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(toMfdX(-RUNWAY.length * 0.5), toMfdY(0));
  ctx.lineTo(toMfdX(RUNWAY.length * 0.5), toMfdY(0));
  ctx.stroke();

  // Active magenta GPS route vector
  const target = getActiveTarget(ms);
  ctx.strokeStyle = '#f25cff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(mapCx, mapCy);
  ctx.lineTo(toMfdX(target.x), toMfdY(target.z));
  ctx.stroke();
  ctx.fillStyle = '#f25cff';
  ctx.beginPath();
  ctx.arc(toMfdX(target.x), toMfdY(target.z), 6, 0, Math.PI * 2);
  ctx.fill();

  // Ownship directional chevron
  ctx.save();
  ctx.translate(mapCx, mapCy);
  ctx.rotate((ac.headingDeg * Math.PI) / 180);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(7, 8);
  ctx.lineTo(0, 4);
  ctx.lineTo(-7, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // MFD Data Bar
  ctx.fillStyle = 'rgba(10, 24, 38, 0.9)';
  ctx.fillRect(mfdX, mfdY, mfdW, 38);
  ctx.fillStyle = '#6fe8ff';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'left';
  const distM = Math.hypot(target.x - ac.pos.x, target.z - ac.pos.z);
  ctx.fillText(`GNS-530  TGT ${target.label}`, mfdX + 12, mfdY + 25);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f25cff';
  ctx.fillText(`DIS ${(distM / 1000).toFixed(2)}KM  GS ${Math.round(ac.airspeedKts)}KT`, mfdX + mfdW - 12, mfdY + 25);
  ctx.restore();

  // 8. RIGHT STACK BOTTOM: NAVCOM + TRANSPONDER STACK (975..1515, 324..486)
  ctx.fillStyle = '#09111a';
  ctx.fillRect(975, 326, 540, 160);
  ctx.strokeStyle = '#334863';
  ctx.lineWidth = 3;
  ctx.strokeRect(975, 326, 540, 160);
  ctx.textAlign = 'left';
  ctx.font = 'bold 20px monospace';
  ctx.fillStyle = '#6ce8ff';
  ctx.fillText('COM1  118.70', 1002, 368);
  ctx.fillStyle = '#8aa8c8';
  ctx.fillText('STBY  121.90', 1248, 368);
  ctx.fillStyle = '#65eb9f';
  ctx.fillText('NAV1  110.30', 1002, 416);
  ctx.fillStyle = '#ffb84d';
  ctx.fillText('ILS RWY 09', 1248, 416);
  ctx.fillStyle = '#ff9824';
  ctx.fillText('XPDR  1200  ALT', 1002, 464);

  // 9. FAR RIGHT: ELECTRICAL & ENGINE STATUS PANEL (1600..1980)
  ctx.fillStyle = '#0a121c';
  ctx.fillRect(1600, 34, 395, 446);
  ctx.strokeStyle = '#334863';
  ctx.lineWidth = 3;
  ctx.strokeRect(1600, 34, 395, 446);
  ctx.fillStyle = '#89b3de';
  ctx.font = 'bold 17px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('ENGINE / BUS HEALTH', 1624, 72);

  const bars = [
    { label: 'MAN PRESS', val: 0.42 + ac.throttle * 0.56, col: '#65eb9f', txt: `${(14 + ac.throttle * 16).toFixed(1)}"` },
    { label: 'OIL TEMP', val: 0.58 + ac.throttle * 0.25, col: '#6ce8ff', txt: `${Math.round(165 + ac.throttle * 42)}F` },
    { label: 'BUS VOLTS', val: 0.88, col: '#7ef5b4', txt: '28.1V' },
    { label: 'HULL INTEGRITY', val: ac.hull / 100, col: ac.hull < 45 ? '#ff4a3d' : '#65eb9f', txt: `${Math.round(ac.hull)}%` },
  ];
  for (let i = 0; i < bars.length; i += 1) {
    const by = 112 + i * 74;
    const b = bars[i];
    ctx.fillStyle = '#dce8f6';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(b.label, 1624, by);
    ctx.textAlign = 'right';
    ctx.fillStyle = b.col;
    ctx.fillText(b.txt, 1970, by);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1b2838';
    ctx.fillRect(1624, by + 12, 346, 16);
    ctx.fillStyle = b.col;
    ctx.fillRect(1624, by + 12, Math.max(4, Math.min(1, b.val) * 346), 16);
  }
  ctx.fillStyle = '#8fa9c7';
  ctx.font = 'bold 14px monospace';
  ctx.fillText(`AIRFRAME: ${AIRCRAFT_SPEC.name}`, 1624, 428);
  ctx.fillText(`WIND: ${ms.mission.wind.dirDeg}° / ${ms.mission.wind.speedKts} KT`, 1624, 456);

  tex.needsUpdate = true;
}

function updateAnnunciators(surf, ac, ms) {
  const { ctx, canvas, tex } = surf;
  ctx.fillStyle = '#0a0f17';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const items = [
    { label: ac.gearDown ? 'GEAR 3-GRN' : 'GEAR UP', on: ac.gearDown, col: '#35e87a' },
    { label: `FLAPS ${ac.flaps * 15}°`, on: ac.flaps > 0, col: '#5ad2ff' },
    { label: 'ILS LOC', on: ms.mission.id === 'crosswind-approach' || ac.aglFt < 350, col: '#ffb84d' },
    { label: 'STALL', on: ac.stalled, col: '#ff4238' },
    { label: 'LOW FUEL', on: ac.fuel < 22, col: '#ffae2b' },
    { label: 'BRK ON', on: ac.brakes, col: '#ff8a2b' },
    { label: 'HULL OK', on: ac.hull > 45, col: '#35e87a' },
  ];
  const cellW = Math.floor((canvas.width - 24) / items.length);
  for (let i = 0; i < items.length; i += 1) {
    const it = items[i];
    const x = 14 + i * cellW;
    ctx.fillStyle = it.on ? it.col : '#161e2b';
    ctx.fillRect(x, 10, cellW - 10, canvas.height - 20);
    ctx.strokeStyle = '#33455c';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, 10, cellW - 10, canvas.height - 20);
    ctx.fillStyle = it.on ? '#081018' : '#536882';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(it.label, x + (cellW - 10) * 0.5, canvas.height * 0.5);
  }
  tex.needsUpdate = true;
}

function updateWhiskyCompass(surf, headingDeg) {
  const { ctx, canvas, tex } = surf;
  ctx.fillStyle = '#0a111a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const hdg = ((headingDeg % 360) + 360) % 360;
  ctx.fillStyle = '#dce8f6';
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let off = -30; off <= 30; off += 15) {
    const val = ((Math.round((hdg + off) / 5) * 5) % 360 + 360) % 360;
    const x = 128 + off * 2.5;
    const txt = val === 0 ? 'N' : val === 90 ? 'E' : val === 180 ? 'S' : val === 270 ? 'W' : String(val).padStart(3, '0');
    ctx.fillText(txt, x, 36);
  }
  ctx.strokeStyle = '#ff9824';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(128, 4);
  ctx.lineTo(128, 60);
  ctx.stroke();
  tex.needsUpdate = true;
}

export function createCockpitModel() {
  const group = new THREE.Group();
  const darkSlateMat = new THREE.MeshStandardMaterial({ map: createBrushedSlateTex(), roughness: 0.72, metalness: 0.18 });
  const leatherMat = new THREE.MeshStandardMaterial({ map: createLeatherTex(), roughness: 0.85, metalness: 0.05 });
  const bezelMat = new THREE.MeshStandardMaterial({ color: 0x121822, roughness: 0.35, metalness: 0.65 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd0dae6, roughness: 0.25, metalness: 0.82 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x263140, roughness: 0.48, metalness: 0.42 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.92 });
  const wingMat = new THREE.MeshStandardMaterial({ map: createCockpitWingTex(), roughness: 0.38, metalness: 0.15 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xd93829, roughness: 0.38 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x2c7ed8, roughness: 0.38 });

  // Soft interior lighting only active when in cockpit camera
  const interiorLight = new THREE.PointLight(0xffdfb8, 0.95, 3.6);
  interiorLight.position.set(0, 0.92, -1.05);
  group.add(interiorLight);

  // 1. Enclosed Cabin Bulkhead, Lower Footwell & Angled Padded Side Sills (prevents outside terrain bleed)
  const bulkhead = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.72, 0.12), darkSlateMat);
  bulkhead.position.set(0, 0.22, -1.66);
  const footFloor = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.1, 1.5), rubberMat);
  footFloor.position.set(0, -0.05, -0.95);
  group.add(bulkhead, footFloor);

  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.76, 1.55), darkSlateMat);
    wall.position.set(side * 1.18, 0.22, -0.95);
    const sillPad = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 1.45), leatherMat);
    sillPad.position.set(side * 1.12, 0.56, -0.92);
    const sideWing = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.09, 1.05), wingMat);
    sideWing.position.set(side * 3.1, 0.12, -1.35);
    group.add(wall, sillPad, sideWing);
  }

  // 2. Painted Exterior Engine Cowling Nose & Forward Propeller Blur
  const cowlingGeo = new THREE.CylinderGeometry(0.34, 0.58, 2.15, 18, 1, false, -Math.PI * 0.5, Math.PI);
  cowlingGeo.rotateX(-Math.PI / 2);
  const cowling = new THREE.Mesh(cowlingGeo, wingMat);
  cowling.scale.set(1.22, 0.68, 1.0);
  cowling.position.set(0, 0.21, -2.65);
  const cowlingStripe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 1.98), redMat);
  cowlingStripe.position.set(0, 0.515, -2.64);
  cowlingStripe.rotation.x = -0.075;
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.42, 14), redMat);
  spinner.rotation.x = -Math.PI / 2;
  spinner.position.set(0, 0.39, -3.86);
  const propDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.95, 28),
    new THREE.MeshBasicMaterial({ map: createPropBlurTex(), transparent: true, depthWrite: false, side: THREE.DoubleSide }),
  );
  propDisc.position.set(0, 0.39, -3.80);
  group.add(cowling, cowlingStripe, spinner, propDisc);

  // 3. Stitched Leather Glareshield & Unobstructed Master Annunciator Strip
  const glareTop = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.042, 0.24), leatherMat);
  glareTop.position.set(0, 0.635, -1.58);
  glareTop.rotation.x = -0.04;
  group.add(glareTop);

  const annSurf = createSurfaceCanvas(1024, 96);
  const annFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.96, 0.046),
    new THREE.MeshBasicMaterial({ map: annSurf.tex }),
  );
  annFace.position.set(-0.22, 0.592, -1.52);
  annFace.rotation.x = -0.10;
  group.add(annFace);

  // 4. Wrap-Around Riveted A-Pillars, Upper Windshield Header Arch, Sun Visors & Overhead Whisky Compass
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.76, 0.06), frameMat);
    pillar.position.set(side * 1.07, 0.92, -1.46);
    pillar.rotation.z = side * 0.14;
    pillar.rotation.x = -0.14;
    group.add(pillar);

    for (let rv = 0; rv < 5; rv += 1) {
      const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 6), chromeMat);
      rivet.position.set(side * (1.03 - rv * 0.022), 0.68 + rv * 0.13, -1.43 - rv * 0.01);
      group.add(rivet);
    }

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.09, 0.012),
      new THREE.MeshStandardMaterial({ color: 0x0d1b24, transparent: true, opacity: 0.65, roughness: 0.2 }),
    );
    visor.position.set(side * 0.64, 1.25, -1.41);
    visor.rotation.x = 0.32;
    group.add(visor);
  }

  for (let seg = -4; seg <= 4; seg += 1) {
    const u = seg / 4;
    const archSeg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 0.07), frameMat);
    archSeg.position.set(u * 1.0, 1.345 - u * u * 0.09, -1.44);
    archSeg.rotation.z = -u * 0.18;
    group.add(archSeg);
  }

  const compassSurf = createSurfaceCanvas(256, 72);
  const compassPod = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.050, 0.075), bezelMat);
  compassPod.position.set(0.26, 1.275, -1.41);
  const compassCard = new THREE.Mesh(
    new THREE.PlaneGeometry(0.074, 0.032),
    new THREE.MeshBasicMaterial({ map: compassSurf.tex }),
  );
  compassCard.position.set(0.26, 1.275, -1.368);
  group.add(compassPod, compassCard);

  // 5. High-DPI Main Instrument Panel + Physical 3D Bezel Rings, Screws & Rotary Knobs
  const panelSurf = createSurfaceCanvas(2048, 512);
  const panelPlate = new THREE.Mesh(new THREE.BoxGeometry(PANEL_W + 0.06, PANEL_H + 0.04, 0.03), darkSlateMat);
  panelPlate.position.copy(PANEL_POS).add(new THREE.Vector3(0, 0, -0.018));
  panelPlate.rotation.x = PANEL_TILT;

  const panelFace = new THREE.Mesh(
    new THREE.PlaneGeometry(PANEL_W, PANEL_H),
    new THREE.MeshBasicMaterial({ map: panelSurf.tex }),
  );
  panelFace.position.copy(PANEL_POS);
  panelFace.rotation.x = PANEL_TILT;
  group.add(panelPlate, panelFace);

  const gaugeRadiusWorld = (94 / 512) * PANEL_H;
  for (const cx of [195, 465, 735]) {
    for (const cy of [136, 374]) {
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(gaugeRadiusWorld, 0.0065, 8, 28), bezelMat);
      bezel.position.copy(panelToLocal(cx / 2048, cy / 512, 0.008));
      bezel.rotation.x = PANEL_TILT;
      group.add(bezel);

      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.006, 6), chromeMat);
        screw.position.copy(panelToLocal((cx + sx * 84) / 2048, (cy + sy * 84) / 512, 0.007));
        screw.rotation.x = Math.PI / 2 + PANEL_TILT;
        group.add(screw);
      }
    }
  }

  // Physical 3D Rotary Knobs (BARO, HDG, GNS-530, NavCom)
  for (const [px, py, rad] of [
    [658, 210, 0.0085],
    [544, 448, 0.0085],
    [1485, 275, 0.011],
    [1482, 368, 0.009],
    [1482, 418, 0.009],
    [1482, 464, 0.009],
  ]) {
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 1.1, 0.022, 12), chromeMat);
    knob.position.copy(panelToLocal(px / 2048, py / 512, 0.012));
    knob.rotation.x = Math.PI / 2 + PANEL_TILT;
    group.add(knob);
  }

  // Protruding 3D Bezel around GNS-530 MFD
  const mfdBezel = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.014, 0.024), bezelMat);
  mfdBezel.position.copy(panelToLocal(1245 / 2048, 306 / 512, 0.01));
  mfdBezel.rotation.x = PANEL_TILT;
  group.add(mfdBezel);

  // Master Caution / Warning glowing 3D pushbuttons
  for (const [bx, col] of [[1865, 0xff4238], [1938, 0xffaa28]]) {
    const btn = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.020, 0.018), new THREE.MeshBasicMaterial({ color: col }));
    btn.position.copy(panelToLocal(bx / 2048, 62 / 512, 0.012));
    btn.rotation.x = PANEL_TILT;
    group.add(btn);
  }

  // 6. Lower Switch Shelf with 8 Physical 3D Bat-Handle Toggle Switches & LED Jewels
  const switchShelf = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.055, 0.10), darkSlateMat);
  switchShelf.position.set(-0.24, 0.175, -1.48);
  group.add(switchShelf);

  for (let i = 0; i < 8; i += 1) {
    const sx = -0.68 + i * 0.115;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.012, 6), chromeMat);
    base.rotation.x = Math.PI / 2;
    base.position.set(sx, 0.174, -1.425);

    const toggle = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.005, 0.026, 8), chromeMat);
    toggle.position.set(sx, 0.178, -1.41);
    toggle.rotation.x = Math.PI * 0.35;

    const jewel = new THREE.Mesh(
      new THREE.SphereGeometry(0.0055, 8, 8),
      new THREE.MeshBasicMaterial({ color: i === 7 ? 0xffb84d : 0x45eb90 }),
    );
    jewel.position.set(sx, 0.194, -1.425);
    group.add(base, toggle, jewel);
  }

  // 7. Articulated Center Pedestal & 5-Lever Throttle Quadrant
  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.24), bezelMat);
  pedestal.position.set(0.44, 0.16, -1.36);
  group.add(pedestal);

  const mkLever = (x, radius, mat) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.22, -1.35);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.075, 8), chromeMat);
    arm.position.y = 0.038;
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.032, 12), mat);
    knob.rotation.z = Math.PI / 2;
    knob.position.y = 0.078;
    pivot.add(arm, knob);
    group.add(pivot);
    return pivot;
  };
  const thrLever = mkLever(0.34, 0.018, rubberMat);
  const propLever = mkLever(0.41, 0.015, blueMat);
  const mixLever = mkLever(0.48, 0.015, redMat);
  const flapLever = mkLever(0.55, 0.012, chromeMat);
  const gearLever = mkLever(0.28, 0.014, new THREE.MeshStandardMaterial({ color: 0xf4f4f4 }));

  // 8. Ergonomic Twin-Horn Control Yoke (positioned cleanly below Row 2 dials)
  const yokeRig = new THREE.Group();
  const yokeBaseZ = -1.32;
  yokeRig.position.set(-0.32, 0.245, yokeBaseZ);
  const colShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.28, 10), chromeMat);
  colShaft.rotation.x = Math.PI / 2;
  colShaft.position.z = -0.14;
  const hub = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.048, 0.032), bezelMat);
  const yokeCross = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.028, 0.024), rubberMat);
  yokeCross.position.y = -0.025;
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.018, 0.036), redMat);
  yokeRig.add(colShaft, hub, yokeCross, badge);
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.11, 10), rubberMat);
    horn.position.set(side * 0.125, 0.022, 0.005);
    horn.rotation.z = -side * 0.16;
    yokeRig.add(horn);
  }
  group.add(yokeRig);

  function update(ac, ms, isCockpitView) {
    group.visible = isCockpitView;
    interiorLight.intensity = isCockpitView ? 0.95 : 0;
    if (!isCockpitView) return;

    propDisc.rotation.z = ac.propPhase;
    yokeRig.rotation.z = -ac.controlVisual.aileron * 0.50;
    yokeRig.position.z = yokeBaseZ + ac.controlVisual.elevator * 0.055;

    thrLever.rotation.x = -0.35 + ac.throttle * 0.72;
    propLever.rotation.x = -0.1 + ac.throttle * 0.35;
    mixLever.rotation.x = 0.28;
    flapLever.rotation.x = 0.25 - ac.flaps * 0.26;
    gearLever.rotation.x = ac.gearDown ? -0.32 : 0.32;

    updateMainPanel(panelSurf, ac, ms);
    updateAnnunciators(annSurf, ac, ms);
    updateWhiskyCompass(compassSurf, ac.headingDeg);
  }

  return { group, update };
}
