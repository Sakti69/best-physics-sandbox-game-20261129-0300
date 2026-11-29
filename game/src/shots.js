// Tumbleyard — the screenshot scenes behind ?shot=start|build|collapse|result. Each one
// plays the real rules forward from a fresh world for a fixed number of steps, so the frame
// is what a short game really looks like and the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_RESULT, SCREEN_TITLE } from './render.js';
import { makeBox, partCentre } from './parts.js';

/** Weld every pair of neighbouring boxes together (the same links the Weld tool
 * makes): two stiff links between their touching corners. A welded tower is one
 * rigid structure, so a staged tower stands exactly as built instead of walking
 * itself apart while the scene settles. */
function weldNeighbours(world) {
  const boxes = world.parts.filter((p) => p.type === 'box');
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i];
      const b = boxes[j];
      const ca = partCentre(a);
      const cb = partCentre(b);
      const dx = Math.abs(ca.x - cb.x);
      const dy = Math.abs(ca.y - cb.y);
      // Neighbours share an edge when centres are one grid step apart.
      if (!((dx < 1 && dy > 40 && dy < 60) || (dy < 1 && dx > 40 && dx < 60))) continue;
      const pairs = [];
      for (const pa of a.particles) {
        for (const pb of b.particles) {
          pairs.push([Math.hypot(pa.x - pb.x, pa.y - pb.y), pa, pb]);
        }
      }
      pairs.sort((x, y) => x[0] - y[0]);
      for (let k = 0; k < 2; k += 1) {
        const [, pa, pb] = pairs[k];
        a.links.push({ a: pa, b: pb, rest: Math.hypot(pa.x - pb.x, pa.y - pb.y), stiff: 1, spring: false });
      }
    }
  }
}

/** A tower of boxes at (cx, baseY) with `rows` storeys, three boxes wide.
 * Every row uses the same three columns, so the corner particles of stacked boxes
 * line up exactly: a box only collides corner-to-corner, so a box whose corners fall
 * between the corners below it finds no support and sinks straight through. */
function stackTower(world, cx, rows, baseY) {
  const base = baseY === undefined ? FIELD.groundY : baseY;
  for (let row = 0; row < rows; row += 1) {
    // Rows 50 apart and columns 50 apart: the corner particles of neighbouring boxes
    // sit exactly one diameter apart (2 + 2), so the stack starts with zero overlap.
    // Any overlap is resolved as velocity in Verlet, so a spawned overlap launches
    // the upper box upward and the stack walks itself apart. The bottom row sits
    // 25 px above the base, so its corners rest exactly on the ground (600 - 2).
    const y = base - 25 - row * 50;
    for (let col = -1; col <= 1; col += 1) {
      world.parts.push(makeBox(cx + col * 50, y, 46));
    }
  }
}

/** A lively playground: tower, rolling wheel, bouncing balls, a balloon and a plank ramp. */
function playground(world, random) {
  world.reset('sandbox');
  stackTower(world, 300, 2);
  stackTower(world, 950, 2);
  weldNeighbours(world);
  world.spawn('wheel', 700, FIELD.groundY - 60);
  world.spawn('ball', 500, 200);
  world.spawn('ball', 560, 120);
  world.spawn('balloon', 1050, 300);
  world.spawn('plank', 620, 480);
  world.spawn('rope', 1150, 120);
  const steps = Math.floor(4 / STEP);
  for (let i = 0; i < steps; i += 1) world.step(STEP);
  return world;
}

function buildScene(world, random) {
  world.reset('tower');
  // A tower half-built on the ground: three stepped storeys standing, the next plank
  // as a ghost resting on top (drawn by the renderer from ui.ghost).
  stackTower(world, 640, 3);
  weldNeighbours(world);
  world.spawn('box', 400, FIELD.groundY - 25);
  world.spawn('box', 452, FIELD.groundY - 25);
  world.spawn('ball', 880, 200);
  const steps = Math.floor(2.5 / STEP);
  for (let i = 0; i < steps; i += 1) world.step(STEP);
  return world;
}

function collapseScene(world, random) {
  world.reset('demolition');
  // The player has already placed two balls and a bomb beside the castle's left
  // side; the bomb goes off there, so the blast throws the castle sideways (a bomb
  // above it would only push the boxes down into the floor) and the left target
  // falls while the right one stands.
  world.spawn('ball', 300, 220);
  world.spawn('ball', 380, 140);
  const bomb = world.spawn('bomb', 480, 560);
  const steps = Math.floor(1.2 / STEP);
  for (let i = 0; i < steps; i += 1) world.step(STEP);
  world.detonate(bomb);
  // Only a third of a second after the blast: the ring is mid-expansion and the
  // debris is already flying, so the frame shows both.
  const after = Math.floor(0.35 / STEP);
  for (let i = 0; i < after; i += 1) world.step(STEP);
  return world;
}

function resultScene(world, random) {
  world.reset('tower');
  // A finished tower: nine storeys plus a cap box, reaching above the star line (190).
  stackTower(world, 640, 9);
  const cap = makeBox(640, FIELD.groundY - 25 - 9 * 50, 46);
  world.parts.push(cap);
  weldNeighbours(world);
  world.spawn('balloon', 1150, 400);
  world.spawn('wheel', 950, FIELD.groundY - 40);
  // Count every part (the tower boxes were pushed, not spawned) before the win
  // can record during the settling steps.
  world.state.partsPlaced = world.parts.length;
  const steps = Math.floor(3 / STEP);
  for (let i = 0; i < steps; i += 1) world.step(STEP);
  // The win the way a real hold would record it, overwritten with the settled
  // numbers: the tower sags a little as its welds settle, so bestHeight recorded
  // mid-settle (near 500) disagrees with the height on screen now (~421). The
  // result panel must show the height, part count and time the HUD shows.
  world.state.elapsed = 38.4;
  world.state.bestHeight = world.heightNow();
  world.state.towerHold = 2;
  world.state.partsPlaced = world.parts.length;
  world.state.won = true;
  world.state.winTime = 38.4;
  world.state.stars = 3;
  world.state.result = {
    challenge: 'tower',
    time: 38.4,
    parts: world.state.partsPlaced,
    height: world.state.bestHeight,
    stars: 3,
  };
  return world;
}

/**
 * Set `world` to the named scene and return the screen to draw, the UI override for the
 * renderer (tool, ghost, pointer) and the best height to show.
 */
export function stageShot(name, world, random) {
  let out;
  if (name === 'build') {
    buildScene(world, random);
    // Three stepped storeys: top edge at groundY - 25 - 2*50 - 23 = 452, so the ghost
    // plank rests on the tower at y 445.
    out = {
      screen: SCREEN_PLAY,
      best: 0,
      ui: { tool: 'plank', ghost: true, pointer: { x: 640, y: 445 } },
    };
  } else if (name === 'collapse') {
    collapseScene(world, random);
    out = { screen: SCREEN_PLAY, best: 0, ui: { tool: 'bomb', ghost: false, pointer: null } };
  } else if (name === 'result') {
    resultScene(world, random);
    out = { screen: SCREEN_RESULT, best: 0, ui: { tool: 'grab', ghost: false, pointer: null } };
  } else {
    playground(world, random);
    out = { screen: SCREEN_TITLE, best: 0, ui: { tool: 'ball', ghost: false, pointer: null } };
  }
  // The counter counts every part on screen, including towers and castles built by
  // the staging code (not only parts the player spawned).
  world.state.partsPlaced = world.parts.length;
  return out;
}
