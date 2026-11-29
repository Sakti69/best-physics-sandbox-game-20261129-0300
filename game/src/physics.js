// Tumbleyard — the physics core: Verlet particles, distance constraints, springs and
// collisions. No drawing and no browser in here; world.js owns the parts, this owns motion.
// A particle is { x, y, px, py, r, invMass, fixed, lift, part }. A link is
// { a, b, rest, stiff, spring } — stiff links are rigid rods, spring links pull softly.
// A segment is a static { x1, y1, x2, y2 } wall, floor or platform edge.
import { BOUNCE, DAMPING, FIELD, GRAVITY, GROUND_FRICTION, ITERATIONS } from './config.js';

export function makeParticle(x, y, r, mass, extra) {
  const p = {
    x, y, px: x, py: y, r,
    invMass: mass > 0 ? 1 / mass : 0,
    fixed: mass === 0,
    lift: 0,
    part: null,
    ...(extra || {}),
  };
  return p;
}

export function makeLink(a, b, stiff, spring) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return { a, b, rest: Math.hypot(dx, dy), stiff: stiff === undefined ? 1 : stiff, spring: !!spring };
}

/** One Verlet integration step for every particle, then constraint relaxation. */
export function stepPhysics(particles, links, segments, dt, gravityScale, events) {
  const g = GRAVITY * (gravityScale === undefined ? 1 : gravityScale);
  for (let i = 0; i < particles.length; i += 1) {
    const p = particles[i];
    if (p.fixed) continue;
    const vx = (p.x - p.px) * DAMPING;
    const vy = (p.y - p.py) * DAMPING;
    p.px = p.x;
    p.py = p.y;
    p.x += vx;
    p.y += vy + (g + (p.lift || 0)) * dt * dt;
  }

  for (let it = 0; it < ITERATIONS; it += 1) {
    for (let i = 0; i < links.length; i += 1) satisfyLink(links[i]);
    collide(particles, segments, events);
  }
  // Ground friction, once per step (not once per relaxation iteration, which would
  // glue wheels to the floor): a particle resting on the ground loses some slide.
  for (let i = 0; i < particles.length; i += 1) {
    const p = particles[i];
    if (p.fixed) continue;
    const overGap = p.gap && p.x > p.gap.x0 && p.x < p.gap.x1;
    const floorY = overGap ? FIELD.groundY + 56 : FIELD.groundY;
    if (p.y + p.r >= floorY - 0.5) {
      p.px += (p.x - p.px) * (1 - GROUND_FRICTION);
    }
  }
  dampContacts(particles);
}

/**
 * Contact damping, once per step after the solver: for every pair of particles in
 * contact (within a 1 px skin of touching), remove the part of their relative
 * velocity that is pushing them together (normal) and half of the part that is
 * sliding them past each other (tangential friction). A stack's solver never quite
 * removes all of gravity's pull, and the leftover downward velocity accumulates step
 * by step until the stack walks apart; without the tangential half the boxes also
 * drift sideways off their corners and slip through. This pass takes both out
 * before they can grow.
 */
