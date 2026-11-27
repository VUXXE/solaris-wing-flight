// Orchestrates active simulation state, audio/VFX event queue, and mission resets.
import { createRandom } from '../random.js';
import { createAircraftState, stepAerodynamics } from './aerodynamics.js';
import { createMissionState, getMissionById, releaseCargoCrate, stepMission } from './missions.js';

export function createFlightSession(seed = 1, missionId = 'canyon-slalom') {
  let rng = createRandom(seed);
  const events = [];

  function emit(type, payload) {
    events.push({ type, ...payload });
  }

  let mission = getMissionById(missionId);
  let aircraft = createAircraftState(
    mission.startPos,
    mission.startHeadingDeg,
    mission.startSpeedKts,
    mission.startFuel,
    mission.startFlaps,
    mission.startGear,
  );
  let missionState = createMissionState(mission);
  let simTime = 0;
  let stallCooldown = 0;

  function loadMission(id, newSeed = seed) {
    rng = createRandom(newSeed);
    mission = getMissionById(id);
    aircraft = createAircraftState(
      mission.startPos,
      mission.startHeadingDeg,
      mission.startSpeedKts,
      mission.startFuel,
      mission.startFlaps,
      mission.startGear,
    );
    missionState = createMissionState(mission);
    simTime = 0;
    stallCooldown = 0;
    events.length = 0;
  }

  function step(dt, controls, actions = {}) {
    if (actions.toggleFlaps && !aircraft.crashed) {
      aircraft.flaps = (aircraft.flaps + 1) % 3;
      emit('flaps', { stage: aircraft.flaps });
    }
    if (actions.toggleGear && !aircraft.crashed && !aircraft.onGround) {
      aircraft.gearDown = !aircraft.gearDown;
      emit('gear', { down: aircraft.gearDown });
    }
    if (actions.dropCargo && !aircraft.crashed) {
      if (releaseCargoCrate(missionState, aircraft)) {
        emit('cargo_dropped', { pos: aircraft.pos.clone() });
      }
    }

    const prevPos = aircraft.pos.clone();
    simTime += dt;
    stepAerodynamics(aircraft, controls, mission.wind, simTime, dt);
    stepMission(missionState, aircraft, prevPos, dt, emit);

    if (aircraft.stalled && stallCooldown <= 0) {
      emit('stall_warn', {});
      stallCooldown = 0.75;
    }
    if (stallCooldown > 0) stallCooldown -= dt;
  }

  function drainEvents() {
    if (events.length === 0) return [];
    const copy = events.slice();
    events.length = 0;
    return copy;
  }

  return {
    get mission() { return mission; },
    get aircraft() { return aircraft; },
    get missionState() { return missionState; },
    get simTime() { return simTime; },
    get rng() { return rng; },
    loadMission,
    step,
    drainEvents,
  };
}
