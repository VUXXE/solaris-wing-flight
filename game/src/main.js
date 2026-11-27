// Application entry point: loads Polyfork GLB assets, initializes flight session, Three.js renderer, HUD, audio, input, and main loop.
import { MAX_FRAME_DT, STEP } from './config.js';
import { createSoundEngine } from './audio/soundEngine.js';
import { createFlightInput } from './input/controls.js';
import { loadPolyforkAssets } from './render/glbLoader.js';
import { CAM_COCKPIT, createSceneRenderer } from './render/sceneRenderer.js';
import { stageShotScene } from './shots.js';
import { createFlightSession } from './sim/flightState.js';
import { computeAutopilotControls, getActiveTarget } from './sim/missions.js';
import { createHudOverlay } from './ui/hudCanvas.js';
import { createScreensController } from './ui/screens.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParsed = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParsed) ? seedParsed : 1;

const sceneCanvas = document.getElementById('scene-canvas');
const hudCanvas = document.getElementById('hud-canvas');
const statusLive = document.getElementById('status-live');

const assets = await loadPolyforkAssets();
const session = createFlightSession(seed, 'canyon-slalom');
const renderer = createSceneRenderer(sceneCanvas, session.rng, assets);
const hud = createHudOverlay(hudCanvas);
const sound = createSoundEngine();
const input = createFlightInput(sceneCanvas);

let screenMode = 'title'; // 'title' | 'play' | 'pause' | 'debrief'
let currentMissionId = 'canyon-slalom';
let accumulator = 0;

function announce(msg) {
  statusLive.textContent = msg;
}

const screens = createScreensController({
  onSelectMission(id) {
    currentMissionId = id;
    session.loadMission(id, seed);
    renderer.snapCamera(session.aircraft);
  },
  onLaunch(id) {
    sound.unlock();
    currentMissionId = id;
    session.loadMission(id, seed);
    renderer.setCameraMode(0);
    renderer.snapCamera(session.aircraft);
    screenMode = 'play';
    screens.setScreen('play');
    announce(`Launched ${session.mission.title}.`);
  },
  onResume() {
    sound.unlock();
    screenMode = 'play';
    screens.setScreen('play');
    announce('Flight resumed.');
  },
  onCycleCamera() {
    const mode = renderer.cycleCameraMode();
    if (screenMode === 'play') {
      screens.setScreen('play', { hideControlsPill: mode === 1 });
    }
    announce(`Camera mode ${mode + 1}.`);
  },
  onToggleMute() {
    return sound.toggleMute();
  },
  onRestart() {
    sound.unlock();
    session.loadMission(currentMissionId, seed);
    renderer.snapCamera(session.aircraft);
    screenMode = 'play';
    screens.setScreen('play');
    announce(`Restarted ${session.mission.title}.`);
  },
  onMenu() {
    session.loadMission(currentMissionId, seed);
    renderer.snapCamera(session.aircraft);
    screenMode = 'title';
    screens.setScreen('title');
    announce('Mission briefing.');
  },
});

function onResize() {
  renderer.resize();
  hud.resize();
}
window.addEventListener('resize', onResize);
onResize();

if (shotName) {
  const staged = stageShotScene(shotName, session, renderer, screens);
  let frames = 0;
  function paintShot() {
    renderer.render(session.aircraft, session.missionState, STEP, session.simTime, staged.titleFlyby);
    hud.draw(session.aircraft, session.missionState, staged.showHud, !staged.titleFlyby && renderer.cameraMode === CAM_COCKPIT);
    frames += 1;
    if (frames < 3) {
      requestAnimationFrame(paintShot);
    } else {
      window.__shotReady = true;
    }
  }
  requestAnimationFrame(paintShot);
} else {
  screens.setScreen('title');
  renderer.snapCamera(session.aircraft);
  announce('Solaris Wing ready. Select a sortie and launch.');

  let lastTime = performance.now();

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screenMode === 'play') {
      screenMode = 'pause';
      screens.setScreen('pause', { mission: session.mission, muted: sound.muted });
      announce('Flight paused.');
    }
  });

  function processActions() {
    const act = input.takeActions();
    if (act.toggleMute) sound.toggleMute();
    if (act.cycleCamera && screenMode === 'play') {
      const mode = renderer.cycleCameraMode();
      screens.setScreen('play', { hideControlsPill: mode === 1 });
    }
    if (act.restart && (screenMode === 'play' || screenMode === 'pause' || screenMode === 'debrief')) {
      session.loadMission(currentMissionId, seed);
      renderer.snapCamera(session.aircraft);
      screenMode = 'play';
      screens.setScreen('play');
      announce('Sortie restarted.');
      return null;
    }
    if (act.togglePause) {
      if (screenMode === 'play') {
        screenMode = 'pause';
        screens.setScreen('pause', { mission: session.mission, muted: sound.muted });
        announce('Flight paused.');
      } else if (screenMode === 'pause') {
        screenMode = 'play';
        screens.setScreen('play');
        announce('Flight resumed.');
      }
    }
    return act;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const frameDt = Math.min((now - lastTime) / 1000, MAX_FRAME_DT);
    lastTime = now;

    const act = processActions();

    if (screenMode === 'title') {
      accumulator += frameDt;
      while (accumulator >= STEP) {
        const target = getActiveTarget(session.missionState);
        const autoCtrl = computeAutopilotControls(session.aircraft, target, 108);
        session.step(STEP, autoCtrl, {});
        session.drainEvents();
        if (session.aircraft.crashed || session.missionState.completed) {
          session.loadMission(currentMissionId, seed);
        }
        accumulator -= STEP;
      }
      renderer.render(session.aircraft, session.missionState, frameDt, session.simTime, true);
      hud.draw(session.aircraft, session.missionState, false);
      return;
    }

    if (screenMode === 'play') {
      accumulator += frameDt;
      const controls = input.readControls();
      let latched = act ?? {};
      while (accumulator >= STEP && screenMode === 'play') {
        session.step(STEP, controls, latched);
        latched = {};
        const events = session.drainEvents();
        for (let i = 0; i < events.length; i += 1) {
          const ev = events[i];
          renderer.triggerVfx(ev);
          sound.handleEvent(ev);
          if (ev.type === 'touchdown') renderer.addShake(0.35);
          if (ev.type === 'crash') renderer.addShake(1.0);
        }
        if (session.missionState.completed) {
          screenMode = 'debrief';
          screens.setScreen('debrief', { ms: session.missionState, ac: session.aircraft });
          announce(session.aircraft.crashed ? 'Airframe lost.' : 'Sortie complete.');
        }
        accumulator -= STEP;
      }
      sound.update(session.aircraft, true);
      renderer.render(session.aircraft, session.missionState, frameDt, session.simTime, false);
      hud.draw(session.aircraft, session.missionState, screenMode === 'play', renderer.cameraMode === CAM_COCKPIT);
      return;
    }

    accumulator = 0;
    sound.update(session.aircraft, false);
    renderer.render(session.aircraft, session.missionState, 0, session.simTime, false);
    hud.draw(session.aircraft, session.missionState, false);
  }

  requestAnimationFrame(frame);
}
