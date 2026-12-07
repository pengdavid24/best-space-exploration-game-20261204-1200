// Driftlight's controls: mouse clicks pick stars, planets and buttons; the keyboard
// moves the target, jumps, scans, lands and drives the rover. Both feed one command set.
import { MAP_X, MAP_Y, getButtons, getPlanetRows } from './render.js';
import { SCREEN_MAP, SCREEN_SURFACE } from './state.js';

const held = new Set();
let clickTarget = null;

/** Current rover drive vector from held keys or a click-to-drive point. */
export function driveVector(state) {
  let x = 0;
  let y = 0;
  if (held.has('arrowleft') || held.has('a')) x -= 1;
  if (held.has('arrowright') || held.has('d')) x += 1;
  if (held.has('arrowup') || held.has('w')) y -= 1;
  if (held.has('arrowdown') || held.has('s')) y += 1;
  if ((x || y) && state.screen === SCREEN_SURFACE) clickTarget = null;
  if (!x && !y && clickTarget && state.surface) {
    const dx = clickTarget.x - state.surface.rover.x;
    const dy = clickTarget.y - state.surface.rover.y;
    const d = Math.hypot(dx, dy);
    if (d < 8) clickTarget = null;
    else { x = dx / d; y = dy / d; }
  }
  return { x, y };
}

/** Wire canvas mouse and window keyboard to the game's command handler. */
export function attachInput(canvas, getState, command) {
  const state = () => getState();
  function toGame(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * 1280,
      y: ((ev.clientY - rect.top) / rect.height) * 720,
    };
  }
  canvas.addEventListener('pointerdown', (ev) => {
    const p = toGame(ev);
    command('wake');
    for (const b of getButtons(state())) {
      if (b.enabled && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        command(`button:${b.id}`);
        return;
      }
    }
    for (const row of getPlanetRows(state())) {
      if (p.x >= row.x && p.x <= row.x + row.w && p.y >= row.y && p.y <= row.y + row.h) {
        command(`planet:${row.index}`);
        return;
      }
    }
    if (state().screen === SCREEN_MAP) {
      let best = null;
      let bestD = 46;
      for (const sys of state().systems) {
        const d = Math.hypot(MAP_X + sys.x - p.x, MAP_Y + sys.y - p.y);
        if (d < bestD) { bestD = d; best = sys; }
      }
      if (best) {
        if (best.id === state().selected && best.id !== state().shipAt) command('button:travel');
        else command(`select:${best.id}`);
      }
    } else if (state().screen === SCREEN_SURFACE) {
      if (p.x >= MAP_X && p.x <= MAP_X + 860 && p.y >= MAP_Y && p.y <= MAP_Y + 560) {
        clickTarget = { x: p.x - MAP_X, y: p.y - MAP_Y };
      }
    }
  });
  window.addEventListener('keydown', (ev) => {
    const key = ev.key.toLowerCase();
    held.add(key);
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(key)) ev.preventDefault();
    command('wake');
    if (key === 'h' || key === 'escape') command('help');
    else if (key === 'p') command('pause');
    else if (key === 'r') command('restart');
    else if (key === 'enter') command('button:travel');
    else if (key === 's' && state().screen === SCREEN_MAP) command('button:scan');
    else if (key === 'l') command('button:land');
    else if (key === 'd' && state().screen === SCREEN_MAP) command('button:dock');
    else if (key === 'q') command('button:liftoff');
    else if (['1', '2', '3', '4'].includes(key)) {
      const b = getButtons(state())[Number(key) - 1];
      if (b && b.enabled) command(`button:${b.id}`);
    } else if (state().screen === SCREEN_MAP && ['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'a', 'w'].includes(key)) {
      command(`nudge:${key}`);
    }
  });
  window.addEventListener('keyup', (ev) => held.delete(ev.key.toLowerCase()));
  window.addEventListener('blur', () => held.clear());
}
