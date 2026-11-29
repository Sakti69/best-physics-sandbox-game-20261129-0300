// Tumbleyard — challenge metadata: what each challenge asks, how it is scored, and the
// result-panel text. The rules themselves live in world.js; this file only describes them.
import { CHALLENGES, TOWER_LINE_Y, FIELD } from './config.js';

export { CHALLENGES };

export function challengeHint(id) {
  const c = CHALLENGES.find((x) => x.id === id);
  return c ? c.hint : '';
}

export function challengeTitle(id) {
  if (id === 'tower') return 'TOWER COMPLETE!';
  if (id === 'bridge') return 'BRIDGE CROSSED!';
  if (id === 'demolition') return 'CASTLE DOWN!';
  return 'SANDBOX DONE!';
}

export function challengeLines(result) {
  const t = result.time.toFixed(1);
  if (result.challenge === 'tower') {
    return [`Height reached: ${Math.round(result.height)} px`, `Parts used: ${result.parts}`, `Time: ${t} s`];
  }
  if (result.challenge === 'bridge') {
    return [`Cart crossed the gap!`, `Parts used: ${result.parts}`, `Time: ${t} s`];
  }
  if (result.challenge === 'demolition') {
    return [`All 3 targets knocked down`, `Parts used: ${result.parts}`, `Time: ${t} s`];
  }
  return [`Parts placed: ${result.parts}`, `Time: ${t} s`];
}

/** Pixels above the ground the tower must reach. */
export function towerNeed() {
  return FIELD.groundY - TOWER_LINE_Y;
}
