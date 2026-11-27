// 6-DOF quaternion flight dynamics, AoA lift/stall, crosswinds, volcano thermals, ground roll, and hull/fuel stress.
import * as THREE from 'three';
import { AIRCRAFT_SPEC, CALDERA, METERS_TO_FEET, MPS_TO_FPM, MPS_TO_KNOTS, RUNWAY, SEA_LEVEL } from '../config.js';
import { isOnApron, isOnRunway, sampleTerrainHeight, sampleTerrainNormal } from './worldMap.js';

const GRAVITY = 9.81;
const AIR_DENSITY_SL = 1.225;

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _relAir = new THREE.Vector3();
const _wind = new THREE.Vector3();
const _accel = new THREE.Vector3();
const _rotDelta = new THREE.Quaternion();
const _axisX = new THREE.Vector3(1, 0, 0);
const _axisY = new THREE.Vector3(0, 1, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);

export function createAircraftState(startPos, headingDeg, speedKts, fuelPct, flapsStage, gearDown) {
  const speedMps = speedKts / MPS_TO_KNOTS;
  const headingRad = (headingDeg * Math.PI) / 180;
  const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.02, -headingRad, 0, 'YXZ'));
  const vel = new THREE.Vector3(Math.sin(headingRad) * speedMps, 0, -Math.cos(headingRad) * speedMps);

  return {
    pos: new THREE.Vector3(startPos.x, startPos.y, startPos.z),
    vel,
    quat,
    angVel: new THREE.Vector3(0, 0, 0),
    throttle: speedKts > 100 ? 0.78 : 0.56,
    flaps: flapsStage, // 0, 1 (15°), 2 (30°)
    gearDown,
    brakes: false,
    fuel: fuelPct,
    hull: 100,
    engineTemp: 0.42, // 0..1 (>0.88 overheats)
    propPhase: 0,
    airspeedKts: speedKts,
    groundSpeedKts: speedKts,
    altitudeFt: startPos.y * METERS_TO_FEET,
    aglFt: Math.max(0, (startPos.y - sampleTerrainHeight(startPos.x, startPos.z)) * METERS_TO_FEET),
    vsiFpm: 0,
    headingDeg,
    pitchDeg: 1.1,
    rollDeg: 0,
    aoaDeg: 2.0,
    gLoad: 1.0,
    onGround: false,
    onRunway: false,
    stalled: false,
    overspeed: false,
    crashed: false,
    crashReason: '',
    lastTouchdownFpm: null,
    lastTouchdownOffsetM: null,
    touchdownJustHappened: false,
    controlVisual: { aileron: 0, elevator: 0, rudder: 0 },
  };
}

export function computeWindAt(pos, baseWind, timeSec) {
  const dirRad = (baseWind.dirDeg * Math.PI) / 180;
  const gust = Math.sin(timeSec * 0.65 + pos.x * 0.004) * Math.cos(timeSec * 0.42 + pos.z * 0.003) * baseWind.gustKts;
  const speedMps = Math.max(0, (baseWind.speedKts + gust) / MPS_TO_KNOTS);
  // Wind blows FROM dirDeg toward dirDeg + 180
  const wx = -Math.sin(dirRad) * speedMps;
  const wz = Math.cos(dirRad) * speedMps;

  // Volcanic updraft & turbulence near Mount Pyra caldera
  let wy = 0;
  let turbulence = 0;
  const cdx = pos.x - CALDERA.x;
  const cdz = pos.z - CALDERA.z;
  const cDist = Math.hypot(cdx, cdz);
  if (cDist < 420 && pos.y < 520) {
    const core = Math.exp(-Math.pow(cDist / 210, 2));
    wy += core * (7.5 + 3.2 * Math.sin(timeSec * 2.4 + cDist * 0.02));
    turbulence = core * 0.85;
  }

  _wind.set(wx, wy, wz);
  return { wind: _wind, turbulence };
}

