// The world: everything about the game state except drawing and sound.
// Pure logic (no DOM, no canvas) so it can be stepped headlessly.
// One fixed-step update per call: move, fire, spawn, collide, score.
import { BRAVE_RANGE, COMBO_MAX, COMBO_WINDOW, ENEMY, FIELD, LIVES, PICKUP, PLAYER, WAVE_CLEAR_BONUS } from './config.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WAVE_CLEAR = 4;
export const EVENT_KILL = 8;
export const EVENT_PICKUP = 16;
export const EVENT_SHOOT = 32;
export const EVENT_DASH = 64;

const TWO_PI = Math.PI * 2;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function spawnEdge(random, radius) {
  const side = Math.floor(random.next() * 4);
  if (side === 0) return { x: random.range(0, FIELD.width), y: -radius };
  if (side === 1) return { x: FIELD.width + radius, y: random.range(0, FIELD.height) };
  if (side === 2) return { x: random.range(0, FIELD.width), y: FIELD.height + radius };
  return { x: -radius, y: random.range(0, FIELD.height) };
}

/** Wave N's roster: count grows, and nastier kinds join from wave 2 on. */
export function waveRoster(wave, random) {
  const roster = [];
  const total = 6 + wave * 3;
  for (let i = 0; i < total; i += 1) {
    const roll = random.next();
    if (wave >= 4 && roll < 0.14) roster.push('splitter');
    else if (wave >= 3 && roll < 0.34) roster.push('spinner');
    else if (wave >= 2 && roll < 0.58) roster.push('dart');
    else roster.push('cinder');
  }
  return roster;
}

