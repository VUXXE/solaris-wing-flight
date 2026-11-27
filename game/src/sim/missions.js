// Mission progression, ring/outpost target evaluation, falling supply crates, autopilot, and sortie grading.
import { METERS_TO_FEET, MISSIONS, MPS_TO_KNOTS, OUTPOSTS, RUNWAY } from '../config.js';
import { sampleTerrainHeight } from './worldMap.js';

export function getMissionById(id) {
  return MISSIONS.find((m) => m.id === id) ?? MISSIONS[0];
}

export function createMissionState(mission) {
  const objectives = [];
  if (mission.rings) {
    for (let i = 0; i < mission.rings.length; i += 1) {
      objectives.push({ kind: 'ring', index: i, ...mission.rings[i], cleared: false });
    }
  } else if (mission.outpostIndices) {
    for (let i = 0; i < mission.outpostIndices.length; i += 1) {
      const op = OUTPOSTS[mission.outpostIndices[i]];
      const y = sampleTerrainHeight(op.x, op.z);
      objectives.push({
        kind: 'drop',
        index: i,
        name: op.name,
        x: op.x,
        y,
        z: op.z,
        radius: op.radius,
        cleared: false,
      });
    }
  } else if (mission.gates) {
    for (let i = 0; i < mission.gates.length; i += 1) {
      objectives.push({ kind: 'ring', index: i, ...mission.gates[i], cleared: false });
    }
  }

  return {
    mission,
    objectives,
    activeIndex: 0,
    objectivesDone: false,
    drops: [], // active parachuting supply crates
    score: 0,
    elapsed: 0,
    completed: false,
    grade: null,
    summary: '',
    bannerText: `${mission.title.toUpperCase()} — ${mission.tag}`,
    bannerKind: 'info',
    bannerTimer: 3.5,
  };
}

export function getActiveTarget(ms) {
  if (!ms.objectivesDone && ms.activeIndex < ms.objectives.length) {
    const obj = ms.objectives[ms.activeIndex];
    return {
      x: obj.x,
      y: obj.kind === 'drop' ? obj.y + 85 : obj.y,
      z: obj.z,
      label: obj.kind === 'drop' ? `DROP ${ms.activeIndex + 1}/${ms.objectives.length}` : `RING ${ms.activeIndex + 1}/${ms.objectives.length}`,
      kind: obj.kind,
      headingDeg: obj.headingDeg ?? null,
    };
  }
  return {
    x: RUNWAY.touchdownX,
    y: RUNWAY.elevation + 2,
    z: RUNWAY.centerZ,
    label: 'RWY 09 FINAL',
    kind: 'runway',
    headingDeg: RUNWAY.headingDeg,
  };
}

export function releaseCargoCrate(ms, ac) {
  if (ms.mission.id !== 'airdrop-relief' || ac.onGround) return false;
  ms.drops.push({
    x: ac.pos.x,
    y: ac.pos.y - 1.5,
    z: ac.pos.z,
    vx: ac.vel.x * 0.72,
    vy: Math.min(-4, ac.vel.y - 2.5),
    vz: ac.vel.z * 0.72,
    landed: false,
    hit: false,
    age: 0,
  });
  return true;
}

