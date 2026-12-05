// Keyboard, mouse and touch input. Held keys give a thrust direction; one-shot presses
// (start, pause, mute, buy) are consumed once per press. Pointer position is in canvas pixels.
export const ACTION = {
  THRUST_UP: 1,
  THRUST_DOWN: 2,
  THRUST_LEFT: 4,
  THRUST_RIGHT: 8,
  SCAN: 16,
};

const KEYMAP = {
  ArrowUp: ACTION.THRUST_UP, KeyW: ACTION.THRUST_UP,
  ArrowDown: ACTION.THRUST_DOWN, KeyS: ACTION.THRUST_DOWN,
  ArrowLeft: ACTION.THRUST_LEFT, KeyA: ACTION.THRUST_LEFT,
  ArrowRight: ACTION.THRUST_RIGHT, KeyD: ACTION.THRUST_RIGHT,
  Space: ACTION.SCAN,
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const state = {
    keys: 0,
    mouse: { x: 0, y: 0, down: false },
    touch: { active: false, x: 0, y: 0 },
    scanButton: false,
  };

  function keyFlags() {
    let flags = 0;
    for (const code of held) flags |= KEYMAP[code] || 0;
    return flags;
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(event.code);
    held.add(event.code);
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    state.mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    state.mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('pointerdown', (event) => {
    state.mouse.down = true;
    const rect = canvas.getBoundingClientRect();
    state.mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    state.mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
  });
  window.addEventListener('pointerup', () => { state.mouse.down = false; });

  canvas.addEventListener('touchstart', (event) => {
    const touch = event.touches[0];
    const rect = canvas.getBoundingClientRect();
    state.touch.active = true;
    state.touch.x = (touch.clientX - rect.left) * (canvas.width / rect.width);
    state.touch.y = (touch.clientY - rect.top) * (canvas.height / rect.height);
  }, { passive: true });
  canvas.addEventListener('touchmove', (event) => {
    const touch = event.touches[0];
    const rect = canvas.getBoundingClientRect();
    state.touch.x = (touch.clientX - rect.left) * (canvas.width / rect.width);
    state.touch.y = (touch.clientY - rect.top) * (canvas.height / rect.height);
  }, { passive: true });
  canvas.addEventListener('touchend', () => { state.touch.active = false; });

  return {
    state,
    // Call once per frame: returns the held action flags and clears one-shot presses.
    poll() {
      state.keys = keyFlags() | (state.scanButton ? ACTION.SCAN : 0);
      const once = new Set(pressed);
      pressed.clear();
      return { keys: state.keys, pressed: once };
    },
    wasPressed(code) {
      return pressed.has(code);
    },
  };
}