export function stepAerodynamics(ac, controls, windSpec, timeSec, dt) {
  ac.touchdownJustHappened = false;
  if (ac.crashed) {
    ac.vel.multiplyScalar(Math.max(0, 1 - dt * 2.5));
    return;
  }

  // Smooth throttle adjustment
  if (controls.throttleDelta !== 0) {
    ac.throttle = Math.max(0, Math.min(1, ac.throttle + controls.throttleDelta * dt * 0.55));
  }
  if (controls.setThrottle !== null) {
    ac.throttle = Math.max(0, Math.min(1, controls.setThrottle));
  }
  ac.brakes = Boolean(controls.brake);

  // Local aircraft basis vectors in world space
  _forward.set(0, 0, -1).applyQuaternion(ac.quat).normalize();
  _right.set(1, 0, 0).applyQuaternion(ac.quat).normalize();
  _up.set(0, 1, 0).applyQuaternion(ac.quat).normalize();

  // Compute wind + volcanic updraft
  const { wind, turbulence } = computeWindAt(ac.pos, windSpec, timeSec);
  _relAir.copy(ac.vel).sub(wind);

  const airspeedMps = _relAir.length();
  const airspeedKts = airspeedMps * MPS_TO_KNOTS;
  ac.airspeedKts = airspeedKts;
  ac.groundSpeedKts = ac.vel.length() * MPS_TO_KNOTS;

  // Air density altitude lapse
  const rho = AIR_DENSITY_SL * Math.exp(-Math.max(0, ac.pos.y) / 8500);
  const dynPressure = 0.5 * rho * airspeedMps * airspeedMps;

  // Forward speed along nose and Angle of Attack (AoA)
  const fwdAir = Math.max(0.1, _relAir.dot(_forward));
  const upAir = _relAir.dot(_up);
  const sideAir = _relAir.dot(_right);
  const aoaRad = Math.atan2(-upAir, fwdAir);
  const betaRad = Math.atan2(sideAir, fwdAir);
  ac.aoaDeg = (aoaRad * 180) / Math.PI;

  // Lift coefficient with realistic stall drop-off past 15 deg + ground-effect cushion
  const flapLiftBoost = ac.flaps === 2 ? 0.56 : ac.flaps === 1 ? 0.28 : 0;
  const zeroLiftAoa = 0.045;
  const effectiveAoa = aoaRad + zeroLiftAoa;
  const stallRad = 0.28;
  let cl = 0;
  if (Math.abs(effectiveAoa) <= stallRad) {
    cl = effectiveAoa * 5.35 + flapLiftBoost;
    ac.stalled = false;
  } else {
    const sign = Math.sign(effectiveAoa);
    const excess = Math.min(0.65, Math.abs(effectiveAoa) - stallRad);
    cl = sign * Math.max(0.32, 1.48 - excess * 2.4) + flapLiftBoost * 0.55;
    ac.stalled = !ac.onGround && airspeedKts < 64;
  }

  // Low-speed stall flag if airborne below stall speed
  const stallSpd = ac.flaps > 0 ? AIRCRAFT_SPEC.stallSpeedFlapsKts : AIRCRAFT_SPEC.stallSpeedCleanKts;
  if (!ac.onGround && airspeedKts < stallSpd * 0.96) {
    ac.stalled = true;
  }

  // Ground effect near runway/terrain (aglM < 14m) cushions flares and reduces induced drag
  const groundHPre = sampleTerrainHeight(ac.pos.x, ac.pos.z);
  const aglM = Math.max(0, ac.pos.y - Math.max(SEA_LEVEL, groundHPre));
  const groundEffect = aglM < 14 ? 1 + 0.32 * Math.exp(-aglM / 5.5) : 1;
  const geDragFactor = aglM < 14 ? 1 - 0.25 * Math.exp(-aglM / 6.0) : 1;

  // Drag coefficient (parasitic + flaps + gear + airbrake + induced)
  const flapDrag = ac.flaps === 2 ? 0.064 : ac.flaps === 1 ? 0.024 : 0;
  const gearDrag = ac.gearDown ? 0.026 : 0;
  const brakeDrag = !ac.onGround && ac.brakes ? 0.048 : 0;
  const cd0 = 0.025 + flapDrag + gearDrag + brakeDrag;
  const cdInduced = ((cl * cl) / (Math.PI * AIRCRAFT_SPEC.aspectRatio * 0.84)) * geDragFactor;
  const cd = cd0 + cdInduced;

  const liftForce = dynPressure * AIRCRAFT_SPEC.wingArea * cl * groundEffect;
  const dragForce = dynPressure * AIRCRAFT_SPEC.wingArea * cd;
  const sideForce = -dynPressure * AIRCRAFT_SPEC.wingArea * betaRad * 1.45;

  // Fuel burn & Engine heat
  const hasFuel = ac.fuel > 0.01;
  if (hasFuel) {
    const burnMul = ac.throttle > 0.9 ? AIRCRAFT_SPEC.wepBurnMultiplier : 0.25 + ac.throttle * 0.95;
    ac.fuel = Math.max(0, ac.fuel - AIRCRAFT_SPEC.baseFuelBurnPerSec * burnMul * dt);
  }
  const targetTemp = hasFuel ? (0.3 + ac.throttle * 0.62 + turbulence * 0.24) : 0.14;
  ac.engineTemp += (targetTemp - ac.engineTemp) * dt * 0.7;

  // Engine overheat slowly damages hull at WEP or inside caldera plume
  if (ac.engineTemp > 0.89 && hasFuel) {
    ac.hull = Math.max(0, ac.hull - (ac.engineTemp - 0.89) * 32 * dt);
  }
  if (turbulence > 0.55) {
    ac.hull = Math.max(0, ac.hull - turbulence * 2.2 * dt);
  }

  // Thrust drops when out of fuel
  const thrustN = hasFuel
    ? AIRCRAFT_SPEC.idleThrustN + (AIRCRAFT_SPEC.maxThrustN - AIRCRAFT_SPEC.idleThrustN) * Math.pow(ac.throttle, 1.15)
    : 0;
  const propSpinSpeed = hasFuel ? 18 + ac.throttle * 58 : Math.min(18, airspeedMps * 0.32);
  ac.propPhase += propSpinSpeed * dt;

  // Sum aerodynamic & gravitational forces
  _accel.set(0, -GRAVITY, 0);
  // Thrust along nose
  _accel.addScaledVector(_forward, thrustN / AIRCRAFT_SPEC.massKg);
  // Lift perpendicular to airspeed vector (approximated along local up minus drag along relAir)
  _accel.addScaledVector(_up, liftForce / AIRCRAFT_SPEC.massKg);
  _accel.addScaledVector(_right, sideForce / AIRCRAFT_SPEC.massKg);
  if (airspeedMps > 0.2) {
    _accel.addScaledVector(_relAir, -(dragForce / AIRCRAFT_SPEC.massKg) / airspeedMps);
  }

  // G-load felt by pilot/airframe (projected onto aircraft up axis + 1G static)
  const upAeroAccel = (_accel.y + GRAVITY) * _up.y + _accel.x * _up.x + _accel.z * _up.z;
  const instantG = Math.max(-3.5, Math.min(8.5, upAeroAccel / GRAVITY));
  ac.gLoad += (instantG - ac.gLoad) * Math.min(1, dt * 10);

  if (ac.gLoad > AIRCRAFT_SPEC.maxG + 0.6 || ac.gLoad < AIRCRAFT_SPEC.minG - 0.5) {
    ac.hull = Math.max(0, ac.hull - Math.abs(ac.gLoad - AIRCRAFT_SPEC.maxG) * 14 * dt);
  }

  // Overspeed check (Vne = 185 kts)
  ac.overspeed = airspeedKts > AIRCRAFT_SPEC.vneSpeedKts;
  if (ac.overspeed) {
    ac.hull = Math.max(0, ac.hull - (airspeedKts - AIRCRAFT_SPEC.vneSpeedKts) * 0.45 * dt);
  }

  // Integrate velocity
  ac.vel.addScaledVector(_accel, dt);

  // Control authority scales smoothly with dynamic airspeed, keeping low-speed handling crisp
  const authority = Math.min(1.15, Math.max(0.28, (airspeedKts - 12) / 68));
  const rollTarget = controls.roll * 2.15 * authority;
  const pitchTarget = controls.pitch * 1.38 * authority;
  const yawTarget = controls.yaw * 0.85 * authority - controls.roll * 0.14 * authority;

  // Natural weathervane stability + stall wing-drop torque
  const pitchStability = -aoaRad * 0.55 * authority;
  const yawStability = -betaRad * 0.9 * authority;
  const stallDrop = ac.stalled ? Math.sin(timeSec * 3.7) * 0.55 : 0;
  const turbRoll = turbulence * Math.sin(timeSec * 11.3) * 0.55;
  const turbPitch = turbulence * Math.cos(timeSec * 9.7) * 0.35;

  const rateBlend = Math.min(1, dt * 7.5);
  ac.angVel.x += (pitchTarget + pitchStability + turbPitch - ac.angVel.x) * rateBlend;
  ac.angVel.y += (-yawTarget + yawStability - ac.angVel.y) * rateBlend;
  ac.angVel.z += (-rollTarget + stallDrop + turbRoll - ac.angVel.z) * rateBlend;

  ac.controlVisual.aileron += (controls.roll - ac.controlVisual.aileron) * Math.min(1, dt * 12);
  ac.controlVisual.elevator += (controls.pitch - ac.controlVisual.elevator) * Math.min(1, dt * 12);
  ac.controlVisual.rudder += (controls.yaw - ac.controlVisual.rudder) * Math.min(1, dt * 12);

  // Apply angular velocity in aircraft local frame
  if (!ac.onGround) {
    _rotDelta.setFromAxisAngle(_axisX, ac.angVel.x * dt);
    ac.quat.multiply(_rotDelta);
    _rotDelta.setFromAxisAngle(_axisY, ac.angVel.y * dt);
    ac.quat.multiply(_rotDelta);
    _rotDelta.setFromAxisAngle(_axisZ, ac.angVel.z * dt);
    ac.quat.multiply(_rotDelta);
    ac.quat.normalize();
  } else {
    // Nosewheel steering & takeoff pitch rotation on runway/ground
    const steerRate = -controls.roll * 0.65 * Math.min(1, ac.groundSpeedKts / 22) - controls.yaw * 0.75;
    _rotDelta.setFromAxisAngle(_axisY, steerRate * dt);
    ac.quat.multiply(_rotDelta);
    // Allow pitching nose up past liftoff speed
    if (controls.pitch > 0.05 && airspeedKts > 40) {
      _rotDelta.setFromAxisAngle(_axisX, controls.pitch * 0.72 * dt);
      ac.quat.multiply(_rotDelta);
    }
    ac.quat.normalize();
  }

  // Update position
  ac.pos.addScaledVector(ac.vel, dt);

  // Terrain / Water / Runway contact resolution
  const groundH = sampleTerrainHeight(ac.pos.x, ac.pos.z);
  const gearClearance = ac.gearDown ? 1.85 : 1.05;
  const clearanceHeight = Math.max(SEA_LEVEL + 0.6, groundH + gearClearance);
  const euler = new THREE.Euler().setFromQuaternion(ac.quat, 'YXZ');
  const rollAbsDeg = Math.abs((euler.z * 180) / Math.PI);
  const pitchDegVal = (euler.x * 180) / Math.PI;

  const wasOnGround = ac.onGround;
  ac.onRunway = isOnRunway(ac.pos.x, ac.pos.z);

  if (ac.pos.y <= clearanceHeight) {
    const impactFpm = -ac.vel.y * MPS_TO_FPM;

    // Water splashdown
    if (groundH < SEA_LEVEL + 0.35) {
      ac.pos.y = SEA_LEVEL + 0.7;
      ac.hull = 0;
      ac.crashed = true;
      ac.crashReason = `WATER IMPACT — ${Math.round(airspeedKts)} KTS`;
      return;
    }

    // Check crash vs clean landing
    const flatEnough = isOnApron(ac.pos.x, ac.pos.z);
    const badAttitude = rollAbsDeg > 22 || pitchDegVal < -12;
    const gearUpImpact = !ac.gearDown && impactFpm > 120;
    const tooHard = impactFpm > AIRCRAFT_SPEC.maxTouchdownFpm;

    if (!wasOnGround && (badAttitude || gearUpImpact || tooHard || (!flatEnough && impactFpm > 220))) {
      ac.pos.y = clearanceHeight;
      ac.hull = 0;
      ac.crashed = true;
      if (!ac.gearDown) {
        ac.crashReason = `GEAR-UP BELLY IMPACT — ${Math.round(impactFpm)} FPM`;
      } else if (ac.stalled) {
        ac.crashReason = `STALL IMPACT — ${Math.round(airspeedKts)} KTS AT ${Math.round(impactFpm)} FPM`;
      } else if (badAttitude) {
        ac.crashReason = `WING STRIKE ON TOUCHDOWN — BANK ${Math.round(rollAbsDeg)}°`;
      } else if (tooHard) {
        ac.crashReason = `HARD LANDING — ${Math.round(impactFpm)} FPM (MAX ${AIRCRAFT_SPEC.maxTouchdownFpm})`;
      } else {
        const nrm = sampleTerrainNormal(ac.pos.x, ac.pos.z);
        ac.crashReason = nrm.y < 0.85 ? 'TERRAIN COLLISION — RIDGE STRIKE' : 'OFF-FIELD ROUGH IMPACT';
      }
      return;
    }

    // Smooth ground contact!
    ac.pos.y = clearanceHeight;
    ac.onGround = true;

    if (!wasOnGround) {
      ac.touchdownJustHappened = true;
      ac.lastTouchdownFpm = Math.max(18, Math.round(Math.abs(impactFpm)));
      ac.lastTouchdownOffsetM = ac.onRunway ? Math.round(Math.abs(ac.pos.z - RUNWAY.centerZ) * 10) / 10 : null;
      const damage = impactFpm > 210 ? (impactFpm - 210) * 0.14 : 0;
      ac.hull = Math.max(5, ac.hull - damage);
    }

    // Clamp vertical velocity unless lifting off
    if (ac.vel.y < 0) ac.vel.y = 0;

    // Level wings toward flat runway while rolling
    euler.z *= Math.max(0, 1 - dt * 8);
    if (euler.x < 0.015) euler.x += (0.015 - euler.x) * Math.min(1, dt * 6);
    ac.quat.setFromEuler(euler);

    // Wheel friction + braking + takeoff liftoff transition
    const rollingDrag = ac.onRunway ? 0.08 : 0.45;
    const brakeFriction = ac.brakes ? 1.55 : 0;
    const speedFloor = Math.max(0, ac.vel.length() - (rollingDrag + brakeFriction * 9.5) * dt);
    if (ac.vel.length() > 0.05) {
      // Align velocity smoothly along nose direction on ground
      _forward.set(0, 0, -1).applyQuaternion(ac.quat).normalize();
      _forward.y = 0;
      _forward.normalize();
      ac.vel.x = _forward.x * speedFloor;
      ac.vel.z = _forward.z * speedFloor;
    } else {
      ac.vel.set(0, 0, 0);
    }

    // Check liftoff if pitching up above rotation speed
    if (airspeedKts > 48 && pitchDegVal > 3.5 && liftForce > AIRCRAFT_SPEC.massKg * GRAVITY * 0.96) {
      ac.onGround = false;
      ac.vel.y = Math.max(1.8, Math.sin(euler.x) * airspeedMps * 0.5);
    }
  } else {
    ac.onGround = false;
  }

  // Hull failure mid-air (G-load / overheat / overspeed)
  if (ac.hull <= 0 && !ac.crashed) {
    ac.crashed = true;
    ac.crashReason = ac.overspeed
      ? `AIRFRAME OVERSTRESS — ${Math.round(airspeedKts)} KTS EXCEEDED VNE`
      : ac.engineTemp > 0.89
        ? 'ENGINE THERMAL FAILURE OVER CALDERA'
        : 'STRUCTURAL OVERLOAD — EXCESS G-FORCE';
    return;
  }

  // Update clean telemetry readouts
  const postEuler = new THREE.Euler().setFromQuaternion(ac.quat, 'YXZ');
  let hdg = ((-postEuler.y * 180) / Math.PI) % 360;
  if (hdg < 0) hdg += 360;
  ac.headingDeg = hdg;
  ac.pitchDeg = (postEuler.x * 180) / Math.PI;
  ac.rollDeg = (-postEuler.z * 180) / Math.PI;
  ac.altitudeFt = ac.pos.y * METERS_TO_FEET;
  ac.aglFt = Math.max(0, (ac.pos.y - Math.max(SEA_LEVEL, groundH)) * METERS_TO_FEET);
  ac.vsiFpm = ac.vel.y * MPS_TO_FPM;
}
