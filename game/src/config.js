// Tumbleyard — a 2D physics sandbox. Every tuning number and colour lives here.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size. Layout: top bar 0..44, play area 44..600,
// ground surface at y=600, dirt 600..656, toolbar 656..720.

export const FIELD = { width: 1280, height: 720, topBar: 44, groundY: 600, toolbarY: 656 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Verlet gravity in px/s^2, applied to every free particle. */
export const GRAVITY = 1500;
/** How many times constraints are relaxed per step; 8+ keeps stacks stable. */
export const ITERATIONS = 10;
/** Global velocity damping per step (air drag). */
export const DAMPING = 0.999;
/** Restitution of ground/particle bounces. */
export const BOUNCE = 0.25;
/** Friction applied when a particle slides on the ground. */
export const GROUND_FRICTION = 0.82;

export const TOOLBAR = {
  height: 64,
  buttonW: 88,
  buttonH: 52,
  gap: 8,
  x0: 8,
};

export const TOOLS = [
  { id: 'ball', key: '1', label: 'Ball', color: '#ff6b6b' },
  { id: 'box', key: '2', label: 'Box', color: '#ffa94d' },
  { id: 'plank', key: '3', label: 'Plank', color: '#e9c46a' },
  { id: 'wheel', key: '4', label: 'Wheel', color: '#4cc9f0' },
  { id: 'spring', key: '5', label: 'Spring', color: '#b5179e' },
  { id: 'rope', key: '6', label: 'Rope', color: '#adb5bd' },
  { id: 'balloon', key: '7', label: 'Balloon', color: '#ff70a6' },
  { id: 'bomb', key: '8', label: 'Bomb', color: '#212529' },
  { id: 'pin', key: '9', label: 'Pin', color: '#6c757d' },
  { id: 'grab', key: '0', label: 'Grab', color: '#80ed99' },
  { id: 'weld', key: 'w', label: 'Weld', color: '#90e0ef' },
  { id: 'delete', key: 'x', label: 'Delete', color: '#ef476f' },
];

export const PART_DEFS = {
  ball: { radius: 22, mass: 1 },
  box: { size: 46, mass: 1.6 },
  plank: { len: 130, thick: 14, mass: 1.2 },
  wheel: { radius: 30, mass: 1.4 },
  spring: { len: 120, mass: 0.5 },
  rope: { links: 7, seg: 22, mass: 0.25 },
  balloon: { radius: 26, mass: 0.4, lift: -2600 },
  bomb: { radius: 20, mass: 1.2, blast: 620, blastRadius: 260 },
  pin: { radius: 8, mass: 0 },
};

export const CHALLENGES = [
  { id: 'sandbox', label: 'Sandbox', hint: 'Build anything. No timer, no fail.' },
  { id: 'tower', label: 'Tower', hint: 'Stack boxes and weld them (W) into a rigid tower that reaches the star line and holds 2 s.' },
  { id: 'bridge', label: 'Bridge', hint: 'Span the gap so the cart rolls to the flag.' },
  { id: 'demolition', label: 'Demolition', hint: 'Knock every target down. 3 balls, 2 bombs.' },
];

export const TOWER_LINE_Y = 190;
export const BRIDGE_GAP = { x0: 560, x1: 760 };
export const DEMO_BALLS = 3;
export const DEMO_BOMBS = 2;

export const PALETTE = {
  backdrop: '#0e1420',
  skyTop: '#7ec8f7',
  skyMid: '#aee3f9',
  skyBot: '#ffe9b8',
  sun: '#ffd93d',
  cloud: '#ffffff',
  hillFar: '#8ecae6',
  hillNear: '#6fb98f',
  groundTop: '#7fb069',
  ground: '#6a4c2f',
  groundDark: '#54391f',
  grid: 'rgba(255,255,255,0.10)',
  topBar: '#16213a',
  topBarText: '#eef1f5',
  toolbar: '#1b2436',
  toolbarBtn: '#2a3650',
  toolbarBtnActive: '#f2c94c',
  toolbarText: '#eef1f5',
  panel: 'rgba(22,33,58,0.96)',
  panelBorder: '#f2c94c',
  text: '#eef1f5',
  muted: '#9aa5b8',
  accent: '#f2c94c',
  star: '#ffd93d',
  flag: '#ef476f',
  ghost: 'rgba(242,201,76,0.55)',
  link: '#d8dee9',
  spring: '#b5179e',
  rope: '#adb5bd',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best tower height is kept between visits (this browser only). */
export const BEST_KEY = 'tumbleyard.bestHeight';
