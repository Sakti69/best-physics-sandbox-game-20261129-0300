// Tumbleyard — boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints
// what is there. The game moves between four screens: title, play, paused and result.
//
// ?seed=N fixes the random pattern. ?shot=start|build|collapse|result (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, CHALLENGES, FIELD, STEP, TOOLS } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { ACTION_CLEAR, ACTION_CONFIRM, ACTION_GRAVITY, ACTION_MUTE, ACTION_PAUSE, ACTION_RESET, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_RESULT, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

// Exposed for automated play-testing: the live world, screen and tool.
window.__tumbleyard = { world, get screen() { return screen; }, get tool() { return ui.tool; } };

let screen = SCREEN_TITLE;
let ui = {
  tool: 'ball',
  pointer: { x: 640, y: 300 },
  challenges: CHALLENGES,
  ghost: true,
};
let best = 0;
try {
  best = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
} catch {
  best = 0;
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best height then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world, createRandom(seed));
  screen = scene.screen;
  if (scene.ui) ui = { ...ui, ...scene.ui };
  let painted = 0;
  function paint() {
    renderer.draw(world, screen, ui, world.state.elapsed);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();
  let dragTool = null;
  let dragStart = null;
  let lastThud = 0;

  // The title screen's backdrop is a live playground, staged the same way the
  // start screenshot is: when the player starts, they keep building in it.
  stageShot('start', world, createRandom(seed));

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Pick a tool and build.');
  }

  function playSounds(events, now) {
    for (const ev of events) {
      if (ev.type === 'thud') {
        if (now - lastThud > 90) {
          audio.thud(ev.strength);
          lastThud = now;
        }
      }
    }
  }

  function toolAt(x, y) {
    // Toolbar buttons first.
    if (y >= FIELD.toolbarY) {
      let bx = 8;
      for (const tool of TOOLS) {
        if (x >= bx && x <= bx + 88 && y >= FIELD.toolbarY + 6 && y <= FIELD.toolbarY + 58) return { kind: 'tool', id: tool.id };
        bx += 96;
      }
      return { kind: 'none' };
    }
    // Challenge tabs.
    if (y <= FIELD.topBar) {
      let bx = 10;
      for (const c of CHALLENGES) {
        if (x >= bx && x <= bx + 118 && y >= 6 && y <= 38) return { kind: 'challenge', id: c.id };
        bx += 126;
      }
      return { kind: 'none' };
    }
    return { kind: 'canvas' };
  }

  function applyToolDown(x, y) {
    const hit = toolAt(x, y);
    if (hit.kind === 'tool') {
      ui.tool = hit.id;
      audio.click();
      return;
    }
    if (hit.kind === 'challenge') {
      world.setChallenge(hit.id);
      screen = SCREEN_PLAY;
      audio.click();
      announce(`${hit.id} challenge.`);
      return;
    }
    if (hit.kind !== 'canvas') return;
    audio.unlock();
    if (screen === SCREEN_TITLE) {
      startGame();
      return;
    }
    if (screen === SCREEN_RESULT) {
      screen = SCREEN_PLAY;
      return;
    }
    const tool = ui.tool;
    if (tool === 'grab') {
      if (world.grabAt(x, y)) audio.click();
      dragTool = 'grab';
      return;
    }
    if (tool === 'weld') {
      const res = world.weldAt(x, y);
      if (res === 'welded') audio.weld();
      else if (res === 'first') audio.click();
      return;
    }
    if (tool === 'delete') {
      const part = world.partAt(x, y, 60);
      if (part) {
        world.removePart(part);
        audio.pop();
      }
      return;
    }
    if (tool === 'bomb') {
      const part = world.partAt(x, y, 60);
      if (part && part.type === 'bomb') {
        if (world.detonate(part)) audio.boom();
        return;
      }
    }
    // Spawn tools: place the part, remember the drag for planks/springs/ropes.
    if (world.state.challenge === 'demolition') {
      if (tool === 'ball' && world.state.demoBalls <= 0) return;
      if (tool === 'bomb' && world.state.demoBombs <= 0) return;
      if (tool === 'ball') world.state.demoBalls -= 1;
      if (tool === 'bomb') world.state.demoBombs -= 1;
    }
    const part = world.spawn(tool, x, y);
    if (part) {
      audio.place();
      dragTool = tool;
      dragStart = { x, y, part };
    }
  }

  function applyToolDrag(x, y) {
    if (dragTool === 'grab') {
      world.moveGrab(x, y);
      return;
    }
    if (dragTool === 'plank' && dragStart) {
      // Dragging a plank stretches it between the start point and the cursor.
      const p = dragStart.part.particles;
      const dx = x - dragStart.x;
      const dy = y - dragStart.y;
      const len = Math.min(260, Math.max(60, Math.hypot(dx, dy)));
      const a = Math.atan2(dy, dx);
      const cx = dragStart.x + (Math.cos(a) * len) / 2;
      const cy = dragStart.y + (Math.sin(a) * len) / 2;
      p[0].x = cx - (Math.cos(a) * len) / 2;
      p[0].y = cy - (Math.sin(a) * len) / 2;
      p[1].x = cx + (Math.cos(a) * len) / 2;
      p[1].y = cy + (Math.sin(a) * len) / 2;
      for (const q of p) { q.px = q.x; q.py = q.y; }
      dragStart.part.links[0].rest = len;
      dragStart.part.len = len;
    }
  }

  function applyToolUp() {
    if (dragTool === 'grab') world.releaseGrab();
    dragTool = null;
    dragStart = null;
  }

  function handlePointer() {
    const p = input.pointer;
    ui.pointer = { x: p.x, y: p.y };
    if (p.justDown) applyToolDown(p.x, p.y);
    else if (p.down && p.moved) applyToolDrag(p.x, p.y);
    if (p.justUp) applyToolUp();
  }

  function handleKeys() {
    const pressed = input.takePressed();
    for (const code of pressed) {
      const digit = code.startsWith('Digit') ? code.slice(5) : null;
      const tool = TOOLS.find((t) => t.key === digit || (code === 'KeyW' && t.id === 'weld') || (code === 'KeyX' && t.id === 'delete'));
      if (tool) {
        ui.tool = tool.id;
        audio.click();
      }
    }
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) startGame();
      else if (screen === SCREEN_RESULT) screen = SCREEN_PLAY;
      else if (screen === SCREEN_PLAY) world.state.running = !world.state.running;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_RESET) {
      world.reset();
      screen = SCREEN_PLAY;
    }
    if (actions & ACTION_CLEAR) {
      world.reset();
      screen = SCREEN_PLAY;
    }
    if (actions & ACTION_GRAVITY) {
      world.state.gravityScale *= -1;
      audio.click();
    }
    if (actions & ACTION_MUTE) {
      audio.setMuted(!audio.isMuted());
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The title screen's backdrop: parts drift but nothing scores.
      const out = world.step(STEP);
      playSounds(out.events, performance.now());
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const out = world.step(STEP);
    playSounds(out.events, performance.now());
    if (out.flags === 1) {
      screen = SCREEN_RESULT;
      audio.win();
      const h = Math.round(world.state.bestHeight);
      if (h > best) {
        best = h;
        saveBest(best);
      }
      announce(`Challenge complete! ${h}px high.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleKeys();
    handlePointer();
    input.endFrame();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, ui, world.state.elapsed);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Tumbleyard. Pick a tool, click to build, Space to run or pause.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
