// Three.js WebGL scene setup, cross-lit golden-hour lighting, chase/cockpit/orbit/debrief cameras, and frame rendering.
import * as THREE from 'three';
import { sampleTerrainHeight } from '../sim/worldMap.js';
import { createAircraftModel } from './aircraftModel.js';
import { createLandmarks } from './landmarks.js';
import { createSkyAndClouds, createSkyDomeMesh } from './skyShader.js';
import { createTerrainAndOcean } from './terrainMesh.js';
import { createVfxSystem } from './vfxSystem.js';

export const CAM_CHASE = 0;
export const CAM_COCKPIT = 1;
export const CAM_ORBIT = 2;
export const CAM_DEBRIEF = 3;

export function createSceneRenderer(canvas, rng, assets) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.25, 6500);

  // Warm late-afternoon cross-light raking diagonally across canyon walls, sea-arch, aircraft, and Mount Pyra
  const sunDir = new THREE.Vector3(-0.62, 0.46, 0.64).normalize();

  // Bake procedural golden-hour PMREM environment map from our sky dome for realistic metal/glass/water IBL
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const { skyMesh: envSky } = createSkyDomeMesh(sunDir);
  envScene.add(envSky);
  const envRT = pmrem.fromScene(envScene, 0.02);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.72;
  pmrem.dispose();

  const hemiLight = new THREE.HemisphereLight(0xb8dcff, 0x76644d, 1.12);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffe2b8, 2.85);
  sunLight.position.copy(sunDir).multiplyScalar(600);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.bias = -0.00045;
  sunLight.shadow.normalBias = 0.08;
  sunLight.shadow.camera.near = 50;
  sunLight.shadow.camera.far = 1400;
  sunLight.shadow.camera.left = -260;
  sunLight.shadow.camera.right = 260;
  sunLight.shadow.camera.top = 260;
  sunLight.shadow.camera.bottom = -260;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const sky = createSkyAndClouds(sunDir, rng);
  const terrain = createTerrainAndOcean(sunDir);
  const landmarks = createLandmarks(rng, assets);
  const aircraftModel = createAircraftModel(assets);
  const vfx = createVfxSystem(assets);

  scene.add(sky.group, terrain.group, landmarks.group, aircraftModel.root, vfx.group);

  let cameraMode = CAM_CHASE;
  const camPos = new THREE.Vector3();
  const camTarget = new THREE.Vector3();
  const _desiredPos = new THREE.Vector3();
  const _desiredTarget = new THREE.Vector3();
  const _forward = new THREE.Vector3();
  const _up = new THREE.Vector3();
  let shakeImpulse = 0;

  function setCameraMode(mode) {
    cameraMode = ((mode % 4) + 4) % 4;
  }

  function cycleCameraMode() {
    cameraMode = (cameraMode + 1) % 3;
    return cameraMode;
  }

  function addShake(amount) {
    shakeImpulse = Math.min(1.2, shakeImpulse + amount);
  }

  function snapCamera(ac) {
    _forward.set(0, 0, -1).applyQuaternion(ac.quat).normalize();
    _up.set(0, 1, 0).applyQuaternion(ac.quat).normalize();
    if (cameraMode === CAM_COCKPIT) {
      camPos.copy(ac.pos).addScaledVector(_up, 0.78).addScaledVector(_forward, 0.50);
      camTarget.copy(camPos).addScaledVector(_forward, 95).addScaledVector(_up, -3.8);
      camera.fov = 68;
      camera.updateProjectionMatrix();
    } else if (cameraMode === CAM_ORBIT) {
      camPos.set(ac.pos.x - 16, ac.pos.y + 5.8, ac.pos.z + 17);
      camTarget.copy(ac.pos).add(new THREE.Vector3(10, -5, 0));
    } else if (cameraMode === CAM_DEBRIEF) {
      camPos.set(ac.pos.x - 12.0, ac.pos.y + 3.4, ac.pos.z + 13.0);
      camTarget.copy(ac.pos).add(new THREE.Vector3(24, 2.6, -14));
    } else {
      camPos.copy(ac.pos).addScaledVector(_forward, -12.8).add(new THREE.Vector3(0, 3.6, 0));
      camTarget.copy(ac.pos).addScaledVector(_forward, 26).add(new THREE.Vector3(0, 1.0, 0));
    }
    camera.position.copy(camPos);
    camera.lookAt(camTarget);
  }

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }

  function render(ac, missionState, dt, timeSec, isTitleFlyby) {
    const isCockpit = !isTitleFlyby && cameraMode === CAM_COCKPIT;
    aircraftModel.update(ac, missionState, isCockpit);
    landmarks.update(missionState, ac.pos, timeSec);
    terrain.update(timeSec);
    vfx.update(dt, ac, missionState, isCockpit);

    sunLight.position.copy(ac.pos).addScaledVector(sunDir, 550);
    sunLight.target.position.copy(ac.pos);

    _forward.set(0, 0, -1).applyQuaternion(ac.quat).normalize();
    _up.set(0, 1, 0).applyQuaternion(ac.quat).normalize();

    if (isTitleFlyby) {
      const orbitA = timeSec * 0.24;
      _desiredPos.set(
        ac.pos.x + Math.cos(orbitA) * 18,
        ac.pos.y + 4.8,
        ac.pos.z + Math.sin(orbitA) * 18,
      );
      _desiredTarget.copy(ac.pos).addScaledVector(_forward, 8);
      camera.fov = 58;
      camera.up.set(0, 1, 0);
      camPos.lerp(_desiredPos, Math.min(1, dt * 6));
      camTarget.lerp(_desiredTarget, Math.min(1, dt * 8));
    } else if (cameraMode === CAM_COCKPIT) {
      _desiredPos.copy(ac.pos).addScaledVector(_up, 0.78).addScaledVector(_forward, 0.50);
      _desiredTarget.copy(_desiredPos).addScaledVector(_forward, 95).addScaledVector(_up, -3.8);
      camPos.copy(_desiredPos);
      camTarget.copy(_desiredTarget);
      camera.up.copy(_up);
      camera.fov = 68;
    } else if (cameraMode === CAM_ORBIT) {
      _desiredPos.set(ac.pos.x - 16, ac.pos.y + 5.8, ac.pos.z + 17);
      _desiredTarget.copy(ac.pos).add(new THREE.Vector3(10, -5, 0));
      camPos.lerp(_desiredPos, Math.min(1, dt * 7));
      camTarget.lerp(_desiredTarget, Math.min(1, dt * 9));
      camera.up.set(0, 1, 0);
      camera.fov = 58;
    } else if (cameraMode === CAM_DEBRIEF) {
      _desiredPos.set(ac.pos.x - 12.0, ac.pos.y + 3.4, ac.pos.z + 13.0);
      _desiredTarget.copy(ac.pos).add(new THREE.Vector3(24, 2.6, -14));
      camPos.lerp(_desiredPos, Math.min(1, dt * 7));
      camTarget.lerp(_desiredTarget, Math.min(1, dt * 9));
      camera.up.set(0, 1, 0);
      camera.fov = 58;
    } else {
      const worldUpMix = new THREE.Vector3(0, 1, 0).lerp(_up, 0.28).normalize();
      _desiredPos.copy(ac.pos).addScaledVector(_forward, -12.8).addScaledVector(worldUpMix, 3.4);
      const minGroundY = Math.max(2.0, sampleTerrainHeight(_desiredPos.x, _desiredPos.z) + 2.5);
      if (_desiredPos.y < minGroundY) _desiredPos.y = minGroundY;

      _desiredTarget.copy(ac.pos).addScaledVector(_forward, 26).add(new THREE.Vector3(0, 0.9, 0));
      const lerpAmt = Math.min(1, dt * 8.5);
      camPos.lerp(_desiredPos, lerpAmt);
      camTarget.lerp(_desiredTarget, Math.min(1, dt * 11));
      camera.up.set(0, 1, 0).lerp(_up, 0.2).normalize();
      camera.fov = 58 + Math.max(0, Math.min(14, (ac.airspeedKts - 70) * 0.12));
    }

    if (shakeImpulse > 0.005) {
      camPos.x += Math.sin(timeSec * 48) * shakeImpulse * 0.25;
      camPos.y += Math.cos(timeSec * 53) * shakeImpulse * 0.25;
      shakeImpulse *= Math.max(0, 1 - dt * 5.5);
    }

    camera.updateProjectionMatrix();
    camera.position.copy(camPos);
    camera.lookAt(camTarget);

    sky.update(dt, timeSec, camera.position);
    renderer.render(scene, camera);
  }

  return {
    get cameraMode() { return cameraMode; },
    setCameraMode,
    cycleCameraMode,
    addShake,
    snapCamera,
    resize,
    stepVfx: vfx.update,
    triggerVfx: vfx.triggerEvent,
    render,
  };
}