export function stepMission(ms, ac, prevPos, dt, emit) {
  ms.elapsed += dt;
  if (ms.bannerTimer > 0) ms.bannerTimer = Math.max(0, ms.bannerTimer - dt);

  if (ac.crashed && !ms.completed) {
    ms.completed = true;
    ms.grade = 'F';
    ms.summary = ac.crashReason;
    emit('crash', { pos: ac.pos.clone(), reason: ac.crashReason });
    return;
  }

  // Check active ring / gate crossings
  if (!ms.objectivesDone && ms.activeIndex < ms.objectives.length) {
    const obj = ms.objectives[ms.activeIndex];
    if (obj.kind === 'ring') {
      const dx = ac.pos.x - obj.x;
      const dy = ac.pos.y - obj.y;
      const dz = ac.pos.z - obj.z;
      const dist = Math.hypot(dx, dy, dz);
      const prevDist = Math.hypot(prevPos.x - obj.x, prevPos.y - obj.y, prevPos.z - obj.z);
      if (dist <= obj.radius + 4 || (prevDist < obj.radius * 1.4 && dist < obj.radius * 1.4)) {
        obj.cleared = true;
        const centerBonus = Math.max(100, Math.round(400 - dist * 7));
        ms.score += centerBonus;
        ms.activeIndex += 1;
        if (ms.activeIndex >= ms.objectives.length) {
          ms.objectivesDone = true;
          ms.bannerText = 'ALL BEACONS CLEARED — ALIGN RUNWAY 09';
          ms.bannerKind = 'ok';
          ms.bannerTimer = 4.5;
        } else {
          ms.bannerText = `BEACON ${ms.activeIndex}/${ms.objectives.length} CLEARED  +${centerBonus}`;
          ms.bannerKind = 'ok';
          ms.bannerTimer = 2.4;
        }
        emit('ring_passed', { pos: { x: obj.x, y: obj.y, z: obj.z }, bonus: centerBonus });
      }
    }
  }

  // Step falling supply crates (Airdrop Relief)
  for (let i = 0; i < ms.drops.length; i += 1) {
    const d = ms.drops[i];
    if (d.landed) {
      d.age += dt;
      continue;
    }
    d.age += dt;
    // Chute opens after 0.35s, stabilizing descent speed around -11 m/s
    const chuteOpen = d.age > 0.35;
    if (chuteOpen) {
      d.vx *= Math.max(0, 1 - dt * 1.4);
      d.vz *= Math.max(0, 1 - dt * 1.4);
      d.vy += (-11.5 - d.vy) * Math.min(1, dt * 3.5);
    } else {
      d.vy -= 9.81 * dt;
    }
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.z += d.vz * dt;

    const gh = Math.max(0, sampleTerrainHeight(d.x, d.z));
    if (d.y <= gh + 0.8) {
      d.y = gh + 0.8;
      d.landed = true;
      // Check against any uncleared drop outpost
      let matched = false;
      for (let j = 0; j < ms.objectives.length; j += 1) {
        const op = ms.objectives[j];
        if (op.kind !== 'drop' || op.cleared) continue;
        const err = Math.hypot(d.x - op.x, d.z - op.z);
        if (err <= op.radius + 38) {
          op.cleared = true;
          d.hit = true;
          matched = true;
          const bonus = Math.max(250, Math.round(650 - err * 4));
          ms.score += bonus;
          // Advance activeIndex to next uncleared drop
          const nextIdx = ms.objectives.findIndex((o) => !o.cleared);
          ms.activeIndex = nextIdx === -1 ? ms.objectives.length : nextIdx;
          if (nextIdx === -1) {
            ms.objectivesDone = true;
            ms.bannerText = 'ALL DROPS DELIVERED — RETURN TO RWY 09';
          } else {
            ms.bannerText = `DROP DELIVERED (${Math.round(err)}m OFF CENTER) +${bonus}`;
          }
          ms.bannerKind = 'ok';
          ms.bannerTimer = 3.2;
          emit('cargo_landed', { pos: { x: d.x, y: d.y, z: d.z }, hit: true });
          break;
        }
      }
      if (!matched) {
        ms.bannerText = 'DROP MISSED TARGET ZONE — RETRY PASS';
        ms.bannerKind = 'warn';
        ms.bannerTimer = 2.6;
        emit('cargo_landed', { pos: { x: d.x, y: d.y, z: d.z }, hit: false });
      }
    }
  }

  // Evaluate landing completion on Runway 09
  if (ac.touchdownJustHappened) {
    const fpm = ac.lastTouchdownFpm ?? 0;
    if (ac.onRunway) {
      ms.bannerText = `TOUCHDOWN RWY 09 — ${fpm} FPM`;
      ms.bannerKind = fpm <= 180 ? 'ok' : 'warn';
      ms.bannerTimer = 3.2;
    } else {
      ms.bannerText = `OFF-RUNWAY TOUCHDOWN — ${fpm} FPM`;
      ms.bannerKind = 'warn';
      ms.bannerTimer = 3.2;
    }
    emit('touchdown', { fpm, onRunway: ac.onRunway, pos: ac.pos.clone() });
  }

  if (!ms.completed && ms.objectivesDone && ac.onGround && ac.onRunway && ac.groundSpeedKts < 18) {
    ms.completed = true;
    const fpm = ac.lastTouchdownFpm ?? 110;
    const offset = ac.lastTouchdownOffsetM ?? Math.round(Math.abs(ac.pos.z) * 10) / 10;
    const landingBonus = Math.max(150, Math.round(800 - fpm * 2 - offset * 18));
    const fuelBonus = Math.round(ac.fuel * 6);
    const hullBonus = Math.round(ac.hull * 5);
    ms.score += landingBonus + fuelBonus + hullBonus;

    const quality = (fpm <= 145 ? 2 : fpm <= 230 ? 1 : 0) + (ac.hull >= 88 ? 1 : 0) + (ac.fuel >= 20 ? 1 : 0);
    ms.grade = quality >= 4 ? 'S' : quality === 3 ? 'A' : quality === 2 ? 'B' : 'C';
    ms.summary = `Landed Runway 09 at ${fpm} fpm (${offset.toFixed(1)}m centerline). Fuel ${Math.round(ac.fuel)}%, Hull ${Math.round(ac.hull)}%.`;
    emit('mission_complete', { grade: ms.grade, score: ms.score });
  }
}

/**
 * Deterministic pilot assist used by the title flyby and staged screenshots so the aircraft
 * flies smooth, realistic bank/pitch arcs through real mission gates and approaches.
 */
export function computeAutopilotControls(ac, target, desiredSpeedKts = 112) {
  const dx = target.x - ac.pos.x;
  const dy = target.y - ac.pos.y;
  const dz = target.z - ac.pos.z;
  const horizDist = Math.max(1, Math.hypot(dx, dz));

  let desiredHdg = (Math.atan2(dx, -dz) * 180) / Math.PI;
  if (desiredHdg < 0) desiredHdg += 360;

  let hdgErr = desiredHdg - ac.headingDeg;
  while (hdgErr > 180) hdgErr -= 360;
  while (hdgErr < -180) hdgErr += 360;

  const targetBankDeg = Math.max(-36, Math.min(36, hdgErr * 1.15));
  const bankErr = targetBankDeg - ac.rollDeg;
  const roll = Math.max(-1, Math.min(1, bankErr / 22));

  const desiredSlopeDeg = Math.max(-12, Math.min(14, (Math.atan2(dy, horizDist) * 180) / Math.PI));
  const pitchErr = desiredSlopeDeg - ac.pitchDeg;
  const pitch = Math.max(-0.85, Math.min(0.85, pitchErr / 14 + Math.abs(ac.rollDeg) * 0.004));

  const yaw = Math.max(-0.5, Math.min(0.5, hdgErr / 45));
  const speedErr = desiredSpeedKts - ac.airspeedKts;
  const setThrottle = Math.max(0.18, Math.min(0.95, 0.56 + speedErr * 0.018));

  return {
    roll,
    pitch,
    yaw,
    throttleDelta: 0,
    setThrottle,
    brake: false,
  };
}
