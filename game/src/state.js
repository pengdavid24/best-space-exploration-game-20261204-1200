// Driftlight's rules: travel burns fuel, scans reveal planets, landings collect finds,
// stations refuel and repair, and the survey ends in triumph or stranding.
import { buildGalaxy, jumpCost } from './galaxy.js';

export const SCREEN_MAP = 'map';
export const SCREEN_PLANET = 'planet';
export const SCREEN_SURFACE = 'surface';
export const SCREEN_STATION = 'station';
export const SCREEN_EVENT = 'event';
export const SCREEN_WIN = 'win';
export const SCREEN_LOSE = 'lose';

export const FUEL_MAX = 100;
export const HULL_MAX = 100;
export const WIN_FINDS = 8;
export const FUEL_PRICE = 2;
export const REPAIR_PRICE = 3;
export const SCAN_COST = 3;

/** A fresh survey: ship docked at home, tanks full, log empty but for departure. */
export function createGame(seed) {
  const systems = buildGalaxy(seed);
  const state = {
    seed,
    systems,
    screen: SCREEN_MAP,
    shipAt: 0,
    selected: 0,
    planetIndex: 0,
    fuel: FUEL_MAX,
    hull: HULL_MAX,
    credits: 120,
    catalogue: [],
    samples: 0,
    log: [],
    banner: '',
    bannerUntil: 0,
    travel: null,
    surface: null,
    event: null,
    paused: false,
    help: false,
    time: 0,
    jumps: 0,
    scans: 0,
    landings: 0,
    message: 'Click a star to plot a jump. Catalogue 8 finds to complete the survey.',
  };
  systems[0].visited = true;
  addLog(state, `Survey ship Driftlight departs ${systems[0].name}. Catalogue 8 finds.`);
  return state;
}

/** Append a line to the discovery log the HUD always shows. */
export function addLog(state, text, kind = 'info') {
  state.log.push({ text, kind, at: Math.floor(state.time) });
  if (state.log.length > 60) state.log.splice(0, state.log.length - 60);
}

/** Show a short banner across the map (a find, a warning). */
export function showBanner(state, text, now) {
  state.banner = text;
  state.bannerUntil = now + 3.2;
}

export function currentSystem(state) {
  return state.systems[state.shipAt];
}

export function selectedSystem(state) {
  return state.systems[state.selected];
}

/** Can the ship afford the jump to the selected system right now? */
export function canTravel(state) {
  if (state.screen !== SCREEN_MAP || state.travel) return false;
  if (state.selected === state.shipAt) return false;
  return state.fuel >= jumpCost(currentSystem(state), selectedSystem(state));
}

/** Begin a jump: fuel is spent, the ship drifts along the route, an event may wait. */
export function travel(state) {
  if (!canTravel(state)) return false;
  const from = currentSystem(state);
  const to = selectedSystem(state);
  const cost = jumpCost(from, to);
  state.fuel -= cost;
  state.jumps += 1;
  state.travel = { from: from.id, to: to.id, t: 0, dur: 1.4 + cost / 28 };
  state.message = `Jumping to ${to.name} — ${cost} fuel burned.`;
  return true;
}

/** Finish a jump: arrive, mark visited, and roll for a travel event. */
export function arrive(state, rng) {
  const to = state.systems[state.travel.to];
  state.travel = null;
  state.shipAt = to.id;
  state.selected = to.id;
  state.planetIndex = 0;
  to.visited = true;
  addLog(state, `Arrived at ${to.name} (${to.starKind} star).`);
  const roll = rng();
  if (roll < 0.16) {
    const gain = 40 + Math.floor(rng() * 70);
    state.credits += gain;
    state.event = { title: 'Derelict freighter', text: `A silent freighter drifts off ${to.name}. Its cargo pods still hold trade goods worth ${gain} credits.`, choices: [{ label: `Salvage (+${gain} cr)`, act: 'close' }] };
    addLog(state, `Salvaged a derelict near ${to.name}: +${gain} credits.`, 'find');
    state.screen = SCREEN_EVENT;
  } else if (roll < 0.3) {
    const dmg = 8 + Math.floor(rng() * 12);
    state.hull = Math.max(0, state.hull - dmg);
    state.event = { title: 'Ion storm', text: `An ion storm rakes the hull on approach to ${to.name}. Hull −${dmg}. Stations can patch her up.`, choices: [{ label: 'Ride it out', act: 'close' }] };
    addLog(state, `Ion storm at ${to.name}: hull −${dmg}.`, 'warn');
    state.screen = SCREEN_EVENT;
  } else if (roll < 0.44) {
    state.event = { title: 'Wandering trader', text: `A trader hails you near ${to.name}: "Fuel at half price, friend — 20 units for 20 credits."`, choices: [{ label: 'Buy 20 fuel (20 cr)', act: 'trader-fuel' }, { label: 'Wave them off', act: 'close' }] };
    state.screen = SCREEN_EVENT;
  } else {
    state.message = `${to.name}: ${to.planets.length} planet${to.planets.length > 1 ? 's' : ''} in reach. Scan, then land.`;
  }
  if (!to.station && state.fuel < 30) {
    state.message += ' Fuel is low — keep a station in range.';
    addLog(state, `Fuel low (${Math.floor(state.fuel)}). Plan a station stop.`, 'warn');
  }
  checkEnd(state);
}

