// Keyboard, mouse-drag/yoke, and wheel-throttle flight controls with single-shot action latches.

export function createFlightInput(canvas) {
  const keys = new Set();
  const actions = {
    toggleFlaps: false,
    toggleGear: false,
    dropCargo: false,
    cycleCamera: false,
    togglePause: false,
    toggleMute: false,
    restart: false,
  };

  let mouseActive = false;
  let mousePitch = 0;
  let mouseRoll = 0;
  let wheelThrottleDelta = 0;

  function onKeyDown(e) {
    if (e.repeat) {
      keys.add(e.code);
      return;
    }
    keys.add(e.code);
    switch (e.code) {
      case 'KeyF': actions.toggleFlaps = true; break;
      case 'KeyG': actions.toggleGear = true; break;
      case 'Space': actions.dropCargo = true; e.preventDefault(); break;
      case 'KeyC': actions.cycleCamera = true; break;
      case 'KeyP':
      case 'Escape': actions.togglePause = true; break;
      case 'KeyM': actions.toggleMute = true; break;
      case 'KeyR': actions.restart = true; break;
      default: break;
    }
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function onPointerDown(e) {
    if (e.button === 0) {
      mouseActive = true;
      updateMouse(e);
    }
  }

  function onPointerMove(e) {
    if (!mouseActive) return;
    updateMouse(e);
  }

  function onPointerUp() {
    mouseActive = false;
    mousePitch = 0;
    mouseRoll = 0;
  }

  function updateMouse(e) {
    const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    mouseRoll = Math.max(-1, Math.min(1, nx * 1.35));
    mousePitch = Math.max(-1, Math.min(1, ny * 1.35));
  }

  function onWheel(e) {
    wheelThrottleDelta += e.deltaY < 0 ? 0.08 : -0.08;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => {
    keys.clear();
    onPointerUp();
  });
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: true });

  function readControls() {
    const pitchUp = keys.has('KeyS') || keys.has('ArrowDown');
    const pitchDown = keys.has('KeyW') || keys.has('ArrowUp');
    const rollLeft = keys.has('KeyA') || keys.has('ArrowLeft');
    const rollRight = keys.has('KeyD') || keys.has('ArrowRight');
    const yawLeft = keys.has('KeyQ');
    const yawRight = keys.has('KeyE');
    const thrUp = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Equal');
    const thrDown = keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('Minus');
    const brake = keys.has('KeyB');

    const kbPitch = (pitchUp ? 1 : 0) - (pitchDown ? 1 : 0);
    const kbRoll = (rollRight ? 1 : 0) - (rollLeft ? 1 : 0);

    const pitch = kbPitch !== 0 ? kbPitch : mouseActive ? mousePitch : 0;
    const roll = kbRoll !== 0 ? kbRoll : mouseActive ? mouseRoll : 0;
    const yaw = (yawRight ? 1 : 0) - (yawLeft ? 1 : 0);
    const throttleDelta = (thrUp ? 1 : 0) - (thrDown ? 1 : 0) + wheelThrottleDelta * 8;
    wheelThrottleDelta = 0;

    return {
      pitch,
      roll,
      yaw,
      throttleDelta,
      setThrottle: null,
      brake,
    };
  }

  function takeActions() {
    const snap = { ...actions };
    actions.toggleFlaps = false;
    actions.toggleGear = false;
    actions.dropCargo = false;
    actions.cycleCamera = false;
    actions.togglePause = false;
    actions.toggleMute = false;
    actions.restart = false;
    return snap;
  }

  return { readControls, takeActions };
}
