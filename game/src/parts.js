// Tumbleyard — part factories. A part is { id, type, particles, links, color, angle }
// plus type-specific data (radius, size, anchor). Every factory returns a part whose
// particles are already placed in world space; world.js registers them with physics.
import { PART_DEFS } from './config.js';
import { makeLink, makeParticle } from './physics.js';

let nextId = 1;

function basePart(type, particles, links, color) {
  const part = { id: nextId, type, particles, links, color, angle: 0, spin: 0, dead: false, born: 0 };
  nextId += 1;
  for (const p of particles) p.part = part;
  return part;
}

export function makeBall(x, y) {
  const def = PART_DEFS.ball;
  return basePart('ball', [makeParticle(x, y, def.radius, def.mass)], [], '#ff6b6b');
}

export function makeBox(x, y, size) {
  const def = PART_DEFS.box;
  const s = (size || def.size) / 2;
  // Corner particles are small (r=2): boxes in a stack touch corner-to-corner, and a
  // fat corner radius would shove neighbours apart and blow the stack up.
  const pts = [
    makeParticle(x - s, y - s, 2, def.mass / 4),
    makeParticle(x + s, y - s, 2, def.mass / 4),
    makeParticle(x + s, y + s, 2, def.mass / 4),
    makeParticle(x - s, y + s, 2, def.mass / 4),
  ];
  const links = [
    makeLink(pts[0], pts[1], 1), makeLink(pts[1], pts[2], 1),
    makeLink(pts[2], pts[3], 1), makeLink(pts[3], pts[0], 1),
    makeLink(pts[0], pts[2], 1), makeLink(pts[1], pts[3], 1),
  ];
  const part = basePart('box', pts, links, '#ffa94d');
  part.size = size || def.size;
  return part;
}

export function makePlank(x, y, angle) {
  const def = PART_DEFS.plank;
  const a = angle || 0;
  const hx = (Math.cos(a) * def.len) / 2;
  const hy = (Math.sin(a) * def.len) / 2;
  const pts = [
    makeParticle(x - hx, y - hy, 8, def.mass / 2),
    makeParticle(x + hx, y + hy, 8, def.mass / 2),
  ];
  const part = basePart('plank', pts, [makeLink(pts[0], pts[1], 1)], '#e9c46a');
  part.len = def.len;
  part.thick = def.thick;
  return part;
}

export function makeWheel(x, y) {
  const def = PART_DEFS.wheel;
  const rim = [];
  const links = [];
  const center = makeParticle(x, y, 10, def.mass * 0.5);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    rim.push(makeParticle(x + Math.cos(a) * def.radius, y + Math.sin(a) * def.radius, 7, def.mass * 0.5 / 6));
  }
  for (let i = 0; i < 6; i += 1) {
    links.push(makeLink(center, rim[i], 1));
    links.push(makeLink(rim[i], rim[(i + 1) % 6], 1));
  }
  const part = basePart('wheel', [center, ...rim], links, '#4cc9f0');
  part.radius = def.radius;
  return part;
}

export function makeSpring(x, y) {
  const def = PART_DEFS.spring;
  const pts = [
    makeParticle(x, y - def.len / 2, 8, def.mass / 2),
    makeParticle(x, y + def.len / 2, 8, def.mass / 2),
  ];
  const part = basePart('spring', pts, [makeLink(pts[0], pts[1], 0.35, true)], '#b5179e');
  part.len = def.len;
  return part;
}

export function makeRope(x, y) {
  const def = PART_DEFS.rope;
  const pts = [];
  const links = [];
  // The first particle is pinned in the air: a rope hangs from where you click.
  const top = makeParticle(x, y, 6, 0);
  pts.push(top);
  for (let i = 1; i <= def.links; i += 1) {
    const p = makeParticle(x, y + i * def.seg, 6, def.mass);
    pts.push(p);
    links.push(makeLink(pts[i - 1], p, 1));
  }
  const part = basePart('rope', pts, links, '#adb5bd');
  part.anchor = top;
  return part;
}

export function makeBalloon(x, y) {
  const def = PART_DEFS.balloon;
  const p = makeParticle(x, y, def.radius, def.mass);
  p.lift = def.lift;
  const part = basePart('balloon', [p], [], '#ff70a6');
  part.radius = def.radius;
  return part;
}

export function makeBomb(x, y) {
  const def = PART_DEFS.bomb;
  const p = makeParticle(x, y, def.radius, def.mass);
  const part = basePart('bomb', [p], [], '#343a40');
  part.radius = def.radius;
  part.fuse = 0;
  return part;
}

export function makePin(x, y) {
  const p = makeParticle(x, y, PART_DEFS.pin.radius, 0);
  const part = basePart('pin', [p], [], '#6c757d');
  part.radius = PART_DEFS.pin.radius;
  return part;
}

/** Centre of mass of a part, for height checks and rendering. */
export function partCentre(part) {
  let x = 0;
  let y = 0;
  for (const p of part.particles) { x += p.x; y += p.y; }
  return { x: x / part.particles.length, y: y / part.particles.length };
}

/** Lowest point of a part (its highest point on screen is its smallest y). */
export function partTop(part) {
  let top = Infinity;
  for (const p of part.particles) top = Math.min(top, p.y - p.r);
  return top;
}

export function partBottom(part) {
  let bot = -Infinity;
  for (const p of part.particles) bot = Math.max(bot, p.y + p.r);
  return bot;
}