/** Resolve an event choice. */
export function chooseEvent(state, index) {
  if (!state.event) return;
  const choice = state.event.choices[index];
  if (!choice) return;
  if (choice.act === 'trader-fuel') {
    if (state.credits >= 20) {
      state.credits -= 20;
      state.fuel = Math.min(FUEL_MAX, state.fuel + 20);
      addLog(state, 'Bought 20 fuel from a wandering trader.', 'find');
    } else {
      addLog(state, 'The trader shrugs: not enough credits.', 'warn');
    }
  }
  state.event = null;
  if (state.screen === SCREEN_EVENT) state.screen = SCREEN_MAP;
  checkEnd(state);
}

/** Scan the selected planet: spends a little fuel, reveals what waits below. */
export function scanPlanet(state) {
  const planet = currentSystem(state).planets[state.planetIndex];
  if (!planet || planet.scanned) return false;
  if (state.fuel < SCAN_COST) {
    state.message = 'Not enough fuel to run the scanner.';
    return false;
  }
  state.fuel -= SCAN_COST;
  state.scans += 1;
  planet.scanned = true;
  const signals = planet.sites.filter((s) => !s.taken).length;
  addLog(state, `Scan of ${planet.name}: ${planet.kind}, ${planet.temp}°C — ${signals} signal${signals === 1 ? '' : 's'} on the surface.`);
  state.message = `${planet.name} scanned: ${signals} surface signal${signals === 1 ? '' : 's'}. Land to collect.`;
  checkEnd(state);
  return true;
}

/** Land on the scanned planet: the rover scene begins. */
export function land(state) {
  const planet = currentSystem(state).planets[state.planetIndex];
  if (!planet || !planet.scanned) return false;
  planet.landed = true;
  state.landings += 1;
  const sites = planet.sites.map((site, i) => ({
    index: i,
    x: 120 + ((i * 173 + planet.name.length * 37) % 620),
    y: 300 + ((i * 91 + planet.temp * 3 + 400) % 150),
    taken: site.taken,
  }));
  state.surface = { planet, rover: { x: 90, y: 420, vx: 0, vy: 0, angle: 0 }, sites, collected: 0 };
  state.screen = SCREEN_SURFACE;
  state.message = `Rover down on ${planet.name}. Drive to the glowing signals.`;
  addLog(state, `Landed on ${planet.name}. Rover deployed.`);
  return true;
}

/** Drive the rover one step; touching a signal collects its find. */
export function stepSurface(state, dt, move, now) {
  const surf = state.surface;
  if (!surf) return;
  const speed = 170;
  surf.rover.vx = move.x * speed;
  surf.rover.vy = move.y * speed;
  surf.rover.x = Math.min(840, Math.max(30, surf.rover.x + surf.rover.vx * dt));
  surf.rover.y = Math.min(500, Math.max(250, surf.rover.y + surf.rover.vy * dt));
  if (move.x || move.y) surf.rover.angle = Math.atan2(move.y, move.x);
  for (const site of surf.sites) {
    if (site.taken) continue;
    if (Math.hypot(site.x - surf.rover.x, site.y - surf.rover.y) < 34) {
      collectSite(state, site, now);
    }
  }
}

