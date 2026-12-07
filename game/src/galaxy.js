// The galaxy Driftlight surveys: twelve star systems placed by seed, each with planets
// worth landing on, and a catalogue of discoveries hidden across their surfaces.
import { makeRng, pick, randInt, shuffled } from './rng.js';

export const MAP_W = 860;
export const MAP_H = 560;

const STAR_NAMES = [
  'Vela Drift', 'Kestrel Reach', 'Ondine', 'Pale Meridian', 'Tarn Hollow', 'Ilse Verge',
  'Cinder Gate', 'Low Auric', 'Sable Fen', 'Mira Solace', 'Hollow Crown', 'Far Lumen',
];
const STAR_TYPES = [
  { kind: 'G2 amber', color: '#ffd27a' },
  { kind: 'K1 ember', color: '#ff9a5c' },
  { kind: 'F4 pale', color: '#cfe6ff' },
  { kind: 'M3 crimson', color: '#ff7a6e' },
  { kind: 'A7 azure', color: '#8fc4ff' },
];
const PLANET_KINDS = [
  { kind: 'Verdant', hue: 130, note: 'breathable air, dense canopy' },
  { kind: 'Oceanic', hue: 205, note: 'global sea, reef shelves' },
  { kind: 'Arid', hue: 32, note: 'salt flats and old riverbeds' },
  { kind: 'Frozen', hue: 190, note: 'ice sheets over dark water' },
  { kind: 'Volcanic', hue: 8, note: 'basalt plains, active vents' },
  { kind: 'Crystalline', hue: 275, note: 'quartz fields that hum' },
  { kind: 'Dune', hue: 45, note: 'migrating erg, buried structures' },
  { kind: 'Marsh', hue: 95, note: 'mist wetlands, slow rivers' },
];
const PLANET_SUFFIX = ['Prime', 'Minor', 'Deep', 'Reach', 'Verge', 'Crown', 'Shallows', 'Gate'];

/** The eight catalogue finds that win the survey, plus lesser samples that pay credits. */
export const CATALOGUE = [
  { id: 'glass-fern', name: 'Glass Fern', type: 'species', value: 140, blurb: 'Translucent fronds that chime in the wind.' },
  { id: 'tide-moth', name: 'Tide Moth', type: 'species', value: 160, blurb: 'Wings that follow the moon, not the light.' },
  { id: 'echo-bell', name: 'Echo Bell', type: 'artifact', value: 220, blurb: 'A cast bell that rings one second early.' },
  { id: 'singing-ice', name: 'Singing Ice', type: 'species', value: 180, blurb: 'Ice that holds a chord for a full minute.' },
  { id: 'star-map-stone', name: 'Star-Map Stone', type: 'artifact', value: 260, blurb: 'Carved routes older than any known chart.' },
  { id: 'ember-crab', name: 'Ember Crab', type: 'species', value: 150, blurb: 'Carries its own hearth under its shell.' },
  { id: 'void-lantern', name: 'Void Lantern', type: 'artifact', value: 300, blurb: 'Lit, though nothing feeds its flame.' },
  { id: 'aurora-eel', name: 'Aurora Eel', type: 'species', value: 200, blurb: 'Swims the upper air in ribbons of light.' },
];
const COMMON_SAMPLES = [
  { name: 'Iron nodule', value: 18 },
  { name: 'Salt crystal', value: 14 },
  { name: 'Basalt core', value: 22 },
  { name: 'Amber resin', value: 26 },
  { name: 'Copper bloom', value: 20 },
  { name: 'Fossil shell', value: 30 },
];

/** Build the twelve systems: positions keep clear of each other, three hold stations. */
export function buildGalaxy(seed) {
  const rng = makeRng(seed);
  const systems = [];
  const names = shuffled(rng, STAR_NAMES);
  let guard = 0;
  while (systems.length < 12 && guard < 4000) {
    guard += 1;
    const x = 60 + rng() * (MAP_W - 120);
    const y = 56 + rng() * (MAP_H - 112);
    if (systems.some((s) => Math.hypot(s.x - x, s.y - y) < 118)) continue;
    const star = pick(rng, STAR_TYPES);
    const planetCount = randInt(rng, 1, 3);
    const suffixes = shuffled(rng, PLANET_SUFFIX);
    const planets = [];
    for (let i = 0; i < planetCount; i += 1) {
      const kind = pick(rng, PLANET_KINDS);
      planets.push({
        name: `${names[systems.length].split(' ')[0]} ${suffixes[i]}`,
        kind: kind.kind,
        hue: kind.hue + randInt(rng, -14, 14),
        note: kind.note,
        temp: randInt(rng, -60, 48),
        scanned: false,
        landed: false,
        sites: [],
      });
    }
    systems.push({
      id: systems.length,
      name: names[systems.length],
      x,
      y,
      starKind: star.kind,
      color: star.color,
      radius: randInt(rng, 7, 12),
      station: false,
      visited: false,
      planets,
    });
  }
  // Home system sits near the middle; two more stations spread the refuel network.
  systems.sort((a, b) => Math.hypot(a.x - MAP_W / 2, a.y - MAP_H / 2) - Math.hypot(b.x - MAP_W / 2, b.y - MAP_H / 2));
  systems.forEach((s, i) => { s.id = i; });
  systems[0].station = true;
  const byFar = systems.slice(1).sort((a, b) => Math.hypot(b.x - systems[0].x, b.y - systems[0].y) - Math.hypot(a.x - systems[0].x, a.y - systems[0].y));
  byFar[0].station = true;
  const mid = systems.slice(1).sort((a, b) => Math.abs(Math.hypot(a.x - systems[0].x, a.y - systems[0].y) - 300) - Math.abs(Math.hypot(b.x - systems[0].x, b.y - systems[0].y) - 300));
  mid[0].station = true;
  // Hide the eight catalogue finds on eight different planets, farther finds pay more.
  const allPlanets = [];
  systems.forEach((s) => s.planets.forEach((p) => allPlanets.push({ system: s, planet: p })));
  const hosts = shuffled(rng, allPlanets).slice(0, CATALOGUE.length);
  hosts.forEach((host, i) => {
    host.planet.sites.push({ kind: 'catalogue', find: CATALOGUE[i], taken: false });
  });
  allPlanets.forEach(({ planet }) => {
    const extra = randInt(rng, 1, 2);
    for (let i = 0; i < extra; i += 1) {
      planet.sites.push({ kind: 'sample', find: pick(rng, COMMON_SAMPLES), taken: false });
    }
    planet.sites = shuffled(rng, planet.sites);
  });
  return systems;
}

/** Fuel a jump between two systems costs: distance is the route decision. */
export function jumpCost(a, b) {
  return Math.max(4, Math.round(Math.hypot(a.x - b.x, a.y - b.y) / 16));
}

/** Background stars for the map, fixed by seed so every frame agrees. */
export function buildStarfield(seed, count) {
  const rng = makeRng(seed ^ 0x9e3779b9);
  const stars = [];
  for (let i = 0; i < count; i += 1) {
    stars.push({ x: rng() * MAP_W, y: rng() * MAP_H, r: 0.6 + rng() * 1.6, tw: rng() * Math.PI * 2 });
  }
  return stars;
}