function dampContacts(particles) {
  const n = particles.length;
  for (let i = 0; i < n; i += 1) {
    const a = particles[i];
    for (let j = i + 1; j < n; j += 1) {
      const b = particles[j];
      if (a.fixed && b.fixed) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      // 1 px skin: resting boxes sit exactly at min apart and still count as contact.
      if (d2 >= (min + 1) * (min + 1) || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      const rvx = (a.x - a.px) - (b.x - b.px);
      const rvy = (a.y - a.py) - (b.y - b.py);
      const w = a.invMass + b.invMass;
      if (w === 0) continue;
      // Normal: remove the approaching velocity, but only while actually overlapping.
      if (d < min) {
        const vn = rvx * nx + rvy * ny;
        if (vn > 0) {
          if (!a.fixed) {
            a.px += nx * vn * (a.invMass / w);
            a.py += ny * vn * (a.invMass / w);
          }
          if (!b.fixed) {
            b.px -= nx * vn * (b.invMass / w);
            b.py -= ny * vn * (b.invMass / w);
          }
        }
      }
      // Tangential friction: halve the sliding velocity between the pair.
      const tx = -ny;
      const ty = nx;
      const vt = rvx * tx + rvy * ty;
      const f = 0.5;
      if (!a.fixed) {
        a.px += tx * vt * f * (a.invMass / w);
        a.py += ty * vt * f * (a.invMass / w);
      }
      if (!b.fixed) {
        b.px -= tx * vt * f * (b.invMass / w);
        b.py -= ty * vt * f * (b.invMass / w);
      }
    }
  }
}

function satisfyLink(link) {
  const { a, b } = link;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  if (dist === 0) return;
  // A spring link only pulls when stretched past its rest length (it never pushes).
  const diff = link.spring ? Math.max(0, (dist - link.rest) / dist) : (dist - link.rest) / dist;
  const w = a.invMass + b.invMass;
  if (w === 0) return;
  const corr = diff * link.stiff;
  if (!a.fixed) {
    a.x += dx * corr * (a.invMass / w);
    a.y += dy * corr * (a.invMass / w);
  }
  if (!b.fixed) {
    b.x -= dx * corr * (b.invMass / w);
    b.y -= dy * corr * (b.invMass / w);
  }
}

function collide(particles, segments, events) {
  const n = particles.length;
  for (let i = 0; i < n; i += 1) {
    const p = particles[i];
    if (p.fixed) continue;
    // Ground and the gap: the ground is solid except where a challenge cut a gap.
    collideGround(p, events);
    for (let s = 0; s < segments.length; s += 1) collideSegment(p, segments[s], events);
    // Walls and ceiling of the play area.
    if (p.x < p.r) { p.x = p.r; }
    if (p.x > FIELD.width - p.r) { p.x = FIELD.width - p.r; }
    if (p.y < FIELD.topBar + p.r) { p.y = FIELD.topBar + p.r; }
  }
  // Particle-particle: circles push apart, heavier one moves less.
  for (let i = 0; i < n; i += 1) {
    const a = particles[i];
    for (let j = i + 1; j < n; j += 1) {
      const b = particles[j];
      if (a.fixed && b.fixed) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const push = (min - d) / d;
      const w = a.invMass + b.invMass;
      if (w === 0) continue;
      const ax = dx * push * (a.invMass / w);
      const ay = dy * push * (a.invMass / w);
      const bx = dx * push * (b.invMass / w);
      const by = dy * push * (b.invMass / w);
      // Move the position only: in Verlet the correction becomes velocity, which is
      // how a resting contact holds the box up against gravity.
      if (!a.fixed) { a.x -= ax; a.y -= ay; }
      if (!b.fixed) { b.x += bx; b.y += by; }
      if (events) {
        const speed = Math.abs((a.x - a.px) - (b.x - b.px)) + Math.abs((a.y - a.py) - (b.y - b.py));
        if (speed > 3.5) events.push({ type: 'hit', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: Math.min(1, speed / 14) });
      }
    }
  }
}

function collideGround(p, events) {
  // The gap is described on the ground function by world.js through p.gap; here the flat
  // ground is y = FIELD.groundY, and a particle over the gap falls through.
  const overGap = p.gap && p.x > p.gap.x0 && p.x < p.gap.x1;
  if (overGap) {
    // Inside the gap the particle can fall to the pit floor (ground + 56).
    const pitY = FIELD.groundY + 56;
    if (p.y + p.r > pitY) {
      p.y = pitY - p.r;
      bounceY(p, events);
    }
    return;
  }
  if (p.y + p.r > FIELD.groundY) {
    p.y = FIELD.groundY - p.r;
    bounceY(p, events);
  }
}

function bounceY(p, events) {
  const vy = p.y - p.py;
  if (vy > 2.5) {
    p.py = p.y + vy * BOUNCE;
    if (events) events.push({ type: 'thud', x: p.x, y: p.y + p.r, strength: Math.min(1, vy / 22) });
  } else {
    p.py = p.y;
  }
}

function collideSegment(p, seg, events) {
  const dx = seg.x2 - seg.x1;
  const dy = seg.y2 - seg.y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return;
  let t = ((p.x - seg.x1) * dx + (p.y - seg.y1) * dy) / len2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const cx = seg.x1 + dx * t;
  const cy = seg.y1 + dy * t;
  const ox = p.x - cx;
  const oy = p.y - cy;
  const d2 = ox * ox + oy * oy;
  if (d2 >= p.r * p.r || d2 === 0) return;
  const d = Math.sqrt(d2);
  const push = (p.r - d) / d;
  p.x += ox * push;
  p.y += oy * push;
  const vy = p.y - p.py;
  if (vy > 2.5 && events) events.push({ type: 'thud', x: p.x, y: p.y + p.r, strength: Math.min(1, vy / 22) });
  else p.py = p.y;
}

/** Apply an explosion impulse: every free particle inside radius is shoved away. */
export function explode(particles, x, y, radius, power) {
  for (let i = 0; i < particles.length; i += 1) {
    const p = particles[i];
    if (p.fixed) continue;
    const dx = p.x - x;
    const dy = p.y - y;
    const d = Math.hypot(dx, dy);
    if (d >= radius || d === 0) continue;
    const fall = 1 - d / radius;
    const kick = power * fall;
    const nx = dx / d;
    const ny = dy / d;
    // Velocity is px/step: a kick of ~9 px/step is already a hard blast.
    p.px -= nx * kick * 0.015;
    p.py -= ny * kick * 0.015 - kick * 0.005;
  }
}
