// Deterministic V2 screenshot scenes (?shot=chase|cockpit|airdrop|debrief&seed=N) stepping real physics & VFX.
import * as THREE from 'three';
import { MISSIONS, RUNWAY, STEP } from './config.js';
import { CAM_CHASE, CAM_COCKPIT, CAM_DEBRIEF, CAM_ORBIT } from './render/sceneRenderer.js';
import { computeAutopilotControls, getActiveTarget } from './sim/missions.js';

export function stageShotScene(shotName, session, renderer, screens) {
  if (shotName === 'cockpit') {
    session.loadMission('crosswind-approach', 1);
    const ac = session.aircraft;
    const ms = session.missionState;
    ms.objectives[0].cleared = true;
    ms.activeIndex = 1;
    ms.score = 260;

    // Stabilized short final ILS approach aligned directly on Runway 09 threshold
    ac.pos.set(-720, RUNWAY.elevation + 48, -6);
    const hdgRad = (90 * Math.PI) / 180;
    ac.quat.setFromEuler(new THREE.Euler(-0.025, -hdgRad, 0.02, 'YXZ'));
    ac.vel.set(42, -1.9, 0.25);
    ac.flaps = 2;
    ac.gearDown = true;
    ac.fuel = 57;

    for (let i = 0; i < 65; i += 1) {
      const target = { x: RUNWAY.touchdownX, y: RUNWAY.elevation + 2, z: RUNWAY.centerZ };
      const ctrl = computeAutopilotControls(ac, target, 79);
      session.step(STEP, ctrl, {});
      renderer.stepVfx(STEP, ac, ms, true);
    }
    ms.bannerTimer = 0;
    renderer.setCameraMode(CAM_COCKPIT);
    renderer.snapCamera(ac);
    screens.setScreen('play', { hideControlsPill: true });
    return { showHud: true, titleFlyby: false };
  }

  if (shotName === 'airdrop') {
    session.loadMission('airdrop-relief', 1);
    const ac = session.aircraft;
    const ms = session.missionState;
    ac.pos.set(440, 178, -510);
    const hdgRad = (93 * Math.PI) / 180;
    ac.quat.setFromEuler(new THREE.Euler(-0.02, -hdgRad, -0.22, 'YXZ'));
    ac.vel.set(Math.sin(hdgRad) * 54, -0.8, -Math.cos(hdgRad) * 54);
    ac.fuel = 64;
    ac.hull = 91;
    ms.objectives[0].cleared = true;
    ms.activeIndex = 1;
    ms.score = 580;

    for (let i = 0; i < 65; i += 1) {
      const target = getActiveTarget(ms);
      const ctrl = computeAutopilotControls(ac, target, 106);
      session.step(STEP, ctrl, i === 38 ? { dropCargo: true } : {});
      renderer.stepVfx(STEP, ac, ms, false);
    }
    ms.bannerTimer = 0;
    renderer.setCameraMode(CAM_ORBIT);
    renderer.snapCamera(ac);
    screens.setScreen('play');
    return { showHud: true, titleFlyby: false };
  }

  if (shotName === 'debrief') {
    session.loadMission('canyon-slalom', 1);
    const ac = session.aircraft;
    const ms = session.missionState;
    for (let i = 0; i < ms.objectives.length; i += 1) ms.objectives[i].cleared = true;
    ms.objectivesDone = true;
    ms.activeIndex = ms.objectives.length;
    ms.score = 3420;
    ms.elapsed = 114.6;

    // Stabilized gentle runway flare onto Runway 09 with wings level -> guaranteed smooth Grade S landing
    ac.gearDown = true;
    ac.flaps = 2;
    ac.fuel = 65;
    ac.hull = 98;
    ac.pos.set(-255, RUNWAY.elevation + 2.15, 0);
    const hdgRad = (90 * Math.PI) / 180;
    ac.quat.setFromEuler(new THREE.Euler(0.025, -hdgRad, 0, 'YXZ'));
    ac.vel.set(32, -0.40, 0);

    for (let i = 0; i < 1200 && !ms.completed; i += 1) {
      let ctrl;
      if (ac.onGround) {
        ctrl = {
          roll: 0,
          pitch: 0,
          yaw: Math.max(-0.5, Math.min(0.5, -ac.pos.z * 0.08 + (90 - ac.headingDeg) * 0.06)),
          throttleDelta: 0,
          setThrottle: 0,
          brake: true,
        };
      } else {
        // Gentle flare holding nose slightly up (+1.5 deg) and low idle power until main wheels kiss runway
        ctrl = {
          roll: Math.max(-0.2, Math.min(0.2, -ac.rollDeg / 12)),
          pitch: Math.max(-0.2, Math.min(0.25, (1.5 - ac.pitchDeg) / 10)),
          yaw: Math.max(-0.4, Math.min(0.4, -ac.pos.z * 0.06)),
          throttleDelta: 0,
          setThrottle: 0.14,
          brake: false,
        };
      }
      session.step(STEP, ctrl, {});
      const evs = session.drainEvents();
      for (let k = 0; k < evs.length; k += 1) renderer.triggerVfx(evs[k]);
      renderer.stepVfx(STEP, ac, ms, false);
    }
    renderer.setCameraMode(CAM_DEBRIEF);
    renderer.snapCamera(ac);
    screens.setScreen('debrief', { ms, ac });
    return { showHud: false, titleFlyby: false };
  }

  // Default: 'chase' (cover image) — Canyon Slalom banking smoothly over fjord river channel toward Ring #3 & Sea-Arch
  session.loadMission(MISSIONS[0].id, 1);
  const ac = session.aircraft;
  const ms = session.missionState;
  ms.objectives[0].cleared = true;
  ms.objectives[1].cleared = true;
  ms.activeIndex = 2;
  ms.score = 740;
  ms.elapsed = 18.6;

  ac.pos.set(-1145, 82, -885);
  const hdgRad = (126 * Math.PI) / 180;
  ac.quat.setFromEuler(new THREE.Euler(0.01, -hdgRad, -0.24, 'YXZ'));
  ac.vel.set(Math.sin(hdgRad) * 63, -0.35, -Math.cos(hdgRad) * 63);
  ac.fuel = 86;

  for (let i = 0; i < 42; i += 1) {
    const target = getActiveTarget(ms);
    const ctrl = computeAutopilotControls(ac, target, 124);
    session.step(STEP, ctrl, {});
    const evs = session.drainEvents();
    for (let k = 0; k < evs.length; k += 1) renderer.triggerVfx(evs[k]);
    renderer.stepVfx(STEP, ac, ms, false);
  }
  ms.bannerTimer = 0;
  renderer.setCameraMode(CAM_CHASE);
  renderer.snapCamera(ac);
  screens.setScreen('play');
  return { showHud: true, titleFlyby: false };
}
