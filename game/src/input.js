// Tumbleyard — keyboard and pointer input. Held keys and one-shot presses are queued as
// bit flags and taken once by the loop, so a press between two frames is never lost and
// never counted twice. Pointer state (position, down, drag) is read live each frame.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESET = 4;
export const ACTION_CLEAR = 8;
export const ACTION_GRAVITY = 16;
export const ACTION_MUTE = 32;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas) {
  let actions = 0;
  const pointer = { x: 0, y: 0, down: false, justDown: false, justUp: false, moved: false };
  const keys = new Set();
  const pressed = new Set();

  function toLocal(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (CONFIRM.has(code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (code === 'KeyR') {
      if (!event.repeat) actions |= ACTION_RESET;
    } else if (code === 'KeyC') {
      if (!event.repeat) actions |= ACTION_CLEAR;
    } else if (code === 'KeyG') {
      if (!event.repeat) actions |= ACTION_GRAVITY;
    } else if (code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (code === 'Delete' || code === 'Backspace') {
      if (!event.repeat) actions |= ACTION_CLEAR;
    } else if (code.startsWith('Digit') || code.startsWith('Key')) {
      if (!event.repeat) pressed.add(code);
      keys.add(code);
    } else {
      return;
    }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    pressed.delete(event.code);
  });
  window.addEventListener('blur', () => {
    keys.clear();
    pressed.clear();
    pointer.down = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const p = toLocal(event);
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.down = true;
    pointer.justDown = true;
    pointer.moved = false;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = toLocal(event);
    if (Math.abs(p.x - pointer.x) + Math.abs(p.y - pointer.y) > 2) pointer.moved = true;
    pointer.x = p.x;
    pointer.y = p.y;
  });
  canvas.addEventListener('pointerup', (event) => {
    const p = toLocal(event);
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.down = false;
    pointer.justUp = true;
  });

  return {
    pointer,
    keys,
    /** One-shot key presses since the last call (Digit1..Digit0, KeyW, KeyX). */
    takePressed() {
      const taken = new Set(pressed);
      pressed.clear();
      return taken;
    },
    /** The one-shot action presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Clear the justDown/justUp edge flags after the frame consumed them. */
    endFrame() {
      pointer.justDown = false;
      pointer.justUp = false;
    },
  };
}