/** Collect one surface signal: a catalogue find, or a sample that pays. */
export function collectSite(state, site, now) {
  const planet = state.surface.planet;
  const record = planet.sites[site.index];
  site.taken = true;
  record.taken = true;
  state.surface.collected += 1;
  if (record.kind === 'catalogue') {
    state.catalogue.push(record.find);
    state.credits += record.find.value;
    addLog(state, `CATALOGUED ${record.find.name} (${record.find.type}) on ${planet.name} — +${record.find.value} cr. ${state.catalogue.length}/${WIN_FINDS}.`, 'find');
    showBanner(state, `★ ${record.find.name} catalogued — ${state.catalogue.length} of ${WIN_FINDS}`, now);
    state.message = `${record.find.name}: ${record.find.blurb}`;
  } else {
    state.samples += 1;
    state.credits += record.find.value;
    addLog(state, `Collected ${record.find.name} on ${planet.name}: +${record.find.value} credits.`);
    showBanner(state, `${record.find.name} +${record.find.value} cr`, now);
  }
  checkEnd(state);
}

/** Leave the surface and return to orbit. */
export function liftOff(state) {
  if (state.screen !== SCREEN_SURFACE) return;
  addLog(state, `Lifted off from ${state.surface.planet.name} with ${state.surface.collected} find${state.surface.collected === 1 ? '' : 's'}.`);
  state.surface = null;
  state.screen = SCREEN_MAP;
  state.message = 'Back in orbit. Plot the next jump, or dock if a station is here.';
  checkEnd(state);
}

/** Dock at a station: refuel and repair for credits. */
export function dock(state) {
  if (!currentSystem(state).station) return false;
  state.screen = SCREEN_STATION;
  state.message = `${currentSystem(state).name} Station: fuel ${FUEL_PRICE} cr/unit, repairs ${REPAIR_PRICE} cr/point.`;
  return true;
}

export function buyFuel(state, amount) {
  const room = FUEL_MAX - state.fuel;
  const buy = Math.min(amount, room, Math.floor(state.credits / FUEL_PRICE));
  if (buy <= 0) return false;
  state.credits -= buy * FUEL_PRICE;
  state.fuel += buy;
  addLog(state, `Refuelled +${buy} at ${currentSystem(state).name} Station.`);
  return true;
}

export function repair(state, amount) {
  const room = HULL_MAX - state.hull;
  const fix = Math.min(amount, room, Math.floor(state.credits / REPAIR_PRICE));
  if (fix <= 0) return false;
  state.credits -= fix * REPAIR_PRICE;
  state.hull += fix;
  addLog(state, `Hull repaired +${fix} at ${currentSystem(state).name} Station.`);
  return true;
}

export function undock(state) {
  if (state.screen === SCREEN_STATION) state.screen = SCREEN_MAP;
}

/** Win at eight catalogue finds; lose stranded or broken. */
export function checkEnd(state) {
  if (state.screen === SCREEN_WIN || state.screen === SCREEN_LOSE) return;
  if (state.catalogue.length >= WIN_FINDS) {
    state.screen = SCREEN_WIN;
    addLog(state, 'Survey complete: all 8 catalogue finds recorded.', 'find');
    return;
  }
  if (state.hull <= 0) {
    state.screen = SCREEN_LOSE;
    state.loseReason = 'The hull gave out under the strain. Driftlight drifts, silent.';
    addLog(state, 'Hull failure. The survey ends.', 'warn');
    return;
  }
  const here = currentSystem(state);
  const cheapest = Math.min(...state.systems.filter((s) => s.id !== state.shipAt).map((s) => jumpCost(here, s)));
  const canRefuel = here.station && state.credits >= FUEL_PRICE;
  const canScan = here.planets.some((p) => !p.scanned) && state.fuel >= SCAN_COST;
  const canCollect = here.planets.some((p) => p.scanned && p.sites.some((s) => !s.taken));
  if (state.fuel < cheapest && !canRefuel && !canScan && !canCollect && state.screen !== SCREEN_SURFACE) {
    state.screen = SCREEN_LOSE;
    state.loseReason = `Stranded at ${here.name}: too little fuel to jump, nothing left to gather.`;
    addLog(state, `Stranded at ${here.name}. The survey ends.`, 'warn');
  }
}

/** One simulation step: travel progress and the clock. */
export function step(state, dt, rng, move, now) {
  state.time += dt;
  if (state.travel) {
    state.travel.t += dt;
    if (state.travel.t >= state.travel.dur) arrive(state, rng);
  }
  if (state.screen === SCREEN_SURFACE) stepSurface(state, dt, move, now);
}
