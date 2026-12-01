// input.js — mouse aim + keyboard for the lighthouse keeper.
// The mouse points the beam; holding the left button focuses it (narrow,
// hotter, slower, drains oil). Arrow keys / A D swing the beam without a
// mouse. Everything is read once a frame by main.js, never by listeners
// that mutate game state directly.

import { LIGHT_X, LIGHT_Y } from './config.js';

export function createInput(canvas) {
  const state = {
    mouseX: LIGHT_X,
    mouseY: LIGHT_Y - 200,
    mouseDown: false,
    usingMouse: false,
    left: false,
    right: false,
    focusKey: false,
    pressed: new Set(),
  };

  const toGame = (e) => {
    const r = canvas.getBoundingClientRect();
    state.mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
    state.mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
  };

  canvas.addEventListener('mousemove', (e) => {
    state.usingMouse = true;
    toGame(e);
  });
  canvas.addEventListener('mousedown', (e) => {
    state.usingMouse = true;
    toGame(e);
    if (e.button === 0) state.mouseDown = true;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) state.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    state.pressed.add(e.code);
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') state.left = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') state.right = true;
    if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      state.focusKey = true;
      e.preventDefault();
    }
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') state.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') state.right = false;
    if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') state.focusKey = false;
  });
  window.addEventListener('blur', () => {
    state.left = false;
    state.right = false;
    state.focusKey = false;
    state.mouseDown = false;
  });

  return state;
}

export function consumePress(input, code) {
  if (!input.pressed.has(code)) return false;
  input.pressed.delete(code);
  return true;
}

export function endFrame(input) {
  input.pressed.clear();
}
