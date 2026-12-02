// Keyboard and mouse input. Movement keys are held; firing, dash, confirm and pause
// are one-shot actions queued as flags and taken once by the loop, so a press between
// two frames is never lost and never counted twice. The mouse aims the ship.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_DASH = 4;
export const ACTION_MUTE = 8;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter', 'KeyR']);
const PAUSE = new Set(['KeyP', 'Escape']);
const DASH = new Set(['ShiftLeft', 'ShiftRight', 'KeyK']);

export function createInput(canvas) {
  const held = { up: false, down: false, left: false, right: false };
  let actions = 0;
  let firing = false;
  let aimX = 0;
  let aimY = 0;
  let hasAim = false;

  function toGame(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * (canvas.width / rect.width), y: (event.clientY - rect.top) * (canvas.height / rect.height) };
  }

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; if (event.code === 'Space') firing = true; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (DASH.has(event.code)) { if (!event.repeat) actions |= ACTION_DASH; }
    else if (event.code === 'KeyM') { if (!event.repeat) actions |= ACTION_MUTE; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (CONFIRM.has(event.code)) firing = false;
  });
  window.addEventListener('blur', () => {
    held.up = held.down = held.left = held.right = false;
    firing = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = toGame(event);
    aimX = p.x;
    aimY = p.y;
    hasAim = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toGame(event);
    aimX = p.x;
    aimY = p.y;
    hasAim = true;
    if (event.button === 2) { actions |= ACTION_DASH; return; }
    firing = true;
    actions |= ACTION_CONFIRM;
  });
  canvas.addEventListener('pointerup', () => { firing = false; });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    moveX() { return (held.right ? 1 : 0) - (held.left ? 1 : 0); },
    moveY() { return (held.down ? 1 : 0) - (held.up ? 1 : 0); },
    isFiring() { return firing; },
    aim() { return { x: aimX, y: aimY, hasAim }; },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
