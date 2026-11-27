// Crisp glass-cockpit 2D canvas HUD: airspeed/altitude/heading tapes, pitch ladder, ILS needles, waypoint diamond & tactical minimap.
import { AIRCRAFT_SPEC, CALDERA, OUTPOSTS, RUNWAY } from '../config.js';
import { getActiveTarget } from '../sim/missions.js';

export function createHudOverlay(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawPitchLadderAndHorizon(w, h, ac, target, ms, isCockpit) {
    const cx = w * 0.5;
    const cy = isCockpit ? h * 0.35 : h * 0.45;
    const pxPerDeg = Math.min(w, h) * 0.0085;

    ctx.save();
    if (isCockpit) {
      ctx.beginPath();
      ctx.rect(w * 0.16, h * 0.11, w * 0.68, h * 0.42);
      ctx.clip();
    }
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 3;
    ctx.translate(cx, cy);
    ctx.rotate((-ac.rollDeg * Math.PI) / 180);

    const pitchShift = ac.pitchDeg * pxPerDeg;
    ctx.strokeStyle = 'rgba(130, 248, 178, 0.82)';
    ctx.fillStyle = 'rgba(130, 248, 178, 0.92)';
    ctx.font = 'bold 11px monospace';
    ctx.lineWidth = 1.6;

    ctx.beginPath();
    ctx.moveTo(-135, pitchShift);
    ctx.lineTo(-42, pitchShift);
    ctx.moveTo(42, pitchShift);
    ctx.lineTo(135, pitchShift);
    ctx.stroke();

    for (const deg of [-30, -20, -10, 10, 20, 30]) {
      const y = pitchShift - deg * pxPerDeg;
      if (Math.abs(y) > 155) continue;
      ctx.beginPath();
      if (deg < 0) ctx.setLineDash([5, 4]);
      else ctx.setLineDash([]);
      ctx.moveTo(-64, y);
      ctx.lineTo(-24, y);
      ctx.moveTo(24, y);
      ctx.lineTo(64, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.textAlign = 'right';
      ctx.fillText(`${deg}`, -70, y + 4);
      ctx.textAlign = 'left';
      ctx.fillText(`${deg}`, 70, y + 4);
    }
    ctx.restore();

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
    ctx.shadowBlur = 3;

    // Fixed boresight reticle
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx - 20, cy);
    ctx.lineTo(cx - 7, cy);
    ctx.lineTo(cx, cy + 7);
    ctx.lineTo(cx + 7, cy);
    ctx.lineTo(cx + 20, cy);
    ctx.stroke();

    // ILS Localizer & Glideslope deviation scales on Runway 09 final / Crosswind Approach
    if (target.kind === 'runway' || ms.mission.id === 'crosswind-approach') {
      const distTd = Math.max(30, RUNWAY.touchdownX - ac.pos.x);
      const locErr = Math.max(-1, Math.min(1, -ac.pos.z / 75));
      const slopeDeg = (Math.atan2(ac.pos.y - RUNWAY.elevation, distTd) * 180) / Math.PI;
      const gsErr = Math.max(-1, Math.min(1, (3.5 - slopeDeg) / 2.2));

      ctx.strokeStyle = 'rgba(130, 232, 255, 0.55)';
      ctx.lineWidth = 1.5;
      // Localizer bar at bottom of reticle
      ctx.beginPath();
      ctx.moveTo(cx - 70, cy + 78);
      ctx.lineTo(cx + 70, cy + 78);
      ctx.stroke();
      ctx.fillStyle = '#5ee8ff';
      ctx.beginPath();
      ctx.arc(cx + locErr * 64, cy + 78, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Glideslope bar to right of reticle
      ctx.beginPath();
      ctx.moveTo(cx + 96, cy - 60);
      ctx.lineTo(cx + 96, cy + 60);
      ctx.stroke();
      ctx.fillStyle = '#ffb838';
      ctx.beginPath();
      ctx.arc(cx + 96, cy + gsErr * 54, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Target Waypoint Diamond
    const dx = target.x - ac.pos.x;
    const dy = target.y - ac.pos.y;
    const dz = target.z - ac.pos.z;
    const distM = Math.hypot(dx, dy, dz);
    const horiz = Math.max(1, Math.hypot(dx, dz));
    let targetHdg = (Math.atan2(dx, -dz) * 180) / Math.PI;
    if (targetHdg < 0) targetHdg += 360;
    let hdgDiff = targetHdg - ac.headingDeg;
    while (hdgDiff > 180) hdgDiff -= 360;
    while (hdgDiff < -180) hdgDiff += 360;

    const slopeDeg = (Math.atan2(dy, horiz) * 180) / Math.PI;
    const pitchDiff = slopeDeg - ac.pitchDeg;
    const tx = Math.max(w * 0.22, Math.min(w * 0.78, cx + hdgDiff * 5.2));
    const ty = Math.max(h * 0.17, Math.min(h * 0.72, cy - pitchDiff * 5.2));

    ctx.strokeStyle = target.kind === 'runway' ? '#58f29c' : '#ffb838';
    ctx.fillStyle = target.kind === 'runway' ? '#58f29c' : '#ffb838';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(tx, ty - 11);
    ctx.lineTo(tx + 11, ty);
    ctx.lineTo(tx, ty + 11);
    ctx.lineTo(tx - 11, ty);
    ctx.closePath();
    ctx.stroke();

    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${target.label} · ${Math.round(distM)}M`, tx, ty - 16);
    ctx.restore();
    ctx.restore();
  }

  function drawSpeedAndAltTapes(w, h, ac, isCockpit) {
    const cy = isCockpit ? h * 0.36 : h * 0.44;
    const tapeH = isCockpit ? 176 : 200;
    const leftX = isCockpit ? Math.max(54, w * 0.075) : Math.max(24, w * 0.13);
    const rightX = isCockpit ? Math.min(w - 54, w * 0.925) : Math.min(w - 24, w * 0.87);

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
    ctx.shadowBlur = 3;

    // Airspeed Tape
    ctx.fillStyle = 'rgba(8, 16, 28, 0.64)';
    ctx.strokeStyle = 'rgba(130, 248, 178, 0.6)';
    ctx.lineWidth = 1.6;
    ctx.fillRect(leftX - 44, cy - tapeH / 2, 88, tapeH);
    ctx.strokeRect(leftX - 44, cy - tapeH / 2, 88, tapeH);

    ctx.font = 'bold 10.5px monospace';
    ctx.fillStyle = '#b4cde6';
    ctx.textAlign = 'center';
    ctx.fillText('IAS KTS', leftX, cy - tapeH / 2 - 7);

    const kts = ac.airspeedKts;
    ctx.font = 'bold 11.5px monospace';
    for (let v = Math.floor((kts - 40) / 10) * 10; v <= kts + 40; v += 10) {
      if (v < 0) continue;
      const y = cy - (v - kts) * 2.3;
      if (y < cy - tapeH / 2 + 8 || y > cy + tapeH / 2 - 8) continue;
      ctx.fillStyle = v <= AIRCRAFT_SPEC.stallSpeedCleanKts ? '#ff5f56' : v >= AIRCRAFT_SPEC.vneSpeedKts ? '#ffb84d' : '#a8f7c7';
      ctx.fillRect(leftX + 26, y, 16, 1.6);
      ctx.textAlign = 'right';
      ctx.fillText(`${v}`, leftX + 22, y + 4);
    }
    ctx.fillStyle = '#091521';
    ctx.strokeStyle = '#7ef5b4';
    ctx.fillRect(leftX - 42, cy - 15, 76, 30);
    ctx.strokeRect(leftX - 42, cy - 15, 76, 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(kts)}`, leftX - 4, cy + 6);

    // Altitude Tape
    ctx.fillStyle = 'rgba(8, 16, 28, 0.64)';
    ctx.strokeStyle = 'rgba(130, 248, 178, 0.6)';
    ctx.fillRect(rightX - 46, cy - tapeH / 2, 92, tapeH);
    ctx.strokeRect(rightX - 46, cy - tapeH / 2, 92, tapeH);

    ctx.font = 'bold 10.5px monospace';
    ctx.fillStyle = '#b4cde6';
    ctx.textAlign = 'center';
    ctx.fillText('ALT FT', rightX, cy - tapeH / 2 - 7);

    const alt = ac.altitudeFt;
    ctx.font = 'bold 11.5px monospace';
    for (let a = Math.floor((alt - 400) / 100) * 100; a <= alt + 400; a += 100) {
      if (a < 0) continue;
      const y = cy - (a - alt) * 0.24;
      if (y < cy - tapeH / 2 + 8 || y > cy + tapeH / 2 - 8) continue;
      ctx.fillStyle = '#a8f7c7';
      ctx.fillRect(rightX - 44, y, 14, 1.6);
      ctx.textAlign = 'left';
      ctx.fillText(`${a}`, rightX - 24, y + 4);
    }
    ctx.fillStyle = '#091521';
    ctx.strokeStyle = '#7ef5b4';
    ctx.fillRect(rightX - 36, cy - 15, 82, 30);
    ctx.strokeRect(rightX - 36, cy - 15, 82, 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(alt)}`, rightX + 5, cy + 6);

    ctx.fillStyle = 'rgba(8, 16, 28, 0.78)';
    ctx.fillRect(rightX - 46, cy + tapeH / 2 + 6, 92, 38);
    ctx.fillStyle = ac.aglFt < 120 && !ac.onGround ? '#ffb84d' : '#a9f3cb';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(`AGL ${Math.round(ac.aglFt)} FT`, rightX, cy + tapeH / 2 + 21);
    ctx.fillStyle = '#8ad4ff';
    const vsiSign = ac.vsiFpm >= 0 ? '+' : '';
    ctx.fillText(`VSI ${vsiSign}${Math.round(ac.vsiFpm)}`, rightX, cy + tapeH / 2 + 37);
    ctx.restore();
  }

  function drawHeadingTape(w, ac, mission, target) {
    const cx = w * 0.5;
    const topY = 20;
    const tapeW = Math.min(340, w * 0.36);

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 3;
    ctx.fillStyle = 'rgba(8, 16, 28, 0.68)';
    ctx.strokeStyle = 'rgba(130, 248, 178, 0.58)';
    ctx.lineWidth = 1.5;
    ctx.fillRect(cx - tapeW / 2, topY, tapeW, 34);
    ctx.strokeRect(cx - tapeW / 2, topY, tapeW, 34);

    const hdg = ac.headingDeg;
    const pxPerDeg = tapeW / 90;
    const labels = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };

    ctx.font = 'bold 11.5px monospace';
    ctx.textAlign = 'center';
    for (let deg = Math.floor((hdg - 45) / 10) * 10; deg <= hdg + 45; deg += 10) {
      let norm = ((deg % 360) + 360) % 360;
      const diff = deg - hdg;
      const x = cx + diff * pxPerDeg;
      if (x < cx - tapeW / 2 + 12 || x > cx + tapeW / 2 - 12) continue;
      ctx.fillStyle = '#9cf5c1';
      ctx.fillRect(x, topY + 24, 1.5, 9);
      ctx.fillText(labels[norm] ?? String(norm).padStart(3, '0'), x, topY + 18);
    }

    let targetHdg = (Math.atan2(target.x - ac.pos.x, -(target.z - ac.pos.z)) * 180) / Math.PI;
    if (targetHdg < 0) targetHdg += 360;
    let bugDiff = targetHdg - hdg;
    while (bugDiff > 180) bugDiff -= 360;
    while (bugDiff < -180) bugDiff += 360;
    const bugX = Math.max(cx - tapeW / 2 + 8, Math.min(cx + tapeW / 2 - 8, cx + bugDiff * pxPerDeg));
    ctx.fillStyle = '#ffb838';
    ctx.beginPath();
    ctx.moveTo(bugX, topY + 34);
    ctx.lineTo(bugX - 6, topY + 42);
    ctx.lineTo(bugX + 6, topY + 42);
    ctx.fill();

    ctx.fillStyle = '#091521';
    ctx.strokeStyle = '#7ef5b4';
    ctx.fillRect(cx - 28, topY + 38, 56, 22);
    ctx.strokeRect(cx - 28, topY + 38, 56, 22);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13.5px monospace';
    ctx.fillText(`${String(Math.round(hdg) % 360).padStart(3, '0')}°`, cx, topY + 53);

    // Clean pill behind Wind readout so it stands out sharply against bright sun sky
    ctx.fillStyle = 'rgba(8, 16, 28, 0.65)';
    ctx.fillRect(cx - 72, topY + 66, 144, 18);
    ctx.fillStyle = '#c4dcf2';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(`WIND ${mission.wind.dirDeg}° / ${mission.wind.speedKts} KT`, cx, topY + 79);
    ctx.restore();
  }

  function drawSystemsAndMission(w, h, ac, ms) {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 3;

    // Top-left Mission Badge
    ctx.fillStyle = 'rgba(10, 18, 30, 0.76)';
    ctx.strokeStyle = 'rgba(255, 184, 77, 0.52)';
    ctx.lineWidth = 1.5;
    ctx.fillRect(20, 20, 236, 74);
    ctx.strokeRect(20, 20, 236, 74);

    ctx.fillStyle = '#ffb84d';
    ctx.font = 'bold 11.5px monospace';
    ctx.fillText(ms.mission.title.toUpperCase(), 32, 39);

    const doneCount = ms.objectives.filter((o) => o.cleared).length;
    const objLabel = ms.objectivesDone
      ? 'LAND ON RUNWAY 09'
      : `${ms.mission.id === 'airdrop-relief' ? 'DROPS' : 'BEACONS'} ${doneCount} / ${ms.objectives.length}`;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(objLabel, 32, 60);

    ctx.fillStyle = '#9eeec2';
    ctx.font = 'bold 12px monospace';
    const mins = Math.floor(ms.elapsed / 60);
    const secs = Math.floor(ms.elapsed % 60);
    ctx.fillText(
      `SCORE ${ms.score} · ${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
      32,
      80,
    );

    // Bottom-left Aircraft Systems Panel
    const sy = h - 116;
    ctx.fillStyle = 'rgba(10, 18, 30, 0.76)';
    ctx.strokeStyle = 'rgba(130, 248, 178, 0.42)';
    ctx.fillRect(20, sy, 244, 94);
    ctx.strokeRect(20, sy, 244, 94);

    const bars = [
      { label: 'THR', val: ac.throttle * 100, col: ac.throttle > 0.9 ? '#ff6a45' : '#65eb9f' },
      { label: 'FUEL', val: ac.fuel, col: ac.fuel < 22 ? '#ff5449' : '#ffc857' },
      { label: 'HULL', val: ac.hull, col: ac.hull < 40 ? '#ff5449' : '#65d6ff' },
    ];
    for (let i = 0; i < bars.length; i += 1) {
      const b = bars[i];
      const y = sy + 14 + i * 20;
      ctx.fillStyle = '#bfd4eb';
      ctx.font = 'bold 11.5px monospace';
      ctx.fillText(b.label, 32, y + 9);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(74, y, 128, 10);
      ctx.fillStyle = b.col;
      ctx.fillRect(74, y, 1.28 * Math.max(0, Math.min(100, b.val)), 10);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${Math.round(b.val)}%`, 210, y + 9);
    }

    const pills = [
      { txt: `FLP ${ac.flaps * 15}°`, on: ac.flaps > 0 },
      { txt: ac.gearDown ? 'GEAR DN' : 'GEAR UP', on: ac.gearDown },
      { txt: 'BRK', on: ac.brakes },
      { txt: `${ac.gLoad.toFixed(1)}G`, on: ac.gLoad > 4.2 },
    ];
    for (let i = 0; i < pills.length; i += 1) {
      const px = 30 + i * 57;
      const py = sy + 72;
      ctx.fillStyle = pills[i].on ? 'rgba(255, 184, 77, 0.28)' : 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(px, py, 53, 16);
      ctx.fillStyle = pills[i].on ? '#ffd27a' : '#8da7c4';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(pills[i].txt, px + 5, py + 11.5);
    }

    // Bottom-right Circular Tactical Minimap
    const mr = 58;
    const mx = w - mr - 24;
    const my = h - mr - 24;
    const mapScale = mr / 1900;

    ctx.save();
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8, 17, 29, 0.8)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(130, 248, 178, 0.6)';
    ctx.stroke();
    ctx.clip();

    ctx.fillStyle = 'rgba(65, 130, 92, 0.55)';
    ctx.beginPath();
    ctx.ellipse(mx + 0, my + 12 * mapScale, 680 * mapScale, 460 * mapScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ff6b3d';
    ctx.beginPath();
    ctx.arc(mx + CALDERA.x * mapScale, my + CALDERA.z * mapScale, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(mx - (RUNWAY.length * 0.5) * mapScale, my);
    ctx.lineTo(mx + (RUNWAY.length * 0.5) * mapScale, my);
    ctx.stroke();

    for (let i = 0; i < ms.objectives.length; i += 1) {
      const obj = ms.objectives[i];
      if (obj.cleared) continue;
      ctx.fillStyle = i === ms.activeIndex ? '#ffc23b' : '#4ec3ff';
      ctx.beginPath();
      ctx.arc(mx + obj.x * mapScale, my + obj.z * mapScale, i === ms.activeIndex ? 4 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    if (ms.mission.id === 'airdrop-relief') {
      for (let i = 0; i < OUTPOSTS.length; i += 1) {
        const op = OUTPOSTS[i];
        ctx.strokeStyle = '#ff8a38';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(mx + op.x * mapScale - 3, my + op.z * mapScale - 3, 6, 6);
      }
    }

    ctx.save();
    ctx.translate(mx + ac.pos.x * mapScale, my + ac.pos.z * mapScale);
    ctx.rotate((ac.headingDeg * Math.PI) / 180);
    ctx.fillStyle = '#7ef5b4';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 5);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.restore();

    // Non-overlapping Warning / Mission Banner Callouts (placed cleanly below Wind pill at y=118)
    let alertText = '';
    let alertColor = '#ff5748';
    if (ac.stalled) alertText = 'STALL — NOSE DOWN & THROTTLE UP';
    else if (ac.overspeed) alertText = 'OVERSPEED VNE — REDUCE THROTTLE';
    else if (!ac.onGround && ac.aglFt < 95 && ac.vsiFpm < -450) alertText = 'PULL UP — TERRAIN';
    else if (ac.fuel < 18) alertText = 'LOW FUEL — RTB RUNWAY 09';
    else if (ms.bannerTimer > 0 && ms.bannerText) {
      alertText = ms.bannerText;
      alertColor = ms.bannerKind === 'ok' ? '#7ef5b4' : ms.bannerKind === 'warn' ? '#ffb84d' : '#d6e9ff';
    }

    if (alertText) {
      ctx.font = 'bold 12.5px monospace';
      const tw = ctx.measureText(alertText).width + 28;
      ctx.fillStyle = 'rgba(8, 15, 25, 0.84)';
      ctx.strokeStyle = alertColor;
      ctx.lineWidth = 1.5;
      ctx.fillRect(w * 0.5 - tw / 2, 118, tw, 27);
      ctx.strokeRect(w * 0.5 - tw / 2, 118, tw, 27);
      ctx.fillStyle = alertColor;
      ctx.textAlign = 'center';
      ctx.fillText(alertText, w * 0.5, 136);
    }

    ctx.restore();
  }

  function draw(ac, ms, showHud, isCockpit = false) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);
    if (!showHud) return;
    const target = getActiveTarget(ms);
    drawPitchLadderAndHorizon(w, h, ac, target, ms, isCockpit);
    drawSpeedAndAltTapes(w, h, ac, isCockpit);
    drawHeadingTape(w, ac, ms.mission, target);
    drawSystemsAndMission(w, h, ac, ms);
  }

  return { resize, draw };
}
