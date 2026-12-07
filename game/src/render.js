// Driftlight's look: a glowing star map, planet discs with atmospheres, rover surfaces,
// and a HUD that always shows fuel, hull, credits and the discovery log.
import { MAP_H, MAP_W, jumpCost } from './galaxy.js';
import {
  FUEL_MAX, FUEL_PRICE, HULL_MAX, REPAIR_PRICE, SCAN_COST, SCREEN_EVENT, SCREEN_LOSE,
  SCREEN_MAP, SCREEN_STATION, SCREEN_SURFACE, SCREEN_WIN, WIN_FINDS, canTravel,
  currentSystem, selectedSystem,
} from './state.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const MAP_X = 16;
export const MAP_Y = 76;
const PANEL_X = 892;
const PANEL_W = 372;

const INK = '#eaf2ff';
const DIM = '#9db4d6';
const ACCENT = '#6ee7ff';
const GOLD = '#ffd27a';
const GOOD = '#7dffb0';
const BAD = '#ff8a7a';

/** Buttons for the current screen; input.js hit-tests the same rectangles. */
export function getButtons(state) {
  const buttons = [];
  const bx = PANEL_X + 14;
  const bw = PANEL_W - 28;
  let by = 380;
  const add = (id, label, enabled = true) => {
    buttons.push({ id, label, x: bx, y: by, w: bw, h: 32, enabled });
    by += 38;
  };
  if (state.screen === SCREEN_MAP) {
    const sel = selectedSystem(state);
    const here = state.selected === state.shipAt;
    add('travel', here ? 'You are here' : `Jump to ${sel.name} — ${jumpCost(currentSystem(state), sel)} fuel`, canTravel(state));
    const planet = currentSystem(state).planets[state.planetIndex];
    add('scan', planet && planet.scanned ? `${planet.name}: scanned ✓` : `Scan planet — ${SCAN_COST} fuel`, !!planet && !planet.scanned && state.fuel >= SCAN_COST);
    add('land', planet && planet.scanned ? `Land on ${planet.name}` : 'Land (scan first)', !!planet && planet.scanned);
    add('dock', currentSystem(state).station ? 'Dock at station' : 'No station here', currentSystem(state).station);
  } else if (state.screen === SCREEN_SURFACE) {
    add('liftoff', 'Lift off to orbit', true);
  } else if (state.screen === SCREEN_STATION) {
    add('fuel10', `Buy 10 fuel — ${10 * FUEL_PRICE} cr`, state.fuel < FUEL_MAX && state.credits >= 10 * FUEL_PRICE);
    add('fuel-fill', `Fill tanks — ${FUEL_PRICE} cr/unit`, state.fuel < FUEL_MAX && state.credits >= FUEL_PRICE);
    add('repair', `Repair hull +10 — ${10 * REPAIR_PRICE} cr`, state.hull < HULL_MAX && state.credits >= 10 * REPAIR_PRICE);
    add('undock', 'Undock', true);
  } else if (state.screen === SCREEN_EVENT && state.event) {
    state.event.choices.forEach((c, i) => add(`event-${i}`, c.label, true));
  } else if (state.screen === SCREEN_WIN || state.screen === SCREEN_LOSE) {
    add('restart', 'New survey (R)', true);
  }
  return buttons;
}

/** Planet rows in the side panel; input.js uses these to switch planets. */
export function getPlanetRows(state) {
  const rows = [];
  currentSystem(state).planets.forEach((p, i) => {
    rows.push({ index: i, x: PANEL_X + 14, y: 206 + i * 54, w: PANEL_W - 28, h: 48 });
  });
  return rows;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, frac, color) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  rr(ctx, x, y, w, 12, 6); ctx.fill();
  ctx.fillStyle = color;
  rr(ctx, x, y, Math.max(8, w * Math.min(1, Math.max(0, frac))), 12, 6); ctx.fill();
}