export function createWorld(random) {
  let idCounter = 1;
  const state = {
    score: 0,
    best: 0,
    lives: LIVES,
    wave: 1,
    kills: 0,
    shards: 0,
    combo: 0,
    comboTimer: 0,
    comboBest: 0,
    player: {
      x: FIELD.width / 2, y: FIELD.height / 2, vx: 0, vy: 0,
      angle: -Math.PI / 2, radius: PLAYER.radius,
      fireTimer: 0, dashTimer: 0, dashCooldown: 0, invuln: 0, thrust: 0,
    },
    enemies: [],
    bolts: [],
    enemyBolts: [],
    pickups: [],
    particles: [],
    popups: [],
    shake: 0,
    flash: 0,
    spawnQueue: [],
    spawnTimer: 0,
    waveBanner: 0,
    waveClearTimer: 0,
    over: false,
  };

  function addParticles(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.next() * TWO_PI;
      const v = random.range(speed * 0.3, speed);
      state.particles.push({
        x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v,
        life: random.range(0.3, 0.8), maxLife: 0.8, color, size: random.range(2, 5),
      });
    }
    if (state.particles.length > 320) state.particles.splice(0, state.particles.length - 320);
  }

  function addPopup(x, y, text, color) {
    state.popups.push({ x, y, text, color, life: 1 });
    if (state.popups.length > 24) state.popups.shift();
  }

  function startWave(wave) {
    state.wave = wave;
    state.spawnQueue = waveRoster(wave, random);
    state.spawnTimer = 0.4;
    state.waveBanner = 2.2;
  }

  function spawnEnemy(kind) {
    const def = ENEMY[kind];
    const pos = spawnEdge(random, def.radius + 8);
    const speedScale = 1 + (state.wave - 1) * 0.06;
    state.enemies.push({
      id: idCounter++, kind, x: pos.x, y: pos.y,
      vx: 0, vy: 0, radius: def.radius, hp: def.hp, maxHp: def.hp,
      speed: def.speed * speedScale * random.range(0.9, 1.1),
      angle: 0, state: 'chase', stateTimer: random.range(0, 0.5),
      fireTimer: random.range(1.2, 2.4), wobble: random.next() * TWO_PI,
    });
  }

  function dropPickup(x, y) {
    const roll = random.next();
    if (roll < PICKUP.heartChance && state.lives < LIVES) {
      state.pickups.push({ kind: 'heart', x, y, vx: 0, vy: 20, life: 9 });
    } else if (roll < PICKUP.heartChance + PICKUP.shardChance) {
      state.pickups.push({ kind: 'shard', x, y, vx: random.range(-30, 30), vy: random.range(-30, 30), life: 9 });
    }
  }

  function killEnemy(enemy, awardScore) {
    const def = ENEMY[enemy.kind];
    state.kills += 1;
    if (awardScore) {
      const brave = dist(enemy.x, enemy.y, state.player.x, state.player.y) < BRAVE_RANGE;
      const mult = 1 + Math.min(state.combo, COMBO_MAX - 1) * 0.25;
      const points = Math.round(def.score * mult * (brave ? 1.5 : 1));
      state.score += points;
      addPopup(enemy.x, enemy.y - 14, brave ? `BRAVE +${points}` : `+${points}`, brave ? '#ffd166' : '#f5f0ff');
      state.combo = Math.min(state.combo + 1, COMBO_MAX);
      state.comboTimer = COMBO_WINDOW;
      state.comboBest = Math.max(state.comboBest, state.combo);
    }
    addParticles(enemy.x, enemy.y, def.color, enemy.kind === 'splitter' ? 26 : 14, 260);
    state.shake = Math.min(state.shake + (enemy.kind === 'splitter' ? 7 : 3), 10);
    if (enemy.kind === 'splitter') {
      for (let i = 0; i < 3; i += 1) {
        const angle = (i / 3) * TWO_PI + random.next();
        state.enemies.push({
          id: idCounter++, kind: 'mini', x: enemy.x + Math.cos(angle) * 20, y: enemy.y + Math.sin(angle) * 20,
          vx: Math.cos(angle) * 160, vy: Math.sin(angle) * 160,
          radius: ENEMY.mini.radius, hp: 1, maxHp: 1, speed: ENEMY.mini.speed,
          angle: 0, state: 'chase', stateTimer: 0, fireTimer: 99, wobble: random.next() * TWO_PI,
        });
      }
    }
    dropPickup(enemy.x, enemy.y);
  }

  function hurtPlayer() {
    const p = state.player;
    if (p.invuln > 0 || p.dashTimer > 0 || state.over) return EVENT_NONE;
    state.lives -= 1;
    state.combo = 0;
    state.comboTimer = 0;
    p.invuln = PLAYER.invulnTime;
    p.vx = 0;
    p.vy = 0;
    state.shake = 12;
    state.flash = 0.35;
    addParticles(p.x, p.y, '#ff5e78', 30, 320);
    if (state.lives <= 0) {
      state.over = true;
      addParticles(p.x, p.y, '#ffd166', 60, 420);
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function updateEnemy(enemy, dt) {
    const p = state.player;
    const def = ENEMY[enemy.kind];
    enemy.stateTimer -= dt;
    enemy.wobble += dt * 2;
    const dx = p.x - enemy.x;
    const dy = p.y - enemy.y;
    const d = Math.hypot(dx, dy) || 1;
    const nx = dx / d;
    const ny = dy / d;
    enemy.angle = Math.atan2(dy, dx);
    if (enemy.kind === 'cinder' || enemy.kind === 'splitter') {
      enemy.vx += (nx * enemy.speed - enemy.vx) * dt * 2;
      enemy.vy += (ny * enemy.speed - enemy.vy) * dt * 2;
    } else if (enemy.kind === 'mini') {
      enemy.vx += (nx * enemy.speed - enemy.vx) * dt * 3;
      enemy.vy += (ny * enemy.speed - enemy.vy) * dt * 3;
    } else if (enemy.kind === 'dart') {
      if (enemy.state === 'chase') {
        enemy.vx += (nx * enemy.speed * 0.7 - enemy.vx) * dt * 2;
        enemy.vy += (ny * enemy.speed * 0.7 - enemy.vy) * dt * 2;
        if (enemy.stateTimer <= 0 && d < 260) { enemy.state = 'aim'; enemy.stateTimer = 0.55; }
      } else if (enemy.state === 'aim') {
        enemy.vx *= (1 - dt * 4);
        enemy.vy *= (1 - dt * 4);
        if (enemy.stateTimer <= 0) {
          enemy.state = 'lunge';
          enemy.stateTimer = 0.5;
          enemy.vx = nx * enemy.speed * 3.4;
          enemy.vy = ny * enemy.speed * 3.4;
        }
      } else if (enemy.state === 'lunge' && enemy.stateTimer <= 0) {
        enemy.state = 'chase';
        enemy.stateTimer = random.range(0.8, 1.6);
      }
    } else if (enemy.kind === 'spinner') {
      // Keep a ring around the player and shoot slow orbs.
      const want = 240;
      const radial = d > want + 30 ? 1 : d < want - 30 ? -1 : 0;
      const tx = nx * radial + -ny * 0.8;
      const ty = ny * radial + nx * 0.8;
      enemy.vx += (tx * enemy.speed - enemy.vx) * dt * 2;
      enemy.vy += (ty * enemy.speed - enemy.vy) * dt * 2;
      enemy.fireTimer -= dt;
      if (enemy.fireTimer <= 0 && d < 520) {
        enemy.fireTimer = random.range(1.8, 2.6);
        state.enemyBolts.push({
          x: enemy.x, y: enemy.y, vx: nx * 170, vy: ny * 170,
          radius: 7, life: 4, color: '#c77dff',
        });
      }
    }
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
    enemy.x = Math.max(-60, Math.min(FIELD.width + 60, enemy.x));
    enemy.y = Math.max(-60, Math.min(FIELD.height + 60, enemy.y));
  }

  function reset() {
    state.score = 0;
    state.lives = LIVES;
    state.kills = 0;
    state.shards = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.comboBest = 0;
    state.player.x = FIELD.width / 2;
    state.player.y = FIELD.height / 2;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.angle = -Math.PI / 2;
    state.player.fireTimer = 0;
    state.player.dashTimer = 0;
    state.player.dashCooldown = 0;
    state.player.invuln = 0;
    state.enemies = [];
    state.bolts = [];
    state.enemyBolts = [];
    state.pickups = [];
    state.particles = [];
    state.popups = [];
    state.shake = 0;
    state.flash = 0;
    state.over = false;
    state.waveClearTimer = 0;
    startWave(1);
  }

  reset();

  return {
    state,
    reset,
    /**
     * Advance the world one fixed step. `ctl` is {mx, my, firing, aimX, aimY, dash}
     * in field coordinates; `attract` runs the ambient title-screen drift (no player).
     * Returns EVENT_* flags for sound and announcements.
     */
    step(dt, ctl, attract) {
      let events = EVENT_NONE;
      const p = state.player;
      state.shake = Math.max(0, state.shake - dt * 30);
      state.flash = Math.max(0, state.flash - dt);
      state.waveBanner = Math.max(0, state.waveBanner - dt);
      if (state.comboTimer > 0) {
        state.comboTimer -= dt;
        if (state.comboTimer <= 0) state.combo = 0;
      }
      // Particles and popups always animate.
      for (let i = state.particles.length - 1; i >= 0; i -= 1) {
        const pt = state.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= (1 - dt * 1.5);
        pt.vy *= (1 - dt * 1.5);
        pt.life -= dt;
        if (pt.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.popups.length - 1; i >= 0; i -= 1) {
        const pop = state.popups[i];
        pop.y -= 34 * dt;
        pop.life -= dt * 0.9;
        if (pop.life <= 0) state.popups.splice(i, 1);
      }
      if (attract) {
        // Title screen: a few drifters wander so the backdrop is alive.
        if (state.enemies.length < 5 && state.spawnTimer <= 0) {
          spawnEnemy('cinder');
          state.spawnTimer = 1.2;
        }
        state.spawnTimer -= dt;
        for (const e of state.enemies) updateEnemy(e, dt);
        return EVENT_NONE;
      }
      if (state.over) return EVENT_NONE;

      // --- player movement ---
      const mx = ctl.mx || 0;
      const my = ctl.my || 0;
      const moving = mx !== 0 || my !== 0;
      const len = Math.hypot(mx, my) || 1;
      p.vx += (mx / len) * PLAYER.accel * dt * (moving ? 1 : 0);
      p.vy += (my / len) * PLAYER.accel * dt * (moving ? 1 : 0);
      const damp = Math.exp(-PLAYER.drag * dt);
      p.vx *= damp;
      p.vy *= damp;
      const speed = Math.hypot(p.vx, p.vy);
      if (speed > PLAYER.maxSpeed && p.dashTimer <= 0) {
        p.vx = (p.vx / speed) * PLAYER.maxSpeed;
        p.vy = (p.vy / speed) * PLAYER.maxSpeed;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.x = Math.max(p.radius, Math.min(FIELD.width - p.radius, p.x));
      p.y = Math.max(p.radius, Math.min(FIELD.height - p.radius, p.y));
      p.thrust = moving ? 1 : Math.max(0, p.thrust - dt * 6);
      if (moving && random.next() < dt * 30) {
        state.particles.push({
          x: p.x - (p.vx / (speed || 1)) * 12, y: p.y - (p.vy / (speed || 1)) * 12,
          vx: -p.vx * 0.15 + random.range(-20, 20), vy: -p.vy * 0.15 + random.range(-20, 20),
          life: 0.35, maxLife: 0.35, color: '#ff9f43', size: 3,
        });
      }
      // Aim: mouse position, or movement direction when the mouse never moved.
      if (ctl.aimX !== undefined && ctl.aimY !== undefined && (ctl.aimX !== 0 || ctl.aimY !== 0)) {
        p.angle = Math.atan2(ctl.aimY - p.y, ctl.aimX - p.x);
      } else if (moving) {
        p.angle = Math.atan2(p.vy, p.vx);
      }
      p.invuln = Math.max(0, p.invuln - dt);
      p.dashCooldown = Math.max(0, p.dashCooldown - dt);

      // --- dash ---
      if (ctl.dash && p.dashCooldown <= 0 && p.dashTimer <= 0) {
        p.dashTimer = PLAYER.dashTime;
        p.dashCooldown = PLAYER.dashCooldown;
        const ax = Math.cos(p.angle);
        const ay = Math.sin(p.angle);
        p.vx = ax * PLAYER.dashSpeed;
        p.vy = ay * PLAYER.dashSpeed;
        addParticles(p.x, p.y, '#7fe7ff', 12, 200);
        events |= EVENT_DASH;
      }
      if (p.dashTimer > 0) p.dashTimer -= dt;

      // --- firing ---
      p.fireTimer -= dt;
      if (ctl.firing && p.fireTimer <= 0) {
        p.fireTimer = PLAYER.fireInterval;
        const ax = Math.cos(p.angle);
        const ay = Math.sin(p.angle);
        state.bolts.push({
          x: p.x + ax * 20, y: p.y + ay * 20,
          vx: ax * PLAYER.boltSpeed + p.vx * 0.4, vy: ay * PLAYER.boltSpeed + p.vy * 0.4,
          radius: 5, life: 0.9,
        });
        events |= EVENT_SHOOT;
      }

      // --- spawning: enemies arrive in bursts, bigger ones in later waves ---
      if (state.spawnQueue.length > 0) {
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0) {
          const burst = Math.min(1 + Math.floor((state.wave - 1) / 2), state.spawnQueue.length);
          for (let b = 0; b < burst; b += 1) spawnEnemy(state.spawnQueue.shift());
          state.spawnTimer = Math.max(0.35, 0.95 - state.wave * 0.06);
        }
      } else if (state.enemies.length === 0) {
        // Wave cleared: bonus, then the next wave.
        if (state.waveClearTimer <= 0) {
          const bonus = WAVE_CLEAR_BONUS + state.wave * 100;
          state.score += bonus;
          addPopup(p.x, p.y - 40, `WAVE ${state.wave} CLEAR +${bonus}`, '#ffd166');
          state.waveClearTimer = 2.0;
          events |= EVENT_WAVE_CLEAR;
        }
        state.waveClearTimer -= dt;
        if (state.waveClearTimer <= 0) startWave(state.wave + 1);
      }

      // --- enemies ---
      for (const e of state.enemies) updateEnemy(e, dt);

      // --- bolts ---
      for (let i = state.bolts.length - 1; i >= 0; i -= 1) {
        const b = state.bolts[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life -= dt;
        if (b.life <= 0 || b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20) {
          state.bolts.splice(i, 1);
          continue;
        }
        for (let j = state.enemies.length - 1; j >= 0; j -= 1) {
          const e = state.enemies[j];
          if (dist(b.x, b.y, e.x, e.y) < b.radius + e.radius) {
            state.bolts.splice(i, 1);
            e.hp -= 1;
            addParticles(b.x, b.y, '#ffffff', 4, 140);
            if (e.hp <= 0) {
              killEnemy(e, true);
              state.enemies.splice(j, 1);
              events |= EVENT_KILL;
            }
            break;
          }
        }
      }

      // --- enemy bolts ---
      for (let i = state.enemyBolts.length - 1; i >= 0; i -= 1) {
        const b = state.enemyBolts[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life -= dt;
        if (b.life <= 0 || b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20) {
          state.enemyBolts.splice(i, 1);
          continue;
        }
        if (dist(b.x, b.y, p.x, p.y) < b.radius + p.radius - 2) {
          state.enemyBolts.splice(i, 1);
          events |= hurtPlayer();
          if (state.over) return events;
        }
      }

      // --- enemy contact ---
      for (let j = state.enemies.length - 1; j >= 0; j -= 1) {
        const e = state.enemies[j];
        if (dist(e.x, e.y, p.x, p.y) < e.radius + p.radius - 2) {
          events |= hurtPlayer();
          // The attacker bursts too, so a death always has a visible cause.
          killEnemy(e, false);
          state.enemies.splice(j, 1);
          if (state.over) return events;
          break;
        }
      }

      // --- pickups ---
      for (let i = state.pickups.length - 1; i >= 0; i -= 1) {
        const pk = state.pickups[i];
        pk.x += pk.vx * dt;
        pk.y += pk.vy * dt;
        pk.vx *= (1 - dt * 2);
        pk.vy *= (1 - dt * 2);
        pk.life -= dt;
        if (pk.life <= 0) { state.pickups.splice(i, 1); continue; }
        const d = dist(pk.x, pk.y, p.x, p.y);
        if (d < 110) {
          // Magnet: shards drift toward the ship when close.
          pk.x += ((p.x - pk.x) / d) * 260 * dt;
          pk.y += ((p.y - pk.y) / d) * 260 * dt;
        }
        if (d < p.radius + 14) {
          state.pickups.splice(i, 1);
          if (pk.kind === 'heart') {
            state.lives = Math.min(LIVES, state.lives + 1);
            addPopup(p.x, p.y - 30, '+1 HULL', '#7dff9e');
          } else {
            state.shards += 1;
            state.score += PICKUP.shardScore;
            addPopup(pk.x, pk.y - 10, `+${PICKUP.shardScore}`, '#ffd166');
          }
          events |= EVENT_PICKUP;
        }
      }
      return events;
    },
  };
}
