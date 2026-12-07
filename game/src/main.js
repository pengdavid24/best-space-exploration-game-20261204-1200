// Driftlight entry point: builds the galaxy, runs the frame loop, routes commands from
// input to the rules, and stages the screenshot scenes behind ?shot=map|surface|station|victory.
import { buildStarfield, jumpCost } from './galaxy.js';
import { makeRng } from './rng.js';
import {
  SCREEN_MAP, SCREEN_STATION, SCREEN_SURFACE, SCREEN_WIN, buyFuel, chooseEvent,
  createGame, currentSystem, dock, land, liftOff, repair, scanPlanet, step,
  travel, undock,
} from './state.js';
import { attachInput, driveVector } from './input.js';
import { draw } from './render.js';
import {
  soundArrive, soundDock, soundFind, soundJump, soundLose, soundSample, soundScan,
  soundSelect, soundWarn, soundWin,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7) || 7;
const rng = makeRng(seed ^ 0x51ab);
const stars = buildStarfield(seed, 190);
let state = createGame(seed);
let lastCatalogue = 0;
let lastSamples = 0;
let lastScreen = state.screen;

function announce() {
  statusEl.textContent = `Fuel ${Math.floor(state.fuel)}, hull ${Math.floor(state.hull)}, credits ${state.credits}, catalogue ${state.catalogue.length} of 8. ${state.message}`;
}

function soundsForChange() {
  if (state.catalogue.length > lastCatalogue) soundFind();
  else if (state.samples > lastSamples) soundSample();
  if (state.screen !== lastScreen) {
    if (state.screen === SCREEN_WIN) soundWin();
    else if (state.screen === 'lose') soundLose();
    else if (state.screen === SCREEN_STATION) soundDock();
    else if (state.screen === 'event') soundWarn();
    else if (state.screen === SCREEN_MAP && lastScreen !== SCREEN_SURFACE) soundArrive();
  }
  lastCatalogue = state.catalogue.length;
  lastSamples = state.samples;
  lastScreen = state.screen;
}

function runButton(id) {
  if (id === 'travel') { if (travel(state)) soundJump(); }
  else if (id === 'scan') { if (scanPlanet(state)) soundScan(); }
  else if (id === 'land') { land(state); }
  else if (id === 'dock') { dock(state); }
  else if (id === 'liftoff') { liftOff(state); }
  else if (id === 'fuel10') { buyFuel(state, 10); }
  else if (id === 'fuel-fill') { buyFuel(state, 100); }
  else if (id === 'repair') { repair(state, 10); }
  else if (id === 'undock') { undock(state); }
  else if (id === 'restart') { state = createGame(seed); lastCatalogue = 0; lastSamples = 0; }
  else if (id.startsWith('event-')) { chooseEvent(state, Number(id.slice(6))); }
  soundsForChange();
  announce();
}

function nudge(key) {
  const from = state.systems[state.selected];
  const dirs = { arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1] };
  const d = dirs[key];
  if (!d) return;
  let best = null;
  let bestScore = Infinity;
  for (const s of state.systems) {
    if (s.id === from.id) continue;
    const dx = s.x - from.x;
    const dy = s.y - from.y;
    if (dx * d[0] + dy * d[1] <= 0) continue;
    const score = Math.hypot(dx, dy) + Math.abs(dx * d[1] - dy * d[0]) * 1.6;
    if (score < bestScore) { bestScore = score; best = s; }
  }
  if (best) { state.selected = best.id; soundSelect(); }
}

function command(cmd) {
  if (cmd === 'wake') return;
  if (cmd === 'help') { state.help = !state.help; return; }
  if (cmd === 'pause') { state.paused = !state.paused; return; }
  if (cmd === 'restart') { runButton('restart'); return; }
  if (state.help || state.paused) return;
  if (cmd.startsWith('button:')) runButton(cmd.slice(7));
  else if (cmd.startsWith('select:')) { state.selected = Number(cmd.slice(7)); soundSelect(); announce(); }
  else if (cmd.startsWith('planet:')) { state.planetIndex = Number(cmd.slice(7)); soundSelect(); announce(); }
  else if (cmd.startsWith('nudge:')) nudge(cmd.slice(6));
}

attachInput(canvas, () => state, command);
window.__driftlight = {
  get state() { return state; },
  command,
  runButton,
  setState(next) { state = next; },
};