function drawHud(ctx, state) {
  ctx.fillStyle = '#0b1226';
  ctx.fillRect(0, 0, VIEW_W, 64);
  ctx.fillStyle = ACCENT;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('✦ DRIFTLIGHT', 18, 40);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = DIM;
  ctx.fillText('deep-space survey', 196, 40);
  const items = [
    { label: 'FUEL', value: `${Math.floor(state.fuel)} / ${FUEL_MAX}`, frac: state.fuel / FUEL_MAX, color: state.fuel < 20 ? BAD : GOLD },
    { label: 'HULL', value: `${Math.floor(state.hull)} / ${HULL_MAX}`, frac: state.hull / HULL_MAX, color: state.hull < 30 ? BAD : GOOD },
  ];
  items.forEach((it, i) => {
    const x = 330 + i * 240;
    ctx.fillStyle = DIM;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(it.label, x, 22);
    ctx.fillStyle = INK;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(it.value, x + 52, 23);
    bar(ctx, x, 32, 200, it.frac, it.color);
  });
  ctx.fillStyle = DIM;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('CREDITS', 830, 22);
  ctx.fillText('CATALOGUE', 990, 22);
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${state.credits} cr`, 830, 50);
  ctx.fillStyle = state.catalogue.length >= WIN_FINDS ? GOOD : ACCENT;
  ctx.fillText(`★ ${state.catalogue.length} / ${WIN_FINDS}`, 990, 50);
  ctx.fillStyle = DIM;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`Day ${1 + Math.floor(state.time / 60)} · jumps ${state.jumps}`, 1140, 40);
}

function drawShip(ctx, x, y, angle, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.shadowColor = ACCENT;
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#dff6ff';
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-8, -8);
  ctx.lineTo(-13, -14);
  ctx.lineTo(-9, 0);
  ctx.lineTo(-13, 14);
  ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = ACCENT;
  ctx.beginPath();
  ctx.arc(3, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(110,231,255,0.85)';
  ctx.beginPath();
  ctx.moveTo(-11, -3);
  ctx.lineTo(-22 - Math.random() * 4, 0);
  ctx.lineTo(-11, 3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMap(ctx, state, stars, now) {
  const grad = ctx.createRadialGradient(MAP_X + MAP_W / 2, MAP_Y + MAP_H / 2, 80, MAP_X + MAP_W / 2, MAP_Y + MAP_H / 2, 620);
  grad.addColorStop(0, '#101c3d');
  grad.addColorStop(1, '#050914');
  ctx.fillStyle = grad;
  rr(ctx, MAP_X, MAP_Y, MAP_W, MAP_H, 12); ctx.fill();
  ctx.save();
  rr(ctx, MAP_X, MAP_Y, MAP_W, MAP_H, 12); ctx.clip();
  for (const s of stars) {
    const a = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(now * 1.6 + s.tw));
    ctx.fillStyle = `rgba(220,235,255,${a})`;
    ctx.beginPath();
    ctx.arc(MAP_X + s.x, MAP_Y + s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Faint lanes between near neighbours, then the chosen route in bright cyan.
  ctx.strokeStyle = 'rgba(120,170,255,0.13)';
  ctx.lineWidth = 1;
  for (const a of state.systems) {
    for (const b of state.systems) {
      if (b.id <= a.id) continue;
      if (Math.hypot(a.x - b.x, a.y - b.y) < 240) {
        ctx.beginPath();
        ctx.moveTo(MAP_X + a.x, MAP_Y + a.y);
        ctx.lineTo(MAP_X + b.x, MAP_Y + b.y);
        ctx.stroke();
      }
    }
  }
  const from = currentSystem(state);
  const sel = selectedSystem(state);
  if (sel.id !== from.id && !state.travel) {
    const cost = jumpCost(from, sel);
    const ok = state.fuel >= cost;
    ctx.strokeStyle = ok ? ACCENT : BAD;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -now * 30;
    ctx.beginPath();
    ctx.moveTo(MAP_X + from.x, MAP_Y + from.y);
    ctx.lineTo(MAP_X + sel.x, MAP_Y + sel.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const mx = MAP_X + (from.x + sel.x) / 2;
    const my = MAP_Y + (from.y + sel.y) / 2;
    ctx.fillStyle = '#0b1226';
    rr(ctx, mx - 52, my - 15, 104, 28, 8); ctx.fill();
    ctx.fillStyle = ok ? ACCENT : BAD;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${cost} fuel`, mx, my + 6);
    ctx.textAlign = 'left';
  }
  for (const sys of state.systems) {
    const x = MAP_X + sys.x;
    const y = MAP_Y + sys.y;
    const glow = ctx.createRadialGradient(x, y, 1, x, y, sys.radius * 3.2);
    glow.addColorStop(0, sys.color);
    glow.addColorStop(0.35, `${sys.color}55`);
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, sys.radius * 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = sys.color;
    ctx.beginPath();
    ctx.arc(x, y, sys.radius, 0, Math.PI * 2);
    ctx.fill();
    // Orbiting planet dots make each system read as a place with worlds.
    sys.planets.forEach((p, i) => {
      const a = now * (0.25 + i * 0.08) + i * 2.1 + sys.id;
      const px = x + Math.cos(a) * (sys.radius + 9 + i * 6);
      const py = y + Math.sin(a) * (sys.radius + 9 + i * 6) * 0.55;
      ctx.fillStyle = `hsl(${p.hue} 70% 62%)`;
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
    });
    if (sys.id === state.selected) {
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, sys.radius + 16 + Math.sin(now * 3) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = sys.visited ? INK : DIM;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(sys.name, x, y + sys.radius + 30);
    ctx.font = '12px system-ui, sans-serif';
    const tags = [];
    if (sys.station) tags.push('⚓ station');
    if (sys.visited) tags.push('✓ visited');
    const left = sys.planets.reduce((n, p) => n + p.sites.filter((s) => !s.taken).length, 0);
    if (sys.visited && left > 0) tags.push(`${left} signals`);
    ctx.fillStyle = sys.station ? GOLD : DIM;
    ctx.fillText(tags.join(' · '), x, y + sys.radius + 47);
    ctx.textAlign = 'left';
  }
  // The ship: parked at its system, or drifting along the jump.
  if (state.travel) {
    const a = state.systems[state.travel.from];
    const b = state.systems[state.travel.to];
    const t = Math.min(1, state.travel.t / state.travel.dur);
    const ease = t * t * (3 - 2 * t);
    const x = MAP_X + a.x + (b.x - a.x) * ease;
    const y = MAP_Y + a.y + (b.y - a.y) * ease;
    drawShip(ctx, x, y, Math.atan2(b.y - a.y, b.x - a.x), 1.15);
  } else {
    drawShip(ctx, MAP_X + from.x + 22, MAP_Y + from.y - 20, -0.5 + Math.sin(now * 1.4) * 0.12, 1.15);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(110,231,255,0.35)';
  ctx.lineWidth = 1.5;
  rr(ctx, MAP_X, MAP_Y, MAP_W, MAP_H, 12); ctx.stroke();
  ctx.fillStyle = DIM;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('STAR MAP — click a star, then Jump (Enter)', MAP_X + 12, MAP_Y + 22);
}

function drawPlanetDisc(ctx, x, y, r, planet, now) {
  const glow = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 1.5);
  glow.addColorStop(0, `hsla(${planet.hue} 80% 60% / 0.35)`);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, r * 1.5, 0, Math.PI * 2); ctx.fill();
  const body = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.2, x, y, r);
  body.addColorStop(0, `hsl(${planet.hue} 75% 68%)`);
  body.addColorStop(0.6, `hsl(${planet.hue} 65% 45%)`);
  body.addColorStop(1, `hsl(${planet.hue} 60% 26%)`);
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = `hsla(${planet.hue + 30} 70% 30% / 0.55)`;
  for (let i = 0; i < 4; i += 1) {
    const bx = x + Math.sin(i * 2.4 + planet.hue) * r * 0.5;
    const by = y + Math.cos(i * 1.7 + planet.hue) * r * 0.45;
    ctx.beginPath(); ctx.ellipse(bx, by, r * 0.34, r * 0.16, i, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(x - r * 0.2, y - r * 0.5 + Math.sin(now * 0.4) * 2, r * 0.5, r * 0.12, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = `hsla(${planet.hue} 90% 75% / 0.8)`;
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
}

function drawPanel(ctx, state, now) {
  ctx.fillStyle = '#0d1730';
  rr(ctx, PANEL_X, MAP_Y, PANEL_W, MAP_H, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(110,231,255,0.3)';
  rr(ctx, PANEL_X, MAP_Y, PANEL_W, MAP_H, 12); ctx.stroke();
  const sel = selectedSystem(state);
  const here = currentSystem(state);
  ctx.fillStyle = ACCENT;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(sel.id === here.id ? '◉ YOU ARE HERE' : '◎ TARGET SYSTEM', PANEL_X + 14, MAP_Y + 26);
  ctx.fillStyle = INK;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(sel.name, PANEL_X + 14, MAP_Y + 56);
  ctx.fillStyle = DIM;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(`${sel.starKind} star · ${sel.planets.length} planet${sel.planets.length > 1 ? 's' : ''}${sel.station ? ' · ⚓ station' : ''}`, PANEL_X + 14, MAP_Y + 78);
  if (sel.id !== here.id) {
    const cost = jumpCost(here, sel);
    ctx.fillStyle = state.fuel >= cost ? GOOD : BAD;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(state.fuel >= cost ? `Jump costs ${cost} fuel — in range` : `Jump costs ${cost} fuel — NOT ENOUGH FUEL`, PANEL_X + 14, MAP_Y + 102);
  }
  ctx.fillStyle = DIM;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`PLANETS AT ${here.name.toUpperCase()} (click to choose)`, PANEL_X + 14, 196);
  getPlanetRows(state).forEach((row) => {
    const p = here.planets[row.index];
    const active = row.index === state.planetIndex;
    ctx.fillStyle = active ? 'rgba(110,231,255,0.16)' : 'rgba(255,255,255,0.05)';
    rr(ctx, row.x, row.y, row.w, row.h, 9); ctx.fill();
    if (active) { ctx.strokeStyle = ACCENT; rr(ctx, row.x, row.y, row.w, row.h, 9); ctx.stroke(); }
    drawPlanetDisc(ctx, row.x + 28, row.y + 24, 17, p, now);
    ctx.fillStyle = INK;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(p.name, row.x + 56, row.y + 20);
    ctx.fillStyle = DIM;
    ctx.font = '13px system-ui, sans-serif';
    const signals = p.sites.filter((s) => !s.taken).length;
    ctx.fillText(p.scanned ? `${p.kind} · ${p.temp}°C · ${signals} signals left` : `${p.kind} · unscanned`, row.x + 56, row.y + 39);
  });
  // Discovery log: the record of everything found so far, pinned to the panel foot.
  ctx.fillStyle = 'rgba(255,210,122,0.25)';
  ctx.fillRect(PANEL_X + 14, 540, PANEL_W - 28, 1);
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('✦ DISCOVERY LOG', PANEL_X + 14, 560);
  ctx.font = '12.5px system-ui, sans-serif';
  const lines = state.log.slice(-4);
  lines.forEach((entry, i) => {
    ctx.fillStyle = entry.kind === 'find' ? GOOD : entry.kind === 'warn' ? BAD : DIM;
    const text = entry.text.length > 50 ? `${entry.text.slice(0, 49)}…` : entry.text;
    ctx.fillText(`› ${text}`, PANEL_X + 14, 580 + i * 16);
  });
  for (const b of getButtons(state)) {
    ctx.fillStyle = b.enabled ? 'rgba(110,231,255,0.2)' : 'rgba(255,255,255,0.06)';
    rr(ctx, b.x, b.y, b.w, b.h, 9); ctx.fill();
    ctx.strokeStyle = b.enabled ? ACCENT : 'rgba(255,255,255,0.18)';
    rr(ctx, b.x, b.y, b.w, b.h, 9); ctx.stroke();
    ctx.fillStyle = b.enabled ? INK : DIM;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 22);
    ctx.textAlign = 'left';
  }
}

function drawSurface(ctx, state, now) {
  const surf = state.surface;
  const planet = surf.planet;
  ctx.save();
  rr(ctx, MAP_X, MAP_Y, MAP_W, MAP_H, 12); ctx.clip();
  const sky = ctx.createLinearGradient(0, MAP_Y, 0, MAP_Y + MAP_H);
  sky.addColorStop(0, `hsl(${planet.hue} 60% 8%)`);
  sky.addColorStop(0.5, `hsl(${planet.hue} 55% 20%)`);
  sky.addColorStop(1, `hsl(${planet.hue} 45% 16%)`);
  ctx.fillStyle = sky;
  ctx.fillRect(MAP_X, MAP_Y, MAP_W, MAP_H);
  drawPlanetDisc(ctx, MAP_X + 700, MAP_Y + 105, 62, planet, now);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 40; i += 1) {
    ctx.beginPath();
    ctx.arc(MAP_X + ((i * 211) % MAP_W), MAP_Y + ((i * 97) % 180), 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Rolling terrain in two bands.
  for (const band of [{ base: 330, amp: 26, light: 24 }, { base: 430, amp: 20, light: 17 }]) {
    ctx.fillStyle = `hsl(${planet.hue} 45% ${band.light}%)`;
    ctx.beginPath();
    ctx.moveTo(MAP_X, MAP_Y + MAP_H);
    for (let x = 0; x <= MAP_W; x += 20) {
      ctx.lineTo(MAP_X + x, MAP_Y + band.base + Math.sin(x / 90 + band.base) * band.amp + Math.sin(x / 37) * 6);
    }
    ctx.lineTo(MAP_X + MAP_W, MAP_Y + MAP_H);
    ctx.closePath();
    ctx.fill();
  }
  // Rocks and tufts for texture.
  ctx.fillStyle = `hsl(${planet.hue} 30% 34%)`;
  for (let i = 0; i < 14; i += 1) {
    const rx = MAP_X + ((i * 173 + planet.hue * 7) % 820) + 20;
    const ry = MAP_Y + 380 + ((i * 61) % 140);
    ctx.beginPath(); ctx.ellipse(rx, ry, 12 + (i % 3) * 5, 7, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Sample signals glow and pulse until collected.
  for (const site of surf.sites) {
    if (site.taken) continue;
    const x = MAP_X + site.x;
    const y = MAP_Y + site.y;
    const pulse = 12 + Math.sin(now * 4 + site.x) * 3;
    const g = ctx.createRadialGradient(x, y, 1, x, y, pulse * 2.4);
    g.addColorStop(0, 'rgba(255,210,122,0.95)');
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, pulse * 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.beginPath(); ctx.arc(x, y, pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SIGNAL', x, y - 22);
    ctx.textAlign = 'left';
  }
  // The rover: six wheels, mast camera, sample arm.
  const r = surf.rover;
  const rx = MAP_X + r.x;
  const ry = MAP_Y + r.y;
  ctx.save();
  ctx.translate(rx, ry);
  ctx.scale(1.45, 1.45);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 16, 30, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#cfd8e6';
  rr(ctx, -24, -12, 48, 18, 5); ctx.fill();
  ctx.fillStyle = ACCENT;
  rr(ctx, -24, -12, 48, 6, 3); ctx.fill();
  ctx.strokeStyle = '#8fa3c0';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-6, -12); ctx.lineTo(-6, -30); ctx.stroke();
  ctx.fillStyle = '#eaf2ff';
  rr(ctx, -14, -38, 16, 9, 3); ctx.fill();
  ctx.fillStyle = '#0b1226';
  ctx.beginPath(); ctx.arc(-6, -33, 3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#aebdd4';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(20, -4); ctx.lineTo(32, 8); ctx.stroke();
  for (const wx of [-18, 0, 18]) {
    ctx.fillStyle = '#2a3550';
    ctx.beginPath(); ctx.arc(wx, 10, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8fa3c0';
    ctx.beginPath(); ctx.arc(wx, 10, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = INK;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`ROVER ON ${planet.name.toUpperCase()} — ${planet.kind}, ${planet.temp}°C`, MAP_X + 14, MAP_Y + 30);
  ctx.fillStyle = DIM;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Drive with WASD / arrows / click — touch a SIGNAL to collect it', MAP_X + 14, MAP_Y + 52);
  ctx.restore();
  ctx.strokeStyle = 'rgba(110,231,255,0.35)';
  rr(ctx, MAP_X, MAP_Y, MAP_W, MAP_H, 12); ctx.stroke();
}

function drawStationArt(ctx, x, y, now) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(0, 0, 90, 26, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,210,122,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, 0, 90, 26, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#dfe9f7';
  rr(ctx, -10, -34, 20, 68, 6); ctx.fill();
  ctx.fillStyle = ACCENT;
  for (let i = -2; i <= 2; i += 1) { ctx.beginPath(); ctx.arc(i * 18, Math.sin(i) * 8, 3.4, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(0, -44, 5 + Math.sin(now * 3) * 1.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawModal(ctx, state, now) {
  ctx.fillStyle = 'rgba(3,6,16,0.72)';
  ctx.fillRect(MAP_X, MAP_Y, MAP_W, MAP_H);
  const cx = MAP_X + MAP_W / 2;
  const cy = MAP_Y + MAP_H / 2;
  ctx.fillStyle = '#0d1730';
  rr(ctx, cx - 260, cy - 150, 520, 300, 14); ctx.fill();
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 2;
  rr(ctx, cx - 260, cy - 150, 520, 300, 14); ctx.stroke();
  ctx.textAlign = 'center';
  if (state.screen === SCREEN_STATION) {
    drawStationArt(ctx, cx, cy - 78, now);
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`${currentSystem(state).name} Station`, cx, cy + 6);
    ctx.fillStyle = INK;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(`Fuel ${Math.floor(state.fuel)}/${FUEL_MAX} · Hull ${Math.floor(state.hull)}/${HULL_MAX} · ${state.credits} credits`, cx, cy + 34);
    ctx.fillStyle = DIM;
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('Use the buttons on the right to refuel and repair.', cx, cy + 60);
  } else if (state.screen === SCREEN_EVENT && state.event) {
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText(state.event.title, cx, cy - 70);
    ctx.fillStyle = INK;
    ctx.font = '16px system-ui, sans-serif';
    const words = state.event.text.split(' ');
    let line = '';
    let ly = cy - 30;
    for (const w of words) {
      if ((line + w).length > 52) { ctx.fillText(line, cx, ly); ly += 24; line = ''; }
      line += `${w} `;
    }
    ctx.fillText(line, cx, ly);
    ctx.fillStyle = DIM;
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('Choose on the right, or press 1 / 2.', cx, cy + 96);
  } else if (state.screen === SCREEN_WIN) {
    ctx.fillStyle = GOOD;
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText('★ SURVEY COMPLETE ★', cx, cy - 96);
    ctx.fillStyle = INK;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('All eight catalogue finds recorded. The Driftlight charts a new sky.', cx, cy - 64);
    ctx.font = '14px system-ui, sans-serif';
    state.catalogue.forEach((f, i) => {
      ctx.fillStyle = GOLD;
      ctx.fillText(`★ ${f.name} — ${f.type}`, cx, cy - 30 + i * 20);
    });
    ctx.fillStyle = DIM;
    ctx.fillText(`${state.jumps} jumps · ${state.landings} landings · ${state.credits} credits banked`, cx, cy + 132);
  } else if (state.screen === SCREEN_LOSE) {
    ctx.fillStyle = BAD;
    ctx.font = 'bold 32px system-ui, sans-serif';
    ctx.fillText('THE SURVEY ENDS', cx, cy - 80);
    ctx.fillStyle = INK;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(state.loseReason || 'The Driftlight falls silent.', cx, cy - 40);
    ctx.fillStyle = DIM;
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(`Catalogued ${state.catalogue.length} of ${WIN_FINDS} finds · ${state.jumps} jumps · ${state.landings} landings`, cx, cy);
    ctx.fillText('Press R for a new survey — route fuel is the whole game.', cx, cy + 30);
  }
  ctx.textAlign = 'left';
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(3,6,16,0.88)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = ACCENT;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('DRIFTLIGHT — how to survey', 340, 110);
  ctx.fillStyle = INK;
  ctx.font = '17px system-ui, sans-serif';
  const lines = [
    'Goal: catalogue 8 finds (species & artifacts) hidden on planet surfaces.',
    '',
    'STAR MAP   Click a star (or ←→↑↓ / WASD) to target it, Enter or Jump to travel.',
    '           Jumps burn fuel by distance — a route is a decision. Watch the gauge.',
    'SCAN       At a system, Scan a planet (3 fuel) to reveal its surface signals.',
    'LAND       Land and drive the rover (WASD / arrows / click) onto glowing SIGNALs.',
    '           Catalogue finds pay well; common samples pay a little. Both are logged.',
    'STATIONS   ⚓ systems refuel and repair for credits. Traders and derelicts help too.',
    'DANGER     Ion storms dent the hull. Stranded or broken ends the survey.',
    '',
    'Keys: Enter jump · S scan · L land · D dock · 1-4 buttons · P pause · H help · R restart',
  ];
  lines.forEach((l, i) => ctx.fillText(l, 340, 160 + i * 28));
  ctx.fillStyle = DIM;
  ctx.fillText('Press H or Esc to return.', 340, 620);
}

/** Draw one full frame: HUD, scene, panel, message bar, banners and overlays. */
export function draw(ctx, state, stars, now) {
  ctx.fillStyle = '#050914';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawHud(ctx, state);
  if (state.screen === SCREEN_SURFACE) drawSurface(ctx, state, now);
  else drawMap(ctx, state, stars, now);
  if (state.screen === SCREEN_STATION || state.screen === SCREEN_EVENT || state.screen === SCREEN_WIN || state.screen === SCREEN_LOSE) {
    drawModal(ctx, state, now);
  }
  drawPanel(ctx, state, now);
  // Message bar.
  ctx.fillStyle = '#0b1226';
  rr(ctx, MAP_X, 648, VIEW_W - 32, 56, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(110,231,255,0.3)';
  rr(ctx, MAP_X, 648, VIEW_W - 32, 56, 10); ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(state.message, MAP_X + 16, 682);
  ctx.fillStyle = DIM;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('H help · P pause · R restart', VIEW_W - 210, 682);
  if (state.banner && now < state.bannerUntil) {
    ctx.fillStyle = 'rgba(11,18,38,0.92)';
    rr(ctx, MAP_X + 180, MAP_Y + MAP_H - 58, 500, 44, 10); ctx.fill();
    ctx.strokeStyle = GOLD;
    rr(ctx, MAP_X + 180, MAP_Y + MAP_H - 58, 500, 44, 10); ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.banner, MAP_X + 430, MAP_Y + MAP_H - 29);
    ctx.textAlign = 'left';
  }
  if (state.paused) {
    ctx.fillStyle = 'rgba(3,6,16,0.7)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = INK;
    ctx.font = 'bold 36px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to resume', VIEW_W / 2, VIEW_H / 2);
    ctx.textAlign = 'left';
  }
  if (state.help) drawHelp(ctx);
}

export { SCREEN_MAP };
