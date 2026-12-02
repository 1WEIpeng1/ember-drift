// Screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple autopilot (keep
// clear of enemies and their bolts, aim at the nearest enemy, fire always, dash when
// something gets too close), so the frame is what a short game really looks like and
// the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 29.5;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** Steer away from the nearest threat and dash clear; aim wanders by `jitter` and fire
 *  comes in bursts (`fireChance` per step), so a casual pilot leaves the field busy. */
export function autopilot(state, jitter, fireChance) {
  const p = state.player;
  let dangerX = 0;
  let dangerY = 0;
  let danger = 0;
  for (const e of state.enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < 170) {
      const w = (170 - d) / 170;
      dangerX += ((p.x - e.x) / (d || 1)) * w;
      dangerY += ((p.y - e.y) / (d || 1)) * w;
      danger += w;
    }
  }
  for (const b of state.enemyBolts) {
    const d = Math.hypot(b.x - p.x, b.y - p.y);
    if (d < 120) {
      dangerX += ((p.x - b.x) / (d || 1)) * 0.8;
      dangerY += ((p.y - b.y) / (d || 1)) * 0.8;
      danger += 0.8;
    }
  }
  // Stay inside the field with a margin.
  if (p.x < 80) dangerX += 1;
  if (p.x > FIELD.width - 80) dangerX -= 1;
  if (p.y < 80) dangerY += 1;
  if (p.y > FIELD.height - 80) dangerY -= 1;
  const mag = Math.hypot(dangerX, dangerY);
  let mx = 0;
  let my = 0;
  if (mag > 0.01) {
    mx = dangerX / mag;
    my = dangerY / mag;
  }
  // Aim at the nearest enemy; a casual pilot's aim wanders, so bolts miss often.
  let target = null;
  let bestD = Infinity;
  for (const e of state.enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < bestD) { bestD = d; target = e; }
  }
  const dash = bestD < 110 && p.dashCooldown <= 0;
  const firing = jitter.next() < fireChance;
  const jx = (jitter.next() - 0.5) * 90;
  const jy = (jitter.next() - 0.5) * 90;
  return {
    mx, my,
    firing,
    aimX: target ? target.x + jx : p.x,
    aimY: target ? target.y + jy : p.y - 100,
    dash,
  };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world, seed = 1) {
  world.reset();
  const jitter = createRandom(seed * 7919 + 13);
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, { mx: 0, my: 0, firing: false }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const skilled = name === 'play';
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  // The end scene's pilot never fires and never dodges: it is caught out fast,
  // as a careless player is, so the frame is a real game over. The play scene's
  // pilot is casual (loose aim, bursts of fire), so the field stays busy.
  for (let index = 0; index < limit / STEP; index += 1) {
    const ctl = skilled
      ? autopilot(world.state, jitter, 0.6)
      : { mx: 0, my: 0, firing: false, aimX: world.state.player.x, aimY: world.state.player.y - 100, dash: false };
    if (world.step(STEP, ctl, false) & EVENT_OVER) break;
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
