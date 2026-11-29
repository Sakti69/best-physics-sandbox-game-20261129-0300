// Tumbleyard — the game's rules and state, with no drawing and no browser in it: the parts,
// the static ground/platforms, spawning, grabbing, welding, bombs, challenge rules, score and
// timers. step() advances one fixed step and returns sound events, so the caller can react
// without the world knowing about screens or sound. Nothing here allocates after createWorld
// returns, except when parts are spawned or removed.
import { BRIDGE_GAP, CHALLENGES, DEMO_BALLS, DEMO_BOMBS, FIELD, PART_DEFS, TOWER_LINE_Y } from './config.js';
import { explode, stepPhysics } from './physics.js';
import { makeBall, makeBalloon, makeBomb, makeBox, makePin, makePlank, makeRope, makeSpring, makeWheel, partBottom, partCentre, partTop } from './parts.js';

export const EVENT_WIN = 1;
export const EVENT_LOSE = 2;

const FACTORIES = {
  ball: makeBall, box: makeBox, plank: makePlank, wheel: makeWheel,
  spring: makeSpring, rope: makeRope, balloon: makeBalloon, bomb: makeBomb, pin: makePin,
};

export function createWorld(random) {
  const parts = [];
  const segments = [];
  const state = {
    challenge: 'sandbox',
    partsPlaced: 0,
    elapsed: 0,
    running: true,
    gravityScale: 1,
    won: false,
    winTime: 0,
    stars: 0,
    towerHold: 0,
    bestHeight: 0,
    demoBalls: DEMO_BALLS,
    demoBombs: DEMO_BOMBS,
    targetsLeft: 0,
    cartX: 0,
    cartCrossed: false,
    result: null,
    muted: false,
  };
  let grab = null; // { particle, x, y } — the mouse spring.
  let weldFirst = null;
  let blast = null; // { x, y, t } — explosion ring animation.
  let gap = null; // { x0, x1 } when the bridge challenge cut the ground.

  function allParticles() {
    const out = [];
    for (const part of parts) for (const p of part.particles) out.push(p);
    return out;
  }

  function allLinks() {
    const out = [];
    for (const part of parts) for (const l of part.links) out.push(l);
    if (grab) out.push(grab.link);
    return out;
  }

  function spawn(type, x, y) {
    const make = FACTORIES[type];
    if (!make) return null;
    const part = make(x, y);
    part.born = state.elapsed;
    parts.push(part);
    state.partsPlaced += 1;
    return part;
  }

  function removePart(part) {
    const i = parts.indexOf(part);
    if (i === -1) return;
    parts.splice(i, 1);
    if (grab && grab.particle.part === part) releaseGrab();
    if (weldFirst === part) weldFirst = null;
  }

  function nearestParticle(x, y, maxDist) {
    let best = null;
    let bestD = maxDist === undefined ? Infinity : maxDist;
    for (const part of parts) {
      for (const p of part.particles) {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestD) { bestD = d; best = p; }
      }
    }
    return best;
  }

  function partAt(x, y, maxDist) {
    const p = nearestParticle(x, y, maxDist);
    return p ? p.part : null;
  }

  function grabAt(x, y) {
    const p = nearestParticle(x, y, 60);
    if (!p || p.fixed) return false;
    grab = { particle: p, x, y, link: null };
    grab.link = { a: { x, y, invMass: 0, fixed: true }, b: p, rest: 0, stiff: 0.4, spring: false };
    return true;
  }

  function moveGrab(x, y) {
    if (!grab) return;
    grab.x = x;
    grab.y = y;
    grab.link.a.x = x;
    grab.link.a.y = y;
  }

  function releaseGrab() {
    grab = null;
  }

  function weldAt(x, y) {
    const part = partAt(x, y, 70);
    if (!part) return 'none';
    if (!weldFirst) { weldFirst = part; return 'first'; }
    if (weldFirst === part) { weldFirst = null; return 'cancel'; }
    // Join the two nearest particles of the two parts with a stiff link.
    let best = null;
    let bestD = Infinity;
    for (const a of weldFirst.particles) {
      for (const b of part.particles) {
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < bestD) { bestD = d; best = [a, b]; }
      }
    }
    if (best) {
      // Link built inline to keep this module free of a physics import cycle.
      const dx = best[1].x - best[0].x;
      const dy = best[1].y - best[0].y;
      weldFirst.links.push({ a: best[0], b: best[1], rest: Math.hypot(dx, dy), stiff: 1, spring: false });
    }
    weldFirst = null;
    return 'welded';
  }

  function detonate(part) {
    if (!part || part.type !== 'bomb') return false;
    const c = partCentre(part);
    const def = PART_DEFS.bomb;
    explode(allParticles(), c.x, c.y, def.blastRadius, def.blast);
    blast = { x: c.x, y: c.y, t: 0 };
    removePart(part);
    return true;
  }

  function setChallenge(id) {
    const found = CHALLENGES.find((c) => c.id === id);
    if (!found) return;
    reset(id);
  }

  function reset(challengeId) {
    parts.length = 0;
    segments.length = 0;
    gap = null;
    grab = null;
    weldFirst = null;
    blast = null;
    state.challenge = challengeId || state.challenge;
    state.partsPlaced = 0;
    state.elapsed = 0;
    state.won = false;
    state.winTime = 0;
    state.stars = 0;
    state.towerHold = 0;
    state.bestHeight = 0;
    state.demoBalls = DEMO_BALLS;
    state.demoBombs = DEMO_BOMBS;
    state.targetsLeft = 0;
    state.cartX = 0;
    state.cartCrossed = false;
    state.result = null;
    // Static scenery per challenge.
    if (state.challenge === 'bridge') {
      gap = { x0: BRIDGE_GAP.x0, x1: BRIDGE_GAP.x1 };
      // The cart: a box on two wheels, parked on the left bank.
      const cart = makeBox(420, FIELD.groundY - 60, 70);
      cart.color = '#4cc9f0';
      cart.isCart = true;
      parts.push(cart);
      const w1 = makeWheel(395, FIELD.groundY - 24);
      const w2 = makeWheel(445, FIELD.groundY - 24);
      parts.push(w1, w2);
      state.cart = cart;
      state.cartWheels = [w1, w2];
      // A flag on the right bank.
      state.flagX = 1080;
    } else if (state.challenge === 'demolition') {
      buildCastle(random);
      state.targetsLeft = 3;
    }
    // Every particle learns whether it is over the gap (physics needs it for the pit floor).
    refreshGapFlags();
  }

  function refreshGapFlags() {
    for (const part of parts) {
      for (const p of part.particles) p.gap = gap;
    }
  }

  function buildCastle(rng) {
    // A castle of boxes, two storeys (two rows stand on their own; three walk
    // apart), with a golden target star on each tower.
    // Rows 50 apart and columns 50 apart (see shots.js stackTower): the corner
    // particles of neighbouring boxes sit exactly one diameter apart, so the castle
    // starts with zero overlap and no launch.
    const baseY = FIELD.groundY;
    const cx = 640;
    const targets = [];
    for (let row = 0; row < 2; row += 1) {
      const y = baseY - 25 - row * 50;
      for (let col = -2; col <= 2; col += 1) {
        const b = makeBox(cx + col * 50, y, 46);
        b.color = row === 0 ? '#b08968' : '#c98f5f';
        parts.push(b);
      }
    }
    // Two side towers.
    for (const tx of [cx - 190, cx + 190]) {
      for (let row = 0; row < 2; row += 1) {
        const b = makeBox(tx, baseY - 25 - row * 50, 46);
        b.color = '#8d6e63';
        parts.push(b);
      }
      const star = makeBall(tx, baseY - 25 - 2 * 50 - 22);
      star.color = '#ffd93d';
      star.isTarget = true;
      parts.push(star);
      targets.push(star);
    }
    const mid = makeBall(cx, baseY - 25 - 2 * 50 - 22);
    mid.color = '#ffd93d';
    mid.isTarget = true;
    parts.push(mid);
    targets.push(mid);
    state.targets = targets;
  }

  function heightNow() {
    // Highest standing part, in pixels above the ground.
    let top = FIELD.groundY;
    for (const part of parts) {
      if (part.type === 'pin' || part.type === 'balloon') continue;
      top = Math.min(top, partTop(part));
    }
    return Math.max(0, FIELD.groundY - top);
  }

  function checkWin(dt) {
    if (state.won) return 0;
    if (state.challenge === 'tower') {
      const h = heightNow();
      state.bestHeight = Math.max(state.bestHeight, h);
      const need = FIELD.groundY - TOWER_LINE_Y;
      if (h >= need) {
        state.towerHold += dt;
        if (state.towerHold >= 2) return finishWin();
      } else {
        state.towerHold = 0;
      }
    } else if (state.challenge === 'bridge') {
      if (state.cart) {
        const c = partCentre(state.cart);
        state.cartX = c.x;
        if (c.x > state.flagX - 40 && partBottom(state.cart) > FIELD.groundY - 60) {
          state.cartCrossed = true;
          return finishWin();
        }
      }
    } else if (state.challenge === 'demolition') {
      // A target still counts while it sits up on the castle (its bottom well above
      // the ground); once it is knocked to the ground its bottom is near groundY.
      // The threshold is groundY - 30: a star resting in its nest on the castle
      // sits at bottom ~544, and a star on the ground at ~600, so 570 separates
      // them. (groundY - 60 counted a nested star as down and won the level at
      // once, freezing the physics before the bomb even fell.)
      let left = 0;
      for (const t of state.targets || []) {
        if (!t.dead && partBottom(t) < FIELD.groundY - 30) left += 1;
      }
      state.targetsLeft = left;
      if (state.targets && left === 0) return finishWin();
    }
    return 0;
  }

  function finishWin() {
    state.won = true;
    state.winTime = state.elapsed;
    const t = state.elapsed;
    if (state.challenge === 'tower') state.stars = t < 45 ? 3 : t < 90 ? 2 : 1;
    else if (state.challenge === 'bridge') state.stars = state.partsPlaced <= 6 ? 3 : state.partsPlaced <= 10 ? 2 : 1;
    else if (state.challenge === 'demolition') state.stars = (state.demoBalls + state.demoBombs) >= 3 ? 3 : (state.demoBalls + state.demoBombs) >= 1 ? 2 : 1;
    else state.stars = 3;
    state.result = {
      challenge: state.challenge,
      time: t,
      parts: state.partsPlaced,
      height: state.bestHeight,
      stars: state.stars,
    };
    return EVENT_WIN;
  }

  /** One fixed step. Returns sound events plus EVENT_WIN when a challenge is won. */
  function step(dt) {
    const events = [];
    if (state.running && !state.won) {
      state.elapsed += dt;
      // The bridge cart rolls right on its own once it has a road.
      if (state.challenge === 'bridge' && state.cart) {
        for (const w of state.cartWheels || []) {
          for (const p of w.particles) {
            if (!p.fixed) p.px -= 0.5;
          }
        }
      }
      stepPhysics(allParticles(), allLinks(), segments, dt, state.gravityScale, events);
      // Targets that fell off the castle are gone for good.
      for (const part of parts) {
        if (part.isTarget && partBottom(part) > FIELD.groundY + 40) part.dead = true;
      }
      // Remove parts that fell into the bridge pit or off the world.
      for (let i = parts.length - 1; i >= 0; i -= 1) {
        const part = parts[i];
        if (partBottom(part) > FIELD.groundY + 200) removePart(part);
      }
      refreshGapFlags();
    }
    if (blast) {
      blast.t += dt;
      if (blast.t > 0.6) blast = null;
    }
    const win = checkWin(dt);
    return { events, flags: win };
  }

  reset('sandbox');
  return {
    state, parts, segments,
    get grab() { return grab; },
    get weldFirst() { return weldFirst; },
    get blast() { return blast; },
    get gap() { return gap; },
    spawn, removePart, nearestParticle, partAt, grabAt, moveGrab, releaseGrab,
    weldAt, detonate, setChallenge, reset, heightNow, checkWin, step,
  };
}