// ---- Screenshot staging: play the real rules forward to a rich, legible moment. ----
function jumpTo(systemId) {
  state.selected = systemId;
  if (!travel(state)) return false;
  let guard = 0;
  while (state.travel && guard < 400) { step(state, 0.1, rng, { x: 0, y: 0 }, state.time); guard += 1; }
  if (state.screen === 'event') chooseEvent(state, 0);
  return state.shipAt === systemId;
}

function refuelIfNeeded(targetId) {
  const target = state.systems[targetId];
  const stations = state.systems.filter((s) => s.station);
  const escape = Math.min(...stations.map((s) => jumpCost(target, s)));
  const cost = jumpCost(currentSystem(state), target) + escape;
  if (state.fuel >= cost + 6) return;
  if (currentSystem(state).station) { dock(state); buyFuel(state, 100); repair(state, 100); undock(state); return; }
  const station = state.systems.filter((s) => s.station).sort((a, b) => jumpCost(currentSystem(state), a) - jumpCost(currentSystem(state), b))[0];
  if (station && jumpTo(station.id)) { dock(state); buyFuel(state, 100); repair(state, 100); undock(state); }
}

function collectPlanet(systemId, planetIdx, maxSites = 99, catalogueFirst = false) {
  refuelIfNeeded(systemId);
  if (state.shipAt !== systemId && !jumpTo(systemId)) return;
  state.planetIndex = planetIdx;
  if (!currentSystem(state).planets[planetIdx].scanned) scanPlanet(state);
  if (!land(state)) return;
  let guard = 0;
  while (state.surface && state.surface.collected < maxSites && guard < 3000) {
    const planet = state.surface.planet;
    const site = (catalogueFirst
      ? state.surface.sites.find((s) => !s.taken && planet.sites[s.index].kind === 'catalogue')
      : null) || state.surface.sites.find((s) => !s.taken);
    if (!site) break;
    const dx = site.x - state.surface.rover.x;
    const dy = site.y - state.surface.rover.y;
    const d = Math.hypot(dx, dy) || 1;
    step(state, 0.05, rng, { x: dx / d, y: dy / d }, state.time);
    guard += 1;
  }
}

function findCataloguePlanet() {
  for (const sys of state.systems) {
    for (let i = 0; i < sys.planets.length; i += 1) {
      if (sys.planets[i].sites.some((s) => s.kind === 'catalogue' && !s.taken)) return { sys: sys.id, planet: i };
    }
  }
  return null;
}

function stageShot(name) {
  if (name === 'surface') {
    const target = findCataloguePlanet();
    collectPlanet(target.sys, target.planet, 1, true);
    // Park the rover mid-field with signals still glowing ahead of it.
    if (state.surface) {
      state.surface.rover.x = 330;
      state.surface.rover.y = 430;
      state.banner = state.catalogue.length ? `★ ${state.catalogue[0].name} catalogued — 1 of 8` : state.banner;
      state.bannerUntil = state.time + 999;
    }
    return;
  }
  if (name === 'station') {
    const target = findCataloguePlanet();
    collectPlanet(target.sys, target.planet);
    liftOff(state);
    const station = state.systems.find((s) => s.station && s.id !== 0) || state.systems[0];
    refuelIfNeeded(station.id);
    jumpTo(station.id);
    state.hull = Math.min(state.hull, 64);
    dock(state);
    return;
  }
  if (name === 'victory') {
    let guard = 0;
    while (state.catalogue.length < 8 && guard < 12) {
      const target = findCataloguePlanet();
      if (!target) break;
      collectPlanet(target.sys, target.planet);
      liftOff(state);
      guard += 1;
    }
    return;
  }
  // Default 'map': two finds banked, ship mid-route to a far target.
  let target = findCataloguePlanet();
  collectPlanet(target.sys, target.planet);
  liftOff(state);
  target = findCataloguePlanet();
  if (target) { collectPlanet(target.sys, target.planet); liftOff(state); }
  const far = state.systems.slice().sort((a, b) => jumpCost(currentSystem(state), b) - jumpCost(currentSystem(state), a))[0];
  refuelIfNeeded(far.id);
  state.selected = far.id;
  state.message = `${currentSystem(state).name}: route plotted to ${far.name}. Fuel is the decision.`;
}

const shot = params.get('shot');
if (shot) {
  stageShot(shot);
  lastCatalogue = state.catalogue.length;
  lastSamples = state.samples;
  lastScreen = state.screen;
}
announce();

let last = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (!state.paused && !state.help) {
    step(state, dt, rng, driveVector(state), state.time);
    soundsForChange();
  }
  draw(ctx, state, stars, state.time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
